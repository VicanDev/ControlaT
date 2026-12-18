/**
 * =====================================================
 * CONTROLAT - GOOGLE CALENDAR SYNC UTILITY
 * Utilidad para sincronización directa en 1-clic con Google Calendar
 * =====================================================
 */

export interface GoogleCalendarEventOptions {
    title: string
    details?: string
    location?: string
    startDate: Date | string
    endDate?: Date | string
    isAllDay?: boolean
}

/**
 * Formatea una fecha al formato compacto UTC requerido por Google Calendar (YYYYMMDDTHHmmssZ)
 */
function formatToGCalDate(date: Date, isAllDay: boolean = false): string {
    if (isAllDay) {
        const year = date.getUTCFullYear()
        const month = String(date.getUTCMonth() + 1).padStart(2, '0')
        const day = String(date.getUTCDate()).padStart(2, '0')
        return `${year}${month}${day}`
    }

    const year = date.getUTCFullYear()
    const month = String(date.getUTCMonth() + 1).padStart(2, '0')
    const day = String(date.getUTCDate()).padStart(2, '0')
    const hours = String(date.getUTCHours()).padStart(2, '0')
    const minutes = String(date.getUTCMinutes()).padStart(2, '0')
    const seconds = String(date.getUTCSeconds()).padStart(2, '0')

    return `${year}${month}${day}T${hours}${minutes}${seconds}Z`
}

/**
 * Genera la URL de plantilla de Google Calendar lista para ser abierta por el navegador
 */
export function generateGoogleCalendarUrl(options: GoogleCalendarEventOptions): string {
    const { title, details = '', location = '', startDate, endDate, isAllDay = true } = options

    const start = typeof startDate === 'string' ? new Date(startDate) : startDate
    let end = endDate ? (typeof endDate === 'string' ? new Date(endDate) : endDate) : new Date(start)

    if (!endDate && isAllDay) {
        // Para todo el día, la fecha final debe ser al menos el día siguiente
        end = new Date(start)
        end.setDate(end.getDate() + 1)
    }

    const formattedStart = formatToGCalDate(start, isAllDay)
    const formattedEnd = formatToGCalDate(end, isAllDay)

    const params = new URLSearchParams({
        action: 'TEMPLATE',
        text: title,
        details: details,
        location: location,
        dates: `${formattedStart}/${formattedEnd}`
    })

    return `https://calendar.google.com/calendar/render?${params.toString()}`
}

/**
 * Abre la plantilla de Google Calendar en una pestaña nueva
 */
export function openGoogleCalendarEvent(options: GoogleCalendarEventOptions): void {
    const url = generateGoogleCalendarUrl(options)
    window.open(url, '_blank', 'noopener,noreferrer')
}
