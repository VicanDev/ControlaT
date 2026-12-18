// =====================================================
// Calendar Events - Mapeo unificado Suscripciones + Deudas
// todayLocal, parseDateLocal, roundToCent, convertAmount
// =====================================================

import type { Subscription } from '../types'
import type { Debt } from '../types/debt'
import type { CurrencyCode } from '../types'
import { roundToCent } from './math'
import { convertAmount } from '../context/CurrencyContext'

export type CalendarEventStatus = 'pending' | 'paid'

export interface CalendarEvent {
    id: string
    tipo: 'subscription' | 'debt'
    monto: number
    fecha_vencimiento: string
    descripcion: string
    estado: CalendarEventStatus
    currency: CurrencyCode
    source: Subscription | Debt
}

/**
 * Convierte suscripciones y deudas en eventos unificados para el calendario.
 * Genera eventos para el rango visible (startDate..endDate).
 * Montos convertidos a userCurrency con roundToCent.
 */
export function mapToCalendarEvents(
    subscriptions: Subscription[],
    debts: Debt[],
    startDate: Date,
    endDate: Date,
    userCurrency: CurrencyCode,
    rates: Record<CurrencyCode, number>
): CalendarEvent[] {
    const events: CalendarEvent[] = []
    const startY = startDate.getFullYear()
    const startM = startDate.getMonth()
    const endY = endDate.getFullYear()
    const endM = endDate.getMonth()

    for (const sub of subscriptions) {
        if (!sub.active) continue
        const subCurrency = (sub.currency || 'PEN') as CurrencyCode
        const monto = roundToCent(convertAmount(sub.amount, subCurrency, userCurrency, rates))
        const day = sub.billing_day || 1
        let y = startY
        let m = startM
        while (y < endY || (y === endY && m <= endM)) {
            const lastDay = new Date(y, m + 1, 0).getDate()
            const safeDay = Math.min(day, lastDay)
            const fecha = `${y}-${String(m + 1).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`
            events.push({
                id: `sub-${sub.id}-${fecha}`,
                tipo: 'subscription',
                monto,
                fecha_vencimiento: fecha,
                descripcion: sub.description,
                estado: 'pending',
                currency: userCurrency,
                source: sub,
            })
            m++
            if (m > 11) {
                m = 0
                y++
            }
        }
    }

    for (const debt of debts) {
        if (!debt.due_date || debt.status === 'paid') continue
        const debtCurrency = (debt.currency || 'PEN') as CurrencyCode
        const remaining = roundToCent(Number(debt.total_amount || 0) - Number(debt.paid_amount || 0))
        if (remaining <= 0) continue
        const monto = roundToCent(convertAmount(remaining, debtCurrency, userCurrency, rates))
        const dueStr = debt.due_date
        const startStr = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}`
        const endStr = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`
        if (dueStr >= startStr && dueStr <= endStr) {
            events.push({
                id: `debt-${debt.id}`,
                tipo: 'debt',
                monto,
                fecha_vencimiento: dueStr,
                descripcion: `${debt.person}: ${debt.description || 'Deuda'}`,
                estado: 'pending',
                currency: userCurrency,
                source: debt,
            })
        }
    }

    return events
}

/**
 * Filtra eventos por día (YYYY-MM-DD o Date).
 */
export function getEventsForDay(
    events: CalendarEvent[],
    day: Date
): CalendarEvent[] {
    const y = day.getFullYear()
    const m = String(day.getMonth() + 1).padStart(2, '0')
    const d = String(day.getDate()).padStart(2, '0')
    const dateStr = `${y}-${m}-${d}`
    return events.filter((e) => e.fecha_vencimiento === dateStr)
}
