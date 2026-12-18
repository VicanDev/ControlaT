import { useEffect, useState, useCallback } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { PrivacyMask } from '../ui/PrivacyMask'
import { useCurrency } from '../../context/CurrencyContext'
import { eventService } from '../../services/events'
import type { Event } from '../../types/events'
import type { CurrencyCode } from '../../types'
import { Calendar, Wallet, Trash2, Edit2, Lock } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { toast } from 'react-hot-toast'
import { parseDateLocal } from '../../utils/dateParser'
import { isIOS } from '../../utils/device'
import { cn } from '@/lib/utils'
import { useAccountProfiles } from '../../hooks/useJointAccount'
import { useAuth } from '../../context/AuthContext'
import { UserCircle, Users } from 'lucide-react'

interface EventDetailsModalProps {
    event: Event | undefined
    isOpen: boolean
    isReadOnly?: boolean
    ownerName?: string
    onClose: () => void
    onEdit: (event: Event) => void
    onDelete: (event: Event) => void
}

export function EventDetailsModal({ event, isOpen, isReadOnly = false, ownerName, onClose, onEdit, onDelete }: EventDetailsModalProps) {
    const { formatExplicit, rates } = useCurrency()
    const [transactions, setTransactions] = useState<any[]>([])
    const [stats, setStats] = useState({ totalSpent: 0, totalIncome: 0 })
    const [loading, setLoading] = useState(true)
    const { user: authUser } = useAuth()
    const { data: familyProfiles } = useAccountProfiles(authUser?.id)

    const loadData = useCallback(async () => {
        if (!event) return
        setLoading(true)
        try {
            const txs = await eventService.getEventTransactions(event.id)
            setTransactions(txs || [])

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
                        const amountInPen = t.amount * (t.exchange_rate || 1)
                        return sum + (amountInPen / eventRate)
                    }, 0)
            }

            setStats({
                totalSpent: calculateTotal('expense'),
                totalIncome: calculateTotal('income')
            })
        } catch (error) {
            console.error(error)
            toast.error('Error al cargar detalles')
        } finally {
            setLoading(false)
        }
    }, [event, rates])

    useEffect(() => {
        if (event && isOpen) {
            void loadData()
        }
    }, [event, isOpen, loadData])

    useEffect(() => {
        if (!isIOS() || !isOpen || !event?.id) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            void loadData()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [isOpen, event?.id, loadData])

    if (!event) return null

    // Progress is now calculated directly from the correctly computed stats
    const progress = event.budget && event.budget > 0
        ? Math.min((stats.totalSpent / event.budget) * 100, 200)
        : 0

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={event.name}>
            <div className="space-y-6">
                {/* Banner de Solo Lectura si pertenece a la pareja */}
                {isReadOnly && (
                    <div className="p-3.5 bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/60 rounded-2xl flex items-center gap-2.5 text-purple-700 dark:text-purple-300 text-xs font-bold">
                        <Lock size={16} className="text-purple-600 dark:text-purple-400 shrink-0" />
                        <span>🔒 Proyecto personal de {ownerName ? ownerName.split(' ')[0] : 'tu pareja'} (Solo lectura)</span>
                    </div>
                )}

                {/* Header Info */}
                <div className="flex items-start justify-between">
                    <div className="flex items-center gap-4">
                        <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-3xl shadow-lg shadow-blue-500/20">
                            <span className="drop-shadow-sm">{event.icon || '📅'}</span>
                        </div>
                        <div>
                            <h2 className="font-black text-xl text-gray-900 dark:text-white tracking-tight leading-tight">{event.name}</h2>
                            <p className="text-gray-400 dark:text-gray-500 text-[11px] font-bold uppercase tracking-widest flex items-center gap-1.5 mt-1">
                                <Calendar size={12} className="text-blue-500" strokeWidth={2.5} />
                                {event.start_date ? format(parseDateLocal(event.start_date), 'dd MMM yyyy', { locale: es }) : 'Sin fecha'}
                                {event.end_date && (
                                    <>
                                        <span className="opacity-30">|</span>
                                        {format(parseDateLocal(event.end_date), 'dd MMM yyyy', { locale: es })}
                                    </>
                                )}
                            </p>
                            {event.status === 'archived' && (
                                <span className="inline-block mt-2 px-2 py-0.5 text-[9px] font-black uppercase tracking-tighter bg-gray-100 dark:bg-slate-800 text-gray-500 rounded-lg border border-gray-200 dark:border-white/5">
                                    Archivado
                                </span>
                            )}
                        </div>
                    </div>
                    {!isReadOnly && (
                        <div className="flex gap-1 bg-gray-50 dark:bg-slate-800/50 p-1 rounded-xl">
                            <Button variant="ghost" size="icon" onClick={() => onEdit(event)} className="h-9 w-9 text-gray-500 hover:text-blue-600 hover:bg-white dark:hover:bg-slate-700 rounded-lg shadow-sm transition-all">
                                <Edit2 size={16} />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => onDelete(event)} className="h-9 w-9 text-gray-500 hover:text-red-500 hover:bg-white dark:hover:bg-slate-700 rounded-lg shadow-sm transition-all">
                                <Trash2 size={16} />
                            </Button>
                        </div>
                    )}
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-gray-50/50 dark:bg-slate-800/30 rounded-2xl border border-gray-100 dark:border-white/5">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Total Gastado</p>
                        <p className="text-xl font-black text-gray-900 dark:text-white">
                            <PrivacyMask>
                                {formatExplicit(stats.totalSpent, event.currency as CurrencyCode)}
                            </PrivacyMask>
                        </p>
                    </div>
                    <div className="p-4 bg-blue-50/30 dark:bg-blue-900/10 rounded-2xl border border-blue-100/20 dark:border-blue-400/10">
                        <p className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest mb-1">Presupuesto</p>
                        <p className="text-xl font-black text-gray-900 dark:text-white">
                            {event.budget ? (
                                <PrivacyMask>
                                    {formatExplicit(event.budget, event.currency as CurrencyCode)}
                                </PrivacyMask>
                            ) : '---'}
                        </p>
                    </div>
                </div>

                {/* Progress Bar */}
                {event.budget && event.budget > 0 && (
                    <div className="space-y-2">
                        <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-gray-400">
                            <span>Progreso del presupuesto</span>
                            <span className={progress > 100 ? 'text-red-500' : 'text-blue-500'}>{progress.toFixed(1)}%</span>
                        </div>
                        <div className="h-3 w-full bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden border border-gray-200/50 dark:border-white/5">
                            <div
                                className={`h-full rounded-full transition-all duration-1000 ${progress > 100
                                    ? 'bg-gradient-to-r from-red-500 to-rose-600'
                                    : 'bg-gradient-to-r from-blue-500 to-indigo-600 shadow-[0_0_10px_rgba(59,130,246,0.3)]'
                                    }`}
                                style={{ width: `${Math.min(progress, 100)}%` }}
                            />
                        </div>
                        {progress > 100 && (
                            <p className="text-[10px] font-bold text-red-500 text-right uppercase tracking-tighter animate-pulse">¡Has excedido el presupuesto!</p>
                        )}
                    </div>
                )}

                {/* Transactions List */}
                <div>
                    <h3 className="font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                        <Wallet size={18} className="text-gray-400" />
                        Movimientos
                    </h3>

                    {loading ? (
                        <div className="text-center py-8">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                        </div>
                    ) : transactions.length > 0 ? (
                        <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                            {transactions.map((tx) => {
                                const isSameCurrency = (tx.currency || 'PEN') === (event.currency as CurrencyCode)
                                return (
                                    <div key={tx.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-800/50 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors">
                                        <div className="flex items-center gap-3">
                                            <div
                                                className="w-8 h-8 rounded-full flex items-center justify-center text-lg relative"
                                                style={{ backgroundColor: tx.categories?.color + '20' }}
                                            >
                                                {tx.categories?.icon || '💰'}
                                                
                                                {/* Author Mini Badge */}
                                                <div className="absolute -bottom-1 -right-1 bg-white dark:bg-slate-900 rounded-full p-0.5 border border-gray-100 dark:border-white/10 shadow-sm">
                                                    {tx.user_id === authUser?.id ? (
                                                        <UserCircle size={10} className="text-blue-500" />
                                                    ) : (
                                                        <Users size={10} className="text-rose-500" />
                                                    )}
                                                </div>
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-1.5">
                                                    <p className="font-medium text-gray-900 dark:text-white text-sm">{tx.description || tx.categories?.name || 'Sin descripción'}</p>
                                                    {familyProfiles && (
                                                        <span className={cn(
                                                            "text-[8px] font-black uppercase tracking-tighter px-1 rounded",
                                                            tx.user_id === authUser?.id 
                                                                ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400"
                                                                : "bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400"
                                                        )}>
                                                            {familyProfiles.find(p => p.id === tx.user_id)?.full_name?.split(' ')[0] || authUser?.user_metadata?.full_name?.split(' ')[0] || 'Tú'}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-gray-500">
                                                    {format(parseDateLocal(tx.date), 'd MMM', { locale: es })}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className={`font-bold text-sm ${tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                                                {tx.type === 'income' ? '+' : '-'} {formatExplicit(tx.amount, tx.currency || 'PEN')}
                                            </p>
                                            {!isSameCurrency && (
                                                <p className="text-[10px] text-gray-400">
                                                    ≈ {formatExplicit(tx.amount * (tx.exchange_rate || 1) / (rates[event.currency as CurrencyCode] || 1), event.currency as CurrencyCode)}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    ) : (
                        <div className="text-center py-8 text-gray-500 dark:text-gray-400 text-sm italic bg-gray-50 dark:bg-slate-800/50 rounded-lg">
                            No hay movimientos registrados en este evento.
                        </div>
                    )}
                </div>
            </div>
        </Modal>
    )
}
