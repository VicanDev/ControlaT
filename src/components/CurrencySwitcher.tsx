import { useCurrency, type CurrencyCode } from '../context/CurrencyContext'
import { Coins, Check } from 'lucide-react'
import { useState, useRef, useEffect } from 'react'

export function CurrencySwitcher() {
    const { currency, setCurrency, rates, updateRate } = useCurrency()
    const [isOpen, setIsOpen] = useState(false)
    const [editingRateFor, setEditingRateFor] = useState<CurrencyCode | null>(null)
    const [tempRate, setTempRate] = useState('')
    const dropdownRef = useRef<HTMLDivElement>(null)

    const currencies: { code: CurrencyCode, name: string, symbol: string }[] = [
        { code: 'PEN', name: 'Soles', symbol: 'S/.' },
        { code: 'USD', name: 'Dólares', symbol: '$' },
        { code: 'EUR', name: 'Euros', symbol: '€' }
    ]

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false)
                setEditingRateFor(null)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    const handleSelect = (code: CurrencyCode) => {
        if (code === 'PEN') {
            setCurrency(code)
            setIsOpen(false)
            return
        }

        // Open rate editor within the dropdown
        setEditingRateFor(code)
        setTempRate(rates[code].toString())
    }

    const handleConfirmRate = () => {
        if (editingRateFor && tempRate) {
            const parsed = parseFloat(tempRate)
            if (!isNaN(parsed) && parsed > 0) {
                updateRate(editingRateFor, parsed)
                setCurrency(editingRateFor)
                setIsOpen(false)
                setEditingRateFor(null)
            }
        }
    }

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                type="button"
                onClick={() => {
                    setIsOpen(!isOpen)
                    setEditingRateFor(null)
                }}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 border border-gray-200 dark:border-slate-700 transition-all text-xs font-bold text-gray-900 dark:text-white shadow-sm cursor-pointer"
            >
                <div className="p-1 bg-emerald-100 dark:bg-emerald-500/20 rounded-lg text-emerald-600 dark:text-emerald-400">
                    <Coins size={14} />
                </div>
                <span>{currency}</span>
            </button>

            {isOpen && (
                <div className="absolute top-full right-0 mt-2 w-64 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-slate-700/80 overflow-hidden z-50 p-1.5 animate-in fade-in zoom-in-95 duration-150">
                    {editingRateFor ? (
                        <div className="p-3">
                            <p className="text-xs text-gray-700 dark:text-slate-300 mb-2 font-medium">
                                Tasa de cambio para <strong className="text-emerald-500">{editingRateFor}</strong> hoy:
                            </p>
                            <div className="flex gap-2">
                                <input
                                    type="number"
                                    autoFocus
                                    step="0.01"
                                    value={tempRate}
                                    onChange={(e) => setTempRate(e.target.value)}
                                    className="w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-950 px-3 py-1.5 text-sm font-bold text-center text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                    onKeyDown={(e) => e.key === 'Enter' && handleConfirmRate()}
                                />
                                <button
                                    type="button"
                                    onClick={handleConfirmRate}
                                    className="bg-emerald-500 text-slate-950 p-2 rounded-xl hover:bg-emerald-400 font-bold transition-colors cursor-pointer shadow-md"
                                >
                                    <Check size={16} className="stroke-[3]" />
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-1">
                            {currencies.map((c) => (
                                <button
                                    key={c.code}
                                    type="button"
                                    onClick={() => handleSelect(c.code)}
                                    className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm rounded-xl transition-all cursor-pointer ${currency === c.code
                                        ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-bold'
                                        : 'text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 font-medium'
                                        }`}
                                >
                                    <span className="flex items-center gap-2.5">
                                        <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">{c.symbol}</span>
                                        <span className="text-gray-900 dark:text-white font-medium">{c.name}</span>
                                        <span className="text-xs text-gray-400 dark:text-slate-400 font-bold">({c.code})</span>
                                    </span>
                                    {currency === c.code && <Check size={16} className="text-emerald-500 stroke-[2.5]" />}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
