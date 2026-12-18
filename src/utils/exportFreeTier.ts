import { subDays, format } from 'date-fns'
import type { Transaction } from '@/types'
import { parseDateLocal, todayLocal } from '@/utils/dateParser'

/** Ventana de exportación PDF/Excel para plan gratuito (días calendario inclusivos hasta hoy). */
export const FREE_EXPORT_LOOKBACK_DAYS = 45

export function getExportFreeTierMessage(): string {
    return `Exportación básica incluida. En plan gratuito, el archivo refleja tus movimientos de los últimos ${FREE_EXPORT_LOOKBACK_DAYS} días. Con Premium puedes ampliar el rango de fechas y usar informes avanzados.`
}

/**
 * Filtra movimientos cuya fecha (DATE) cae en los últimos FREE_EXPORT_LOOKBACK_DAYS días (hoy inclusive).
 */
export function filterTransactionsForFreeExport(transactions: Transaction[]): Transaction[] {
    const todayStr = todayLocal()
    const startDate = subDays(parseDateLocal(todayStr), FREE_EXPORT_LOOKBACK_DAYS - 1)
    const startStr = format(startDate, 'yyyy-MM-dd')
    return transactions.filter((t) => {
        const d = (t.date || todayStr).slice(0, 10)
        return d >= startStr && d <= todayStr
    })
}
