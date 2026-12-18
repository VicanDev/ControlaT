import React, { createContext, useContext, useState, useEffect } from 'react'
import { usePrivacy } from './PrivacyContext'
import { useProfile } from './ProfileContext'
import { getLocaleFromCurrency } from '../utils/locale'

import type { CurrencyCode } from '../types'
export type { CurrencyCode }

interface CurrencyContextType {
    currency: CurrencyCode
    setCurrency: (currency: CurrencyCode) => void
    format: (amount: number) => string
    formatExplicit: (amount: number, code: CurrencyCode) => string
    symbol: string
    rates: Record<CurrencyCode, number>
    updateRate: (code: CurrencyCode, rate: number) => void
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined)

// ====================================================================
// INTERNATIONAL CURRENCY SYSTEM
// Base: USD as bridge currency (ISO 4217 standard)
// All rates are expressed as: 1 [CURRENCY] = X USD
// Example: PEN = 0.267 means "1 Sol = 0.267 Dollars"
// ====================================================================

// Exportar helper para obtener símbolos sin contexto React
export function getCurrencySymbol(code: CurrencyCode): string {
    const symbols: Record<CurrencyCode, string> = {
        'PEN': 'S/.',
        'USD': '$',
        'EUR': '€',
        'MXN': '$',
        'COP': '$',
        'CLP': '$',
        'ARS': '$',
        'BOB': 'Bs.',
        'DOP': 'RD$',
        'CRC': '₡',
        'GTQ': 'Q',
        'HNL': 'L',
        'NIO': 'C$',
        'PYG': '₲',
        'UYU': '$',
        'BRL': 'R$',
        'GBP': '£',
        'CAD': 'C$',
        'JPY': '¥',
        'CHF': 'Fr.',
        'CNY': '¥',
        'AUD': 'A$',
        'VES': 'Bs.',
        'PAB': 'B/.'
    }
    return symbols[code] || '$'
}

// Tasas de cambio en relación a USD (moneda puente internacional)
// Actualizado: 2026-02-04
const DEFAULT_RATES: Record<CurrencyCode, number> = {
    'USD': 1.000,     // US Dollar (bridge currency)
    'EUR': 1.094,     // Euro
    'GBP': 1.273,     // British Pound
    'JPY': 0.0067,    // Japanese Yen
    'CHF': 1.130,     // Swiss Franc
    'CAD': 0.714,     // Canadian Dollar
    'AUD': 0.635,     // Australian Dollar
    'CNY': 0.138,     // Chinese Yuan
    // Latin America
    'PEN': 0.267,     // Peruvian Sol
    'MXN': 0.059,     // Mexican Peso
    'BRL': 0.171,     // Brazilian Real
    'COP': 0.00025,   // Colombian Peso
    'ARS': 0.0011,    // Argentine Peso
    'CLP': 0.0010,    // Chilean Peso
    'UYU': 0.025,     // Uruguayan Peso
    'PYG': 0.00013,   // Paraguayan Guarani
    'BOB': 0.145,     // Bolivian Boliviano
    'VES': 0.027,     // Venezuelan Bolivar
    'PAB': 1.000,     // Panamanian Balboa (Pegged to USD)
    // Central America
    'GTQ': 0.128,     // Guatemalan Quetzal
    'HNL': 0.040,     // Honduran Lempira
    'NIO': 0.027,     // Nicaraguan Córdoba
    'CRC': 0.0020,    // Costa Rican Colón
    'DOP': 0.017,     // Dominican Peso
}

/**
 * UNIVERSAL CURRENCY CONVERTER
 * Converts amount from one currency to another using USD as bridge
 * 
 * Formula: 
 *   amount_in_USD = amount * rate_from
 *   result = amount_in_USD / rate_to
 * 
 * Example: Convert 100 MXN to PEN
 *   100 * 0.059 = 5.9 USD
 *   5.9 / 0.267 = 22.10 PEN
 * 
 * @param amount - Amount to convert
 * @param fromCurrency - Source currency code
 * @param toCurrency - Target currency code
 * @param rates - Exchange rates (optional, uses defaults)
 * @returns Converted amount rounded to 2 decimals
 */
export function convertAmount(
    amount: number,
    fromCurrency: CurrencyCode,
    toCurrency: CurrencyCode,
    rates: Record<CurrencyCode, number> = DEFAULT_RATES
): number {
    // Same currency: no conversion needed
    if (fromCurrency === toCurrency) return amount

    // Convert to USD first (bridge)
    const amountInUSD = amount * (rates[fromCurrency] || 1)

    // Then convert to target currency
    const result = amountInUSD / (rates[toCurrency] || 1)

    // Bank-grade rounding (2 decimals)
    return Math.round(result * 100) / 100
}

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
    const [currency, setCurrencyState] = useState<CurrencyCode>('PEN')
    const [rates, setRates] = useState<Record<CurrencyCode, number>>(DEFAULT_RATES)

    const { isPrivacyEnabled } = usePrivacy()
    const { profile } = useProfile()

    // Sync currency from user profile (source of truth)
    useEffect(() => {
        console.log('🔍 [CurrencyContext] Profile changed:', {
            profile,
            currency: profile?.currency,
            hasProfile: !!profile
        })

        if (profile?.currency) {
            console.log('✅ [CurrencyContext] Setting currency to:', profile.currency)
            setCurrencyState(profile.currency as CurrencyCode)
        } else {
            console.warn('⚠️ [CurrencyContext] No currency in profile, staying at:', currency)
        }
    }, [profile?.currency])

    // Load exchange rates from localStorage (these are device-specific, not user-specific)
    useEffect(() => {
        const savedRates = localStorage.getItem('app_rates')
        if (savedRates) {
            setRates(JSON.parse(savedRates))
        }
    }, [])

    // Currency is now read-only from profile, not settable via UI
    const setCurrency = (newCurrency: CurrencyCode) => {
        // Legacy function kept for compatibility with CurrencySwitcher component
        // (though CurrencySwitcher has been removed from UI)
        console.warn('Currency changes should be made through Profile settings during onboarding')
        setCurrencyState(newCurrency)
    }

    const updateRate = (code: CurrencyCode, rate: number) => {
        const newRates = { ...rates, [code]: rate }
        setRates(newRates)
        localStorage.setItem('app_rates', JSON.stringify(newRates))
    }

    const format = (amount: number) => {
        if (isPrivacyEnabled) return '••••••'

        return new Intl.NumberFormat(getLocaleFromCurrency(currency), {
            style: 'currency',
            currency: currency,
            minimumFractionDigits: 2
        }).format(amount)
    }

    const formatExplicit = (amount: number, code: CurrencyCode) => {
        if (isPrivacyEnabled) return '••••••'

        const safeCode = code || 'PEN'
        return new Intl.NumberFormat(getLocaleFromCurrency(safeCode), {
            style: 'currency',
            currency: safeCode,
            minimumFractionDigits: 2
        }).format(amount)
    }

    const symbol = getCurrencySymbol(currency)

    return (
        <CurrencyContext.Provider value={{ currency, setCurrency, format, formatExplicit, symbol, rates, updateRate }}>
            {children}
        </CurrencyContext.Provider>
    )
}

export function useCurrency() {
    const context = useContext(CurrencyContext)
    if (context === undefined) {
        throw new Error('useCurrency must be used within a CurrencyProvider')
    }
    return context
}
