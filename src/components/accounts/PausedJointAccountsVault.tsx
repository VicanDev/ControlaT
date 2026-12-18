import { useState } from 'react'
import type { Account, CurrencyCode } from '../../types'
import { useCurrency } from '../../context/CurrencyContext'
import { PrivacyMask } from '../ui/PrivacyMask'
import { Button } from '../ui/Button'
import { Lock, Sparkles, ChevronDown, ChevronUp, Landmark, History } from 'lucide-react'
import { cn } from '../../lib/utils'

interface PausedJointAccountsVaultProps {
    accounts: Account[]
    isLoading?: boolean
    onConvertClick: (account: Account) => void
    onViewTransactions?: (account: Account) => void
    className?: string
}

export function PausedJointAccountsVault({
    accounts,
    isLoading,
    onConvertClick,
    onViewTransactions,
    className
}: PausedJointAccountsVaultProps) {
    const { formatExplicit } = useCurrency()
    const [isExpanded, setIsExpanded] = useState(true)

    if (isLoading || accounts.length === 0) return null

    return (
        <div
            className={cn(
                "rounded-3xl border border-amber-200/70 dark:border-amber-900/40 bg-gradient-to-br from-amber-50/40 via-white to-orange-50/30 dark:from-amber-950/20 dark:via-slate-900 dark:to-orange-950/10 p-5 sm:p-6 shadow-sm space-y-4",
                className
            )}
        >
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-2xl bg-amber-500/10 dark:bg-amber-400/10 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                        <Lock size={22} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                                Cuentas Compartidas de Pareja (En Pausa)
                            </h3>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/40">
                                {accounts.length} {accounts.length === 1 ? 'cuenta' : 'cuentas'}
                            </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                            Estas cuentas compartidas se crearon en el <strong>Mundo Pareja</strong>. Están congeladas de forma segura. Puedes convertirlas a tu cuenta personal o mantenerlas aquí intactas para cuando vuelvas a <strong>ControlaTodo</strong>.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => setIsExpanded(!isExpanded)}
                    className="self-end sm:self-center flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white px-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                    {isExpanded ? (
                        <>
                            Ocultar <ChevronUp size={16} />
                        </>
                    ) : (
                        <>
                            Mostrar <ChevronDown size={16} />
                        </>
                    )}
                </button>
            </div>

            {/* Grid de cuentas en pausa */}
            {isExpanded && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                    {accounts.map((account) => (
                        <div
                            key={account.id}
                            className="p-5 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between space-y-4 hover:border-amber-300 dark:hover:border-amber-700/60 transition-all"
                        >
                            <div className="space-y-3">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2.5">
                                        <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                            <Landmark size={18} />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                                                {account.name}
                                            </h4>
                                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                                {account.type === 'credit' ? 'Tarjeta de Crédito' : account.type === 'savings' ? 'Cuenta de Ahorros' : account.type === 'cash' ? 'Efectivo' : 'Cuenta de Débito'} • {account.currency || 'PEN'}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-lg border border-amber-200/50 dark:border-amber-800/30">
                                        <Lock size={10} /> Pausa
                                    </span>
                                </div>

                                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-baseline justify-between">
                                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                                        Saldo congelado
                                    </span>
                                    <span className="text-base font-black text-slate-900 dark:text-white">
                                        <PrivacyMask>
                                            {formatExplicit(account.balance ?? 0, (account.currency || 'PEN') as CurrencyCode)}
                                        </PrivacyMask>
                                    </span>
                                </div>
                            </div>

                            {/* Botones de acción */}
                            <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
                                {onViewTransactions && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => onViewTransactions(account)}
                                        className="w-full sm:w-auto flex-1 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold rounded-xl py-2"
                                    >
                                        <History size={14} className="mr-1.5" />
                                        Historial
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => onConvertClick(account)}
                                    className="w-full sm:w-auto flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold shadow-md shadow-blue-500/20 rounded-xl py-2"
                                >
                                    <Sparkles size={14} className="mr-1.5" />
                                    Convertir a Personal
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}
