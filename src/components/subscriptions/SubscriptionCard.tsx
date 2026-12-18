import { cn } from '@/lib/utils'
import type { Subscription } from '../../types'
import { Calendar, Trash2, Pencil, Repeat, Share2, CreditCard } from 'lucide-react'
import { usePrefersReducedMotion } from '../../hooks/useResponsive'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { useCurrency } from '../../context/CurrencyContext'
import { subscriptionService } from '../../services/subscriptions'
import { useAuth } from '../../context/AuthContext'
import { getCategoryEmoji } from '../../utils/categoryIcon'

interface SubscriptionCardProps {
    subscription: Subscription
    isJointWorld?: boolean
    profiles?: any[]
    onToggle: (active: boolean) => void
    onDelete: () => void
    onEdit: () => void
    onCalendarSync?: () => void
    onPay?: () => void
}

export function SubscriptionCard({ subscription, isJointWorld, profiles, onToggle, onDelete, onEdit, onCalendarSync, onPay }: SubscriptionCardProps) {
    const { formatExplicit } = useCurrency()
    const { user } = useAuth()
    const isMine = user?.id ? subscription.user_id === user.id : true
    const canPay = subscription.active && (isMine || subscription.world === 'joint')
    const ownerName = profiles?.find(p => p.id === subscription.user_id)?.full_name?.split(' ')[0] || (isMine ? 'Tú' : 'Pareja')

    const nextDate = subscriptionService.getNextPaymentDate(subscription)
    const prefersReducedMotion = usePrefersReducedMotion()
    const isYearly = subscription.frequency === 'yearly'

    return (
        <div
            className={cn(
                'group relative overflow-hidden bg-white dark:bg-slate-950 rounded-2xl p-4 border border-gray-100 dark:border-slate-800 transition-shadow duration-300',
                'hover:shadow-lg hover:shadow-purple-500/10 dark:hover:shadow-none',
                !prefersReducedMotion && 'md:hover:-translate-y-0.5',
            )}
        >
            {/* Gradient Border Effect */}
            <div className={cn(
                "absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-3xl",
                "bg-gradient-to-br from-purple-500/5 via-fuchsia-500/5 to-indigo-500/5 border border-purple-500/20"
            )} />

            {/* Acciones: Solo visibles para el titular */}
            {isMine ? (
                <div className="absolute top-3 right-3 z-20 flex gap-1 md:opacity-0 md:transition-opacity md:duration-200 md:group-hover:opacity-100">
                    {onCalendarSync && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation()
                                onCalendarSync()
                            }}
                            className="p-2 bg-white dark:bg-slate-800 text-gray-400 hover:text-purple-600 border border-gray-200 dark:border-slate-700 rounded-xl shadow-sm transition-colors"
                            title="Agendar en Google Calendar"
                        >
                            <Calendar size={16} />
                        </button>
                    )}
                    <button
                        onClick={(e) => {
                            e.stopPropagation()
                            onEdit()
                        }}
                        className="p-2 bg-white dark:bg-slate-800 text-gray-400 hover:text-blue-500 border border-gray-200 dark:border-slate-700 rounded-xl shadow-sm transition-colors"
                        title="Editar"
                    >
                        <Pencil size={16} />
                    </button>
                    <button
                        onClick={(e) => {
                            e.stopPropagation()
                            if (confirm('¿Estás seguro de eliminar este pago recurrente?')) onDelete()
                        }}
                        className="p-2 bg-white dark:bg-slate-800 text-gray-400 hover:text-red-500 border border-gray-200 dark:border-slate-700 rounded-xl shadow-sm transition-colors"
                        title="Eliminar"
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            ) : (
                <div className="absolute top-3 right-3 z-20 flex gap-1">
                    {onCalendarSync && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation()
                                onCalendarSync()
                            }}
                            className="p-1.5 bg-white dark:bg-slate-800 text-gray-400 hover:text-purple-600 border border-gray-200 dark:border-slate-700 rounded-xl shadow-sm transition-colors"
                            title="Agendar en Google Calendar"
                        >
                            <Calendar size={14} />
                        </button>
                    )}
                    <span className="p-1.5 bg-purple-50/80 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 border border-purple-200/50 dark:border-purple-800/40 rounded-xl text-xs flex items-center gap-1 shadow-sm" title="Solo lectura">
                        🔒
                    </span>
                </div>
            )}

            <div className="relative z-10 mb-4 flex items-start gap-3 pr-[4.25rem]">
                <div className={cn(
                    'h-12 w-12 rounded-xl flex items-center justify-center text-2xl shadow-sm transition-transform duration-300',
                    !prefersReducedMotion && 'group-hover:scale-105',
                    subscription.active
                        ? "bg-purple-50 dark:bg-purple-900/20 border border-purple-100 dark:border-purple-800/30 text-purple-600 dark:text-purple-400"
                        : "bg-gray-50 dark:bg-slate-900 border border-gray-100 dark:border-slate-800 text-gray-400 grayscale"
                )}>
                    {getCategoryEmoji(subscription.category?.icon, '📅')}
                </div>
                <div className="min-w-0">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <h4
                            className={cn(
                                'min-w-0 font-bold text-base tracking-tight transition-colors break-words',
                                subscription.active ? 'text-zinc-900 dark:text-white' : 'text-gray-400 dark:text-gray-500 line-through',
                            )}
                        >
                            {subscription.description}
                        </h4>
                        {isYearly && (
                            <span className="shrink-0 text-[10px] font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                <Repeat size={10} /> Anual
                            </span>
                        )}
                        {(isJointWorld || (profiles && profiles.length > 1)) && (
                            subscription.world === 'joint' ? (
                                <span className="shrink-0 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full inline-flex items-center gap-1 border transition-all shadow-sm bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800">
                                    <Share2 size={10} /> Compartido
                                </span>
                            ) : (
                                <span className={cn(
                                    "shrink-0 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full inline-flex items-center gap-1 border transition-all shadow-sm",
                                    isMine
                                        ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                                        : "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                                )}>
                                    👤 {ownerName}
                                </span>
                            )
                        )}
                    </div>
                    <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                        {subscription.category?.name}
                    </p>
                </div>
            </div>

            <div className="relative z-10 space-y-3">
                <div className="flex items-center justify-between py-3 border-t border-gray-100 dark:border-slate-800 border-dashed">
                    <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-purple-50 dark:bg-purple-900/20 rounded-lg text-purple-600 dark:text-purple-400">
                            <Calendar size={14} />
                        </div>
                        <div>
                            <p className="text-[10px] text-gray-500 dark:text-slate-500 font-medium uppercase tracking-wider">Próximo Cobro</p>
                            <p className="text-xs font-bold text-gray-900 dark:text-white">
                                {format(nextDate, "d 'de' MMMM", { locale: es })}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-xl font-black text-zinc-900 dark:text-white tracking-tight">
                            {formatExplicit(Number(subscription.amount), (subscription as any).currency || 'PEN')}
                        </p>
                        <p className="text-[10px] text-gray-400 font-medium">
                            {isYearly ? 'por año' : 'por mes'}
                        </p>
                    </div>

                    {isMine ? (
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                className="sr-only peer"
                                checked={subscription.active}
                                onChange={(e) => onToggle(e.target.checked)}
                            />
                            <div className="w-9 h-5 bg-gray-200 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-purple-600"></div>
                        </label>
                    ) : (
                        <span className={cn(
                            "text-[10px] font-bold px-2 py-1 rounded-lg border",
                            subscription.active
                                ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200/50 dark:border-emerald-800/40"
                                : "bg-gray-100 dark:bg-slate-800 text-gray-500 border-gray-200 dark:border-slate-700"
                        )}>
                            {subscription.active ? 'Activo' : 'Pausado'}
                        </span>
                    )}
                </div>

                {canPay && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation()
                            onPay?.()
                        }}
                        className="w-full mt-2.5 py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-[0.98] text-white text-xs font-black tracking-wide flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
                    >
                        <CreditCard size={15} className="shrink-0" />
                        <span>Registrar Pago</span>
                    </button>
                )}

                {!isMine && (
                    <div className="mt-2.5 py-1.5 px-2.5 bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/50 dark:border-purple-800/40 rounded-xl text-purple-700 dark:text-purple-300 text-[11px] font-medium flex items-center justify-center gap-1.5">
                        <span>🔒</span>
                        <span>Registrado por <strong>{ownerName}</strong> (Solo lectura)</span>
                    </div>
                )}
            </div>

            {/* Status Badge overlay */}
            {!subscription.active && (
                <div className="absolute inset-x-0 bottom-0 top-2/3 bg-gradient-to-t from-white/90 via-white/50 to-transparent dark:from-slate-950/90 dark:via-slate-950/50 pointer-events-none z-10" />
            )}
        </div>
    )
}
