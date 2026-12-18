// Registro de actividad diaria para referidos (qualify_referrals).
// Tabla: user_daily_activity (user_id, activity_date).
// Fecha en zona local del cliente (regla multifecha).

import { supabase } from './supabase'

/**
 * Fecha de hoy en YYYY-MM-DD según la zona del cliente.
 */
function todayActivityDate(): string {
    const now = new Date()
    const y = now.getFullYear()
    const m = String(now.getMonth() + 1).padStart(2, '0')
    const d = String(now.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
}

/**
 * Registra actividad del usuario hoy (upsert en user_daily_activity).
 * Se llama al crear transacción, deuda, meta o suscripción.
 */
export async function recordUserActivity(userId: string): Promise<void> {
    if (!userId) return
    const activityDate = todayActivityDate()
    const { error } = await supabase
        .from('user_daily_activity')
        .upsert(
            { user_id: userId, activity_date: activityDate },
            { onConflict: 'user_id,activity_date' }
        )
    if (error) {
        console.warn('[userActivity] upsert failed:', error)
    }
}
