/**
 * ═══════════════════════════════════════════════════════════════════════════
 * CONTROLAT — BANKING-GRADE GLOBAL REALTIME SYNC HOOK (WEB)
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Mantiene la App Web 100% sincronizada en tiempo real con la App Móvil Android
 * y la base de datos central de Supabase.
 *
 * Funcionalidades:
 * 1. WebSockets Postgres Changes multiplexados en un único canal.
 * 2. Invalidación inteligente y selectiva de caché en React Query.
 * 3. Tab Visibility & Focus Refetch: Si el usuario estuvo en el celular y
 *    vuelve a la pestaña de la Web, refresca automáticamente sin F5.
 * 4. Silenciador de eco (Capa 3 de Blindaje) para evitar parpadeos locales.
 */

import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { realtimeService, type RealtimePayload } from '../services/realtime'
import { isIOS } from '@/utils/device'

const REALTIME_DEBOUNCE_MS = 300

export function useGlobalRealtimeSync(userId: string | null | undefined) {
    const queryClient = useQueryClient()
    const debounceTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

    useEffect(() => {
        if (!userId) return

        // 1. Manejador de eventos en tiempo real (WebSockets)
        const handleRealtimeEvent = (payload: RealtimePayload) => {
            const { table } = payload

            // Evitar ejecución si la pestaña está en segundo plano en iOS PWA (ahorro de batería)
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') {
                return
            }

            // Debounce por tabla para no saturar el renderizado ante ráfagas
            const existingTimer = debounceTimers.current.get(table)
            if (existingTimer) {
                clearTimeout(existingTimer)
            }

            const timer = setTimeout(async () => {
                debounceTimers.current.delete(table)

                switch (table) {
                    case 'transactions':
                        await queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
                        await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
                        await queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
                        await queryClient.invalidateQueries({ queryKey: ['reports'] })
                        await queryClient.invalidateQueries({ queryKey: ['reports-prev'] })
                        await queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
                        break

                    case 'accounts':
                        await queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
                        await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
                        await queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
                        break

                    case 'debts':
                    case 'debt_payments':
                        await queryClient.invalidateQueries({ queryKey: ['debts'] })
                        await queryClient.invalidateQueries({ queryKey: ['debt_payments'] })
                        await queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
                        await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
                        await queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
                        break

                    case 'budgets':
                        await queryClient.invalidateQueries({ queryKey: ['budgets'] })
                        break

                    case 'goals':
                    case 'goal_logs':
                        await queryClient.invalidateQueries({ queryKey: ['goals'] })
                        await queryClient.invalidateQueries({ queryKey: ['goal-logs'] })
                        await queryClient.invalidateQueries({ queryKey: ['accounts'] })
                        await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
                        await queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
                        break

                    case 'subscriptions':
                        await queryClient.invalidateQueries({ queryKey: ['subscriptions'] })
                        await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
                        await queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
                        break

                    case 'categories':
                        await queryClient.invalidateQueries({ queryKey: ['categories'] })
                        break

                    case 'shopping_lists':
                    case 'shopping_items':
                        await queryClient.invalidateQueries({ queryKey: ['shopping-lists'] })
                        await queryClient.invalidateQueries({ queryKey: ['shopping-items'] })
                        await queryClient.invalidateQueries({ queryKey: ['shopping'] })
                        break

                    case 'events':
                        await queryClient.invalidateQueries({ queryKey: ['events'] })
                        break

                    case 'reminders':
                        await queryClient.invalidateQueries({ queryKey: ['reminders'] })
                        await queryClient.invalidateQueries({ queryKey: ['user-reminders'] })
                        break

                    case 'account_snapshots':
                        await queryClient.invalidateQueries({ queryKey: ['snapshots'] })
                        await queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
                        await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
                        break

                    case 'account_members':
                    case 'invitations':
                        await queryClient.invalidateQueries({ queryKey: ['family-ids'] })
                        await queryClient.invalidateQueries({ queryKey: ['account-family-ids'] })
                        await queryClient.invalidateQueries({ queryKey: ['joint-profiles'] })
                        await queryClient.invalidateQueries({ queryKey: ['account-profiles'] })
                        await queryClient.invalidateQueries({ queryKey: ['account-members'] })
                        await queryClient.invalidateQueries({ queryKey: ['invitations'] })
                        await queryClient.invalidateQueries({ queryKey: ['my-memberships'] })
                        await queryClient.invalidateQueries({ queryKey: ['my-invitations'] })
                        await queryClient.invalidateQueries({ queryKey: ['received-invitations'] })
                        await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
                        break

                    case 'profiles':
                        await queryClient.invalidateQueries({ queryKey: ['profile'] })
                        await queryClient.invalidateQueries({ queryKey: ['user-profile'] })
                        await queryClient.invalidateQueries({ queryKey: ['account-profiles'] })
                        await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
                        await queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
                        break

                    case 'announcements':
                        await queryClient.invalidateQueries({ queryKey: ['announcements'] })
                        await queryClient.invalidateQueries({ queryKey: ['active-announcement'] })
                        break

                    default:
                        await queryClient.invalidateQueries()
                        break
                }
            }, REALTIME_DEBOUNCE_MS)

            debounceTimers.current.set(table, timer)
        }

        // 2. Suscripción global a Supabase
        const unsubscribe = realtimeService.subscribeToGlobalFinancialChanges(userId, handleRealtimeEvent)

        // 3. Listener de Visibilidad / Foco de Pestaña (Window Focus / Tab Resume)
        // Al regresar a la pestaña tras usar el teléfono móvil, refrescamos el estado activo de todas las consultas montadas
        const handleVisibilityOrFocus = () => {
            if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
                queryClient.invalidateQueries()
            }
        }

        window.addEventListener('focus', handleVisibilityOrFocus)
        document.addEventListener('visibilitychange', handleVisibilityOrFocus)

        return () => {
            unsubscribe()
            window.removeEventListener('focus', handleVisibilityOrFocus)
            document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
            debounceTimers.current.forEach((t) => clearTimeout(t))
            debounceTimers.current.clear()
        }
    }, [userId, queryClient])
}
