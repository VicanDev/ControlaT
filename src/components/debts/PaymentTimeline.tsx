import { useState } from 'react'
import { useCurrency, getCurrencySymbol } from '../../context/CurrencyContext'
import { motion } from 'framer-motion'
import { Circle, CheckCircle2, DollarSign, Calendar, TrendingUp, FileDown, MessageCircle, Loader2 } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Debt } from '../../types/debt'
import type { DebtPayment } from '../../services/debts'
import type { CurrencyCode } from '../../types'
import { parseDateLocal } from '../../utils/dateParser'
import { generateSingleDebtPdf } from '../../utils/debtPdfGenerator'
import toast from 'react-hot-toast'

/** Parsea fecha YYYY-MM-DD en local; ISO timestamp usa new Date */
function toLocalDate(dateStr: string): Date {
    if (!dateStr) return new Date()
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return parseDateLocal(dateStr)
    return new Date(dateStr)
}

interface PaymentTimelineProps {
    debt: Debt
    payments: DebtPayment[]
}

export function PaymentTimeline({ debt, payments }: PaymentTimelineProps) {
    const { formatExplicit } = useCurrency()
    const currency = (debt.currency || 'PEN') as CurrencyCode
    const [isGeneratingPdf, setIsGeneratingPdf] = useState(false)

    const handleDownloadPdf = async () => {
        try {
            setIsGeneratingPdf(true)
            await generateSingleDebtPdf(debt, payments)
            toast.success('Comprobante PDF generado exitosamente 📄')
        } catch (error) {
            console.error('Error generating single debt pdf:', error)
            toast.error('Error al generar el comprobante PDF')
        } finally {
            setIsGeneratingPdf(false)
        }
    }

    const handleShareWhatsApp = () => {
        const symbol = getCurrencySymbol(currency)
        const remaining = Math.max(0, debt.total_amount - (debt.paid_amount || 0))
        const isPayable = debt.type === 'payable'

        let message = `📄 *ControlaT - Estado de Cuenta*\n`
        message += `👤 *${isPayable ? 'Acreedor' : 'Deudor'}:* ${debt.person}\n`
        if (debt.description) {
            message += `📝 *Concepto:* ${debt.description}\n`
        }
        message += `💰 *Monto Total:* ${symbol} ${Number(debt.total_amount).toFixed(2)}\n`
        message += `✅ *Total Abonado:* ${symbol} ${Number(debt.paid_amount || 0).toFixed(2)}\n`
        message += `⏳ *Saldo Pendiente:* ${symbol} ${remaining.toFixed(2)}\n`

        if (payments && payments.length > 0) {
            message += `\n📋 *Últimos Abonos:*\n`
            const recentPayments = [...payments]
                .sort((a, b) => new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime())
                .slice(0, 3)
            recentPayments.forEach(p => {
                const dateFmt = p.payment_date ? format(toLocalDate(String(p.payment_date)), 'dd/MM/yyyy') : '-'
                message += `• ${dateFmt}: ${symbol} ${Number(p.amount).toFixed(2)}${p.notes ? ` (${p.notes})` : ''}\n`
            })
        }

        message += `\n_Generado automáticamente desde ControlaT (controla-t.vercel.app)_`
        const url = `https://wa.me/?text=${encodeURIComponent(message)}`
        window.open(url, '_blank')
    }

    // Create timeline events
    const events = [
        {
            type: 'created',
            date: new Date(debt.created_at),
            amount: debt.total_amount,
            description: `Deuda creada: ${formatExplicit(debt.total_amount, currency)}`,
            icon: Circle,
            color: debt.type === 'receivable' ? 'emerald' : 'red'
        },
        ...payments.map(payment => ({
            type: 'payment',
            date: toLocalDate(String(payment.payment_date)),
            amount: payment.amount,
            description: `Pago: ${formatExplicit(payment.amount, currency)}`,
            icon: DollarSign,
            color: debt.type === 'receivable' ? 'emerald' : 'red',
            notes: payment.notes
        })),
    ]

    // Add prediction if exists
    if (debt.predicted_payment_date && debt.status === 'pending') {
        events.push({
            type: 'predicted',
            date: parseDateLocal(debt.predicted_payment_date),
            amount: debt.total_amount - debt.paid_amount,
            description: `Pago esperado: ${formatExplicit(debt.total_amount - debt.paid_amount, currency)}`,
            icon: TrendingUp,
            color: 'primary'
        })
    }

    // Add completed if paid
    if (debt.status === 'paid' && debt.paid_at) {
        events.push({
            type: 'completed',
            date: toLocalDate(String(debt.paid_at)),
            amount: 0,
            description: '¡Deuda saldada!',
            icon: CheckCircle2,
            color: 'emerald'
        })
    }

    // Sort by date
    events.sort((a, b) => a.date.getTime() - b.date.getTime())

    const getColorClasses = (color: string) => {
        const colors: Record<string, { bg: string, border: string, text: string, dot: string }> = {
            emerald: {
                bg: 'bg-emerald-50 dark:bg-emerald-900/20',
                border: 'border-emerald-200 dark:border-emerald-800',
                text: 'text-emerald-700 dark:text-emerald-400',
                dot: 'bg-emerald-500'
            },
            red: {
                bg: 'bg-red-50 dark:bg-red-900/20',
                border: 'border-red-200 dark:border-red-800',
                text: 'text-red-700 dark:text-red-400',
                dot: 'bg-red-500'
            },
            primary: {
                bg: 'bg-primary-50 dark:bg-primary-900/20',
                border: 'border-primary-200 dark:border-primary-800',
                text: 'text-primary-700 dark:text-primary-400',
                dot: 'bg-primary-500'
            }
        }
        return colors[color] || colors.primary
    }

    return (
        <div className="relative">
            {/* Vertical Line */}
            <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gradient-to-b from-gray-200 via-gray-300 to-transparent dark:from-slate-700 dark:via-slate-600" />

            {/* Events */}
            <div className="space-y-6">
                {events.map((event, index) => {
                    const Icon = event.icon
                    const colors = getColorClasses(event.color)
                    const isPredicted = event.type === 'predicted'
                    const isCompleted = event.type === 'completed'

                    return (
                        <motion.div
                            key={index}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.1 }}
                            className="relative pl-16"
                        >
                            {/* Icon Circle */}
                            <div className={`absolute left-0 w-12 h-12 rounded-full ${colors.bg} border-2 ${colors.border} flex items-center justify-center ${isPredicted ? 'opacity-60 border-dashed' : ''}`}>
                                <Icon className={`w-5 h-5 ${colors.text}`} />
                            </div>

                            {/* Connecting Dot */}
                            <div className={`absolute left-5 top-5 w-2 h-2 rounded-full ${colors.dot} ${isPredicted ? 'animate-pulse' : ''}`} />

                            {/* Content Card */}
                            <div className={`p-4 rounded-xl border ${colors.border} ${colors.bg} ${isPredicted ? 'border-dashed' : ''}`}>
                                <div className="flex items-start justify-between mb-2">
                                    <div>
                                        <p className={`font-semibold ${colors.text}`}>
                                            {event.description}
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1 mt-1">
                                            <Calendar className="w-3 h-3" />
                                            {format(event.date, "d 'de' MMMM, yyyy · HH:mm", { locale: es })}
                                        </p>
                                    </div>
                                    {isPredicted && debt.prediction_confidence && (
                                        <span className="text-xs px-2 py-1 rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400 font-medium">
                                            {debt.prediction_confidence}% confianza
                                        </span>
                                    )}
                                    {isCompleted && (
                                        <span className="text-xs px-2 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 font-medium">
                                            Completado
                                        </span>
                                    )}
                                </div>

                                {event.type === 'payment' && 'notes' in event && event.notes && (
                                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-2 pl-4 border-l-2 border-gray-200 dark:border-slate-700">
                                        {event.notes}
                                    </p>
                                )}
                            </div>
                        </motion.div>
                    )
                })}
            </div>

            {/* Summary */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: events.length * 0.1 + 0.2 }}
                className="mt-6 p-4 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-slate-800 dark:to-slate-900 rounded-xl border border-gray-200 dark:border-slate-700"
            >
                <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Monto Original</p>
                        <p className="font-bold text-sm text-gray-900 dark:text-white mt-1">
                            {formatExplicit(debt.total_amount, currency)}
                        </p>
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Pagado</p>
                        <p className="font-bold text-sm text-emerald-600 dark:text-emerald-400 mt-1">
                            {formatExplicit(debt.paid_amount || 0, currency)}
                        </p>
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Restante</p>
                        <p className="font-bold text-sm text-red-600 dark:text-red-400 mt-1">
                            {formatExplicit(debt.total_amount - (debt.paid_amount || 0), currency)}
                        </p>
                    </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                    <div className="flex justify-between items-center mb-1">
                        <span className="text-xs text-gray-500">Progreso</span>
                        <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                            {Math.round(((debt.paid_amount || 0) / (debt.total_amount || 1)) * 100)}%
                        </span>
                    </div>
                    <div className="h-2 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min(100, Math.round(((debt.paid_amount || 0) / (debt.total_amount || 1)) * 100))}%` }}
                            transition={{ duration: 1, ease: 'easeOut' }}
                            className={`h-full ${debt.type === 'receivable' ? 'bg-emerald-500' : 'bg-red-500'}`}
                        />
                    </div>
                </div>

                {/* Actions: PDF Voucher & WhatsApp Sharing */}
                <div className="mt-5 pt-4 border-t border-gray-200/70 dark:border-slate-700/70 flex flex-col sm:flex-row gap-2.5">
                    <button
                        onClick={handleDownloadPdf}
                        disabled={isGeneratingPdf}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-bold transition-all shadow-sm active:scale-[0.98] disabled:opacity-50"
                    >
                        {isGeneratingPdf ? (
                            <Loader2 className="w-4 h-4 animate-spin text-white" />
                        ) : (
                            <FileDown className="w-4 h-4 text-emerald-400" />
                        )}
                        <span>{isGeneratingPdf ? 'Generando...' : 'Descargar Estado de Cuenta (PDF)'}</span>
                    </button>

                    <button
                        onClick={handleShareWhatsApp}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-sm shadow-emerald-500/20 active:scale-[0.98]"
                        title="Enviar resumen por WhatsApp"
                    >
                        <MessageCircle className="w-4 h-4" />
                        <span>WhatsApp</span>
                    </button>
                </div>
            </motion.div>
        </div>
    )
}
