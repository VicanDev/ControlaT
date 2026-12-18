import { useMemo } from 'react'
import { useAccounts } from './useAccounts'
import { useCurrency, getCurrencySymbol } from '../context/CurrencyContext'
import { useProfile } from '../context/ProfileContext'
import type { CurrencyCode } from '../types'

const CURRENCY_LABELS: Record<string, string> = {
    PEN: 'PEN (S/)',
    USD: 'USD ($)',
    EUR: 'EUR (€)',
    MXN: 'MXN ($)',
    COP: 'COP ($)',
    CLP: 'CLP ($)',
    ARS: 'ARS ($)',
    BOB: 'BOB (Bs.)',
    DOP: 'DOP (RD$)',
    CRC: 'CRC (₡)',
    GTQ: 'GTQ (Q)',
    HNL: 'HNL (L)',
    NIO: 'NIO (C$)',
    PYG: 'PYG (₲)',
    UYU: 'UYU ($)',
    BRL: 'BRL (R$)',
    GBP: 'GBP (£)',
    CAD: 'CAD (C$)',
    JPY: 'JPY (¥)',
    CHF: 'CHF (Fr.)',
    CNY: 'CNY (¥)',
    AUD: 'AUD (A$)',
    VES: 'VES (Bs.)',
    PAB: 'PAB (B/.)',
}

export interface CurrencyOption {
    value: CurrencyCode
    label: string
}

/**
 * Hook que retorna las monedas disponibles basadas en las cuentas bancarias/financieras
 * que el usuario ha creado en la aplicación, garantizando coherencia en formularios y selectores.
 */
export function useUserCurrencies(initialCurrency?: string | CurrencyCode | null): CurrencyOption[] {
    const { accounts } = useAccounts()
    const { currency: defaultCurrency } = useCurrency()
    const { profile } = useProfile()

    return useMemo(() => {
        const currenciesSet = new Set<string>()

        // 1. Monedas de las cuentas activas creadas por el usuario o su familia
        accounts.forEach((acc) => {
            if (acc && acc.is_active !== false && acc.currency && typeof acc.currency === 'string' && acc.currency.trim()) {
                currenciesSet.add(acc.currency.trim().toUpperCase())
            }
        })

        // 2. Si el usuario aún no tiene cuentas creadas, incluir la moneda de su perfil o la por defecto
        if (currenciesSet.size === 0) {
            const fallback = (profile?.currency || defaultCurrency || 'PEN').toUpperCase()
            currenciesSet.add(fallback)
        }

        // 3. Si se está editando un registro existente con una moneda particular, garantizar que esté en la lista
        if (initialCurrency && typeof initialCurrency === 'string' && initialCurrency.trim()) {
            currenciesSet.add(initialCurrency.trim().toUpperCase())
        }

        // Convertir a lista de opciones
        return Array.from(currenciesSet).map((code) => {
            const currencyCode = code as CurrencyCode
            const label = CURRENCY_LABELS[code] || `${code} (${getCurrencySymbol(currencyCode)})`
            return {
                value: currencyCode,
                label,
            }
        })
    }, [accounts, profile?.currency, defaultCurrency, initialCurrency])
}
