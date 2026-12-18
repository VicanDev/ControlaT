import { getUserTimezone } from './locale'
import { parseDateLocal } from './dateParser'

// Improved ICS export function for better mobile calendar compatibility
// formatAmount(amount, currency?) — multimoneda: muestra monto en la moneda de cada suscripción
export const exportSubscriptionsToICS = (subscriptions: any[], formatAmount: (amount: number, currency?: string) => string) => {
    const activeSubs = subscriptions.filter(s => s.active)

    if (activeSubs.length === 0) {
        return null
    }

    // 1. Header with proper fields for better compatibility
    let icsContent = "BEGIN:VCALENDAR\r\n"
    icsContent += "VERSION:2.0\r\n"
    icsContent += "PRODID:-//ControlaT//Pagos Recurrentes//ES\r\n"
    icsContent += "CALSCALE:GREGORIAN\r\n"
    icsContent += "METHOD:PUBLISH\r\n"
    icsContent += "X-WR-CALNAME:Pagos Recurrentes - ControlaT\r\n"
    icsContent += `X-WR-TIMEZONE:${getUserTimezone()}\r\n`
    icsContent += "X-WR-CALDESC:Recordatorios de pagos recurrentes desde ControlaT\r\n"

    // 2. Events
    activeSubs.forEach(sub => {
        const today = new Date()
        const year = today.getFullYear()
        let month = today.getMonth() + 1 // 1-12
        const day = sub.billing_day || 1

        // Start NEXT occurrence to avoid past alerts
        if (today.getDate() > day) {
            month += 1
        }

        // Handle year overflow
        if (month > 12) {
            month = 1
        }

        // Safe manual construction to avoid UTC shifts
        // safeDate is already local because of new Date(y, m-1, d)
        const safeDate = new Date(year, month - 1, day)

        // ICS format: YYYYMMDD
        const dateStr = `${safeDate.getFullYear()}${String(safeDate.getMonth() + 1).padStart(2, '0')}${String(safeDate.getDate()).padStart(2, '0')}`

        // Generate unique UID
        const uid = `${sub.id}-${dateStr}@controla-t.vercel.app`

        icsContent += "BEGIN:VEVENT\r\n"
        icsContent += `UID:${uid}\r\n`
        icsContent += `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z\r\n`
        icsContent += `DTSTART;VALUE=DATE:${dateStr}\r\n`
        icsContent += `RRULE:FREQ=MONTHLY;BYMONTHDAY=${day}\r\n`
        icsContent += `SUMMARY:💰 Pago: ${sub.description}\r\n`
        icsContent += `DESCRIPTION:Recordatorio de pago recurrente\\nMonto: ${formatAmount(sub.amount, sub.currency || 'PEN')}\\nCategoría: ${sub.category?.name || 'Sin categoría'}\\n\\nGenerado por ControlaT\r\n`
        icsContent += `STATUS:CONFIRMED\r\n`
        icsContent += `TRANSP:TRANSPARENT\r\n`

        // Add alarm/reminder: 1 day before
        icsContent += "BEGIN:VALARM\r\n"
        icsContent += "ACTION:DISPLAY\r\n"
        icsContent += `DESCRIPTION:Recordatorio: Pago de ${sub.description} mañana\r\n`
        icsContent += "TRIGGER:-P1D\r\n"
        icsContent += "END:VALARM\r\n"

        // Add second alarm: same day morning
        icsContent += "BEGIN:VALARM\r\n"
        icsContent += "ACTION:DISPLAY\r\n"
        icsContent += `DESCRIPTION:Hoy: Pago de ${sub.description} - ${formatAmount(sub.amount, sub.currency || 'PEN')}\r\n`
        icsContent += "TRIGGER:-PT2H\r\n"
        icsContent += "END:VALARM\r\n"

        icsContent += "END:VEVENT\r\n"
    })

    // 3. Footer
    icsContent += "END:VCALENDAR"

    return { icsContent, count: activeSubs.length }
}

import { addMonths, addWeeks, addYears } from 'date-fns'

export const exportDebtsToICS = (debts: any[], formatMoney: (amount: number) => string) => {
    // Filter only active debts/receivables (active or pending)
    const activeDebts = debts.filter(d =>
        (d.status === 'active' || d.status === 'pending')
    )

    if (activeDebts.length === 0) {
        return null
    }

    let icsContent = "BEGIN:VCALENDAR\r\n"
    icsContent += "VERSION:2.0\r\n"
    icsContent += "PRODID:-//ControlaT//Deudas y Prestamos//ES\r\n"
    icsContent += "CALSCALE:GREGORIAN\r\n"
    icsContent += "METHOD:PUBLISH\r\n"
    icsContent += "X-WR-CALNAME:Deudas y Préstamos - ControlaT\r\n"
    icsContent += `X-WR-TIMEZONE:${getUserTimezone()}\r\n`
    icsContent += "X-WR-CALDESC:Vencimientos de deudas y préstamos desde ControlaT\r\n"

    // Helper to escape ICS special characters
    const escapeICS = (str: string) => {
        if (!str) return ''
        return str.replace(/\\/g, '\\\\')
            .replace(/;/g, '\\;')
            .replace(/,/g, '\\,')
            .replace(/\n/g, '\\n')
            .replace(/\r/g, '')
    }

    // Helper to calculate installment dates — start_date es YYYY-MM-DD: parseDateLocal evita desplazamiento UTC
    const calculateInstallmentDates = (debt: any): Date[] => {
        const dates: Date[] = []
        const startDate = debt.start_date ? parseDateLocal(debt.start_date) : new Date(debt.created_at || new Date())
        const count = debt.installment_count || 1
        const frequency = debt.installment_frequency || 'monthly'

        for (let i = 0; i < count; i++) {
            let date: Date
            switch (frequency) {
                case 'weekly':
                    date = addWeeks(startDate, i)
                    break
                case 'biweekly':
                    date = addWeeks(startDate, i * 2)
                    break
                case 'yearly':
                    date = addYears(startDate, i)
                    break
                case 'monthly':
                default:
                    date = addMonths(startDate, i)
                    break
            }
            dates.push(date)
        }

        return dates
    }

    let totalEvents = 0

    activeDebts.forEach(debt => {
        const isPayable = debt.type === 'payable'
        const emoji = isPayable ? '💸' : '💰'
        const titlePrefix = isPayable ? 'Pagar a' : 'Cobrar a'

        // If debt has installments, create event for each installment
        if ((debt.installment_count || 1) > 1) {
            const installmentDates = calculateInstallmentDates(debt)
            const installmentAmount = debt.total_amount / (debt.installment_count || 1)
            const paidInstallments = Math.floor((debt.paid_amount || 0) / installmentAmount)

            installmentDates.forEach((date, index) => {
                // Skip already paid installments
                if (index < paidInstallments) return

                const dateStr = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`
                const uid = `debt-${debt.id}-installment-${index + 1}@controla-t.vercel.app`

                const summary = `${emoji} ${titlePrefix} ${escapeICS(debt.person)} - Cuota ${index + 1}/${debt.installment_count}`

                icsContent += "BEGIN:VEVENT\r\n"
                icsContent += `UID:${uid}\r\n`
                icsContent += `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z\r\n`
                icsContent += `DTSTART;VALUE=DATE:${dateStr}\r\n`
                icsContent += `SUMMARY:${summary}\r\n`
                icsContent += `DESCRIPTION:${isPayable ? 'Debes pagar' : 'Te deben'} cuota ${index + 1} de ${debt.installment_count}\\nMonto: ${formatMoney(installmentAmount)}\\nTotal original: ${formatMoney(debt.total_amount)}\\n${debt.description ? `Concepto: ${escapeICS(debt.description)}\\n` : ''}\\nGenerado por ControlaT\r\n`
                icsContent += `STATUS:CONFIRMED\r\n`
                icsContent += `TRANSP:TRANSPARENT\r\n`

                // Alarm: 3 days before
                icsContent += "BEGIN:VALARM\r\n"
                icsContent += "ACTION:DISPLAY\r\n"
                icsContent += `DESCRIPTION:En 3 días: ${summary} - ${formatMoney(installmentAmount)}\r\n`
                icsContent += "TRIGGER:-P3D\r\n"
                icsContent += "END:VALARM\r\n"

                // Alarm: 1 day before
                icsContent += "BEGIN:VALARM\r\n"
                icsContent += "ACTION:DISPLAY\r\n"
                icsContent += `DESCRIPTION:Mañana vence: ${summary}\r\n`
                icsContent += "TRIGGER:-P1D\r\n"
                icsContent += "END:VALARM\r\n"

                // Alarm: Same day morning
                icsContent += "BEGIN:VALARM\r\n"
                icsContent += "ACTION:DISPLAY\r\n"
                icsContent += `DESCRIPTION:HOY vence: ${summary} - ${formatMoney(installmentAmount)}\r\n`
                icsContent += "TRIGGER:PT9H\r\n"
                icsContent += "END:VALARM\r\n"

                icsContent += "END:VEVENT\r\n"
                totalEvents++
            })
        } else if (debt.due_date) {
            // Single payment debt - use due_date
            const dateStr = debt.due_date.replace(/-/g, '') // YYYYMMDD
            const uid = `debt-${debt.id}@controla-t.vercel.app`
            const summary = `${emoji} ${titlePrefix} ${escapeICS(debt.person)}: ${escapeICS(debt.description)}`

            icsContent += "BEGIN:VEVENT\r\n"
            icsContent += `UID:${uid}\r\n`
            icsContent += `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z\r\n`
            icsContent += `DTSTART;VALUE=DATE:${dateStr}\r\n`
            icsContent += `SUMMARY:${summary}\r\n`
            icsContent += `DESCRIPTION:${isPayable ? 'Tienes que pagar' : 'Te deben'}: ${formatMoney(debt.total_amount - debt.paid_amount)}\\nTotal: ${formatMoney(debt.total_amount)}\\n\\nGenerado por ControlaT\r\n`
            icsContent += `STATUS:CONFIRMED\r\n`
            icsContent += `TRANSP:TRANSPARENT\r\n`

            // Alarm: 1 day before
            icsContent += "BEGIN:VALARM\r\n"
            icsContent += "ACTION:DISPLAY\r\n"
            icsContent += `DESCRIPTION:Mañana vence: ${summary}\r\n`
            icsContent += "TRIGGER:-P1D\r\n"
            icsContent += "END:VALARM\r\n"

            // Alarm: Same day morning
            icsContent += "BEGIN:VALARM\r\n"
            icsContent += "ACTION:DISPLAY\r\n"
            icsContent += `DESCRIPTION:HOY vence: ${summary}\r\n`
            icsContent += "TRIGGER:PT9H\r\n"
            icsContent += "END:VALARM\r\n"

            icsContent += "END:VEVENT\r\n"
            totalEvents++
        }
    })

    icsContent += "END:VCALENDAR"

    return totalEvents > 0 ? { icsContent, count: totalEvents } : null
}

