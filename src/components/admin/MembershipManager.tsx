import { Crown, Search, UserCheck, Clock, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { differenceInDays, format } from 'date-fns'
import { es } from 'date-fns/locale'

interface UserStat {
    id: string
    email: string
    full_name: string | null
    is_premium: boolean
    is_admin?: boolean
    joined_at: string
    last_seen: string | null
    plan_type: 'free' | 'monthly' | 'lifetime' | 'ETERNO' | 'Premium' | 'Prueba30' | 'Prueba14' | string
    subscription_tier?: 'basic' | 'pro' | 'controlatodo' | string
    subscription_source?: 'mercadopago' | 'lemon_squeezy' | 'admin_manual' | 'partner_shared' | 'trial' | 'free' | string | null
    subscription_end_date: string | null
    joint_role?: 'owner' | 'member'
    partner_email?: string | null
    partner_name?: string | null
    tx_count: number
    net_worth: number
    status: 'active' | 'passive' | 'churned'
    is_whale: boolean
}

interface MembershipManagerProps {
    users: UserStat[]
    ov: {
        total_users: number
        premium_users: number
        free_users: number
    }
    searchTerm: string
    onSearchChange: (val: string) => void
    onManageSubscription: (user: UserStat) => void
    updating: boolean
}

export function MembershipManager({ users, ov, searchTerm, onSearchChange, onManageSubscription, updating }: MembershipManagerProps) {
    const expiringSoon = users.filter(u => {
        if (!u.subscription_end_date || u.plan_type === 'lifetime' || u.plan_type === 'ETERNO' || u.is_admin) return false
        const datePart = u.subscription_end_date.split('T')[0]
        const safeEndDate = new Date(`${datePart}T12:00:00`)
        const safeNow = new Date()
        safeNow.setHours(12, 0, 0, 0)
        const daysLeft = differenceInDays(safeEndDate, safeNow)
        return daysLeft >= 0 && daysLeft <= 7
    })

    const controlaTodoUsers = users.filter(u => 
        (u.is_admin || u.plan_type === 'ETERNO' || u.subscription_tier === 'controlatodo' || (u.is_premium && u.subscription_tier !== 'pro')) &&
        (u.subscription_end_date ? new Date(u.subscription_end_date) > new Date() : true)
    )

    const proUsers = users.filter(u => 
        u.is_premium && u.subscription_tier === 'pro' &&
        (u.subscription_end_date ? new Date(u.subscription_end_date) > new Date() : true)
    )

    const filteredUsers = users.filter(u =>
        u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
    )

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <KPICard
                    label="ControlaTodo 💎"
                    value={controlaTodoUsers.length}
                    subText="WhatsApp IA + Parejas activas"
                    icon={Crown}
                    color="text-purple-600 bg-purple-50 dark:bg-purple-950/40"
                />
                <KPICard
                    label="Plan Pro ⚡"
                    value={proUsers.length}
                    subText="Suite Contable Individual"
                    icon={ShieldCheck}
                    color="text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40"
                />
                <KPICard
                    label="Plan Básico ⚪"
                    value={ov.free_users}
                    subText={`${ov.free_users} usuarios en nivel gratuito`}
                    icon={UserCheck}
                    color="text-slate-600 bg-slate-50 dark:bg-slate-800/60"
                />
                <KPICard
                    label="Vencen Pronto ⏳"
                    value={expiringSoon.length}
                    subText="Próximos 7 días"
                    icon={Clock}
                    color="text-amber-600 bg-amber-50 dark:bg-amber-950/40"
                />
            </div>

            {/* Table Area */}
            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-3xl sm:rounded-[2.5rem] border border-white/20 dark:border-slate-800 shadow-2xl overflow-hidden">
                <div className="p-8 border-b border-gray-100 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-6">
                    <div>
                        <h2 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tighter">Listado de Membresías</h2>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">Control de niveles, vigencias y origen de pago de cada suscriptor</p>
                    </div>
                    <div className="relative w-full sm:w-64 group">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-indigo-500 transition-colors" size={16} />
                        <input
                            value={searchTerm}
                            onChange={(e) => onSearchChange(e.target.value)}
                            placeholder="Buscar por email o nombre..."
                            className="w-full pl-12 pr-6 py-3.5 rounded-2xl bg-gray-50 dark:bg-slate-800 border-none text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all text-gray-900 dark:text-white"
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                        <thead>
                            <tr className="text-left bg-gray-50/50 dark:bg-slate-800/30">
                                <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Usuario</th>
                                <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Nivel de Plan</th>
                                <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Origen de Pago</th>
                                <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">Vencimiento / Tiempo</th>
                                <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                            {filteredUsers.map((user) => {
                                const isExpired = user.subscription_end_date ? new Date(user.subscription_end_date) <= new Date() : false
                                return (
                                    <tr key={user.id} className="group hover:bg-gray-50/50 dark:hover:bg-slate-800/20 transition-colors">
                                        <td className="p-6">
                                            <div className="flex flex-col gap-1">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="text-xs font-black text-gray-900 dark:text-white">{user.full_name || 'Sin Nombre'}</span>
                                                    {user.joint_role === 'owner' && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-300 dark:border-purple-800">
                                                            👑 Titular Pareja
                                                        </span>
                                                    )}
                                                    {user.joint_role === 'member' && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
                                                            🔗 Invitado Pareja
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="text-[10px] font-bold text-gray-400">{user.email}</span>
                                                {user.partner_email && (
                                                    <span className="text-[9px] font-semibold text-indigo-600 dark:text-indigo-400">
                                                        {user.joint_role === 'owner' ? `↳ Pareja: ${user.partner_email}` : `↳ Titular: ${user.partner_email}`}
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="p-6">
                                            <PlanBadge user={user} />
                                        </td>
                                        <td className="p-6">
                                            <SubscriptionSourceBadge
                                                source={user.subscription_source}
                                                isAdmin={user.is_admin}
                                                planType={user.plan_type}
                                                isPremium={user.is_premium}
                                                jointRole={user.joint_role}
                                                isExpired={isExpired}
                                            />
                                        </td>
                                        <td className="p-6 text-center">
                                            <div className="flex flex-col items-center">
                                                <TimeLeft end={user.subscription_end_date} plan={user.plan_type} isAdmin={user.is_admin} />
                                                {user.subscription_end_date && !user.is_admin && user.plan_type !== 'ETERNO' && (() => {
                                                    const datePart = user.subscription_end_date.split('T')[0]
                                                    const safeDate = new Date(`${datePart}T12:00:00`)
                                                    return (
                                                        <span className="text-[9px] text-gray-400 font-bold mt-1">
                                                            {format(safeDate, 'dd MMM yyyy', { locale: es })}
                                                        </span>
                                                    )
                                                })()}
                                            </div>
                                        </td>
                                        <td className="p-6 text-right">
                                            <Button
                                                disabled={updating}
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => onManageSubscription(user)}
                                                className="h-9 px-4 rounded-xl bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-900/20 dark:text-indigo-300 text-[10px] font-black uppercase tracking-widest transition-all"
                                            >
                                                <Crown size={14} className="mr-2" />
                                                Gestionar
                                            </Button>
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}

function KPICard({ label, value, subText, icon: Icon, color }: any) {
    return (
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl sm:rounded-[2rem] border border-gray-100 dark:border-slate-800 shadow-xl overflow-hidden relative group">
            <div className={cn("absolute -right-4 -bottom-4 w-16 h-16 sm:w-24 sm:h-24 rounded-full opacity-10 group-hover:scale-110 transition-transform duration-500", color)} />
            <div className="relative z-10">
                <div className={cn("h-8 w-8 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl flex items-center justify-center mb-2 sm:mb-4 transition-transform group-hover:scale-110", color)}>
                    <Icon size={16} className="sm:size-5" />
                </div>
                <p className="text-[8px] sm:text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{label}</p>
                <div className="flex items-end gap-2">
                    <h3 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white leading-none">{value}</h3>
                </div>
                <p className="text-[8px] sm:text-[10px] font-bold text-gray-400 mt-1 sm:mt-2">{subText}</p>
            </div>
        </div>
    )
}

export function SubscriptionSourceBadge({
    source,
    isAdmin,
    planType,
    isPremium,
    jointRole,
    isExpired
}: {
    source?: string | null
    isAdmin?: boolean
    planType?: string
    isPremium?: boolean
    jointRole?: 'owner' | 'member'
    isExpired?: boolean
}) {
    if (isAdmin || planType === 'ETERNO') {
        return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-300/40" title="Acceso Vitalicio / Administrador">
                <span>🛡️</span> Admin / Vitalicio
            </span>
        )
    }

    if (!isPremium || isExpired || planType === 'Free' || planType === 'free') {
        return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700" title="Plan Básico Gratuito o Vencido">
                <span>⚪</span> Gratuito
            </span>
        )
    }

    if (jointRole === 'member') {
        return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-300/40" title="Membresía vinculada por la pareja titular">
                <span>🔗</span> Pareja (Vinculado)
            </span>
        )
    }

    const normSource = source?.toLowerCase() || ''
    const normPlanType = planType?.toLowerCase() || ''

    // 🎁 Periodo de prueba gratuito al registrarse (30 días o 14 días)
    if (normSource === 'trial' || normPlanType.includes('prueba') || normPlanType === 'trial') {
        return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 border border-purple-300/40" title="Periodo de prueba gratuito otorgado al registrarse">
                <span>🎁</span> Prueba (Trial)
            </span>
        )
    }

    // 🟢 Mercado Pago (Webhook de pago real)
    if (normSource === 'mercadopago' || normSource.includes('mercado')) {
        return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-300/40" title="Pago procesado en Mercado Pago">
                <span>🟢</span> Mercado Pago
            </span>
        )
    }

    // 🍋 Lemon Squeezy (Webhook de pago en USD)
    if (normSource === 'lemon_squeezy' || normSource.includes('lemon')) {
        return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider bg-yellow-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-300/40" title="Pago internacional procesado en Lemon Squeezy">
                <span>🍋</span> Lemon Squeezy
            </span>
        )
    }

    // 🛠️ Manual / Admin (Yape / Transferencia externa / Cortesía)
    if (normSource === 'admin_manual' || normSource === 'manual' || normSource === 'admin') {
        return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-300/40" title="Activado manualmente desde el panel de admin (Yape / Transferencia directa)">
                <span>🛠️</span> Admin (Manual / Yape)
            </span>
        )
    }

    // Si aún no tiene source asignado en la BD (legacy / por asignar)
    return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-300/40" title="Membresía sin origen explícito">
            <span>✨</span> Por Confirmar
        </span>
    )
}

function PlanBadge({ user }: { user: UserStat }) {
    if (user.is_admin || user.plan_type === 'ETERNO') {
        return (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-500/30">
                <span>👑</span> Eterno
            </span>
        )
    }

    const isExpired = user.subscription_end_date ? new Date(user.subscription_end_date) <= new Date() : false

    if (!user.is_premium || isExpired) {
        return (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-300/30">
                <span>⚪</span> Básico
            </span>
        )
    }

    const tier = user.subscription_tier?.toLowerCase()

    if (tier === 'pro') {
        return (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-500/30">
                <span>⚡</span> Plan Pro
            </span>
        )
    }

    // Default paid plan is ControlaTodo
    return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-gradient-to-r from-purple-500/15 to-amber-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30">
            <span>💎</span> ControlaTodo
        </span>
    )
}

function TimeLeft({ end, plan, isAdmin }: { end: string | null, plan: string, isAdmin?: boolean }) {
    if (isAdmin || plan === 'ETERNO' || plan === 'lifetime') {
        return <span className="text-emerald-500 font-black text-xs uppercase tracking-widest">♾️ Ilimitado</span>
    }
    if (!end) return <span className="text-gray-400 font-black text-xs uppercase tracking-widest">-</span>

    const datePart = end.split('T')[0]
    const safeDate = new Date(`${datePart}T12:00:00`)
    const days = differenceInDays(safeDate, new Date())

    if (days < 0) return <span className="text-red-500 font-black text-[10px] uppercase tracking-widest">Vencido</span>
    if (days === 0) return <span className="text-amber-500 font-black text-[10px] uppercase tracking-widest">Vence Hoy</span>

    return (
        <div className="flex items-center gap-1.5">
            <div className={cn(
                "h-2 w-2 rounded-full animate-pulse",
                days <= 7 ? "bg-amber-500" : "bg-emerald-500"
            )} />
            <span className={cn(
                "font-black text-xs tracking-tighter",
                days <= 7 ? "text-amber-600" : "text-gray-900 dark:text-white"
            )}>
                {days} días rest.
            </span>
        </div>
    )
}



