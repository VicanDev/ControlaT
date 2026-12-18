import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Trash2, History, ChevronDown, AlertCircle, Clock, Edit2, CalendarClock, CreditCard, UserCircle, Calendar, FileDown } from 'lucide-react'
import { Card } from '../ui/Card'
import { PrivacyMask } from '../ui/PrivacyMask'
import { cn } from '@/lib/utils'
import { format, isAfter, isBefore, addDays, addMonths } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Debt } from '../../types/debt'
import { parseDateLocal } from '../../utils/dateParser'
import { useCurrency, getCurrencySymbol } from '../../context/CurrencyContext'
import type { CurrencyCode } from '../../context/CurrencyContext'
import { debtService } from '../../services/debts'
import { generateSingleDebtPdf } from '../../utils/debtPdfGenerator'
import toast from 'react-hot-toast'

interface DebtItemProps {
    item: Debt
    onDelete: (item: Debt) => void
    onPayment: (item: Debt) => void
    onViewHistory: (item: Debt) => void
    onEdit?: (item: Debt) => void
    onCalendarSync?: (item: Debt) => void
    ownerName?: string
    currentUserId?: string
}

export const DebtItem = ({ item, onDelete, onPayment, onViewHistory, onEdit, onCalendarSync, ownerName, currentUserId }: DebtItemProps) => {
    const { formatExplicit } = useCurrency()
    const [isExpanded, setIsExpanded] = useState(false)
    const [isExportingPdf, setIsExportingPdf] = useState(false)
    const remaining = item.total_amount - (item.paid_amount || 0)
    const isPayable = item.type === 'payable'
    const isBankDebt = !!item.is_bank_debt

    // Status Logic — due_date es YYYY-MM-DD: parseDateLocal evita desplazamiento UTC
    const now = new Date()
    const dueDate = item.due_date ? parseDateLocal(item.due_date) : null
    const isOverdue = dueDate && dueDate < now
    const isUrgent = dueDate && dueDate > now && (dueDate.getTime() - now.getTime()) / (1000 * 3600 * 24) <= 3

    // Installment logic
    const installmentsTotal = item.installment_count || 1
    const amountPerInstallment = installmentsTotal > 1 ? (item.total_amount / installmentsTotal) : item.total_amount
    const installmentsPaid = Math.floor((item.paid_amount || 0) / (amountPerInstallment || 1))
    const isSinglePayment = installmentsTotal === 1

    // Next due date calculation based on start_date and paid installments
    const getNextDueDate = () => {
        if (item.status === 'paid' || !item.start_date) return null
        const start = parseDateLocal(item.start_date)
        return addMonths(start, installmentsPaid + 1)
    }

    const nextDueDate = getNextDueDate()
    const isNearNextDue = nextDueDate && isBefore(nextDueDate, addDays(new Date(), 7)) && isAfter(nextDueDate, new Date())
    const isOverdueNextDue = nextDueDate && isBefore(nextDueDate, new Date())

    const isMine = !currentUserId || !item.user_id || item.user_id === currentUserId

    return (
        <Card className="overflow-hidden bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 transition-all duration-200">
            {/* Header - Always Visible */}
            <div
                onClick={() => setIsExpanded(!isExpanded)}
                className="p-3 sm:p-4 flex items-center justify-between cursor-pointer active:bg-gray-50 dark:active:bg-slate-800/50 select-none"
            >
                <div className="flex items-center gap-2.5 sm:gap-3">
                    <div className={`w-1 h-10 sm:h-12 rounded-full ${isPayable ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.3)]' : 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.3)]'}`} />
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                            <h4 className="font-extrabold text-gray-900 dark:text-white text-sm sm:text-base truncate">{item.person}</h4>

                            {/* Status Badges */}
                            {isBankDebt && (
                                <span className="flex items-center gap-1 text-[9px] font-black bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 rounded-md border border-blue-100/50 dark:border-blue-400/20 uppercase">
                                    <CreditCard size={10} strokeWidth={3} /> CRÉDITO
                                </span>
                            )}

                            {item.status === 'paid' ? (
                                <span className="text-[9px] font-black px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-md border border-emerald-100/50 dark:border-emerald-400/20 uppercase">
                                    PAGADO
                                </span>
                            ) : (
                                <>
                                    {isOverdue && (
                                        <span className="flex items-center gap-1 text-[9px] font-black bg-red-50 dark:bg-red-900/40 text-red-600 dark:text-red-400 px-1.5 py-0.5 rounded-md border border-red-100/50 dark:border-red-400/20 uppercase">
                                            <AlertCircle size={10} strokeWidth={3} /> VENCIDO
                                        </span>
                                    )}
                                    {isUrgent && !isOverdue && (
                                        <span className="flex items-center gap-1 text-[9px] font-black bg-amber-50 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 rounded-md border border-amber-100/50 dark:border-amber-400/20 uppercase">
                                            <Clock size={10} strokeWidth={3} /> PRÓXIMO
                                        </span>
                                    )}
                                    {!isSinglePayment && nextDueDate && (
                                        <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md border uppercase flex items-center gap-1 ${isOverdueNextDue ? 'bg-red-50 dark:bg-red-900/40 text-red-600 dark:text-red-400 border-red-100/50 dark:border-red-400/20 animate-pulse' :
                                            isNearNextDue ? 'bg-amber-50 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 border-amber-100/50 dark:border-amber-400/20' :
                                                'bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 border-emerald-100/50 dark:border-emerald-400/20'
                                            }`}>
                                            <CalendarClock size={10} strokeWidth={3} />
                                            {format(nextDueDate, 'd MMM', { locale: es })}
                                        </span>
                                    )}
                                    {ownerName && (
                                        <span className={cn(
                                            "flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-black tracking-tighter border uppercase transition-all shadow-sm",
                                            isMine
                                                ? "bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 border-blue-100/50 dark:border-blue-400/20"
                                                : "bg-purple-50 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400 border-purple-100/50 dark:border-purple-400/20"
                                        )}>
                                            <UserCircle size={10} strokeWidth={3} />
                                            {ownerName}
                                        </span>
                                    )}
                                </>
                            )}
                        </div>
                        <p className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 line-clamp-1 italic opacity-80">{item.description || 'Sin descripción'}</p>
                    </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-3">
                    <div className="text-right">
                        <p className={`font-black text-sm sm:text-base ${isPayable ? 'text-red-600' : 'text-emerald-600'}`}>
                            <PrivacyMask>{formatExplicit(remaining, (item.currency || 'PEN') as any)}</PrivacyMask>
                        </p>
                        {isExpanded ? (
                            <p className="text-[9px] text-gray-400 uppercase font-bold tracking-tighter">Total: <PrivacyMask>{formatExplicit(item.total_amount, (item.currency || 'PEN') as any)}</PrivacyMask></p>
                        ) : (
                            <div className="flex justify-end gap-0.5 mt-0.5">
                                {Array.from({ length: installmentsTotal }).map((_, i) => (
                                    <div
                                        key={i}
                                        className={`w-1.5 h-1 rounded-full ${i < installmentsPaid ? (isPayable ? 'bg-red-500' : 'bg-emerald-500') : 'bg-gray-200 dark:bg-slate-800'}`}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                    <motion.div
                        animate={{ rotate: isExpanded ? 180 : 0 }}
                        transition={{ duration: 0.2 }}
                        className="text-gray-300 dark:text-gray-600"
                    >
                        <ChevronDown size={18} />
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
                        <div className="px-4 pb-4 pt-0 space-y-4 border-t border-gray-50 dark:border-slate-800/50 mt-2">
                            {item.description && (
                                <p className="text-sm text-gray-600 dark:text-gray-300 pt-3">
                                    {item.description}
                                </p>
                            )}

                            {isBankDebt && (
                                <div className="p-3 bg-blue-50 dark:bg-blue-900/10 rounded-xl border border-blue-100 dark:border-blue-900/30 flex justify-between items-center group/bankinfo">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-blue-100 dark:bg-blue-800 rounded-lg text-blue-600 dark:text-blue-400 group-hover/bankinfo:scale-110 transition-transform">
                                            <CalendarClock size={16} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Monto de cuota (Mes)</p>
                                            <p className="text-sm font-black text-blue-900 dark:text-blue-100 italic">
                                                <PrivacyMask>{formatExplicit(item.total_amount / (item.installment_count || 1), (item.currency || 'PEN') as any)}</PrivacyMask>
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[10px] text-blue-500/70 font-medium">Cuota 1 de {item.installment_count || 1}</p>
                                    </div>
                                </div>
                            )}

                            <div className="space-y-1">
                                <div className="flex justify-between text-[10px] font-bold uppercase text-gray-400">
                                    <span>Progreso de cuotas</span>
                                    <span>{installmentsPaid} / {installmentsTotal}</span>
                                </div>
                                <div className="flex gap-1 h-1.5 w-full bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                    {Array.from({ length: installmentsTotal }).map((_, i) => (
                                        <div
                                            key={i}
                                            className={`h-full flex-1 transition-all duration-500 ${i < installmentsPaid
                                                ? (isPayable ? 'bg-red-500' : 'bg-emerald-500')
                                                : 'bg-transparent'
                                                }`}
                                        />
                                    ))}
                                </div>
                            </div>

                            {!isMine ? (
                                <div className="space-y-3 pt-2">
                                    <div className="flex items-center justify-center gap-2 py-2.5 px-3 bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/50 dark:border-purple-800/40 rounded-xl text-purple-700 dark:text-purple-300 text-xs font-medium">
                                        <span className="text-sm">🔒</span>
                                        <span>Registrado por <strong>{ownerName || 'tu pareja'}</strong> (Solo lectura)</span>
                                    </div>
                                    <div className="flex justify-end">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); onViewHistory(item) }}
                                            className="px-3.5 py-2 rounded-xl border border-gray-200 dark:border-slate-700 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 flex items-center gap-2 transition-colors"
                                        >
                                            <History size={14} className="text-purple-500" /> Ver historial de abonos
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                                    <div className="flex items-center gap-1 bg-gray-50 dark:bg-slate-800/50 p-1 rounded-xl">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); onDelete(item) }}
                                            className="p-2 text-gray-400 hover:text-red-500 transition-colors"
                                            title="Eliminar"
                                        >
                                            <Trash2 size={16} />
                                        </button>

                                        <button
                                            onClick={(e) => { e.stopPropagation(); onViewHistory(item) }}
                                            className="p-2 text-gray-400 hover:text-blue-500 transition-colors"
                                            title="Ver historial de abonos"
                                        >
                                            <History size={16} />
                                        </button>

                                        <button
                                            onClick={async (e) => {
                                                e.stopPropagation()
                                                try {
                                                    setIsExportingPdf(true)
                                                    const payments = await debtService.getPaymentHistory(item.id)
                                                    await generateSingleDebtPdf(item, payments)
                                                    toast.success('Comprobante PDF generado 📄')
                                                } catch (error) {
                                                    console.error('Error generating single debt PDF:', error)
                                                    toast.error('Error al generar comprobante')
                                                } finally {
                                                    setIsExportingPdf(false)
                                                }
                                            }}
                                            disabled={isExportingPdf}
                                            className="p-2 text-gray-400 hover:text-emerald-500 transition-colors disabled:opacity-50"
                                            title="Descargar comprobante en PDF"
                                        >
                                            <FileDown size={16} className={isExportingPdf ? 'animate-bounce' : ''} />
                                        </button>

                                        <button
                                            onClick={(e) => { e.stopPropagation(); onEdit?.(item) }}
                                            className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                                            title="Editar"
                                        >
                                            <Edit2 size={16} />
                                        </button>

                                        {dueDate && (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    onCalendarSync?.(item)
                                                }}
                                                className="p-2 text-gray-400 hover:text-blue-500 transition-colors"
                                                title="Agendar en Google Calendar"
                                            >
                                                <Calendar size={16} />
                                            </button>
                                        )}

                                        {item.type === 'receivable' && (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    const remainingAmount = item.total_amount - (item.paid_amount || 0)
                                                    let message = ''
                                                    if (isOverdue) {
                                                        message = `Hola ${item.person}, te escribo para recordarte que el pago de ${getCurrencySymbol((item.currency || 'PEN') as CurrencyCode)} ${remainingAmount.toFixed(2)} venció el ${format(dueDate!, 'dd/MM')}. ¿Podrías confirmarme cuándo podrás realizarlo? 🙏`
                                                    } else if (dueDate) {
                                                        message = `Hola ${item.person}, recuerda que el pago de ${getCurrencySymbol((item.currency || 'PEN') as CurrencyCode)} ${remainingAmount.toFixed(2)} vence el próximo ${format(dueDate, 'dd/MM')}. ¡Gracias!`
                                                    } else {
                                                        message = `Hola ${item.person}, te escribo para coordinar el saldo pendiente de ${getCurrencySymbol((item.currency || 'PEN') as CurrencyCode)} ${remainingAmount.toFixed(2)}. Avísame, gracias.`
                                                    }
                                                    const url = `https://wa.me/?text=${encodeURIComponent(message)}`
                                                    window.open(url, '_blank')
                                                }}
                                                className="p-2 text-emerald-500 transition-colors"
                                                title="Cobrar por WhatsApp"
                                            >
                                                <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                                            </button>
                                        )}
                                    </div>

                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            onPayment(item)
                                        }}
                                        className={`px-5 py-2.5 rounded-xl text-white text-xs font-black uppercase tracking-widest shadow-lg transform active:scale-95 transition-all ${isPayable
                                            ? 'bg-red-600 hover:bg-red-700 shadow-red-500/20'
                                            : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20'
                                            }`}
                                    >
                                        {isBankDebt ? 'Pagar Tarjeta' : 'Abonar'}
                                    </button>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </Card>
    )
}
