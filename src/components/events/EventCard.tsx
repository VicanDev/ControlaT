import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { Calendar, TrendingUp, Wallet, ShieldCheck } from 'lucide-react'
import type { Event } from '../../types/events'
import type { CurrencyCode } from '../../types'
import { useEffect, useState, useCallback } from 'react'
import { eventService } from '../../services/events'
import { useCurrency } from '../../context/CurrencyContext'
import { PrivacyMask } from '../ui/PrivacyMask'
import { motion } from 'framer-motion'
import { isIOS } from '../../utils/device'

interface EventCardProps {
    event: Event
    ownerName?: string
    isMine?: boolean
    isJointWorld?: boolean
    onClick: () => void
}

export function EventCard({ event, ownerName, isMine = true, isJointWorld = false, onClick }: EventCardProps) {
    const { formatExplicit, rates } = useCurrency()
    const [stats, setStats] = useState({ totalSpent: 0, totalIncome: 0 })

    const loadStats = useCallback(async () => {
        try {
            const txs = await eventService.getEventTransactions(event.id)

            const eventCurrency = event.currency as CurrencyCode
            const eventRate = rates[eventCurrency] || 1

            const calculateTotal = (type: 'income' | 'expense') => {
                return (txs || [])
                    .filter((t: any) => t.type === type)
                    .reduce((sum: number, t: any) => {
                        const txCurrency = t.currency || 'PEN'
                        if (txCurrency === eventCurrency) {
                            return sum + t.amount
                        }
                        const amountInBase = t.amount * (t.exchange_rate || 1)
                        return sum + (amountInBase / eventRate)
                    }, 0)
            }

            setStats({
                totalSpent: calculateTotal('expense'),
                totalIncome: calculateTotal('income')
            })
        } catch (error) {
            console.error('Failed to load event stats', error)
        }
    }, [event, rates])

    useEffect(() => {
        void loadStats()
    }, [loadStats])

    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            void loadStats()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [loadStats])

    const spentInEventCurrency = stats.totalSpent
    const progress = event.budget && event.budget > 0
        ? Math.min((spentInEventCurrency / event.budget) * 100, 100)
        : 0

    return (
        <div
            onClick={onClick}
            className="group relative bg-white dark:bg-slate-900 rounded-3xl p-5 border border-gray-100 dark:border-white/5 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer overflow-hidden"
        >
            {/* Background elements for premium feel */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 blur-3xl rounded-full -mr-16 -mt-16 group-hover:bg-blue-500/10 transition-colors" />

            <div className="flex items-start gap-4 mb-5">
                <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-2xl shadow-lg shadow-blue-500/20 transform group-hover:scale-110 group-hover:rotate-3 transition-all duration-300 flex-shrink-0">
                    <span className="drop-shadow-sm">{event.icon || '📅'}</span>
                </div>

                <div className="min-w-0 flex-1 pt-0.5">
                    <h3 className="font-black text-gray-900 dark:text-white text-lg group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate tracking-tight">
                        {event.name}
                    </h3>
                    {event.start_date && (
                        <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1.5 mt-1">
                            <Calendar size={12} className="text-blue-500" strokeWidth={2.5} />
                            {format(new Date(event.start_date), 'd MMM', { locale: es })}
                            {event.end_date && (
                                <>
                                    <span className="opacity-30">|</span>
                                    {format(new Date(event.end_date), 'd MMM', { locale: es })}
                                </>
                            )}
                        </p>
                    )}
                </div>

                {event.status === 'archived' && (
                    <span className="px-2 py-1 text-[9px] font-black uppercase tracking-tighter bg-gray-100 dark:bg-slate-800 text-gray-500 rounded-lg border border-gray-200/50 dark:border-white/5">
                        Archivado
                    </span>
                )}

                {/* Identity Badge - Only in Joint Mode */}
                {isJointWorld && (
                    event.world === 'joint' ? (
                        <span className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg border border-indigo-100 dark:border-indigo-800/30 flex items-center gap-1 shadow-sm">
                            <ShieldCheck size={12} />
                            Compartido
                        </span>
                    ) : isMine ? (
                        <span className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-lg border border-blue-100 dark:border-blue-800/30 shadow-sm">
                            👤 {ownerName ? ownerName.split(' ')[0] : 'Tú'}
                        </span>
                    ) : (
                        <div className="flex items-center gap-1.5">
                            <span className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-lg border border-purple-100 dark:border-purple-800/30 shadow-sm">
                                👤 {ownerName ? ownerName.split(' ')[0] : 'Pareja'}
                            </span>
                            <span className="px-2 py-0.5 text-[9px] font-black uppercase tracking-wider bg-gray-100 dark:bg-slate-800 text-gray-500 rounded-md border border-gray-200/60 dark:border-white/5">
                                🔒 Solo lectura
                            </span>
                        </div>
                    )
                )}
            </div>

            <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="bg-gray-50/50 dark:bg-slate-800/30 p-3 rounded-2xl border border-gray-100 dark:border-white/5">
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-wider block mb-1">Gastado</span>
                    <p className="font-black text-gray-900 dark:text-white text-base flex items-center gap-1.5">
                        <TrendingUp size={14} className="text-red-500" strokeWidth={3} />
                        <PrivacyMask>{formatExplicit(spentInEventCurrency, event.currency as CurrencyCode)}</PrivacyMask>
                    </p>
                </div>
                {event.budget && (
                    <div className="bg-blue-50/30 dark:bg-blue-900/10 p-3 rounded-2xl border border-blue-100/20 dark:border-blue-400/10">
                        <span className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-wider block mb-1">Presupuesto</span>
                        <p className="font-black text-gray-900 dark:text-white text-base flex items-center gap-1.5">
                            <Wallet size={14} className="text-blue-500" strokeWidth={3} />
                            <PrivacyMask>{formatExplicit(event.budget, event.currency as CurrencyCode)}</PrivacyMask>
                        </p>
                    </div>
                )}
            </div>

            {/* Progress Bar - More prominent and stylized */}
            {event.budget && (
                <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-tighter text-gray-400">
                        <span>Progreso General</span>
                        <span className={progress > 90 ? 'text-red-500' : 'text-blue-500'}>{Math.round(progress)}%</span>
                    </div>
                    <div className="h-2.5 w-full bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden border border-gray-200/50 dark:border-white/5">
                        <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${progress}%` }}
                            transition={{ duration: 1, ease: "easeOut" }}
                            className={`h-full rounded-full ${progress > 90
                                ? 'bg-gradient-to-r from-red-500 to-rose-600'
                                : 'bg-gradient-to-r from-blue-500 to-indigo-600 shadow-[0_0_10px_rgba(59,130,246,0.3)]'
                                }`}
                        />
                    </div>
                </div>
            )}
        </div>
    )
}
