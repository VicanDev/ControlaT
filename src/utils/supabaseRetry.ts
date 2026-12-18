/**
 * Utilidad de reintentos para operaciones Supabase.
 * Maneja errores transitorios (red, 5xx) con backoff exponencial.
 * No reintenta errores de validación (4xx) ni de lógica de negocio.
 */

const MAX_RETRIES = 2 // 2 reintentos = 3 intentos totales
const INITIAL_DELAY_MS = 500

/** Errores que vale la pena reintentar (transitorios) */
function isRetryableError(error: unknown): boolean {
    if (!error) return false
    const msg = String((error as Error).message || error).toLowerCase()
    const code = (error as { code?: string })?.code

    // Errores de red
    if (msg.includes('fetch') || msg.includes('network') || msg.includes('failed to fetch')) return true
    if (msg.includes('timeout') || msg.includes('econnreset') || msg.includes('econnrefused')) return true

    // Códigos HTTP transitorios
    if (code === 'PGRST301' || code === 'PGRST302') return true // Supabase connection
    if (typeof (error as { status?: number }).status === 'number') {
        const status = (error as { status: number }).status
        if (status >= 500 || status === 429) return true
    }

    return false
}

/** Ejecuta una operación con reintentos para errores transitorios */
export async function withRetry<T>(
    fn: () => Promise<T>,
    options?: { maxRetries?: number; initialDelayMs?: number }
): Promise<T> {
    const maxRetries = options?.maxRetries ?? MAX_RETRIES
    const initialDelay = options?.initialDelayMs ?? INITIAL_DELAY_MS
    let lastError: unknown

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            return await fn()
        } catch (error) {
            lastError = error
            if (attempt < maxRetries && isRetryableError(error)) {
                const delay = initialDelay * Math.pow(2, attempt)
                await new Promise(r => setTimeout(r, delay))
                continue
            }
            throw error
        }
    }

    throw lastError
}
