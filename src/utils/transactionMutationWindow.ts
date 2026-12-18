import { subDays, format } from 'date-fns'
import { parseDateLocal, todayLocal } from '@/utils/dateParser'
import { FREE_EXPORT_LOOKBACK_DAYS } from '@/utils/exportFreeTier'

/** Misma ventana que exportación free: últimos N días calendario (hoy inclusive). */
export const TRANSACTION_MUTATION_WINDOW_DAYS = FREE_EXPORT_LOOKBACK_DAYS

/** Fecha mínima (YYYY-MM-DD) de una transacción que aún puede editarse o eliminarse. */
export function getOldestMutableTransactionDateStr(): string {
    const todayStr = todayLocal()
    const startDate = subDays(parseDateLocal(todayStr), TRANSACTION_MUTATION_WINDOW_DAYS - 1)
    return format(startDate, 'yyyy-MM-dd')
}

/** Si false, la UI no debe ofrecer editar/eliminar; el trigger en BD también bloquea. */
export function isTransactionDateMutable(dateStr: string | undefined | null): boolean {
    if (!dateStr) return true
    const d = dateStr.slice(0, 10)
    return d >= getOldestMutableTransactionDateStr()
}

export function transactionMutationWindowHint(): string {
    return `Solo se pueden editar o eliminar movimientos con fecha desde el ${getOldestMutableTransactionDateStr()} (ventana de ${TRANSACTION_MUTATION_WINDOW_DAYS} días).`
}

export function transactionCreationWindowHint(): string {
    return `Solo se pueden registrar movimientos desde el ${getOldestMutableTransactionDateStr()} (últimos ${TRANSACTION_MUTATION_WINDOW_DAYS} días contables). Para saldos anteriores, usa Ajustar Saldo en Cuentas.`
}
