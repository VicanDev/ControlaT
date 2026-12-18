/**
 * ════════════════════════════════════════════════════════════════
 * CONTROLAT — CAPA 4: CLIENT-SIDE TRANSACTION DEBOUNCE GUARD
 * ════════════════════════════════════════════════════════════════
 *
 * Protección contra doble-tap / doble envío accidental en el cliente.
 * Ventana reducida a 2 segundos para permitir registros sucesivos legítimos
 * sin bloquear al usuario en transacciones consecutivas.
 */

const DEDUP_WINDOW_MS = 2_000 // 2 segundos (debounce UI)

type FingerprintPayload = {
    user_id: string
    amount: number
    description?: string | null
    account_id?: string | null
    type: string
}

function makeKey(payload: FingerprintPayload): string {
    const desc = (payload.description || '').trim().toLowerCase()
    return `txn_fp|${payload.user_id}|${payload.type}|${payload.amount}|${payload.account_id ?? 'null'}|${desc}`
}

/**
 * Verifica si la transacción es un duplicado accidental inmediato (doble clic).
 *
 * @returns `true`  → Es seguro proceder, la transacción es nueva.
 * @returns `false` → Doble clic detectado en ventana de 2s, bloquear el re-envío accidental.
 */
export function checkTransactionFingerprint(payload: FingerprintPayload): boolean {
    try {
        const key = makeKey(payload)
        const stored = sessionStorage.getItem(key)

        if (stored) {
            const timestamp = parseInt(stored, 10)
            if (Date.now() - timestamp < DEDUP_WINDOW_MS) {
                console.warn('[CAPA-4] Doble envío detectado (debounce activo).', { key, elapsed: Date.now() - timestamp })
                return false // Bloquear solo en la micro-ventana de 2s
            }
        }

        // Registrar fingerprint con timestamp actual
        sessionStorage.setItem(key, Date.now().toString())
        return true
    } catch {
        return true
    }
}

/**
 * Borra el fingerprint de una transacción.
 * Llamar si el envío falló o al completar para permitir transacciones consecutivas inmediatas.
 */
export function clearTransactionFingerprint(payload: FingerprintPayload): void {
    try {
        sessionStorage.removeItem(makeKey(payload))
    } catch {
        // ignore
    }
}

