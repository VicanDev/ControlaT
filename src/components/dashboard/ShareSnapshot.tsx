import { forwardRef } from 'react'
import { TrendingUp, TrendingDown } from 'lucide-react'
import { getUserLocale } from '../../utils/locale'

interface ShareSnapshotProps {
    stats: {
        balance: number
        income: number
        expense: number
    }
    currency: string
    userName: string
    date: string
}

export const ShareSnapshot = forwardRef<HTMLDivElement, ShareSnapshotProps>(({ stats, currency, userName, date }, ref) => {
    const formatMoney = (amount: number) => {
        return amount.toLocaleString(getUserLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    }

    return (
        <div ref={ref} className="w-[400px] bg-slate-950 text-white p-8 rounded-3xl relative overflow-hidden font-sans" style={{ position: 'fixed', left: '-9999px', top: 0 }}>
            {/* Background Effects */}
            <div className="absolute top-[-50px] right-[-50px] w-64 h-64 bg-indigo-600/30 rounded-full blur-[80px]" />
            <div className="absolute bottom-[-50px] left-[-50px] w-64 h-64 bg-emerald-600/20 rounded-full blur-[80px]" />

            {/* Header */}
            <div className="relative z-10 flex justify-between items-center mb-8">
                <div className="flex items-center gap-2">
                    <img src="/logo.png" alt="Logo" className="w-8 h-8 object-contain" />
                    <span className="font-bold text-lg tracking-tight">ControlaT</span>
                </div>
                <div className="text-xs font-medium text-gray-400 bg-white/10 px-3 py-1 rounded-full backdrop-blur-sm">
                    {date}
                </div>
            </div>

            {/* Main Balance */}
            <div className="relative z-10 text-center mb-10">
                <p className="text-gray-400 text-sm uppercase tracking-widest font-semibold mb-2">Balance Total</p>
                <h2 className="text-5xl font-black tracking-tighter bg-clip-text text-transparent bg-gradient-to-br from-white to-gray-400">
                    {currency} {formatMoney(stats.balance)}
                </h2>
                <div className="mt-2 text-sm text-gray-500">
                    Resumen Financiero de {userName}
                </div>
            </div>

            {/* Stats Grid */}
            <div className="relative z-10 grid grid-cols-2 gap-4">
                {/* Income */}
                <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 flex flex-col items-center justify-center gap-1">
                    <div className="p-2 bg-emerald-500/20 rounded-full mb-1">
                        <TrendingUp size={16} className="text-emerald-400" />
                    </div>
                    <span className="text-emerald-400 text-xs font-bold uppercase tracking-wider">Ingresos</span>
                    <span className="text-xl font-bold text-white">{currency} {formatMoney(stats.income)}</span>
                </div>

                {/* Expenses */}
                <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 flex flex-col items-center justify-center gap-1">
                    <div className="p-2 bg-red-500/20 rounded-full mb-1">
                        <TrendingDown size={16} className="text-red-400" />
                    </div>
                    <span className="text-red-400 text-xs font-bold uppercase tracking-wider">Gastos</span>
                    <span className="text-xl font-bold text-white">{currency} {formatMoney(stats.expense)}</span>
                </div>
            </div>

            {/* Footer */}
            <div className="relative z-10 mt-8 pt-6 border-t border-white/5 flex justify-between items-center">
                <p className="text-[10px] text-gray-500">
                    Generado automáticamente
                </p>
                <p className="text-[10px] text-indigo-400 font-bold">
                    www.controlat.app
                </p>
            </div>
        </div>
    )
})

ShareSnapshot.displayName = 'ShareSnapshot'
