import { motion } from 'framer-motion'
import { TrendingUp, TrendingDown, Users, Clock, AlertCircle } from 'lucide-react'
import { useCurrency } from '../../context/CurrencyContext'
import { PrivacyMask } from '../ui/PrivacyMask'
import { parseDateLocal } from '../../utils/dateParser'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Debt } from '../../types/debt'

interface DebtsOverviewWidgetProps {
    debts: Debt[]
}

export function DebtsOverviewWidget({ debts }: DebtsOverviewWidgetProps) {
    const { format: formatMoney } = useCurrency()

    // Calculate metrics
    const activeDebts = debts.filter(d => d.status === 'pending')
    const receivables = activeDebts.filter(d => d.type === 'receivable')
    const payables = activeDebts.filter(d => d.type === 'payable')

    const totalReceivable = receivables.reduce((acc, d) => acc + (d.amount - d.paid_amount), 0)
    const totalPayable = payables.reduce((acc, d) => acc + (d.amount - d.paid_amount), 0)

    // Upcoming due dates (next 7 days) — due_date es YYYY-MM-DD: parseDateLocal evita desplazamiento UTC
    const now = new Date()
    const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
    const upcomingDue = activeDebts.filter(d =>
        d.due_date &&
        parseDateLocal(d.due_date) <= weekFromNow &&
        parseDateLocal(d.due_date) >= now
    ).sort((a, b) => parseDateLocal(a.due_date!).getTime() - parseDateLocal(b.due_date!).getTime())

    // Overdue debts
    const overdue = activeDebts.filter(d =>
        d.due_date &&
        parseDateLocal(d.due_date) < now
    )

    // Contacts with highest debts
    const contactTotals = activeDebts.reduce((acc, debt) => {
        const remaining = debt.amount - debt.paid_amount
        if (!acc[debt.person]) {
            acc[debt.person] = { total: 0, count: 0, type: debt.type }
        }
        acc[debt.person].total += remaining
        acc[debt.person].count += 1
        return acc
    }, {} as Record<string, { total: number, count: number, type: string }>)

    const topContacts = Object.entries(contactTotals)
        .sort(([, a], [, b]) => b.total - a.total)
        .slice(0, 3)

    return (
        <div className="space-y-4">
            {/* Main Metrics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Receivables Card */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 p-6 text-white shadow-lg"
                >
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16" />
                    <div className="relative z-10">
                        <div className="flex items-center justify-between mb-4">
                            <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                                <TrendingUp className="w-6 h-6" />
                            </div>
                            <span className="text-xs bg-white/20 px-3 py-1 rounded-full backdrop-blur-sm">
                                {receivables.length} {receivables.length === 1 ? 'préstamo' : 'préstamos'}
                            </span>
                        </div>
                        <p className="text-sm text-emerald-100 mb-1">Por Cobrar</p>
                        <p className="text-3xl font-bold">
                            <PrivacyMask>{formatMoney(totalReceivable)}</PrivacyMask>
                        </p>
                    </div>
                </motion.div>

                {/* Payables Card */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 p-6 text-white shadow-lg"
                >
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16" />
                    <div className="relative z-10">
                        <div className="flex items-center justify-between mb-4">
                            <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                                <TrendingDown className="w-6 h-6" />
                            </div>
                            <span className="text-xs bg-white/20 px-3 py-1 rounded-full backdrop-blur-sm">
                                {payables.length} {payables.length === 1 ? 'deuda' : 'deudas'}
                            </span>
                        </div>
                        <p className="text-sm text-red-100 mb-1">Por Pagar</p>
                        <p className="text-3xl font-bold">
                            <PrivacyMask>{formatMoney(totalPayable)}</PrivacyMask>
                        </p>
                    </div>
                </motion.div>
            </div>

            {/* Upcoming & Overdue */}
            {(upcomingDue.length > 0 || overdue.length > 0) && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-gray-200 dark:border-slate-700 shadow-sm"
                >
                    <div className="flex items-center gap-2 mb-4">
                        <Clock className="w-5 h-5 text-amber-600" />
                        <h3 className="font-semibold text-gray-900 dark:text-white">
                            Próximos Vencimientos
                        </h3>
                    </div>

                    {/* Overdue */}
                    {overdue.length > 0 && (
                        <div className="mb-3">
                            <div className="flex items-center gap-2 mb-2">
                                <AlertCircle className="w-4 h-4 text-red-500" />
                                <span className="text-xs font-medium text-red-600 dark:text-red-400">
                                    {overdue.length} Vencida{overdue.length > 1 ? 's' : ''}
                                </span>
                            </div>
                            {overdue.slice(0, 2).map((debt, i) => (
                                <motion.div
                                    key={debt.id}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.3 + i * 0.1 }}
                                    className="flex items-center justify-between py-2 px-3 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800 mb-2"
                                >
                                    <div className="flex-1">
                                        <p className="font-medium text-sm text-gray-900 dark:text-white">
                                            {debt.person}
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            Venció: {format(parseDateLocal(debt.due_date!), 'd MMM yyyy', { locale: es })}
                                        </p>
                                    </div>
                                    <p className="font-bold text-sm text-red-600 dark:text-red-400">
                                        {formatMoney(debt.amount - debt.paid_amount)}
                                    </p>
                                </motion.div>
                            ))}
                        </div>
                    )}

                    {/* Upcoming */}
                    {upcomingDue.length > 0 && (
                        <div>
                            {upcomingDue.slice(0, 3).map((debt, i) => (
                                <motion.div
                                    key={debt.id}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.3 + (overdue.length * 0.1) + i * 0.1 }}
                                    className="flex items-center justify-between py-2 px-3 hover:bg-gray-50 dark:hover:bg-slate-800 rounded-lg transition-colors mb-1"
                                >
                                    <div className="flex-1">
                                        <p className="font-medium text-sm text-gray-900 dark:text-white">
                                            {debt.person}
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            Vence: {format(parseDateLocal(debt.due_date!), 'd MMM yyyy', { locale: es })}
                                        </p>
                                    </div>
                                    <p className="font-bold text-sm text-gray-700 dark:text-gray-300">
                                        {formatMoney(debt.amount - debt.paid_amount)}
                                    </p>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </motion.div>
            )}

            {/* Top Contacts */}
            {topContacts.length > 0 && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                    className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-gray-200 dark:border-slate-700 shadow-sm"
                >
                    <div className="flex items-center gap-2 mb-4">
                        <Users className="w-5 h-5 text-primary-600" />
                        <h3 className="font-semibold text-gray-900 dark:text-white">
                            Principales Contactos
                        </h3>
                    </div>

                    <div className="space-y-2">
                        {topContacts.map(([person, data], i) => (
                            <motion.div
                                key={person}
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.5 + i * 0.1 }}
                                className="flex items-center justify-between p-3 bg-gradient-to-r from-gray-50 to-transparent dark:from-slate-800 dark:to-transparent rounded-xl border border-gray-100 dark:border-slate-800"
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white ${data.type === 'receivable' ? 'bg-emerald-500' : 'bg-red-500'
                                        }`}>
                                        {person.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                        <p className="font-medium text-sm text-gray-900 dark:text-white">
                                            {person}
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            {data.count} {data.count === 1 ? 'registro' : 'registros'}
                                        </p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className={`font-bold text-sm ${data.type === 'receivable'
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-red-600 dark:text-red-400'
                                        }`}>
                                        {formatMoney(data.total)}
                                    </p>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </motion.div>
            )}

            {/* Empty State */}
            {activeDebts.length === 0 && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-gray-300 dark:border-slate-700"
                >
                    <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                    <p className="text-gray-600 dark:text-gray-400 font-medium">
                        No tienes deudas activas
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">
                        ¡Excelente! Tu situación financiera está limpia.
                    </p>
                </motion.div>
            )}
        </div>
    )
}
