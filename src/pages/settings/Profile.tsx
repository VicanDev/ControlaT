import { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useProfile } from '../../context/ProfileContext'
import { useQueryClient } from '@tanstack/react-query'
import { userService } from '../../services/user'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { AvatarInitials } from '../../components/ui/AvatarInitials'
import { 
    User, 
    Target, 
    Save, 
    Sparkles, 
    CreditCard, 
    Shield, 
    Bell, 
    CheckCircle, 
    Lock, 
    Key, 
    Settings, 
    Users, 
    Crown,
    Copy,
    Award,
    Clock,
    AlertTriangle,
    Eye,
    EyeOff,
    ArrowUpRight,
    BookOpen,
    ChevronDown
} from 'lucide-react'
import OneSignal from 'react-onesignal'
import { isIOS } from '../../utils/device'
import toast from 'react-hot-toast'
import { useAccountProfiles } from '../../hooks/useJointAccount'
import type { Profile, CurrencyCode } from '../../types'
import { format, differenceInDays, endOfDay } from 'date-fns'
import { es } from 'date-fns/locale'
import { supabase } from '../../services/supabase'
import { usePlatform } from '../../context/PlatformContext'
import { useHasFinancialData } from '../../hooks/useHasFinancialData'
import { roundToCent } from '../../utils/math'
import { SkeletonProfile } from '../../components/ui/Skeleton'
import { WhatsAppLinkCard } from '../../components/settings/WhatsAppLinkCard'
import { SheetSyncCard } from '../../components/settings/SheetSyncCard'
import { usePlan } from '../../hooks/usePlan'
import { currencies } from '../../data/currencies'
import { cn } from '@/lib/utils'

export default function ProfilePage() {
    const { user, refreshUser } = useAuth()
    const { profile: ctxProfile, refreshProfile, isPremium, isExpertMode, toggleExpertMode } = useProfile()
    const { canShowUpgradeUI, hidePremiumLockUi } = usePlatform()
    const { badgeText, hasWhatsAppRegister, hasJointAccount, isControlaTodo, isPro } = usePlan()
    const queryClient = useQueryClient()
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [profile, setProfile] = useState<Partial<Profile>>({})
    const [searchParams] = useSearchParams()
    const [activeTab, setActiveTab] = useState<'profile' | 'preferences' | 'account'>(() => {
        if (searchParams.get('tab') === 'preferences') return 'preferences'
        if (searchParams.get('tab') === 'account') return 'account'
        return 'profile'
    })
    const [isSubscribed, setIsSubscribed] = useState<boolean | null>(null)

    useEffect(() => {
        if (searchParams.get('tab') === 'preferences') {
            setActiveTab('preferences')
        }
    }, [searchParams])

    // --- JOINT ACCOUNT DETECTION ---
    const { data: teamProfiles } = useAccountProfiles(user?.id)

    const partner = useMemo(() => {
        if (!teamProfiles || teamProfiles.length < 2) return null
        return teamProfiles.find(p => p.id !== user?.id) || null
    }, [teamProfiles, user?.id])

    const partnerName = useMemo(() => {
        if (!partner) return null
        return partner.full_name || partner.email || 'Mi Pareja'
    }, [partner])

    const isJointAccountActive = Boolean(hasJointAccount && partner)

    const { data: hasFinancialData = true } = useHasFinancialData(user?.id)

    const [showSetPasswordModal, setShowSetPasswordModal] = useState(false)
    const [currentPasswordInput, setCurrentPasswordInput] = useState('')
    const [newPasswordInput, setNewPasswordInput] = useState('')
    const [confirmPasswordInput, setConfirmPasswordInput] = useState('')
    const [showCurrentPass, setShowCurrentPass] = useState(false)
    const [showNewPass, setShowNewPass] = useState(false)
    const [showConfirmPass, setShowConfirmPass] = useState(false)
    const [settingPassword, setSettingPassword] = useState(false)
    const [authMethods, setAuthMethods] = useState<{
        has_password: boolean
        has_google: boolean
        has_email: boolean
        is_dual_access: boolean
    } | null>(null)

    const identities = user?.identities || []
    const hasGoogleProvider = Boolean(
        authMethods?.has_google ?? (
            user?.app_metadata?.provider === 'google' ||
            identities.some(i => i.provider === 'google') ||
            (user?.app_metadata?.providers && (user.app_metadata.providers as string[]).includes('google'))
        )
    )
    const hasPassword = Boolean(
        authMethods?.has_password ?? (
            user?.user_metadata?.has_password === true ||
            identities.some(i => i.provider === 'email') ||
            (user?.app_metadata?.providers && (user.app_metadata.providers as string[]).includes('email')) ||
            (user?.app_metadata?.provider === 'email')
        )
    )
    const isDualAccess = Boolean(authMethods?.is_dual_access ?? (hasGoogleProvider && hasPassword))

    const premiumDaysRemaining = useMemo(() => {
        const rawDate = profile.premium_until || profile.subscription_end_date || ctxProfile?.subscription_end_date
        if (!isPremium || !rawDate) return null
        const end = endOfDay(new Date(rawDate))
        return differenceInDays(end, new Date())
    }, [profile.premium_until, profile.subscription_end_date, ctxProfile?.subscription_end_date, isPremium])

    const handleClosePasswordModal = () => {
        setShowSetPasswordModal(false)
        setCurrentPasswordInput('')
        setNewPasswordInput('')
        setConfirmPasswordInput('')
        setShowCurrentPass(false)
        setShowNewPass(false)
        setShowConfirmPass(false)
    }

    const handleSetDirectPassword = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!user?.email) return

        if (hasPassword && !currentPasswordInput) {
            toast.error('Por favor, ingresa tu contraseña actual.')
            return
        }

        if (!newPasswordInput || newPasswordInput.length < 6) {
            toast.error('La nueva contraseña debe tener al menos 6 caracteres.')
            return
        }

        if (newPasswordInput !== confirmPasswordInput) {
            toast.error('Las contraseñas no coinciden. Por favor verifica.')
            return
        }

        if (hasPassword && newPasswordInput === currentPasswordInput) {
            toast.error('La nueva contraseña no puede ser idéntica a la actual.')
            return
        }

        setSettingPassword(true)
        try {
            // Si el usuario ya tiene contraseña configurada, verificarla antes de permitir el cambio
            if (hasPassword) {
                const { error: signInError } = await supabase.auth.signInWithPassword({
                    email: user.email,
                    password: currentPasswordInput,
                })
                if (signInError) {
                    toast.error('La contraseña actual es incorrecta.')
                    setSettingPassword(false)
                    return
                }
            }

            // Actualizar la contraseña en Supabase y marcar has_password en user_metadata
            const { error: updateError } = await supabase.auth.updateUser({ 
                password: newPasswordInput,
                data: { has_password: true }
            })
            if (updateError) throw updateError

            await refreshUser()
            const updatedMethods = await userService.getAuthMethods()
            if (updatedMethods) setAuthMethods(updatedMethods)

            toast.success(
                hasPassword
                    ? '¡Contraseña actualizada con éxito! 🔒'
                    : '¡Contraseña de acceso creada exitosamente! Ahora tienes doble oportunidad de acceso 🔑'
            )
            handleClosePasswordModal()
        } catch (err: any) {
            console.error(err)
            toast.error(err.message || 'Error al guardar contraseña')
        } finally {
            setSettingPassword(false)
        }
    }

    useEffect(() => {
        if (user) loadProfile()
    }, [user])

    const loadProfile = async () => {
        if (!user) return
        const [data, methods] = await Promise.all([
            userService.getProfile(user.id),
            userService.getAuthMethods()
        ])
        if (data) setProfile(data)
        if (methods) setAuthMethods(methods)
        setLoading(false)
    }

    const checkNotificationStatus = async () => {
        try {
            const optedIn = await OneSignal.User.PushSubscription.optedIn
            setIsSubscribed(optedIn === true)
        } catch (error) {
            console.error('Error checking notification status:', error)
            setIsSubscribed(false)
        }
    }

    useEffect(() => {
        checkNotificationStatus()
    }, [])

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!user) return

        setSaving(true)
        try {
            const prevCurrency = ctxProfile?.currency
            await userService.updateProfile(user.id, profile)

            await Promise.all([
                refreshProfile(profile),
                refreshUser()
            ])

            // Sincronización instantánea de caché para toda la aplicación
            queryClient.invalidateQueries({ queryKey: ['account-profiles'] })
            queryClient.invalidateQueries({ queryKey: ['account-family-ids'] })
            queryClient.invalidateQueries({ queryKey: ['account-members'] })
            queryClient.invalidateQueries({ queryKey: ['profile'] })
            queryClient.invalidateQueries({ queryKey: ['transactions'] })

            if (profile.currency && profile.currency !== prevCurrency) {
                queryClient.invalidateQueries()
                toast.success('Moneda actualizada. Los reportes se recalcularán.')
            } else {
                toast.success('Perfil actualizado correctamente')
            }
            const updated = await userService.getProfile(user.id)
            if (updated) setProfile(updated)
        } catch (error: unknown) {
            console.error(error)
            toast.error((error as Error).message || 'Error al guardar el perfil')
        } finally {
            setSaving(false)
        }
    }

    const handlePasswordReset = async () => {
        if (!user?.email) return

        const confirm = window.confirm('¿Quieres recibir un enlace para cambiar tu contraseña en tu correo?')
        if (!confirm) return

        toast.promise(
            supabase.auth.resetPasswordForEmail(user.email, {
                redirectTo: `${window.location.origin}/update-password`,
            }),
            {
                loading: 'Enviando enlace...',
                success: 'Enlace enviado a tu correo',
                error: 'Error al enviar enlace'
            }
        )
    }

    const copyUserEmail = () => {
        if (user?.email) {
            navigator.clipboard.writeText(user.email)
            toast.success('¡Correo copiado al portapapeles!')
        }
    }

    if (loading) return <SkeletonProfile />

    return (
        <div className="relative min-h-screen pb-24 text-slate-100">
            {/* Ambient Background Glows */}
            <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
                <div className="absolute -top-40 right-0 w-[600px] h-[600px] bg-emerald-500/10 rounded-full blur-[140px]" />
                <div className="absolute top-1/3 left-0 w-[600px] h-[600px] bg-indigo-500/10 rounded-full blur-[140px]" />
                <div className="absolute -bottom-20 right-1/4 w-[500px] h-[500px] bg-purple-500/10 rounded-full blur-[140px]" />
            </div>

            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-8">
                
                {/* ── 1. TOP HERO PROFILE BANNER ── */}
                <div className="relative rounded-[2.5rem] p-6 sm:p-8 lg:p-10 overflow-hidden border border-white/10 bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-slate-950/95 shadow-2xl backdrop-blur-xl space-y-6">
                    {/* Decorative Background Mesh */}
                    <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-emerald-500/20 via-indigo-500/10 to-transparent rounded-full blur-3xl pointer-events-none" />
                    <div className="absolute -bottom-10 -left-10 w-80 h-80 bg-gradient-to-tr from-purple-500/15 via-blue-500/10 to-transparent rounded-full blur-2xl pointer-events-none" />

                    {/* Top Section: Avatar & Identity */}
                    <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6 text-center sm:text-left">
                        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                            <div className="relative group shrink-0">
                                {isJointAccountActive ? (
                                    <div className="flex -space-x-7 items-center justify-center">
                                        <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl p-1 bg-slate-800/90 border-2 border-emerald-500/40 shadow-xl z-20 rotate-[-3deg]">
                                            <AvatarInitials name={profile.full_name} email={user?.email} avatarUrl={profile.avatar_url} size="lg" className="w-full h-full rounded-2xl" />
                                        </div>
                                        <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl p-1 bg-slate-800/90 border-2 border-purple-500/40 shadow-xl z-10 rotate-[3deg]">
                                            {teamProfiles && teamProfiles.length >= 2 ? (
                                                <AvatarInitials
                                                    name={teamProfiles.find(p => p.id !== user?.id)?.full_name}
                                                    email={teamProfiles.find(p => p.id !== user?.id)?.email}
                                                    avatarUrl={teamProfiles.find(p => p.id !== user?.id)?.avatar_url}
                                                    size="lg" className="w-full h-full rounded-2xl"
                                                />
                                            ) : (
                                                <div className="w-full h-full bg-slate-800 animate-pulse rounded-2xl flex items-center justify-center">
                                                    <Users size={28} className="text-slate-400" />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl p-1 bg-gradient-to-tr from-emerald-500 to-indigo-600 shadow-2xl shadow-emerald-500/20 flex items-center justify-center">
                                        <AvatarInitials name={profile.full_name} email={user?.email} avatarUrl={profile.avatar_url} size="lg" className="w-full h-full rounded-2xl text-3xl font-black" />
                                        {isPremium && (
                                            <div className="absolute -top-2 -right-2 bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 p-1.5 rounded-xl shadow-lg border border-amber-300/40" title="ControlaTodo Pro">
                                                <Crown size={18} className="fill-current" />
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2">
                                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                                    <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white">
                                        {profile.full_name || 'Mi Perfil ControlaT'}
                                    </h1>
                                    {isControlaTodo ? (
                                        <span className="px-3 py-1 bg-gradient-to-r from-purple-500/20 to-indigo-500/20 border border-purple-500/40 text-purple-300 text-xs font-black uppercase tracking-wider rounded-full flex items-center gap-1.5 shadow-sm">
                                            <Crown size={13} className="text-purple-400" /> ControlaTodo 💎
                                        </span>
                                    ) : isPro ? (
                                        <span className="px-3 py-1 bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/40 text-amber-300 text-xs font-black uppercase tracking-wider rounded-full flex items-center gap-1.5 shadow-sm">
                                            <Crown size={13} className="text-amber-400" /> Pro ⚡
                                        </span>
                                    ) : (
                                        <span className="px-3 py-1 bg-slate-800/80 border border-slate-700/60 text-slate-400 text-xs font-bold uppercase tracking-wider rounded-full flex items-center gap-1.5 shadow-sm">
                                            Básico ⚪
                                        </span>
                                    )}
                                </div>

                                <p className="text-sm text-slate-400 flex items-center justify-center sm:justify-start gap-2">
                                    <span>{user?.email}</span>
                                    <button 
                                        type="button" 
                                        onClick={copyUserEmail} 
                                        className="text-slate-500 hover:text-slate-300 transition-colors p-1"
                                        title="Copiar correo electrónico"
                                    >
                                        <Copy size={13} />
                                    </button>
                                </p>

                                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                                    <span className="px-3 py-1 bg-slate-800/80 border border-slate-700/60 rounded-xl text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                                        <User size={13} className="text-emerald-400" />
                                        {profile.occupation || 'Explorador Financiero'}
                                    </span>
                                    {isJointAccountActive && (
                                        <Link 
                                            to="/joint-account" 
                                            className="px-3 py-1 bg-indigo-950/60 border border-indigo-700/50 hover:border-indigo-500 text-indigo-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all group"
                                        >
                                            <Users size={13} className="text-indigo-400" />
                                            <span>Pareja: {partnerName}</span>
                                            <ArrowUpRight size={12} className="opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                                        </Link>
                                    )}
                                    <span className="px-3 py-1 bg-slate-800/80 border border-slate-700/60 rounded-xl text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                                        <Clock size={13} className="text-blue-400" />
                                        Miembro desde {profile.created_at ? format(new Date(profile.created_at), 'MMM yyyy', { locale: es }) : '2026'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Right Quick Action: View Plans */}
                        {canShowUpgradeUI && (
                            <Link 
                                to={hidePremiumLockUi ? 'https://controla-t.vercel.app/premium' : '/premium'}
                                className="hidden lg:flex items-center gap-2 px-5 py-2.5 bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-2xl text-xs font-bold transition-all shadow-sm shrink-0"
                            >
                                <Crown size={14} className="text-amber-400" />
                                <span>Ver Planes y Beneficios</span>
                                <ArrowUpRight size={13} />
                            </Link>
                        )}
                    </div>

                    {/* Bottom Section: 3 Full-Width High-Contrast Metric Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-white/10 w-full relative z-10">
                        {/* 1. Plan Activo */}
                        <div className="p-4 sm:p-5 rounded-2xl bg-slate-800/70 border border-slate-700/60 backdrop-blur-md flex flex-col justify-between gap-2 shadow-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Plan Activo</span>
                                <Crown size={14} className="text-amber-400" />
                            </div>
                            <div>
                                <span className="text-lg font-black text-amber-400 block">{badgeText}</span>
                                <span className="text-xs text-slate-400 block mt-0.5">
                                    {premiumDaysRemaining !== null
                                        ? (premiumDaysRemaining < 0 ? 'Suscripción expirada' : `${premiumDaysRemaining} días vigentes`)
                                        : 'Acceso estándar gratuito'}
                                </span>
                            </div>
                        </div>

                        {/* 2. Seguridad de Acceso */}
                        <div className="p-4 sm:p-5 rounded-2xl bg-slate-800/70 border border-slate-700/60 backdrop-blur-md flex flex-col justify-between gap-2 shadow-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Seguridad</span>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('account')}
                                    className="text-[10px] font-black px-2.5 py-1 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 rounded-lg border border-indigo-500/40 transition-colors"
                                >
                                    Gestionar
                                </button>
                            </div>
                            <div>
                                <span className="text-lg font-black text-indigo-400 block">
                                    {isDualAccess ? 'Doble Acceso 🔑✨' : hasGoogleProvider ? 'Google OAuth 🌐' : 'Contraseña 🔒'}
                                </span>
                                <span className="text-xs text-slate-400 block mt-0.5">
                                    {isDualAccess ? 'Google + Clave activa' : hasGoogleProvider ? 'Acceso vía cuenta Google' : 'Ingreso con correo y clave'}
                                </span>
                            </div>
                        </div>

                        {/* 3. Espacio Compartido / Pareja */}
                        <div className="p-4 sm:p-5 rounded-2xl bg-slate-800/70 border border-slate-700/60 backdrop-blur-md flex flex-col justify-between gap-2 shadow-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Espacio de Pareja</span>
                                <Link
                                    to="/joint-account"
                                    className="text-[10px] font-black px-2.5 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 rounded-lg border border-emerald-500/40 transition-colors flex items-center gap-1"
                                >
                                    <span>{isJointAccountActive ? 'Ver Alianza' : 'Vincular'}</span>
                                    <ArrowUpRight size={10} />
                                </Link>
                            </div>
                            <div>
                                <span className="text-lg font-black text-emerald-400 block truncate">
                                    {isJointAccountActive ? (partnerName || 'Pareja Vinculada') : 'Cuenta Individual'}
                                </span>
                                <span className="text-xs text-slate-400 block mt-0.5">
                                    {isJointAccountActive ? 'Finanzas de pareja activas 👥' : 'Solo tus finanzas personales'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── 2. MAIN NAVIGATION TABS ── */}
                <div className="flex justify-center">
                    <div className="grid grid-cols-3 p-1.5 bg-slate-900/90 border border-white/10 rounded-2xl shadow-xl max-w-2xl w-full backdrop-blur-md gap-1">
                        {([
                            { id: 'profile',     label: 'Mi Perfil',      icon: User,     desc: 'Identidad y ocupación' },
                            { id: 'preferences', label: 'Preferencias',   icon: Settings, desc: 'Moneda, modo y alertas' },
                            { id: 'account',     label: 'Seguridad',      icon: Shield,   desc: 'Claves y sesión' },
                        ] as const).map((tab) => {
                            const isTabActive = activeTab === tab.id
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setActiveTab(tab.id)}
                                    className={cn(
                                        "flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl text-sm font-bold transition-all duration-200",
                                        isTabActive
                                            ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-slate-950 font-black shadow-lg shadow-emerald-500/20 scale-[1.02]"
                                            : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                                    )}
                                >
                                    <tab.icon className={cn(
                                        "w-4 h-4 shrink-0 transition-colors",
                                        isTabActive ? "text-slate-950 stroke-[2.5]" : "text-slate-400"
                                    )} />
                                    <span>{tab.label}</span>
                                </button>
                            )
                        })}
                    </div>
                </div>

                {/* ── 3. TAB PANELS CONTENT ── */}
                <form onSubmit={handleSave} className="space-y-8">
                    <AnimatePresence mode="wait">

                        {/* ══════════════════════════════════════════════
                            TAB 1: MI PERFIL & IDENTIDAD
                        ══════════════════════════════════════════════ */}
                        {activeTab === 'profile' && (
                            <motion.div 
                                key="profile" 
                                initial={{ opacity: 0, y: 12 }} 
                                animate={{ opacity: 1, y: 0 }} 
                                exit={{ opacity: 0, y: -12 }} 
                                transition={{ duration: 0.2 }} 
                                className="grid grid-cols-1 lg:grid-cols-12 gap-6"
                            >
                                {/* Personal Info Card (8 cols) */}
                                <div className="lg:col-span-8 p-6 sm:p-8 rounded-3xl bg-slate-900/80 border border-white/10 shadow-xl space-y-6 backdrop-blur-md">
                                    <div className="flex items-center gap-3.5 pb-4 border-b border-slate-800">
                                        <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-2xl border border-emerald-500/20">
                                            <User size={22} />
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-black text-white">Información Personal</h3>
                                            <p className="text-xs text-slate-400">Datos visibles para ti y en los reportes financieros.</p>
                                        </div>
                                    </div>

                                    <div className="space-y-5">
                                        <div>
                                            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                                                Correo Electrónico (Principal)
                                            </label>
                                            <div className="relative">
                                                <input
                                                    className="w-full px-5 py-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 text-slate-400 font-medium cursor-not-allowed select-all text-sm"
                                                    value={user?.email || ''}
                                                    readOnly
                                                />
                                                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/40 px-3 py-1 rounded-full flex items-center gap-1.5">
                                                    <CheckCircle size={13} /> Verificado
                                                </span>
                                            </div>
                                            <p className="text-[11px] text-slate-500 mt-1.5 ml-1">
                                                Tu correo es tu identificador único en ControlaT.
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                            <div>
                                                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                                                    Nombre Completo
                                                </label>
                                                <input
                                                    className="w-full px-5 py-3.5 rounded-2xl bg-slate-800/70 border border-slate-700/80 focus:border-emerald-500 focus:bg-slate-800 text-white font-semibold text-sm transition-all placeholder-slate-500 outline-none"
                                                    placeholder="Ej. Andrés García"
                                                    value={profile.full_name || ''}
                                                    onChange={e => setProfile({ ...profile, full_name: e.target.value })}
                                                />
                                            </div>

                                            <div>
                                                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                                                    Ocupación o Especialidad
                                                </label>
                                                <input
                                                    className="w-full px-5 py-3.5 rounded-2xl bg-slate-800/70 border border-slate-700/80 focus:border-purple-500 focus:bg-slate-800 text-white font-semibold text-sm transition-all placeholder-slate-500 outline-none"
                                                    placeholder="Ej. Diseñador, Ingeniero, Emprendedor"
                                                    value={profile.occupation || ''}
                                                    onChange={e => setProfile({ ...profile, occupation: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Achievements & Gamification (4 cols) */}
                                <div className="lg:col-span-4 space-y-6">
                                    {/* Achievements & Level Shortcut */}
                                    <div className="p-6 rounded-3xl bg-slate-900/80 border border-white/10 shadow-xl space-y-3 backdrop-blur-md">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <Award size={18} className="text-amber-400" />
                                                <h4 className="text-sm font-bold text-white">Nivel & Medallas</h4>
                                            </div>
                                            <Link 
                                                to="/achievements" 
                                                className="text-xs font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1"
                                            >
                                                Ver Todos <ArrowUpRight size={12} />
                                            </Link>
                                        </div>
                                        <p className="text-xs text-slate-400 leading-relaxed">
                                            Desbloquea logros por registrar tus finanzas a diario y mantener tus presupuestos bajo control.
                                        </p>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* ══════════════════════════════════════════════
                            TAB 2: PREFERENCIAS & AUTOMATIZACIÓN
                        ══════════════════════════════════════════════ */}
                        {activeTab === 'preferences' && (
                            <motion.div 
                                key="preferences" 
                                initial={{ opacity: 0, y: 12 }} 
                                animate={{ opacity: 1, y: 0 }} 
                                exit={{ opacity: 0, y: -12 }} 
                                transition={{ duration: 0.2 }} 
                                className="space-y-6"
                            >
                                {/* Modo de Experiencia (Grande) */}
                                <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/80 border border-white/10 shadow-xl space-y-5 backdrop-blur-md">
                                    <div className="flex items-center gap-3.5 pb-3 border-b border-slate-800">
                                        <div className="p-3 bg-purple-500/10 text-purple-400 rounded-2xl border border-purple-500/20">
                                            <Sparkles size={22} />
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-black text-white">Modo de Experiencia</h3>
                                            <p className="text-xs text-slate-400">Personaliza qué tan avanzada o ágil es tu navegación en ControlaT.</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div
                                            onClick={() => toggleExpertMode(false)}
                                            className={cn(
                                                "p-5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-4",
                                                !isExpertMode
                                                    ? "border-emerald-500 bg-emerald-950/30 ring-2 ring-emerald-500/20 shadow-lg shadow-emerald-500/10"
                                                    : "border-slate-800 bg-slate-950/40 hover:border-slate-700"
                                            )}
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2.5">
                                                    <span className="text-2xl">🟢</span>
                                                    <div>
                                                        <h4 className="font-bold text-white text-sm">Modo Práctico</h4>
                                                        <span className="text-[11px] text-slate-400">Simple, rápido y directo</span>
                                                    </div>
                                                </div>
                                                {!isExpertMode && (
                                                    <span className="text-[10px] font-black uppercase bg-emerald-500 text-slate-950 px-2.5 py-0.5 rounded-full">
                                                        Activo
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-300 leading-relaxed">
                                                Ideal para registrar compras del día a día, revisar saldos bancarios y ver presupuestos sin complejidad adicional.
                                            </p>
                                        </div>

                                        <div
                                            onClick={() => toggleExpertMode(true)}
                                            className={cn(
                                                "p-5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-4",
                                                isExpertMode
                                                    ? "border-purple-500 bg-purple-950/30 ring-2 ring-purple-500/20 shadow-lg shadow-purple-500/10"
                                                    : "border-slate-800 bg-slate-950/40 hover:border-slate-700"
                                            )}
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2.5">
                                                    <span className="text-2xl">⚡</span>
                                                    <div>
                                                        <h4 className="font-bold text-white text-sm">Modo Experto</h4>
                                                        <span className="text-[11px] text-slate-400">Auditoría 360° Completa</span>
                                                    </div>
                                                </div>
                                                {isExpertMode && (
                                                    <span className="text-[10px] font-black uppercase bg-purple-500 text-slate-950 px-2.5 py-0.5 rounded-full">
                                                        Activo
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-300 leading-relaxed">
                                                Desbloquea los 16 módulos completos: Deudas, Impuestos y Comprobantes, Suscripciones, Metas, Eventos y Proyecciones avanzadas.
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Moneda Principal & Meta de Ahorro Mensual */}
                                <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/80 border border-white/10 shadow-xl space-y-6 backdrop-blur-md">
                                    <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
                                        <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
                                            <CreditCard size={20} />
                                        </div>
                                        <div>
                                            <h4 className="text-base font-bold text-white">Moneda Principal & Meta de Ahorro</h4>
                                            <p className="text-xs text-slate-400">Configuración financiera base de tu cuenta</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div>
                                            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                                                Moneda Principal
                                            </label>
                                            <div className="relative">
                                                <select
                                                    className={cn(
                                                        "w-full px-4 py-3.5 pr-10 rounded-2xl border transition-all font-bold appearance-none text-sm outline-none",
                                                        hasFinancialData 
                                                            ? "bg-slate-900/90 border-slate-800 text-slate-400 cursor-not-allowed" 
                                                            : "bg-slate-800 border-slate-700 hover:border-slate-600 focus:border-emerald-500 text-white cursor-pointer shadow-inner"
                                                    )}
                                                    value={profile.currency || user?.user_metadata?.currency || 'PEN'}
                                                    disabled={hasFinancialData}
                                                    onChange={e => setProfile({ ...profile, currency: e.target.value as CurrencyCode })}
                                                >
                                                    {currencies.map(c => (
                                                        <option key={c.code} value={c.code} className="bg-slate-900 text-white font-medium py-2">
                                                            {c.flag} {c.label} ({c.code} - {c.symbol})
                                                        </option>
                                                    ))}
                                                </select>
                                                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                                    <ChevronDown size={16} />
                                                </div>
                                            </div>
                                            <p className="text-[11px] text-slate-400 mt-2 font-medium">
                                                {hasFinancialData 
                                                    ? 'Fijada porque ya tienes movimientos registrados.' 
                                                    : 'Puedes cambiarla antes de registrar transacciones.'}
                                            </p>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                                                Meta de Ahorro Mensual
                                            </label>
                                            <div className="relative">
                                                <input
                                                    type="number"
                                                    placeholder="Ej: 1500.00"
                                                    className="w-full px-4 py-3.5 pl-11 rounded-2xl bg-slate-800/80 border border-slate-700 focus:border-amber-500 text-white font-semibold text-sm outline-none"
                                                    value={profile.savings_goal != null && profile.savings_goal > 0 ? roundToCent(profile.savings_goal) : ''}
                                                    onChange={e => setProfile({ ...profile, savings_goal: parseFloat(e.target.value) || 0 })}
                                                />
                                                <Target size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                                            </div>
                                            <p className="text-[11px] text-slate-400 mt-2">
                                                Esta meta calcula tu barra de progreso de ahorro mensual en el Dashboard y Reportes.
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Integraciones & Alertas Web (2 Columnas Simétricas) */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                    {/* Columna 1: Asistente de WhatsApp IA (Exclusivo ControlaTodo) */}
                                    <WhatsAppLinkCard isPremium={hasWhatsAppRegister} userName={profile.full_name || user?.email} />

                                    {/* Columna 2: Recordatorios y Alertas Web */}
                                    <div className="p-6 rounded-3xl bg-slate-900/80 border border-white/10 shadow-xl space-y-5 backdrop-blur-md flex flex-col justify-between">
                                        <div className="space-y-3">
                                            <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
                                                <div className="p-2.5 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20">
                                                    <Bell size={20} />
                                                </div>
                                                <div>
                                                    <h4 className="text-sm font-bold text-white">Alertas & Recordatorios Web</h4>
                                                    <p className="text-xs text-slate-400">Notificaciones en tu navegador</p>
                                                </div>
                                            </div>
                                            <p className="text-xs text-slate-300 leading-relaxed">
                                                Recibe avisos en tu computadora cuando tus presupuestos estén por superarse o tus deudas y suscripciones estén próximas a vencer.
                                            </p>
                                        </div>

                                        <div className="pt-2">
                                            {isSubscribed ? (
                                                <div className="p-3.5 rounded-2xl bg-emerald-950/40 border border-emerald-800/50 flex items-center justify-between">
                                                    <span className="text-xs font-bold text-emerald-300 flex items-center gap-2">
                                                        <CheckCircle size={15} className="text-emerald-400" /> Alertas Activas en este Navegador
                                                    </span>
                                                </div>
                                            ) : (
                                                <button 
                                                    type="button" 
                                                    onClick={() => {
                                                        if (user?.id) OneSignal.login(user.id).catch(() => { })
                                                        if (isIOS()) OneSignal.Notifications.requestPermission()
                                                        else OneSignal.Slidedown.promptPush()
                                                        setTimeout(checkNotificationStatus, 2000)
                                                    }} 
                                                    className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2"
                                                >
                                                    <Bell size={14} className="stroke-[2.5]" />
                                                    <span>Activar Notificaciones Web</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Sincronización en Vivo con Google Sheets & Excel (Plan Pro & ControlaTodo) */}
                                <SheetSyncCard userName={profile.full_name || user?.email} />
                            </motion.div>
                        )}

                        {/* ══════════════════════════════════════════════
                            TAB 3: SEGURIDAD & PLAN
                        ══════════════════════════════════════════════ */}
                        {activeTab === 'account' && (
                            <motion.div 
                                key="account" 
                                initial={{ opacity: 0, y: 12 }} 
                                animate={{ opacity: 1, y: 0 }} 
                                exit={{ opacity: 0, y: -12 }} 
                                transition={{ duration: 0.2 }} 
                                className="space-y-6"
                            >
                                {/* Plan & Suscripción VIP Card */}
                                <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-amber-500/10 via-slate-900/90 to-slate-950 border border-amber-500/30 shadow-2xl backdrop-blur-md">
                                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                                        <div className="flex items-center gap-4">
                                            <div className="p-3.5 bg-gradient-to-tr from-amber-500 to-orange-500 text-slate-950 rounded-2xl shadow-lg shadow-amber-500/20">
                                                <Crown size={26} className="fill-current" />
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h3 className="text-lg font-black text-white">Suscripción {badgeText}</h3>
                                                    <span className="px-2 py-0.5 bg-amber-400/20 text-amber-300 text-[10px] font-black uppercase rounded-full border border-amber-400/30">
                                                        Vigente
                                                    </span>
                                                </div>
                                                <p className="text-xs text-slate-400 mt-0.5">
                                                    Acceso total a cuentas compartidas, asistente WhatsApp IA, escáner de boletas y análisis ilimitado.
                                                </p>
                                            </div>
                                        </div>

                                        {canShowUpgradeUI && (
                                            <Link 
                                                to={hidePremiumLockUi ? 'https://controla-t.vercel.app/premium' : '/premium'}
                                                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-amber-500/20 transition-all flex items-center gap-1.5 shrink-0"
                                            >
                                                <span>Ver Todos los Planes</span>
                                                <ArrowUpRight size={14} />
                                            </Link>
                                        )}
                                    </div>
                                </div>

                                {/* Credenciales de Acceso */}
                                <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/80 border border-white/10 shadow-xl space-y-5 backdrop-blur-md">
                                    <div className="flex items-center gap-3.5 pb-3 border-b border-slate-800">
                                        <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-2xl border border-indigo-500/20">
                                            <Lock size={22} />
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-black text-white">Credenciales & Acceso Seguro</h3>
                                            <p className="text-xs text-slate-400">Gestiona la forma en que accedes a tu cuenta ControlaT.</p>
                                        </div>
                                    </div>

                                    {isDualAccess ? (
                                        <div className="p-6 rounded-2xl bg-emerald-950/30 border border-emerald-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                                            <div className="flex items-start gap-3.5">
                                                <div className="p-2.5 bg-emerald-600 text-white rounded-xl shadow-md">
                                                    <Key size={20} />
                                                </div>
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <h4 className="font-bold text-sm text-white">Doble Acceso Activo 🔑✨</h4>
                                                        <span className="text-[10px] font-black uppercase bg-emerald-900/80 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-700/50">Google + Contraseña</span>
                                                    </div>
                                                    <p className="text-xs text-slate-300 leading-relaxed max-w-xl">
                                                        Tu cuenta tiene habilitados ambos métodos de autenticación: puedes entrar con el botón de Google o directamente con tu correo y contraseña.
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => setShowSetPasswordModal(true)}
                                                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs rounded-xl transition-all"
                                                >
                                                    Actualizar Clave
                                                </button>
                                                <button 
                                                    type="button" 
                                                    onClick={handlePasswordReset} 
                                                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/25 transition-all"
                                                >
                                                    Recuperar por Correo
                                                </button>
                                            </div>
                                        </div>
                                    ) : hasGoogleProvider ? (
                                        <div className="p-6 rounded-2xl bg-indigo-950/30 border border-indigo-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                                            <div className="flex items-start gap-3.5">
                                                <div className="p-2.5 bg-indigo-600 text-white rounded-xl shadow-md">
                                                    <Key size={20} />
                                                </div>
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <h4 className="font-bold text-sm text-white">Doble Oportunidad de Acceso 🔑</h4>
                                                        <span className="text-[10px] font-black uppercase bg-indigo-900/80 text-indigo-300 px-2 py-0.5 rounded-full border border-indigo-700/50">Solo Google OAuth</span>
                                                    </div>
                                                    <p className="text-xs text-slate-300 leading-relaxed max-w-xl">
                                                        Te registraste directamente con Google. Puedes crear una contraseña de respaldo para ingresar también con correo y clave desde cualquier equipo.
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setShowSetPasswordModal(true)}
                                                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/25 transition-all shrink-0"
                                            >
                                                Crear Contraseña
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="p-6 rounded-2xl bg-slate-800/60 border border-slate-700 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                                            <div className="flex items-start gap-3.5">
                                                <div className="p-2.5 bg-slate-700 text-slate-300 rounded-xl">
                                                    <Key size={20} />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <h4 className="font-bold text-sm text-white">Acceso con Contraseña 🔒</h4>
                                                        <span className="text-[10px] font-black uppercase bg-slate-700 text-slate-300 px-2 py-0.5 rounded-full">Email + Clave</span>
                                                    </div>
                                                    <p className="text-xs text-slate-400">Ingresas con tu correo y contraseña. Puedes actualizar tu clave o iniciar sesión con Google con este correo para activar el Doble Acceso.</p>
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => setShowSetPasswordModal(true)}
                                                    className="px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs rounded-xl transition-all"
                                                >
                                                    Cambiar Clave
                                                </button>
                                                <button 
                                                    type="button" 
                                                    onClick={handlePasswordReset} 
                                                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-md transition-all"
                                                >
                                                    Solicitar Enlace
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Soporte Concierge & Limpieza de Sesión */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {/* Soporte WhatsApp */}
                                    <div className="p-6 rounded-3xl bg-slate-900/80 border border-white/10 shadow-xl space-y-4 backdrop-blur-md flex flex-col justify-between">
                                        <div className="space-y-2">
                                            <div className="flex items-center gap-2.5 text-emerald-400">
                                                <span className="text-xl">💬</span>
                                                <h4 className="text-sm font-bold text-white">Soporte Humano Directo</h4>
                                            </div>
                                            <p className="text-xs text-slate-400 leading-relaxed">
                                                ¿Tienes dudas o necesitas asistencia personalizada? Escríbenos por WhatsApp y te responderemos en minutos.
                                            </p>
                                        </div>
                                        <button 
                                            type="button" 
                                            onClick={() => window.open(`https://wa.me/51977908954?text=${encodeURIComponent('Hola ControlaT 👋\n\n*Problema / Consulta:*\n\n*Dispositivo:* Web\n*Navegador:* ')}`, '_blank')} 
                                            className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2"
                                        >
                                            <span>Abrir WhatsApp de Soporte</span>
                                            <ArrowUpRight size={14} />
                                        </button>
                                    </div>

                                    {/* Centro de Ayuda & Tutoriales */}
                                    <div className="p-6 rounded-3xl bg-slate-900/80 border border-white/10 shadow-xl space-y-4 backdrop-blur-md flex flex-col justify-between">
                                        <div className="space-y-2">
                                            <div className="flex items-center gap-2.5 text-blue-400">
                                                <BookOpen size={20} />
                                                <h4 className="text-sm font-bold text-white">Centro de Ayuda & Tutoriales</h4>
                                            </div>
                                            <p className="text-xs text-slate-400 leading-relaxed">
                                                Aprende a dominar presupuestos, cuentas compartidas, comprobantes y todas las herramientas de ControlaT.
                                            </p>
                                        </div>
                                        <Link 
                                            to="/help" 
                                            className="w-full py-2.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/40 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2"
                                        >
                                            <span>Explorar Guías y Tutoriales</span>
                                            <ArrowUpRight size={14} />
                                        </Link>
                                    </div>
                                </div>

                                {/* Danger Zone: Delete Account */}
                                <div className="p-6 rounded-3xl bg-rose-950/20 border border-rose-900/50 shadow-xl space-y-3">
                                    <div className="flex items-center gap-2.5 text-rose-400">
                                        <AlertTriangle size={18} />
                                        <h4 className="text-sm font-bold">Zona de Peligro: Eliminar Cuenta</h4>
                                    </div>
                                    <p className="text-xs text-slate-400 leading-relaxed">
                                        Esta acción borrará de manera definitiva tus transacciones, cuentas bancarias, presupuestos y todo tu historial. No se puede deshacer.
                                    </p>
                                    <div className="pt-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (window.confirm('¿ESTÁS SEGURO? Esta acción borrará permanentemente todos tus datos y no se puede deshacer.')) {
                                                    const confirm2 = window.prompt('Para confirmar, escribe "ELIMINAR" en mayúsculas:')
                                                    if (confirm2 === 'ELIMINAR') {
                                                        toast.promise(
                                                            userService.deleteAccount().then(() => { window.location.href = '/' }),
                                                            { loading: 'Eliminando cuenta...', success: 'Cuenta eliminada', error: 'Error al eliminar cuenta' }
                                                        )
                                                    }
                                                }
                                            }}
                                            className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-rose-600/25 transition-all"
                                        >
                                            Eliminar Mi Cuenta Definitivamente
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                    </AnimatePresence>

                    {/* ── SAVE CHANGES FLOATING / BOTTOM BAR ── */}
                    {activeTab !== 'account' && (
                        <div className="pt-4 flex items-center justify-end">
                            <Button
                                type="submit"
                                isLoading={saving}
                                className="h-14 px-10 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-base shadow-xl shadow-emerald-500/25 hover:shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 border-0"
                            >
                                <Save size={20} className="mr-2 stroke-[2.5]" />
                                Guardar Cambios
                            </Button>
                        </div>
                    )}
                </form>

                {/* Modal para Crear / Actualizar Contraseña */}
                <Modal
                    isOpen={showSetPasswordModal}
                    onClose={handleClosePasswordModal}
                    title={hasPassword ? 'Actualizar Contraseña 🔒' : 'Crear Contraseña de Acceso 🔑'}
                >
                    <form onSubmit={handleSetDirectPassword} className="space-y-4 pt-2">
                        {hasPassword ? (
                            <p className="text-xs text-slate-300 leading-relaxed">
                                Por tu seguridad, confirma tu contraseña actual antes de establecer una nueva para tu cuenta (<strong className="text-white">{user?.email}</strong>).
                            </p>
                        ) : (
                            <div className="p-3.5 rounded-xl bg-indigo-950/40 border border-indigo-800/50 space-y-1">
                                <p className="text-xs font-semibold text-indigo-200">
                                    Configurar Doble Acceso 🔑✨
                                </p>
                                <p className="text-xs text-slate-300 leading-relaxed">
                                    Crea una contraseña para tu cuenta (<strong className="text-white">{user?.email}</strong>). Podrás iniciar sesión tanto con Google como con tu correo y esta contraseña.
                                </p>
                            </div>
                        )}

                        {hasPassword && (
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold uppercase text-slate-400">Contraseña Actual</label>
                                <div className="relative">
                                    <input
                                        type={showCurrentPass ? 'text' : 'password'}
                                        required
                                        value={currentPasswordInput}
                                        onChange={e => setCurrentPasswordInput(e.target.value)}
                                        placeholder="Ingresa tu clave actual"
                                        className="w-full px-4 py-3 pr-11 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm placeholder:text-slate-500"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowCurrentPass(!showCurrentPass)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                                    >
                                        {showCurrentPass ? <EyeOff size={18} /> : <Eye size={18} />}
                                    </button>
                                </div>
                                <div className="pt-1 flex justify-end">
                                    <button
                                        type="button"
                                        onClick={() => {
                                             handleClosePasswordModal()
                                             handlePasswordReset()
                                        }}
                                        className="text-xs text-emerald-400 hover:text-emerald-300 underline font-medium"
                                    >
                                        ¿Olvidaste tu contraseña actual?
                                    </button>
                                </div>
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <label className="text-xs font-bold uppercase text-slate-400">
                                {hasPassword ? 'Nueva Contraseña' : 'Crea tu Contraseña'}
                            </label>
                            <div className="relative">
                                <input
                                    type={showNewPass ? 'text' : 'password'}
                                    required
                                    minLength={6}
                                    value={newPasswordInput}
                                    onChange={e => setNewPasswordInput(e.target.value)}
                                    placeholder="Mínimo 6 caracteres"
                                    className="w-full px-4 py-3 pr-11 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm placeholder:text-slate-500"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowNewPass(!showNewPass)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                                >
                                    {showNewPass ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-bold uppercase text-slate-400">Confirmar Nueva Contraseña</label>
                            <div className="relative">
                                <input
                                    type={showConfirmPass ? 'text' : 'password'}
                                    required
                                    minLength={6}
                                    value={confirmPasswordInput}
                                    onChange={e => setConfirmPasswordInput(e.target.value)}
                                    placeholder="Repite la nueva contraseña"
                                    className="w-full px-4 py-3 pr-11 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm placeholder:text-slate-500"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowConfirmPass(!showConfirmPass)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                                >
                                    {showConfirmPass ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                            <button
                                type="button"
                                onClick={handleClosePasswordModal}
                                className="px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 font-bold text-xs hover:bg-slate-800 transition-colors"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={settingPassword}
                                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-2 disabled:opacity-50"
                            >
                                <Lock size={14} />
                                {settingPassword ? 'Guardando...' : hasPassword ? 'Actualizar Contraseña' : 'Crear Contraseña'}
                            </button>
                        </div>
                    </form>
                </Modal>

            </div>
        </div>
    )
}
