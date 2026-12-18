import { getUserLocale } from './locale'

/**
 * Format a timestamp with localized date and optional time
 */
export function formatTimestamp(
    isoString: string | Date,
    options: {
        includeTime?: boolean
        includeSeconds?: boolean
        style?: 'short' | 'medium' | 'long'
    } = {}
): string {
    const date = typeof isoString === 'string' ? new Date(isoString) : isoString
    const locale = getUserLocale()

    const {
        includeTime = false,
        includeSeconds = false,
        style = 'medium'
    } = options

    if (includeTime) {
        return date.toLocaleString(locale, {
            dateStyle: style,
            timeStyle: includeSeconds ? 'medium' : 'short'
        })
    }

    return date.toLocaleDateString(locale, {
        dateStyle: style
    })
}

/**
 * Get relative time (e.g., "Hace 2 horas", "Yesterday")
 */
export function getRelativeTime(isoString: string | Date): string {
    const date = typeof isoString === 'string' ? new Date(isoString) : isoString
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    const locale = getUserLocale()
    const isSpanish = locale.startsWith('es')

    if (diffMins < 1) return isSpanish ? 'Justo ahora' : 'Just now'
    if (diffMins < 60) return isSpanish ? `Hace ${diffMins} min` : `${diffMins} min ago`
    if (diffHours < 24) return isSpanish ? `Hace ${diffHours}h` : `${diffHours}h ago`
    if (diffDays === 1) return isSpanish ? 'Ayer' : 'Yesterday'
    if (diffDays < 7) return isSpanish ? `Hace ${diffDays} días` : `${diffDays} days ago`

    // Older than a week, show actual date
    return formatTimestamp(date, { includeTime: false, style: 'short' })
}

/**
 * Format time only (no date)
 */
export function formatTimeOnly(isoString: string | Date, includeSeconds = false): string {
    const date = typeof isoString === 'string' ? new Date(isoString) : isoString
    const locale = getUserLocale()

    return date.toLocaleTimeString(locale, {
        timeStyle: includeSeconds ? 'medium' : 'short'
    })
}

/**
 * Format for audit trails (created/updated timestamps)
 */
export function formatAuditTimestamp(createdAt: string, updatedAt?: string): {
    created: string
    updated?: string
    isEdited: boolean
} {
    const created = formatTimestamp(createdAt, { includeTime: true })

    if (!updatedAt) {
        return { created, isEdited: false }
    }

    const createdTime = new Date(createdAt).getTime()
    const updatedTime = new Date(updatedAt).getTime()
    const isEdited = updatedTime - createdTime > 5000 // More than 5 seconds difference

    return {
        created,
        updated: isEdited ? formatTimestamp(updatedAt, { includeTime: true }) : undefined,
        isEdited
    }
}
