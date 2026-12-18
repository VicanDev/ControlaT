import { useRef } from 'react'
import { useAccounts } from '../../hooks/useAccounts'
import { useCurrency } from '../../context/CurrencyContext'
import { motion } from 'framer-motion'
import { Landmark, Wallet, CreditCard, PiggyBank, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react'
import type { Account } from '../../types'

export function AccountBalanceHeader() {
    const { accounts, isLoading } = useAccounts()
    const { formatExplicit } = useCurrency()
    const scrollContainerRef = useRef<HTMLDivElement>(null)

    const scroll = (direction: 'left' | 'right') => {
        if (scrollContainerRef.current) {
            const scrollAmount = 240 // Card width (220) + gap (16) roughly
            const currentScroll = scrollContainerRef.current.scrollLeft
            const targetScroll = direction === 'left'
                ? currentScroll - scrollAmount
                : currentScroll + scrollAmount

            scrollContainerRef.current.scrollTo({
                left: targetScroll,
                behavior: 'smooth'
            })
        }
    }

    const getIcon = (type: Account['type']) => {
        switch (type) {
            case 'credit': return <CreditCard size={18} />
            case 'debit': return <Landmark size={18} />
            case 'savings': return <PiggyBank size={18} />
            default: return <Wallet size={18} />
        }
    }

    const getBgStyle = (acc: Account) => {
        if (!acc.color) return 'bg-primary-500'
        return acc.color
    }

    const getSolidColor = (acc: Account): string => {
        const c = String(acc.color || '')
        if (!c) return '#3b82f6' // blue-500 fallback
        const hex = c.match(/#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/)
        return hex ? `#${hex[1]}` : '#3b82f6'
    }

    if (isLoading) {
        return (
            <div className="flex gap-4 overflow-x-auto pb-4 custom-scrollbar">
                {[1, 2, 3].map(i => (
                    <div key={i} className="min-w-[200px] h-24 bg-gray-100 dark:bg-slate-800 rounded-2xl animate-pulse" />
                ))}
            </div>
        )
    }

    if (accounts.length === 0) return null

    return (
        <div className="space-y-2 mb-4">
            <div className="flex items-center justify-between px-0.5">
                <h3 className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles size={10} className="text-emerald-500/80" />
                    Tus Saldos en Tiempo Real
                </h3>
                <div className="flex gap-1.5">
                    <button
                        onClick={() => scroll('left')}
                        className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                        aria-label="Scroll left"
                    >
                        <ChevronLeft size={14} />
                    </button>
                    <button
                        onClick={() => scroll('right')}
                        className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                        aria-label="Scroll right"
                    >
                        <ChevronRight size={14} />
                    </button>
                </div>
            </div>

            <div
                ref={scrollContainerRef}
                className="flex gap-3 overflow-x-auto pb-2 custom-scrollbar snap-x scroll-smooth"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
            >
                {accounts.map((account) => {
                    const accColor = getBgStyle(account)
                    const solid = getSolidColor(account)
                    return (
                        <motion.div
                            key={account.id}
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            whileHover={{ y: -1 }}
                            style={{ borderTop: `3px solid ${solid}` }}
                            className="min-w-[200px] bg-white dark:bg-slate-900 rounded-xl p-3 border border-gray-100/80 dark:border-slate-800/80 shadow-sm flex flex-col justify-between snap-start relative overflow-hidden group"
                        >
                            <div
                                className="absolute -top-8 -right-8 w-20 h-20 rounded-full opacity-[0.04] dark:opacity-[0.06] group-hover:scale-150 transition-transform duration-500 blur-xl"
                                style={{ backgroundColor: solid }}
                            />

                            <div className="flex items-center gap-2.5 mb-1.5 relative z-10">
                                <div
                                    className="w-9 h-9 rounded-lg flex items-center justify-center text-white shadow-md"
                                    style={{ background: accColor }}
                                >
                                    {getIcon(account.type)}
                                </div>
                                <div className="overflow-hidden min-w-0">
                                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                        {account.name}
                                    </p>
                                    <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase">
                                        {account.type === 'debit' ? 'Débito' : account.type === 'credit' ? 'Crédito' : account.type === 'savings' ? 'Ahorro' : 'Efectivo'}
                                    </p>
                                </div>
                            </div>

                            <div className="pt-1.5 border-t border-gray-50 dark:border-slate-800/50 relative z-10">
                                <p className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                                    {formatExplicit(account.balance, account.currency as any)}
                                </p>
                            </div>
                        </motion.div>
                    )
                })}
            </div>
        </div>
    )
}
