
import type { Account } from '../../types'
import { useCurrency } from '../../context/CurrencyContext'
import { CreditCard as CardIcon, Wallet, Landmark, PiggyBank, Users, Archive } from 'lucide-react'
import { PrivacyMask } from '../ui/PrivacyMask'
import { cn } from '../../lib/utils'

interface CreditCardProps {
    account: Account
    onClick?: () => void
    detailed?: boolean
    ownerName?: string
    isOwn?: boolean
    onPay?: (account: Account) => void
    onSetDefault?: (account: Account) => void
    /** Si es true, la tarjeta se muestra atenuada y con badge "Archivada" */
    archived?: boolean
}

export function CreditCard({ account, onClick, ownerName, isOwn, onPay, onSetDefault, archived }: CreditCardProps) {
    // ... existing hook ...
    const { formatExplicit } = useCurrency()

    // ... existing getGradient ...
    const getGradient = () => {
        if (account.color) {
            if (account.color.startsWith('linear-gradient')) return { background: account.color }
            return { background: `linear-gradient(135deg, ${account.color} 0%, ${account.color}dd 100%)` }
        }
        switch (account.type) {
            case 'credit': return { background: 'linear-gradient(135deg, #0f172a 0%, #334155 100%)' }
            case 'debit': return { background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)' }
            case 'savings': return { background: 'linear-gradient(135deg, #059669 0%, #065f46 100%)' }
            case 'cash': return { background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)' }
            default: return { background: 'linear-gradient(135deg, #4f46e5 0%, #4338ca 100%)' }
        }
    }

    // ... existing getIcon ...
    const getIcon = () => {
        switch (account.type) {
            case 'credit': return <CardIcon size={20} className="text-white/90" />
            case 'debit': return <Landmark size={20} className="text-white/90" />
            case 'savings': return <PiggyBank size={20} className="text-white/90" />
            case 'cash': return <Wallet size={20} className="text-white/90" />
            default: return <Wallet size={20} className="text-white/90" />
        }
    }

    const isCredit = account.type === 'credit'
    const limit = account.credit_limit || 0
    const available = isCredit ? (limit - (account.balance || 0)) : (account.balance || 0)
    const usagePercent = isCredit && limit > 0 ? ((account.balance || 0) / limit) * 100 : 0
    const isNearLimit = isCredit && usagePercent > 85
    const isShared = Boolean(account.is_shared)

    return (
        <div
            onClick={onClick}
            className={cn(
                "group relative rounded-[2.5rem] p-6 shadow-sm hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-500 cursor-pointer overflow-hidden flex flex-col justify-between min-h-[210px] h-full",
                !account.color && "bg-white dark:bg-slate-900 border border-gray-100 dark:border-white/5",
                archived && "opacity-75 ring-2 ring-dashed ring-slate-300 dark:ring-slate-600"
            )}
            style={account.color ? getGradient() : {}}
        >
            {/* Background elements for premium feel (Subtle overlay for texture) */}
            {account.color && (
                <div className="absolute inset-0 bg-black/10 mix-blend-overlay pointer-events-none" />
            )}
            {archived && (
                <div className="absolute inset-0 bg-slate-900/20 dark:bg-slate-950/40 pointer-events-none z-[5]" />
            )}
            <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 blur-3xl rounded-full -mr-20 -mt-20 group-hover:bg-white/20 transition-colors" />

            <div className="relative z-10">
                {/* Header Section */}
                <div className="flex justify-between items-start mb-6">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className={cn(
                                "text-[10px] font-black uppercase tracking-widest",
                                account.color ? "text-white" : "text-gray-400 dark:text-gray-500"
                            )}>
                                {account.type === 'credit' ? 'Crédito' : (account.type === 'cash' ? 'Efectivo' : 'Débito')}
                            </span>

                            {account.is_default && (
                                <span className="flex items-center gap-1 px-2 py-0.5 rounded-lg text-[9px] font-black tracking-tighter bg-amber-400/90 text-amber-950 shadow-sm border border-amber-300 uppercase">
                                    ⭐ Predeterminada
                                </span>
                            )}

                            {!account.is_default && onSetDefault && !archived && isOwn !== false && (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        onSetDefault(account)
                                    }}
                                    className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-[8px] font-black tracking-tighter border uppercase transition-all opacity-0 group-hover:opacity-100 bg-white/20 hover:bg-amber-400 hover:text-amber-950 text-white border-white/20"
                                    title="Marcar como predeterminada para WhatsApp"
                                >
                                    ⭐ Hacer predeterminada
                                </button>
                            )}
                            {archived && (
                                <span className={cn(
                                    "flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-[8px] font-black tracking-tighter border uppercase transition-all shadow-sm",
                                    account.color
                                        ? "bg-black/20 backdrop-blur-md border border-white/10 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]"
                                        : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-600"
                                )}>
                                    <Archive size={10} />
                                    Archivada
                                </span>
                            )}
                            {!archived && (isShared || Boolean(ownerName)) && (
                                <span className={cn(
                                    "flex items-center gap-1 px-2 py-0.5 rounded-lg text-[8px] font-black tracking-tighter border uppercase transition-all shadow-sm",
                                    account.color 
                                        ? "bg-white/20 backdrop-blur-md border border-white/20 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]"
                                        : (isShared
                                            ? "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-400/10"
                                            : isOwn
                                                ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-400/10"
                                                : "bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 border-purple-100 dark:border-purple-400/10"
                                        )
                                )}>
                                    {isShared ? (
                                        <>
                                            <Users size={10} />
                                            COMPARTIDO
                                        </>
                                    ) : (
                                        <>
                                            {(ownerName || (isOwn ? 'TÚ' : 'PAREJA')).toUpperCase()}
                                        </>
                                    )}
                                </span>
                            )}
                        </div>
                        <h3 className={cn(
                            "text-xl font-black tracking-tight transition-colors truncate",
                            account.color ? "text-white" : "text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400"
                        )}>
                            {account.name}
                        </h3>
                    </div>
                    <div className={cn(
                        "h-12 w-12 rounded-2xl flex items-center justify-center shadow-sm border transition-all duration-300 group-hover:scale-110 group-hover:rotate-3",
                        account.color
                            ? "bg-white/20 text-white border-white/20 backdrop-blur-md"
                            : "bg-gray-50 dark:bg-slate-800 text-gray-400 dark:text-gray-500 border-gray-100 dark:border-white/5"
                    )}>
                        <div className={cn(!account.color && "text-blue-600 dark:text-blue-400")}>
                            {getIcon()}
                        </div>
                    </div>
                </div>

                {/* Card Elements (Chip) */}
                {(account.type === 'credit' || account.type === 'debit') && (
                    <div className="flex items-center gap-3 mb-6">
                        <div className="h-7 w-10 rounded-lg bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-500 shadow-sm border border-amber-600/10 flex items-center justify-center overflow-hidden">
                            <div className="w-full h-px bg-black/10 absolute rotate-45" />
                        </div>
                        <div className="flex flex-col gap-0.5 opacity-10">
                            <div className="h-1 w-6 bg-current rounded-full" />
                            <div className="h-1 w-4 bg-current rounded-full" />
                        </div>
                    </div>
                )}
            </div>

            {/* Bottom Section */}
            <div className="relative z-10">
                <div className="flex justify-between items-end">
                    <div className="space-y-0.5">
                        <p className={cn(
                            "text-[10px] font-black uppercase tracking-widest",
                            account.color ? "text-white/70" : "text-gray-400 dark:text-gray-500"
                        )}>
                            {isCredit ? 'Disponible' : 'Saldo Total'}
                        </p>
                        <p className={cn(
                            "text-2xl font-black tracking-tighter",
                            account.color ? "text-white" : "text-gray-900 dark:text-white"
                        )}>
                            <PrivacyMask>{formatExplicit(available, account.currency as any)}</PrivacyMask>
                        </p>
                    </div>

                    {isCredit && (
                        <div className="flex flex-col items-end gap-1.5">
                            <div className="text-right">
                                <p className={cn(
                                    "text-[9px] font-black uppercase tracking-widest",
                                    account.color ? "text-white/60" : "text-gray-400"
                                )}>Utilizado</p>
                                <p className={cn(
                                    "text-sm font-black",
                                    account.color ? "text-white/90" : "text-gray-700 dark:text-gray-300"
                                )}>
                                    <PrivacyMask>{formatExplicit(account.balance || 0, account.currency as any)}</PrivacyMask>
                                </p>
                            </div>
                            {onPay && (
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        onPay(account)
                                    }}
                                    className={cn(
                                        "px-3 py-1 text-[10px] font-black rounded-lg shadow-lg transition-all active:scale-95 uppercase tracking-tighter",
                                        account.color
                                            ? "bg-white text-gray-900 hover:bg-gray-100"
                                            : "bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20"
                                    )}
                                >
                                    Pagar Tarjeta
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {/* Progress Bar for Credit */}
                {isCredit && (
                    <div className="mt-4 space-y-1.5">
                        <div className="h-2 w-full bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden border border-gray-200/50 dark:border-white/5">
                            <div
                                className={cn(
                                    "h-full rounded-full transition-all duration-1000",
                                    isNearLimit
                                        ? 'bg-gradient-to-r from-red-500 to-rose-600'
                                        : account.color
                                            ? 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.5)]'
                                            : 'bg-gradient-to-r from-blue-500 to-indigo-600'
                                )}
                                style={{ width: `${Math.min(usagePercent, 100)}%` }}
                            />
                        </div>
                        <div className={cn(
                            "flex justify-between items-center text-[9px] font-black uppercase tracking-widest",
                            account.color ? "text-white/60" : "text-gray-400 dark:text-gray-500"
                        )}>
                            <span>Límite: <PrivacyMask>{formatExplicit(limit, account.currency as any)}</PrivacyMask></span>
                            <span className={isNearLimit ? (account.color ? 'text-white' : 'text-red-500') : (account.color ? 'text-white' : 'text-blue-500')}>{Math.round(usagePercent)}%</span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
