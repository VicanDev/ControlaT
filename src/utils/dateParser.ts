// =====================================================
// SMART DATE PARSER - AI Transaction Assistant
// Parseador inteligente de fechas en español
// =====================================================

/**
 * Parse natural language date strings in Spanish
 * Supports:
 * - Relative: "hoy", "ayer", "anteayer", "hace 3 días"
 * - Day names: "lunes", "martes", etc.
 * - Specific: "17 de diciembre", "15/12/2024", "dic 15"
 * - Last: "último lunes", "pasado martes"
 */

export function parseSpanishDate(input: string): Date | null {
    const text = input.toLowerCase().trim()

    // Get current date at noon (prevents timezone issues)
    const now = new Date()
    now.setHours(12, 0, 0, 0)

    // ============================================
    // 1. RELATIVE DATES
    // ============================================

    // "hoy" or "dia de hoy"
    if (/\b(hoy|día de hoy|dia de hoy)\b/.test(text)) {
        return now
    }

    // "ayer"
    if (/\bayer\b/.test(text)) {
        const yesterday = new Date(now)
        yesterday.setDate(now.getDate() - 1)
        return yesterday
    }

    // "anteayer" or "antier"
    if (/\b(anteayer|antier)\b/.test(text)) {
        const dayBefore = new Date(now)
        dayBefore.setDate(now.getDate() - 2)
        return dayBefore
    }

    // "hace X días" (e.g., "hace 3 días", "hace una semana")
    const daysAgoMatch = text.match(/hace\s+(\d+|un|una|dos|tres|cuatro|cinco|seis|siete)\s+(día|dias|día|dias)/i)
    if (daysAgoMatch) {
        const numberMap: Record<string, number> = {
            'un': 1, 'una': 1, 'dos': 2, 'tres': 3,
            'cuatro': 4, 'cinco': 5, 'seis': 6, 'siete': 7
        }
        const numStr = daysAgoMatch[1]
        const days = numberMap[numStr] || parseInt(numStr)
        const result = new Date(now)
        result.setDate(now.getDate() - days)
        return result
    }

    // "hace X semanas"
    const weeksAgoMatch = text.match(/hace\s+(\d+|un|una)\s+(semana|semanas)/i)
    if (weeksAgoMatch) {
        const numberMap: Record<string, number> = { 'un': 1, 'una': 1 }
        const numStr = weeksAgoMatch[1]
        const weeks = numberMap[numStr] || parseInt(numStr)
        const result = new Date(now)
        result.setDate(now.getDate() - (weeks * 7))
        return result
    }

    // ============================================
    // TIME OF DAY CONTEXT (Enhanced precision)
    // ============================================

    // "esta mañana", "esta tarde", "esta noche", "anoche"
    if (/\b(esta\s+)?mañana\b/i.test(text)) {
        const result = new Date(now)
        result.setHours(9, 0, 0, 0) // 9 AM
        return result
    }

    if (/\b(esta\s+)?tarde\b/i.test(text)) {
        const result = new Date(now)
        result.setHours(15, 0, 0, 0) // 3 PM
        return result
    }

    if (/\b(esta\s+)?noche\b/i.test(text) || /\banoche\b/i.test(text)) {
        const isLastNight = /\banoche\b/i.test(text)
        const result = new Date(now)
        if (isLastNight) {
            result.setDate(now.getDate() - 1)
        }
        result.setHours(20, 0, 0, 0) // 8 PM
        return result
    }

    // ============================================
    // 2. DAY OF WEEK
    // ============================================

    const dayNames: Record<string, number> = {
        'domingo': 0, 'lunes': 1, 'martes': 2, 'miércoles': 3, 'miercoles': 3,
        'jueves': 4, 'viernes': 5, 'sábado': 6, 'sabado': 6
    }

    // "este lunes", "el martes", "el pasado jueves", "último viernes"
    const dayMatch = text.match(/\b(este|el|pasado|último|ultimo|próximo|proximo)?\s?(domingo|lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado)\b/i)
    if (dayMatch) {
        const modifier = dayMatch[1]?.toLowerCase() || 'este'
        const dayName = dayMatch[2].toLowerCase()
        const targetDay = dayNames[dayName]

        // Find that day of the week
        const currentDay = now.getDay()
        let daysToSubtract = currentDay - targetDay

        // Determine if past week or current week
        if (modifier === 'pasado' || modifier === 'último' || modifier === 'ultimo') {
            // Force past week
            if (daysToSubtract <= 0) daysToSubtract += 7
        } else if (modifier === 'próximo' || modifier === 'proximo') {
            // Force next week
            if (daysToSubtract >= 0) daysToSubtract -= 7
        } else {
            // Default: assume last occurrence (more likely for expense tracking)
            if (daysToSubtract < 0) daysToSubtract += 7
        }

        const result = new Date(now)
        result.setDate(now.getDate() - daysToSubtract)
        return result
    }

    // ============================================
    // 3. SPECIFIC DATES - DD/MM/YYYY or DD/MM
    // ============================================

    const slashDateMatch = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/)
    if (slashDateMatch) {
        const day = parseInt(slashDateMatch[1])
        const month = parseInt(slashDateMatch[2]) - 1 // 0-indexed
        const year = slashDateMatch[3] ? parseInt(slashDateMatch[3]) : now.getFullYear()

        // Handle 2-digit year (e.g., 24 -> 2024)
        const fullYear = year < 100 ? 2000 + year : year

        const result = new Date(fullYear, month, day, 12, 0, 0, 0)
        if (!isNaN(result.getTime())) {
            return result
        }
    }

    // ============================================
    // 4. SPECIFIC DATES - "DD de MONTH" or "MONTH DD"
    // ============================================

    const monthNames: Record<string, number> = {
        'enero': 0, 'ene': 0,
        'febrero': 1, 'feb': 1,
        'marzo': 2, 'mar': 2,
        'abril': 3, 'abr': 3,
        'mayo': 4, 'may': 4,
        'junio': 5, 'jun': 5,
        'julio': 6, 'jul': 6,
        'agosto': 7, 'ago': 7,
        'septiembre': 8, 'sep': 8, 'sept': 8,
        'octubre': 9, 'oct': 9,
        'noviembre': 10, 'nov': 10,
        'diciembre': 11, 'dic': 11
    }

    // "17 de diciembre" or "diciembre 17"
    const monthDateMatch = text.match(/\b(\d{1,2})\s+(?:de\s+)?(enero|feb|febrero|mar|marzo|abr|abril|may|mayo|jun|junio|jul|julio|ago|agosto|sep|sept|septiembre|oct|octubre|nov|noviembre|dic|diciembre)\b/i) ||
        text.match(/\b(enero|feb|febrero|mar|marzo|abr|abril|may|mayo|jun|junio|jul|julio|ago|agosto|sep|sept|septiembre|oct|octubre|nov|noviembre|dic|diciembre)\s+(\d{1,2})\b/i)

    if (monthDateMatch) {
        const dayStr = monthDateMatch[1].match(/\d+/) ? monthDateMatch[1] : monthDateMatch[2]
        const monthStr = monthDateMatch[1].match(/\d+/) ? monthDateMatch[2] : monthDateMatch[1]

        const day = parseInt(dayStr)
        const month = monthNames[monthStr.toLowerCase()]

        if (month !== undefined) {
            // Assume current year unless date is in future (then assume last year)
            let year = now.getFullYear()
            const testDate = new Date(year, month, day, 12, 0, 0, 0)

            if (testDate > now) {
                // Date is in future, must be from last year
                year -= 1
            }

            const result = new Date(year, month, day, 12, 0, 0, 0)
            if (!isNaN(result.getTime())) {
                return result
            }
        }
    }

    // ============================================
    // 5. FALLBACK: No date found, return null
    // ============================================

    return null
}

/**
 * Extract and clean date keywords from description
 * Returns: { date: Date, cleanedDescription: string }
 */
export function extractDateFromText(text: string): { date: Date | null, cleanedText: string } {
    const parsedDate = parseSpanishDate(text)

    if (!parsedDate) {
        // No date found - use TODAY as default
        const today = new Date()
        today.setHours(12, 0, 0, 0)
        return { date: today, cleanedText: text }
    }

    // Clean the text by removing date-related keywords
    let cleaned = text
        // Remove relative dates
        .replace(/\b(hoy|ayer|anteayer|antier|hace\s+\d+\s+(día|dias|semana|semanas))\b/gi, '')
        // Remove day names
        .replace(/\b(este|el|pasado|último|ultimo|próximo|proximo)?\s?(domingo|lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado)\b/gi, '')
        // Remove specific dates
        .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, '')
        .replace(/\b\d{1,2}\s+(?:de\s+)?(?:enero|feb|febrero|mar|marzo|abr|abril|may|mayo|jun|junio|jul|julio|ago|agosto|sep|sept|septiembre|oct|octubre|nov|noviembre|dic|diciembre)\b/gi, '')
        .replace(/\b(?:enero|feb|febrero|mar|marzo|abr|abril|may|mayo|jun|junio|jul|julio|ago|agosto|sep|sept|septiembre|oct|octubre|nov|noviembre|dic|diciembre)\s+\d{1,2}\b/gi, '')
        // Clean up extra spaces
        .replace(/\s+/g, ' ')
        .trim()

    return { date: parsedDate, cleanedText: cleaned }
}

/**
 * ============================================================
 * parseDateLocal - THE FIX FOR THE GLOBAL TIMEZONE BUG
 * ============================================================
 * Problem: new Date("2026-03-04") is treated as UTC midnight,
 * causing a day offset for users in negative timezones (UTC-N).
 * Example: User in Lima (UTC-5) sees "2026-03-03" instead of "2026-03-04".
 *
 * Solution: Parse the parts manually and construct with new Date(y, m, d)
 * which always uses LOCAL time of the user's browser/device.
 *
 * Usage:
 *   import { parseDateLocal } from '@/utils/dateParser'
 *   format(parseDateLocal(tx.date), 'd MMM', { locale: es })
 *
 * @param dateStr - A date string in "YYYY-MM-DD" format from Supabase
 * @returns A Date object at midnight LOCAL time of the user's device
 */
export function parseDateLocal(dateStr: string): Date {
    if (!dateStr) return new Date()
    const parts = dateStr.split('-').map(Number)
    const y = parts[0] || new Date().getFullYear()
    const m = (parts[1] || 1) - 1 // 0-indexed
    const d = parts[2] || 1
    return new Date(y, m, d)
}

/**
 * ============================================================
 * todayLocal - THE FIX FOR THE DATE-SAVING BUG
 * ============================================================
 * Problem: new Date().toISOString().split('T')[0] returns UTC date.
 * For users in UTC-5 after 19:00, UTC is already the next day,
 * so they save "2026-03-05" when it's still "2026-03-04" locally.
 *
 * Solution: Use getFullYear/getMonth/getDate which are always LOCAL.
 *
 * Usage:
 *   import { todayLocal } from '@/utils/dateParser'
 *   date: todayLocal()   // returns "2026-03-04" in local time
 *
 * @returns Today's date as "YYYY-MM-DD" string in the user's local timezone
 */
export function todayLocal(): string {
    const now = new Date()
    const y = now.getFullYear()
    const m = String(now.getMonth() + 1).padStart(2, '0')
    const d = String(now.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
}

/**
 * ============================================================
 * formatTimeLocal - Banking-grade local time formatter
 * ============================================================
 * Formats an ISO UTC timestamp (e.g., "2026-09-21T18:05:22.450Z")
 * to the user's localized time (e.g. "06:05 PM" / "18:05").
 * Uses browser/OS local timezone automatically without hardcoding.
 *
 * @param timestamp - ISO 8601 string or Date object
 * @returns Localized time string like "06:05 PM" or empty string if invalid
 */
export function formatTimeLocal(timestamp?: string | Date | null): string {
    if (!timestamp) return ''
    const date = typeof timestamp === 'string' ? new Date(timestamp) : timestamp
    if (isNaN(date.getTime())) return ''
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

