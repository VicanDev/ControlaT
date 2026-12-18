import { useState } from 'react'
import { cn } from '@/lib/utils'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, CalendarClock, Trash2, Edit2, Repeat, Calendar, Share2, CreditCard } from 'lucide-react'
import { Card } from '../ui/Card'
import { useCurrency } from '../../context/CurrencyContext'
import { PrivacyMask } from '../ui/PrivacyMask'
import type { Subscription } from '../../types'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { subscriptionService } from '../../services/subscriptions'

import { useAuth } from '../../context/AuthContext'
import { getCategoryEmoji } from '../../utils/categoryIcon'

interface SubscriptionListItemProps {
    subscription: Subscription
    isJointWorld?: boolean
    profiles?: any[]
    onToggle: (active: boolean) => void
    onDelete: () => void
    onEdit: () => void
    onCalendarSync?: () => void
    onPay?: () => void
}

export function SubscriptionListItem({ subscription, isJointWorld, profiles, onToggle, onDelete, onEdit, onCalendarSync, onPay }: SubscriptionListItemProps) {
    const { formatExplicit } = useCurrency()
    const { user } = useAuth()
    const [isExpanded, setIsExpanded] = useState(false)

    const isMine = user?.id ? subscription.user_id === user.id : true
    const canPay = subscription.active && (isMine || subscription.world === 'joint')
    const ownerName = profiles?.find(p => p.id === subscription.user_id)?.full_name?.split(' ')[0] || (isMine ? 'Tú' : 'Pareja')

    const isYearly = subscription.frequency === 'yearly'
    const nextDate = subscriptionService.getNextPaymentDate(subscription)
    const today = new Date()
    const daysUntil = Math.ceil((nextDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

    return (
        <Card className={`overflow-hidden border transition-all duration-200 ${subscription.active
            ? 'bg-white dark:bg-slate-900 border-gray-100 dark:border-slate-800'
            : 'bg-gray-50 dark:bg-slate-900/50 border-transparent opacity-75'
            }`}>
            {/* Header - Always Visible */}
            <div
                onClick={() => setIsExpanded(!isExpanded)}
                className="p-3 flex items-center justify-between cursor-pointer active:bg-gray-50 dark:active:bg-slate-800/50 select-none"
            >
                <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-lg shadow-sm ${subscription.active ? 'bg-purple-50 dark:bg-purple-900/20' : 'bg-gray-100 dark:bg-gray-800'
                        }`}>
                        {getCategoryEmoji(subscription.category?.icon, '📅')}
                    </div>

                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h4
                                className={`min-w-0 max-w-[65vw] truncate font-bold text-sm sm:max-w-none ${subscription.active ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400 line-through'
                                    }`}
                            >
                                {subscription.description}
                            </h4>
                            {isYearly && (
                                <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 px-2 py-0.5 rounded-full flex items-center gap-1">
                                    <Repeat size={10} /> Anual
                                </span>
                            )}
                            {(isJointWorld || (profiles && profiles.length > 1)) && (
                                subscription.world === 'joint' ? (
                                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full flex items-center gap-1 border transition-all shadow-sm bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800">
                                        <Share2 size={10} /> Compartido
                                    </span>
                                ) : (
                                    <span className={cn(
                                        "text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full flex items-center gap-1 border transition-all shadow-sm",
                                        isMine
                                            ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                                            : "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                                    )}>
                                        👤 {ownerName}
                                    </span>
                                )
                            )}
                        </div>
                        {subscription.category?.name ? (
                            <p className="truncate text-xs text-gray-500 dark:text-gray-400">{subscription.category.name}</p>
                        ) : null}
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                    <div className="flex flex-col items-end gap-0.5 text-right">
                        <p
                            className={`font-bold text-base leading-tight ${subscription.active ? 'text-gray-900 dark:text-white' : 'text-gray-500'
                                }`}
                        >
                            <PrivacyMask>{formatExplicit(subscription.amount, (subscription as any).currency || 'PEN')}</PrivacyMask>
                            <span className="ml-0.5 text-[10px] font-normal text-gray-400">
                                /{isYearly ? 'año' : 'mes'}
                            </span>
                        </p>
                        <span
                            className={cn(
                                'text-[11px] font-medium leading-tight',
                                daysUntil <= 3
                                    ? 'font-semibold text-amber-600 dark:text-amber-400'
                                    : 'text-gray-500 dark:text-gray-400',
                            )}
                        >
                            {daysUntil === 0 ? 'Vence hoy' : `En ${daysUntil} días`}
                        </span>
                    </div>
                    <motion.div
                        animate={{ rotate: isExpanded ? 180 : 0 }}
                        transition={{ duration: 0.2 }}
                        className="text-gray-400"
                    >
                        <ChevronDown size={20} />
                    </motion.div>
                </div>
            </div>

            {/* Expanded Body */}
            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                    >
                        <div className="px-4 pb-4 pt-0 border-t border-gray-50 dark:border-slate-800/50">
                            <div className="grid grid-cols-2 gap-4 mt-4">
                                <div className="p-3 bg-gray-50 dark:bg-slate-800 rounded-xl">
                                    <p className="text-[10px] text-gray-400 uppercase mb-1">Próximo Cobro</p>
                                    <p className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                                        <CalendarClock size={14} className="text-purple-500" />
                                        {format(nextDate, "d 'de' MMMM", { locale: es })}
                                    </p>
                                </div>
                                <div className="p-3 bg-gray-50 dark:bg-slate-800 rounded-xl">
                                    <p className="text-[10px] text-gray-400 uppercase mb-1">Costo Anual</p>
                                    <p className="text-sm font-semibold text-gray-900 dark:text-white">
                                        <PrivacyMask>
                                            {formatExplicit(isYearly ? subscription.amount : subscription.amount * 12, (subscription as any).currency || 'PEN')}
                                        </PrivacyMask>
                                    </p>
                                </div>
                            </div>

                            {/* Botón Registrar Pago (si está activa y es propia o compartida) */}
                            {canPay && (
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        onPay?.()
                                    }}
                                    className="w-full mt-4 py-2.5 px-4 text-xs font-black tracking-wide rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-[0.98] text-white flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
                                >
                                    <CreditCard size={15} className="shrink-0" />
                                    <span>Registrar Pago</span>
                                </button>
                            )}

                            {/* Acciones de administración */}
                            {isMine ? (
                                <div className="flex gap-2 mt-2.5">
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            onToggle(!subscription.active)
                                        }}
                                        className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${subscription.active
                                            ? 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400 hover:bg-amber-100'
                                            : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400 hover:bg-emerald-100'
                                            }`}
                                    >
                                        {subscription.active ? 'Pausar Suscripción' : 'Reactivar'}
                                    </button>
                                    {onCalendarSync && (
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                onCalendarSync()
                                            }}
                                            className="px-4 py-2 text-sm font-medium text-purple-600 bg-purple-50 dark:bg-purple-900/20 dark:text-purple-400 hover:bg-purple-100 dark:hover:bg-purple-900/40 rounded-lg transition-colors"
                                            title="Agendar en Google Calendar"
                                        >
                                            <Calendar size={18} />
                                        </button>
                                    )}
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            onEdit()
                                        }}
                                        className="px-4 py-2 text-sm font-medium text-blue-600 bg-blue-50 dark:bg-blue-900/20 dark:text-blue-400 hover:bg-blue-100 rounded-lg transition-colors"
                                        title="Editar"
                                    >
                                        <Edit2 size={18} />
                                    </button>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            onDelete()
                                        }}
                                        className="px-4 py-2 text-sm font-medium text-red-600 bg-red-50 dark:bg-red-900/20 dark:text-red-400 hover:bg-red-100 rounded-lg transition-colors"
                                        title="Eliminar"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            ) : (
                                <div className="mt-2.5 flex items-center justify-between gap-2">
                                    <div className="flex-1 py-2 px-3 bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/50 dark:border-purple-800/40 rounded-xl text-purple-700 dark:text-purple-300 text-xs font-medium flex items-center justify-center gap-2">
                                        <span className="text-sm">🔒</span>
                                        <span>Registrado por <strong>{ownerName}</strong> (Solo lectura)</span>
                                    </div>
                                    {onCalendarSync && (
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                onCalendarSync()
                                            }}
                                            className="px-3 py-2 text-sm font-medium text-purple-600 bg-purple-50 dark:bg-purple-900/20 dark:text-purple-400 hover:bg-purple-100 rounded-xl border border-purple-200 dark:border-purple-800 transition-colors"
                                            title="Agendar en Google Calendar"
                                        >
                                            <Calendar size={16} />
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </Card>
    )
}
