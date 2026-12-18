import { useState, useEffect, useMemo } from 'react'
import { X, Check, Gem, Calendar, Info, ChevronLeft, Crown, MessageCircle, ArrowRight, ShieldCheck, ExternalLink, Sparkles, Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from './ui/Button'
import { usePlatform } from '../context/PlatformContext'
import { useProfile } from '../context/ProfileContext'
import { usePlan } from '../hooks/usePlan'
import { analyticsService } from '../services/analytics'

interface PremiumModalProps {
    isOpen: boolean
    onClose: () => void
}

export function PremiumModal({ isOpen, onClose }: PremiumModalProps) {
    const { hidePremiumLockUi } = usePlatform()
    const { isPremium, profile } = useProfile()
    const { isControlaTodo, isTrial, daysLeft } = usePlan()
    const navigate = useNavigate()
    const [view, setView] = useState<'status' | 'plans'>(isPremium ? 'status' : 'plans')

    useEffect(() => {
        if (!isOpen) return
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [isOpen, onClose])

    const isInternational = useMemo(() => {
        try {
            return Intl.DateTimeFormat().resolvedOptions().timeZone !== 'America/Lima'
        } catch {
            return false
        }
    }, [])

    if (!isOpen) return null

    const source = (profile?.subscription_source || '').toLowerCase()
    const isLifetime = Boolean(profile?.is_admin || profile?.plan_type === 'ETERNO' || profile?.plan_type === 'lifetime' || source === 'admin_manual')
    const isPartnerShared = source === 'partner_shared'
    const isLemonSqueezy = source === 'lemon_squeezy' || source === 'lemonsqueezy' || (!source && isInternational && !isTrial && !isLifetime && !isPartnerShared)
    const isMercadoPago = source === 'mercadopago' || (!source && !isInternational && !isTrial && !isLifetime && !isPartnerShared)

    const planName = isControlaTodo 
        ? 'Plan ControlaTodo 💎' 
        : isTrial 
        ? 'Plan Pro (Prueba 14 días) ⚡' 
        : isPremium 
        ? 'Plan Pro 👑' 
        : 'Plan Básico'

    let badgeLabel = 'PRO 💎'
    if (isControlaTodo) badgeLabel = 'CONTROLATODO 💎'
    if (isLifetime) badgeLabel = 'VITALICIO 👑'
    if (isPartnerShared) badgeLabel = 'PAREJA 👥'
    if (isTrial) badgeLabel = 'PRUEBA ⚡'

    let statusText = 'Suscripción Vigente'
    if (isTrial) {
        statusText = `Prueba Gratuita (${daysLeft !== null && daysLeft > 0 ? `${daysLeft} días restantes` : 'Activa'})`
    } else if (isLifetime) {
        statusText = 'Membresía Vitalicia Activa'
    } else if (isPartnerShared) {
        statusText = 'Plan Incluido por tu Pareja'
    } else if (isLemonSqueezy) {
        statusText = 'Suscripción Vigente (Internacional)'
    } else if (isMercadoPago) {
        statusText = 'Suscripción Vigente (Mercado Pago)'
    }

    const proPriceText = isInternational ? '$2.99' : 'S/ 9.90'
    const controlaTodoPriceText = isInternational ? '$6.99' : 'S/ 24.90'
    const priceUnit = isInternational ? '/mo' : '/mes'

    const handleOpenPricingPage = () => {
        analyticsService.trackEvent('view_pricing_from_modal', { source: 'premium_modal', is_premium: isPremium })
        onClose()
        navigate('/funciones-y-planes')
    }

    const handleWhatsAppHelp = () => {
        const message = encodeURIComponent(`Hola ControlaT, tengo una consulta sobre mi plan y suscripción (${planName}).`)
        window.open(`https://wa.me/51977908954?text=${message}`, '_blank')
    }

    const renderManagementButton = () => {
        if (isTrial) {
            return (
                <Button
                    variant="outline"
                    onClick={() => setView('plans')}
                    className="w-full h-11 border-indigo-200 dark:border-indigo-800/50 text-indigo-700 dark:text-indigo-300 font-bold rounded-xl hover:bg-indigo-50 dark:hover:bg-indigo-950/30 text-xs flex items-center justify-center gap-1.5"
                >
                    <Sparkles size={14} />
                    <span>Ver Beneficios Pro</span>
                </Button>
            )
        }

        if (isPartnerShared) {
            return (
                <Button
                    variant="outline"
                    onClick={() => {
                        onClose()
                        navigate('/joint/vista-general')
                    }}
                    className="w-full h-11 border-purple-200 dark:border-purple-800/50 text-purple-700 dark:text-purple-300 font-bold rounded-xl hover:bg-purple-50 dark:hover:bg-purple-950/30 text-xs flex items-center justify-center gap-1.5"
                >
                    <Users size={14} />
                    <span>Ir a Finanzas en Pareja</span>
                </Button>
            )
        }

        if (isLifetime) {
            return (
                <Button
                    variant="outline"
                    onClick={() => setView('plans')}
                    className="w-full h-11 border-amber-200 dark:border-amber-800/50 text-amber-700 dark:text-amber-300 font-bold rounded-xl hover:bg-amber-50 dark:hover:bg-amber-950/30 text-xs flex items-center justify-center gap-1.5"
                >
                    <Crown size={14} />
                    <span>Beneficios Fundador</span>
                </Button>
            )
        }

        if (isLemonSqueezy) {
            return (
                <Button
                    variant="outline"
                    onClick={() => window.open('https://app.lemonsqueezy.com/my-orders', '_blank')}
                    className="w-full h-11 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-xs flex items-center justify-center gap-1.5"
                >
                    <ExternalLink size={13} />
                    <span>Gestionar Suscripción</span>
                </Button>
            )
        }

        // Default: Mercado Pago (Perú / Latam)
        return (
            <Button
                variant="outline"
                onClick={() => window.open('https://www.mercadopago.com.pe/subscriptions', '_blank')}
                className="w-full h-11 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-xs flex items-center justify-center gap-1.5"
            >
                <ExternalLink size={13} />
                <span>Gestionar en Mercado Pago</span>
            </Button>
        )
    }

    return (
        <div 
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-in fade-in duration-200"
            onClick={onClose}
        >
            <div 
                className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl max-w-lg w-full scale-100 animate-in zoom-in-95 duration-200 flex flex-col overflow-hidden border border-gray-200/80 dark:border-slate-800/80 max-h-[90vh]"
                onClick={(e) => e.stopPropagation()}
            >
                
                {/* Header Aurora */}
                <div className="relative p-6 bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700 text-white flex items-start justify-between overflow-hidden shrink-0">
                    <div className="relative z-10 space-y-1 pr-4">
                        <div className="flex items-center gap-2">
                            <span className="p-1.5 rounded-lg bg-white/20 backdrop-blur-md text-amber-300">
                                {isControlaTodo ? <Crown size={18} /> : <Gem size={18} />}
                            </span>
                            <span className="text-[11px] font-black uppercase tracking-widest text-indigo-200">ControlaT Suite</span>
                        </div>
                        <h2 className="text-xl md:text-2xl font-black tracking-tight text-white">
                            {view === 'status' && isPremium ? 'Tu Suscripción Activa' : 'Planes y Beneficios'}
                        </h2>
                        <p className="text-xs text-indigo-100/90 font-medium">
                            {view === 'status' && isPremium 
                                ? (isTrial ? 'Aprovecha todos los beneficios Pro durante tus 14 días gratis' : 'Disfrutas de todas las herramientas avanzadas sin límites')
                                : 'Elige el nivel de potencia que necesita tu economía'}
                        </p>
                    </div>

                    {/* Botón Cerrar integrado dentro del modal */}
                    <button
                        type="button"
                        onClick={onClose}
                        className="relative z-20 p-2 rounded-full bg-white/10 hover:bg-white/20 active:bg-white/30 text-white/90 hover:text-white backdrop-blur-md transition-all duration-200 shrink-0 cursor-pointer shadow-sm border border-white/15"
                        aria-label="Cerrar modal"
                    >
                        <X size={18} />
                    </button>

                    {/* Background Decorative Glow */}
                    <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none" />
                </div>

                <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar">
                    {view === 'status' && isPremium ? (
                        // ✅ STATUS VIEW (Para usuarios con plan activo)
                        <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-300">
                            <div className="bg-gradient-to-br from-slate-50 to-slate-100/70 dark:from-slate-800/40 dark:to-slate-800/80 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/60 space-y-4 shadow-xs">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-emerald-500/15 dark:bg-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                                            <ShieldCheck size={22} />
                                        </div>
                                        <div>
                                            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                                                {planName}
                                            </h3>
                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                                {statusText}
                                            </span>
                                        </div>
                                    </div>
                                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-black uppercase tracking-wider border border-emerald-500/20">
                                        {badgeLabel}
                                    </span>
                                </div>

                                <div className="h-px bg-slate-200 dark:bg-slate-700/80 w-full" />

                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2 font-medium">
                                        <Calendar size={14} />
                                        {isTrial ? 'Vencimiento de la prueba' : isLifetime ? 'Vigencia de la cuenta' : 'Fecha de Vencimiento / Renovación'}
                                    </span>
                                    <span className="font-bold text-slate-800 dark:text-slate-200">
                                        {isLifetime 
                                            ? 'Plan Vitalicio / Fundador' 
                                            : isPartnerShared
                                            ? 'Gestionada por el titular'
                                            : profile?.subscription_end_date 
                                            ? new Date(profile.subscription_end_date).toLocaleDateString(isInternational ? 'es-ES' : 'es-PE', { day: 'numeric', month: 'short', year: 'numeric' }) 
                                            : 'Plan Activo'}
                                    </span>
                                </div>
                            </div>

                            {/* Acciones para usuario con plan activo */}
                            <div className="space-y-3 pt-2">
                                {hidePremiumLockUi ? (
                                    <div className="p-4 bg-sky-50 dark:bg-sky-950/30 rounded-2xl border border-sky-200/60 dark:border-sky-800/40 flex gap-3 items-start">
                                        <Info className="text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" size={18} />
                                        <p className="text-xs text-sky-800 dark:text-sky-200 leading-relaxed font-medium">
                                            Para modificar el método de pago o gestionar tu plan, accede desde tu navegador web en <span className="font-bold underline">controla-t.vercel.app</span>.
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                        {isTrial ? (
                                            <Button
                                                onClick={handleOpenPricingPage}
                                                className="w-full h-12 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold rounded-2xl shadow-md shadow-emerald-500/20 flex items-center justify-center gap-2"
                                            >
                                                <span>Elegir Plan Definitivo</span>
                                                <ArrowRight size={16} />
                                            </Button>
                                        ) : (
                                            <Button
                                                onClick={handleOpenPricingPage}
                                                className="w-full h-12 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold rounded-2xl shadow-md shadow-indigo-500/20 flex items-center justify-center gap-2"
                                            >
                                                <span>Ver Comparativa de Planes y Precios</span>
                                                <ArrowRight size={16} />
                                            </Button>
                                        )}

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                            {renderManagementButton()}

                                            <Button
                                                variant="outline"
                                                onClick={handleWhatsAppHelp}
                                                className="w-full h-11 border-emerald-200 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-400 font-bold rounded-xl hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 text-xs flex items-center justify-center gap-1.5"
                                            >
                                                <MessageCircle size={14} />
                                                <span>Soporte por WhatsApp</span>
                                            </Button>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    ) : (
                        // ❌ PLANS VIEW (Para usuarios explorando o mejorando su plan)
                        <div className="space-y-6 animate-in fade-in slide-in-from-top-4 duration-300">
                            {isPremium && (
                                <button
                                    onClick={() => setView('status')}
                                    className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-wider hover:-translate-x-1 transition-transform"
                                >
                                    <ChevronLeft size={16} /> Volver a mi estado
                                </button>
                            )}

                            {/* Resumen de los 2 Planes Principales */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {/* Plan Pro Card */}
                                <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-50/80 to-purple-50/50 dark:from-indigo-950/30 dark:to-purple-950/20 border border-indigo-200/70 dark:border-indigo-800/50 space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">Plan Pro 🚀</span>
                                        <span className="text-[10px] font-bold bg-indigo-500 text-white px-1.5 py-0.5 rounded-md">Popular</span>
                                    </div>
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-2xl font-black text-slate-900 dark:text-white">{proPriceText}</span>
                                        <span className="text-xs text-slate-500">{priceUnit}</span>
                                    </div>
                                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                                        Suite contable completa, presupuestos, metas, deudas y reportes ilimitados.
                                    </p>
                                </div>

                                {/* Plan ControlaTodo Card */}
                                <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-50/80 to-orange-50/50 dark:from-amber-950/30 dark:to-orange-950/20 border border-amber-200/70 dark:border-amber-800/50 space-y-2 relative overflow-hidden">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase tracking-wider">ControlaTodo 💎</span>
                                        <span className="text-[9px] font-black bg-amber-500 text-white px-2 py-0.5 rounded-full uppercase tracking-tight">2 Cuentas en 1</span>
                                    </div>
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-2xl font-black text-slate-900 dark:text-white">{controlaTodoPriceText}</span>
                                        <span className="text-xs text-slate-500">{priceUnit}</span>
                                    </div>
                                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                                        Todo Pro + <b>Finanzas en Pareja</b> (solo paga 1, tu invitado accede gratis) y Asistente IA por WhatsApp.
                                    </p>
                                </div>
                            </div>

                            {/* Lista de Características 2026 */}
                            <div className="space-y-2.5">
                                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                    Beneficios incluidos en la suite:
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                    {[
                                        '🎯 Presupuestos y Metas Ilimitadas',
                                        '📊 Hoja Maestra viva en Google Sheets',
                                        '🤖 Asistente Financiero IA y WhatsApp',
                                        '👫 Cuentas en Pareja (Plan ControlaTodo)',
                                        '🛒 Listas de Compras con Botón ↺',
                                        '📄 Exportación Excel, PDF y Reportes Pro'
                                    ].map((feature) => (
                                        <div key={feature} className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                                            <div className="h-4 w-4 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center shrink-0 text-emerald-600 dark:text-emerald-400">
                                                <Check size={10} strokeWidth={3} />
                                            </div>
                                            <span className="text-[11px]">{feature}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Botones de acción */}
                            <div className="space-y-3 pt-2">
                                <Button
                                    onClick={handleOpenPricingPage}
                                    className="w-full h-12 bg-gradient-to-r from-indigo-600 via-purple-600 to-violet-700 hover:from-indigo-700 hover:to-violet-800 text-white font-black text-sm rounded-2xl shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2"
                                >
                                    <span>Ver Comparativa Completa y Precios</span>
                                    <ArrowRight size={16} />
                                </Button>

                                <button
                                    onClick={handleWhatsAppHelp}
                                    className="w-full text-center text-xs text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors font-medium"
                                >
                                    ¿Tienes dudas? Consulta con un asesor por WhatsApp 💬
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

