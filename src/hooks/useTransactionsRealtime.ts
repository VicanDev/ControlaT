/**
 * Hook para suscribirse a cambios Realtime de transacciones.
 * Invalida caché y refresca cuando hay INSERT/UPDATE/DELETE remoto.
 *
 * iOS PWA: no invalidar mientras la pestaña está en hidden (evita colas de trabajo
 * al volver). En **todas** las plataformas se usa debounce ~350ms para no encadenar
 * invalidaciones síncronas en cada evento (especialmente escritorio web).
 *
 * Protección Anti-Duplicado:
 * Cuando el propio usuario inserta una transacción, la app YA invalida
 * las queries manualmente. El evento realtime que llega a continuación
 * desde Supabase es redundante y puede causar una segunda invalidación
 * en medio de la ejecución async del formulario. Para evitar esto,
 * `suppressRealtimeMs` silencia los eventos durante 2 segundos tras
 * un INSERT local.
 */

import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { realtimeService } from '../services/realtime'
import { isIOS } from '@/utils/device'

type OnRefresh = () => void | Promise<void>

const REALTIME_DEBOUNCE_MS = 350
// Cuántos ms silenciar el realtime tras un INSERT propio
const LOCAL_WRITE_SUPPRESS_MS = 2000

// Timestamp global: el formulario lo setea antes de insertar
let _suppressRealtimeUntil = 0

/**
 * Llama esto ANTES de insertar una transacción propia para que el
 * evento realtime resultante sea ignorado (ya lo procesa el formulario).
 */
export function suppressNextRealtimeRefresh() {
    _suppressRealtimeUntil = Date.now() + LOCAL_WRITE_SUPPRESS_MS
}

/**
 * Suscribe a cambios de transacciones y refresca la UI.
 * @param userId - ID del usuario autenticado (null = no suscribir)
 * @param onRefresh - Callback opcional para refrescar datos locales (ej. loadData)
 */
export function useTransactionsRealtime(userId: string | null | undefined, onRefresh?: OnRefresh) {
    const queryClient = useQueryClient()
    const onRefreshRef = useRef(onRefresh)
    onRefreshRef.current = onRefresh
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

    useEffect(() => {
        if (!userId) return

        const refresh = async () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') {
                return
            }
            await queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            await queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
            await queryClient.invalidateQueries({ queryKey: ['accounts'] })
            onRefreshRef.current?.()
        }

        const scheduleRefresh = () => {
            // Ignorar si el INSERT fue del propio usuario (ya lo procesó el formulario)
            if (Date.now() < _suppressRealtimeUntil) return

            if (debounceRef.current) clearTimeout(debounceRef.current)
            debounceRef.current = setTimeout(() => {
                debounceRef.current = null
                void refresh()
            }, REALTIME_DEBOUNCE_MS)
        }

        const unsubscribe = realtimeService.subscribeToTransactions(userId, scheduleRefresh)

        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current)
            unsubscribe()
        }
    }, [userId, queryClient])
}
