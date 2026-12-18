// =====================================================
// ReportsCurrencyFilter - Filtro multimoneda
// 'Mi moneda' (conversión) + monedas que el usuario tiene en cuentas/transacciones
// =====================================================

import { getCurrencySymbol } from '../../context/CurrencyContext'
import type { CurrencyCode } from '../../types'

interface ReportsCurrencyFilterProps {
    value: CurrencyCode | 'base'
    onChange: (value: CurrencyCode | 'base') => void
    baseCurrency: CurrencyCode
    /** Monedas realmente usadas por el usuario (cuentas + transacciones). Si no se pasa, se muestra solo "Mi moneda". */
    availableCurrencies?: CurrencyCode[]
}

export function ReportsCurrencyFilter({ value, onChange, baseCurrency, availableCurrencies = [] }: ReportsCurrencyFilterProps) {
    const options = availableCurrencies.filter((c) => c !== baseCurrency)

    return (
        <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap">
                Ver en:
            </span>
            <select
                value={value}
                onChange={(e) => onChange(e.target.value as CurrencyCode | 'base')}
                className="px-3 py-2 rounded-xl text-sm font-bold bg-gray-100 dark:bg-slate-800 border-none focus:ring-2 focus:ring-blue-500/30 text-gray-900 dark:text-white"
            >
                <option value="base">Mi moneda ({getCurrencySymbol(baseCurrency)})</option>
                {options.map((code) => (
                    <option key={code} value={code}>
                        Solo {code}
                    </option>
                ))}
            </select>
        </div>
    )
}
