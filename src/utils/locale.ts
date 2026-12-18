import type { CurrencyCode } from '../types'

/**
 * Get user's locale from browser
 * PRIMARY source for date/number formatting
 */
export function getUserLocale(): string {
    if (typeof navigator === 'undefined') return 'es-PE'
    return navigator.language || (navigator as any).userLanguage || 'es-PE'
}

/**
 * Get user's timezone from browser
 * Automatically detects user's current location
 */
export function getUserTimezone(): string {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone
    } catch {
        return 'America/Lima' // Safe fallback
    }
}

/**
 * Map currency to default locale for NUMBER formatting
 * Used by Intl.NumberFormat for consistent currency display
 */
export function getLocaleFromCurrency(currency: CurrencyCode): string {
    const currencyToLocaleMap: Record<string, string> = {
        'PEN': 'es-PE',
        'USD': 'en-US',
        'MXN': 'es-MX',
        'COP': 'es-CO',
        'CLP': 'es-CL',
        'ARS': 'es-AR',
        'EUR': 'es-ES',
        'BRL': 'pt-BR',
        'UYU': 'es-UY',
        'PYG': 'es-PY',
        'BOB': 'es-BO',
        'GTQ': 'es-GT',
        'HNL': 'es-HN',
        'NIO': 'es-NI',
        'CRC': 'es-CR',
        'DOP': 'es-DO',
        'GBP': 'en-GB',
        'CAD': 'en-CA',
        'JPY': 'ja-JP',
        'CHF': 'de-CH',
        'CNY': 'zh-CN',
        'AUD': 'en-AU',
    }

    return currencyToLocaleMap[currency] || getUserLocale()
}
