import type { CurrencyCode } from '../types'

/**
 * Etiquetas amigables para divisas (rigor bancario: cada moneda es una bolsa independiente)
 */
export const CURRENCY_LABELS: Record<CurrencyCode, string> = {
    PEN: 'Soles',
    USD: 'Dólares',
    EUR: 'Euros',
    MXN: 'Pesos Mexicanos',
    COP: 'Pesos Colombianos',
    CLP: 'Pesos Chilenos',
    ARS: 'Pesos Argentinos',
    BOB: 'Bolivianos',
    DOP: 'Pesos Dominicanos',
    CRC: 'Colones',
    GTQ: 'Quetzales',
    HNL: 'Lempiras',
    NIO: 'Córdobas',
    PYG: 'Guaraníes',
    UYU: 'Pesos Uruguayos',
    BRL: 'Reales',
    GBP: 'Libras',
    CAD: 'Dólares Canadienses',
    JPY: 'Yenes',
    CHF: 'Francos Suizos',
    CNY: 'Yuanes',
    AUD: 'Dólares Australianos',
    VES: 'Bolívares',
    PAB: 'Balboas',
}

export function getCurrencyLabel(code: CurrencyCode): string {
    return CURRENCY_LABELS[code] || code
}
