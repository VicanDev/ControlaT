import { getLocaleFromCurrency } from './locale'
import type { CurrencyCode } from '../types'

export function formatCurrency(amount: number, currency: string = 'PEN'): string {
    return new Intl.NumberFormat(getLocaleFromCurrency(currency as CurrencyCode), {
        style: 'currency',
        currency: currency,
        minimumFractionDigits: 2
    }).format(amount)
}
