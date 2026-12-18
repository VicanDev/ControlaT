// =====================================================
// Joint Account Settings Page
// Gestión de miembros de Cuentas Compartidas / Pareja
// =====================================================

import { useState, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { MembersList, InviteMemberModal, InvitationsPanel, SentInvitations } from '../components/jointAccount'
import { useProfile } from '../context/ProfileContext'
import { usePlan } from '../hooks/usePlan'
import { useMyMemberships, useAccountMembers, useMyInvitations } from '../hooks/useJointAccount'
import { ROLE_LABELS } from '../types/jointAccount'
import { UserPlus, Users, Crown, Sparkles, Shield, Activity, Mail, HelpCircle, Lock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { InfoBadge } from '../components/ui/InfoBadge'
import { isIOS } from '../utils/device'
import { ScreenHeader } from '../ui-next/components/ScreenHeader'
import { usePlatform } from '../context/PlatformContext'

type JointAccountVariant = 'default' | 'next'

export default function JointAccountSettings({ variant = 'default' }: { variant?: JointAccountVariant }) {
    const isNext = variant === 'next'
    const queryClient = useQueryClient()
    const { profile } = useProfile()
    const { hasJointAccount } = usePlan()
    const { data: myMemberships } = useMyMemberships(profile?.id)
    const [showInviteModal, setShowInviteModal] = useState(false)
    const { hidePremiumLockUi } = usePlatform()

    // Determine if user is owner or member, and get the correct owner ID
    const isOwner = !myMemberships || myMemberships.length === 0
    const accountOwnerId = isOwner ? profile?.id : myMemberships?.[0]?.account_owner_id
    const myMembershipData = myMemberships?.[0] // First membership if exists

    // Fetch data using the correct owner ID
    const { data: members } = useAccountMembers(accountOwnerId)
    const { data: sentInvitations } = useMyInvitations()

    const activeMember = members?.find((m: any) => m.status === 'active') || members?.[0]
    const pendingSentInvites = sentInvitations?.filter((inv: any) => inv.status === 'pending') || []
    const hasReachedLimit = Boolean(activeMember || pendingSentInvites.length > 0)

    const ownerProfile = isOwner
        ? { id: profile?.id, full_name: profile?.full_name, email: profile?.email }
        : {
            id: myMembershipData?.account_owner_id,
            full_name: myMembershipData?.owner_profile?.full_name,
            email: myMembershipData?.owner_profile?.email
        }

    useEffect(() => {
        if (!profile?.id) return
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            queryClient.invalidateQueries({ queryKey: ['my-memberships'] })
            queryClient.invalidateQueries({ queryKey: ['account-members'] })
            queryClient.invalidateQueries({ queryKey: ['my-invitations'] })
            queryClient.invalidateQueries({ queryKey: ['received-invitations'] })
            queryClient.invalidateQueries({ queryKey: ['account-family-ids'] })
            queryClient.invalidateQueries({ queryKey: ['account-profiles'] })
        }
        if (isIOS()) {
            const t = setTimeout(run, 400)
            return () => clearTimeout(t)
        }
        if (typeof requestIdleCallback !== 'undefined') {
            const id = requestIdleCallback(run, { timeout: 2500 })
            return () => cancelIdleCallback(id)
        }
        const t = setTimeout(run, 0)
        return () => clearTimeout(t)
    }, [queryClient, profile?.id])

    useEffect(() => {
        if (!profile?.id || !isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            queryClient.invalidateQueries({ queryKey: ['my-memberships'] })
            queryClient.invalidateQueries({ queryKey: ['account-members'] })
            queryClient.invalidateQueries({ queryKey: ['my-invitations'] })
            queryClient.invalidateQueries({ queryKey: ['received-invitations'] })
            queryClient.invalidateQueries({ queryKey: ['account-family-ids'] })
            queryClient.invalidateQueries({ queryKey: ['account-profiles'] })
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [queryClient, profile?.id])

    const isMemberOfAlliance = Boolean(myMemberships && myMemberships.length > 0)
    const canManageOrView = hasJointAccount || isMemberOfAlliance

    if (!canManageOrView) {
        return (
            <div className="max-w-4xl mx-auto p-6 space-y-6">
                <InvitationsPanel />

                {!hidePremiumLockUi && (
                    <Card className="p-12 text-center bg-gradient-to-br from-slate-900 to-slate-800 border-purple-500/20 shadow-2xl relative overflow-hidden group">
                        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay"></div>
                        <div className="relative z-10">
                            <div className="w-20 h-20 bg-purple-500/10 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-500">
                                <Crown className="text-purple-400 animate-pulse" size={40} />
                            </div>
                            <h2 className="text-3xl font-black text-white mb-4 tracking-tight">
                                Cuentas Compartidas / Pareja 💎
                            </h2>
                            <p className="text-slate-300 mb-8 max-w-lg mx-auto text-sm md:text-base leading-relaxed">
                                Para <strong>crear una alianza e invitar a tu pareja</strong>, se requiere el <strong>Plan ControlaTodo</strong> (cubre a los 2 con 1 sola suscripción).
                                <br /><br />
                                Si tu pareja ya tiene ControlaTodo y te envía una invitación, podrás verla y aceptarla aquí arriba sin ningún costo.
                            </p>
                            <Link to="/pricing">
                                <Button
                                    className="bg-purple-600 hover:bg-purple-700 text-white font-bold px-8 py-3 rounded-xl shadow-lg shadow-purple-500/20 transform hover:-translate-y-1 transition-all"
                                >
                                    Ver Plan ControlaTodo 💎
                                </Button>
                            </Link>
                        </div>
                    </Card>
                )}
            </div>
        )
    }

    const jointInfoBadge = (
        <InfoBadge
            title="Cuentas Compartidas / Pareja"
            description="Administra finanzas conjuntas con total transparencia, manteniendo tus mundos personales privados."
            bulletPoints={[
                "Capacidad: 2 usuarios (Propietario + 1 miembro / pareja).",
                "1 suscripción para ambos: Tu Plan ControlaTodo cubre a los 2 usuarios sin costo extra.",
                "Roles claros: Co-dueño (acceso total), Editor o Visualizador.",
                "Sincronización en tiempo real y privacidad en finanzas personales individuales."
            ]}
            icon={HelpCircle}
            className="mt-1"
        />
    )

    return (
        <div className="max-w-5xl mx-auto space-y-8 pb-20 px-4 md:px-0">
            {showInviteModal && <InviteMemberModal onClose={() => setShowInviteModal(false)} />}

            <InvitationsPanel />

            {/* Radiant Background */}
            <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-[120px] -z-10 pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-purple-500/10 rounded-full blur-[120px] -z-10 pointer-events-none" />

            {isNext ? (
                <>
                    <ScreenHeader
                        title="Cuentas Compartidas / Pareja"
                        subtitle={
                            isOwner
                                ? 'Invita a tu pareja o socio (máx. 2 usuarios). Tu Plan ControlaTodo cubre a ambos sin costo extra.'
                                : 'Cuenta compartida: cubierta por el Plan ControlaTodo de la cuenta titular.'
                        }
                        showBack
                        icon={<Users size={22} strokeWidth={2.25} />}
                        actions={jointInfoBadge}
                    />
                    {isOwner && !hasReachedLimit && (
                        <div className="flex justify-end px-4 md:px-0">
                            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                                <Button
                                    onClick={() => setShowInviteModal(true)}
                                    className="bg-gradient-to-r from-primary-600 to-indigo-600 text-white font-bold px-6 py-3 rounded-2xl shadow-xl shadow-primary-500/20 hover:shadow-2xl transition-all border-0 ring-0"
                                >
                                    <UserPlus size={20} className="mr-2" />
                                    Invitar miembro
                                </Button>
                            </motion.div>
                        </div>
                    )}
                </>
            ) : (
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 px-4 md:px-0">
                    <div className="space-y-2">
                        <h1 className="text-4xl font-black text-zinc-900 dark:text-white flex items-center gap-3 tracking-tight">
                            <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400">
                                Cuentas Compartidas / Pareja
                            </span>
                            <Users className="text-purple-500 hidden md:block" size={32} />
                            {jointInfoBadge}
                        </h1>
                        <p className="text-zinc-500 dark:text-zinc-400 text-lg max-w-xl">
                            {isOwner
                                ? 'Como propietario, invita a tu pareja o socio (máx. 2 usuarios). Tu Plan ControlaTodo cubre a ambos miembros.'
                                : 'Eres parte de una Cuenta Compartida cubierta por el Plan ControlaTodo del titular.'}
                        </p>
                    </div>

                    {isOwner && !hasReachedLimit && (
                        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                            <Button
                                onClick={() => setShowInviteModal(true)}
                                className="bg-gradient-to-r from-blue-600 to-purple-600 text-white font-bold px-6 py-3 rounded-2xl shadow-xl shadow-blue-500/20 hover:shadow-2xl hover:shadow-blue-500/30 transition-all border-0 ring-0"
                            >
                                <UserPlus size={20} className="mr-2" />
                                Invitar Miembro
                            </Button>
                        </motion.div>
                    )}
                </div>
            )}

            {/* Alerta de Límite de 2 Usuarios alcanzado */}
            {isOwner && hasReachedLimit && (
                <div className="p-4 rounded-2xl bg-slate-900/60 dark:bg-slate-900/80 border border-amber-500/30 text-zinc-200 flex items-center gap-3 shadow-lg">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 shrink-0">
                        <Lock size={20} />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-zinc-100">
                            Límite familiar alcanzado (2/2 usuarios)
                        </p>
                        <p className="text-xs text-zinc-400">
                            Has alcanzado el límite máximo de 2 usuarios en tu cuenta compartida. No puedes enviar más invitaciones a menos que liberes un cupo.
                        </p>
                    </div>
                </div>
            )}

            {/* Grid Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 px-4 md:px-0">

                {/* Left Column: Stats */}
                <div className="space-y-6 lg:col-span-1">
                    <Card className="overflow-hidden border-none shadow-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl relative group">
                        <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 via-transparent to-purple-500/5" />

                        <div className="p-6 relative z-10">
                            <h3 className="font-bold text-zinc-900 dark:text-white mb-6 flex items-center gap-2">
                                <Activity size={18} className="text-blue-500" />
                                Resumen
                            </h3>

                            <div className="space-y-4">
                                <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors group/item cursor-default">
                                    <div className="flex justify-between items-start mb-1">
                                        <p className="text-xs font-bold uppercase text-zinc-400 tracking-wider">Miembros</p>
                                        <Users size={16} className="text-zinc-300 group-hover/item:text-blue-500 transition-colors" />
                                    </div>
                                    <p className="text-3xl font-black text-zinc-900 dark:text-white">
                                        {(1 + (members?.length || 0))}<span className="text-lg text-zinc-400 font-medium ml-1">/2</span>
                                    </p>
                                    <p className="text-xs text-blue-500 font-bold mt-1 uppercase tracking-tight">Capacidad del Plan</p>
                                </div>

                                <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition-colors group/item cursor-default">
                                    <div className="flex justify-between items-start mb-1">
                                        <p className="text-xs font-bold uppercase text-zinc-400 tracking-wider">Invitaciones</p>
                                        <Mail size={16} className="text-zinc-300 group-hover/item:text-purple-500 transition-colors" />
                                    </div>
                                    <p className="text-3xl font-black text-zinc-900 dark:text-white">
                                        {isOwner ? pendingSentInvites.length : 0}
                                    </p>
                                    <p className="text-xs text-purple-500 font-medium mt-1">Pendientes</p>
                                </div>

                                <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors group/item cursor-default">
                                    <div className="flex justify-between items-start mb-1">
                                        <p className="text-xs font-bold uppercase text-zinc-400 tracking-wider">Tu Rol</p>
                                        <Shield size={16} className="text-zinc-300 group-hover/item:text-emerald-500 transition-colors" />
                                    </div>
                                    <p className="text-2xl font-black text-zinc-900 dark:text-white">
                                        {isOwner ? 'Propietario' : (myMembershipData?.role ? ROLE_LABELS[myMembershipData.role] : 'Miembro')}
                                    </p>
                                    <p className="text-xs text-emerald-500 font-medium mt-1">
                                        {isOwner ? 'Control Total' : 'Acceso Compartido'}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </Card>

                    <Card className="p-6 bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700 text-white border-none shadow-xl relative overflow-hidden group">
                        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay"></div>
                        <div className="absolute -top-4 -right-4 p-4 opacity-10 group-hover:rotate-12 transition-transform duration-500">
                            <Sparkles size={120} />
                        </div>
                        <h3 className="font-bold text-white mb-2 flex items-center gap-2 relative z-10 transition-transform group-hover:translate-x-1">
                            🚀 Tip de Pareja
                        </h3>
                        <p className="text-sm text-blue-50 relative z-10 leading-relaxed opacity-90">
                            ¡Las finanzas en pareja son un superpoder! Los usuarios que presupuestan juntos ahorran hasta un 25% más cada mes.
                        </p>
                    </Card>

                    {isOwner && <SentInvitations />}
                </div>

                {/* Right Column: Members List */}
                <div className="lg:col-span-2">
                    {accountOwnerId && profile?.id && (
                        <MembersList
                            accountOwnerId={accountOwnerId}
                            currentUserId={profile.id}
                            isOwner={isOwner}
                            ownerProfile={ownerProfile}
                        />
                    )}
                </div>
            </div>
        </div>
    )
}
