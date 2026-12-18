// @ts-nocheck — Deno Edge Function: not checked by the Node/Vite TS server
// ═══════════════════════════════════════════════════════════════════════
// ControlaT — Supabase Edge Function: send-notifications
// ═══════════════════════════════════════════════════════════════════════
// Ejecutar diariamente a las 8:00 AM (América/Lima) vía cron-job.org
// GET https://<project>.supabase.co/functions/v1/send-notifications
//
// Tipos de notificaciones implementados:
//   1. Pago recurrente mañana
//   2. Pago recurrente hoy
//   3. Fecha de corte tarjeta mañana
//   4. Deuda venciendo en 3 días
//   5. Deuda vencida (sin pagar)
//   6. Presupuesto al 80%
//   7. Presupuesto al 100% (excedido)
//   8. Sin registrar gastos en 3 días
//   9. Resumen semanal (lunes)
//  10. Resumen mensual (día 1)
//  11. Snapshot mensual de saldos (día 1)
//  12. Pago mínimo tarjeta de crédito
// ═══════════════════════════════════════════════════════════════════════

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

// ── OneSignal config ──────────────────────────────────────────────────
const ONESIGNAL_APP_ID = "c09717fa-529d-499d-9a2e-6e32df2bc0dd"
// Acepta ambos nombres por si en Supabase el secret se guardó sin el "_" (ONESIGNAL_REST_APIKEY).
const ONESIGNAL_REST_KEY =
    Deno.env.get("ONESIGNAL_REST_API_KEY") ?? Deno.env.get("ONESIGNAL_REST_APIKEY")
const ONESIGNAL_API = "https://onesignal.com/api/v1/notifications"

// ── Supabase admin client (bypasses RLS) ─────────────────────────────
const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
)

// ─────────────────────────────────────────────────────────────────────
// Utility: send push notification via OneSignal REST API
// Targets a specific user by their OneSignal external_id (= Supabase user.id)
// ─────────────────────────────────────────────────────────────────────
async function sendPush({
    userId,
    title,
    body,
    data = {}
}: {
    userId: string
    title: string
    body: string
    data?: Record<string, string>
}) {
    if (!ONESIGNAL_REST_KEY) {
        // No exponer el secreto: solo confirmamos que falta en configuración.
        console.error("[OneSignal] Missing ONESIGNAL_REST_API_KEY secret (env var not set)")
        throw new Error("ONESIGNAL_REST_API_KEY no configurada")
    }

    const payload = {
        app_id: ONESIGNAL_APP_ID,
        include_aliases: { external_id: [userId] },
        target_channel: "push",
        headings: { en: title, es: title },
        contents: { en: body, es: body },
        data,
        ios_sound: "default",
        ttl: 86400 // expire after 24h if undelivered
    }

    console.log(`[OneSignal] Sending push to ${userId}: "${title}"`)

    const res = await fetch(ONESIGNAL_API, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            // OneSignal REST API: Authorization: Key <REST_API_KEY> (documentation.onesignal.com)
            "Authorization": `Key ${ONESIGNAL_REST_KEY}`
        },
        body: JSON.stringify(payload)
    })

    if (!res.ok) {
        const err = await res.text()
        console.error(`[OneSignal] Error for user ${userId}:`, err)
    } else {
        const data = await res.json()
        // Log extra para diagnosticar si OneSignal no encontró destinatarios.
        console.log(`[OneSignal] Success for user ${userId}:`, {
            recipients: data?.recipients,
            included_segments: data?.included_segments,
            included_players: data?.included_players,
            raw: data
        })
    }
}

// ─────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────
// Helpers — ALL date logic uses the individual user's timezone
// so that a user in Spain gets alerts based on Madrid time,
// a user in Mexico gets alerts based on Mexico City time, etc.
// ─────────────────────────────────────────────────────────────────────

/** Return a YYYY-MM-DD string in the given IANA timezone (e.g. 'America/Lima', 'Europe/Madrid') */
function localDateStr(tz: string, offsetDays = 0): string {
    // Create a date string localized to the target timezone
    const now = new Date()
    if (offsetDays !== 0) now.setDate(now.getDate() + offsetDays)
    return new Intl.DateTimeFormat("en-CA", { // en-CA gives YYYY-MM-DD format
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(now)
}

/** Return the day-of-month in the given timezone */
function localDayOfMonth(tz: string): number {
    return parseInt(localDateStr(tz).split("-")[2], 10)
}

/** Return the day-of-week (0=Sunday) in the given timezone */
function localDayOfWeek(tz: string): number {
    return new Date(localDateStr(tz) + "T12:00:00").getDay()
}

// Day-of-month in the edge runtime timezone (used for scheduled guards only).
function dayOfMonth(): number {
    return new Date().getDate()
}

function formatAmt(n: number, cur = "PEN") {
    const sym: Record<string, string> = { PEN: "S/.", USD: "$", EUR: "€", MXN: "$", COP: "$" }
    return `${sym[cur] ?? cur} ${n.toFixed(2)}`
}

/** Fetch the timezone for a user from their profile (defaults to UTC if not set) */
const tzCache: Record<string, string> = {}
async function getUserTimezone(userId: string): Promise<string> {
    if (tzCache[userId]) return tzCache[userId]
    const { data } = await supabase
        .from("profiles")
        .select("timezone")
        .eq("id", userId)
        .single()
    const tz = data?.timezone || "UTC"
    tzCache[userId] = tz
    return tz
}


// ─────────────────────────────────────────────────────────────────────
// Notification handlers
// ─────────────────────────────────────────────────────────────────────

/** 1 & 2: Pagos recurrentes mañana / hoy */
async function checkSubscriptionReminders() {
    const { data: subs } = await supabase
        .from("subscriptions")
        .select("id, description, amount, currency, billing_day, user_id")
        .eq("active", true)

    if (!subs) return

    for (const sub of subs) {
        const tz = await getUserTimezone(sub.user_id)
        const today = localDayOfMonth(tz)
        const tomorrow = today + 1

        if (sub.billing_day === tomorrow) {
            await sendPush({
                userId: sub.user_id,
                title: "💳 Pago mañana",
                body: `"${sub.description}" se cobra mañana — ${formatAmt(sub.amount, sub.currency)}`,
                data: { screen: "subscriptions" }
            })
        } else if (sub.billing_day === today) {
            await sendPush({
                userId: sub.user_id,
                title: "💳 Pago hoy",
                body: `"${sub.description}" se cobra hoy — ${formatAmt(sub.amount, sub.currency)}. ¡Revísalo!`,
                data: { screen: "subscriptions" }
            })
        }
    }
}

/** 3 & 11: Fecha de corte y pago mínimo de tarjetas de crédito */
async function checkCreditCardDeadlines() {
    const { data: accounts } = await supabase
        .from("accounts")
        .select("id, name, user_id, cutoff_day, payment_day, currency")
        .eq("type", "credit")
        .eq("is_active", true)

    if (!accounts) return

    for (const acc of accounts) {
        const tz = await getUserTimezone(acc.user_id)
        const today = localDayOfMonth(tz)
        const tomorrow = today + 1

        if (acc.cutoff_day === tomorrow) {
            await sendPush({
                userId: acc.user_id,
                title: "📅 Corte de tarjeta mañana",
                body: `Mañana es la fecha de corte de tu tarjeta "${acc.name}". Revisa tus consumos.`,
                data: { screen: "accounts" }
            })
        }
        if (acc.payment_day === tomorrow) {
            await sendPush({
                userId: acc.user_id,
                title: "⚠️ Pago de tarjeta mañana",
                body: `Mañana debes pagar tu tarjeta "${acc.name}". No te atreeses a pagar el mínimo.`,
                data: { screen: "accounts" }
            })
        }
        if (acc.payment_day === today) {
            await sendPush({
                userId: acc.user_id,
                title: "🚨 Pago de tarjeta HOY",
                body: `Hoy vence el pago de tu tarjeta "${acc.name}". ¡No lo dejes pasar!`,
                data: { screen: "accounts", urgent: "true" }
            })
        }
    }
}

/** 4 & 5: Deudas venciendo en 3 días / vencidas */
async function checkDebtReminders() {
    const { data: debts } = await supabase
        .from("debts")
        .select("id, description, amount, currency, due_date, user_id, is_paid")
        .eq("is_paid", false)
        .not("due_date", "is", null)

    if (!debts) return

    for (const debt of debts) {
        const tz = await getUserTimezone(debt.user_id)
        const today = localDateStr(tz)
        const in3 = localDateStr(tz, 3)

        if (debt.due_date === in3) {
            await sendPush({
                userId: debt.user_id,
                title: "⏰ Deuda vence en 3 días",
                body: `"${debt.description}" — ${formatAmt(debt.amount, debt.currency)} vence en 3 días.`,
                data: { screen: "debts" }
            })
        } else if (debt.due_date < today) {
            await sendPush({
                userId: debt.user_id,
                title: "🔴 Deuda vencida",
                body: `"${debt.description}" — ${formatAmt(debt.amount, debt.currency)} ya venció. Recuerda saldarla.`,
                data: { screen: "debts", urgent: "true" }
            })
        }
    }
}

/** 6 & 7: Presupuestos al 80% y excedidos */
async function checkBudgetAlerts() {
    // Fetch all budgets; match month per-user using their local timezone
    const { data: budgets } = await supabase
        .from("budgets")
        .select("id, amount, currency, user_id, spent, month, category:categories(name)")

    if (!budgets) return

    for (const b of budgets) {
        if (!b.spent || !b.amount) continue
        // Determine the current month string from the user's local timezone
        const tz = await getUserTimezone(b.user_id)
        const localDate = localDateStr(tz)
        const currentMonth = localDate.substring(0, 7) + "-01" // YYYY-MM-01
        if (b.month !== currentMonth) continue // only alert for the active month

        const pct = (b.spent / b.amount) * 100
        const catName = (b as any).category?.name ?? "tu presupuesto"
        const cur = b.currency ?? "PEN"

        if (pct >= 100) {
            await sendPush({
                userId: b.user_id,
                title: "🔴 Presupuesto excedido",
                body: `Superaste el presupuesto de ${catName} (${formatAmt(b.spent, cur)} / ${formatAmt(b.amount, cur)})`,
                data: { screen: "budgets" }
            })
        } else if (pct >= 80) {
            await sendPush({
                userId: b.user_id,
                title: "🟡 Presupuesto al 80%",
                body: `Llevas el ${Math.round(pct)}% de ${catName} — ${formatAmt(b.spent, cur)} de ${formatAmt(b.amount, cur)}`,
                data: { screen: "budgets" }
            })
        }
    }
}

/** 12: Recordatorios personalizados (solo usuarios Premium)
 *  Usa la tabla reminders:
 *    - reminder_date: DATE (YYYY-MM-DD)
 *    - completed_at: TIMESTAMPTZ | null
 *  Envia push el día del recordatorio y mientras siga vencido (hasta que el usuario lo marque como hecho).
 */
async function checkCustomReminders() {
    // Traer recordatorios no completados con join a profiles para filtrar Premium
    const { data: reminders, error } = await supabase
        .from("reminders")
        .select(`
            id,
            title,
            reminder_date,
            completed_at,
            user_id,
            profiles!inner(is_premium)
        `)
        .is("completed_at", null)

    if (error) {
        console.error("[Reminders] Error fetching reminders:", error.message)
        return
    }
    if (!reminders || reminders.length === 0) return

    for (const r of reminders as any[]) {
        // Solo Premium
        if (!r.profiles?.is_premium) continue

        const tz = await getUserTimezone(r.user_id)
        const today = localDateStr(tz)
        const tomorrow = localDateStr(tz, 1)

        // Normalizar reminder_date a YYYY-MM-DD (evita problemas de tipo string/Date)
        const reminderDateStr =
            typeof r.reminder_date === "string"
                ? r.reminder_date
                : new Date(r.reminder_date).toISOString().split("T")[0]

        // Enviar: hoy, mañana (preaviso) o vencido (<= ayer).
        const shouldSend =
            reminderDateStr === today ||
            reminderDateStr === tomorrow ||
            reminderDateStr < today

        if (!shouldSend) continue

        const isToday = reminderDateStr === today
        const isTomorrow = reminderDateStr === tomorrow
        const isOverdue = reminderDateStr < today

        let title: string
        let body: string

        if (isToday) {
            title = "📌 Recordatorio de hoy"
            body = r.title
        } else if (isTomorrow) {
            title = "📅 Recordatorio para mañana"
            body = r.title
        } else if (isOverdue) {
            title = "⏰ Recordatorio vencido"
            body = r.title
        } else {
            continue
        }

        await sendPush({
            userId: r.user_id,
            title,
            body,
            data: { screen: "recordatorios" }
        })
    }
}

/** 8: Sin registrar gastos en 3 días */
async function checkInactiveUsers() {
    const { data: users } = await supabase
        .from("profiles")
        .select("id")

    if (!users) return

    for (const user of users) {
        const tz = await getUserTimezone(user.id)
        // Calculate 3 days ago in the user's local timezone
        const threeDaysAgoStr = localDateStr(tz, -3)

        const { data: lastTx } = await supabase
            .from("transactions")
            .select("date")
            .eq("user_id", user.id)
            .order("date", { ascending: false })
            .limit(1)
            .single()

        if (!lastTx) continue // never registered = don't bother

        if (lastTx.date <= threeDaysAgoStr) {
            await sendPush({
                userId: user.id,
                title: "📝 ¿Registraste tus gastos?",
                body: "Llevas 3 días sin registrar nada. Tarda solo 30 segundos, ¡no pierdas el control!",
                data: { screen: "vista-general" }
            })
        }
    }
}

/** 9: Resumen semanal (solo lunes en el timezone del usuario) */
async function sendWeeklySummary() {
    // Fetch all users first so we skip non-monday timezones
    const { data: profiles } = await supabase.from("profiles").select("id")
    if (!profiles) return

    // Gather this function's date range based on UTC (transactions are stored as dates, not timestamps)
    const todayUTC = new Date().toISOString().split("T")[0]
    const monday = new Date(); monday.setDate(monday.getDate() - 7)
    const mondayStr = monday.toISOString().split("T")[0]

    const { data: totals } = await supabase
        .from("transactions")
        .select("user_id, amount, type")
        .gte("date", mondayStr)
        .lt("date", todayUTC)

    if (!totals) return

    // Aggregate per user
    const userTotals: Record<string, { expense: number; income: number }> = {}
    for (const tx of totals) {
        if (!userTotals[tx.user_id]) userTotals[tx.user_id] = { expense: 0, income: 0 }
        if (tx.type === "expense") userTotals[tx.user_id].expense += tx.amount
        else userTotals[tx.user_id].income += tx.amount
    }

    for (const [userId, data] of Object.entries(userTotals)) {
        // Only send to users for whom today is Monday in their local timezone
        const tz = await getUserTimezone(userId)
        if (localDayOfWeek(tz) !== 1) continue

        await sendPush({
            userId,
            title: "📊 Resumen de la semana",
            body: `Gastos: ${formatAmt(data.expense)} · Ingresos: ${formatAmt(data.income)}. Toca para ver el detalle.`,
            data: { screen: "reports" }
        })
    }
}

/** 10: Resumen mensual (día 1 del mes en el timezone del usuario) */
async function sendMonthlySummary() {
    const prevMonth = new Date()
    prevMonth.setMonth(prevMonth.getMonth() - 1)
    const year = prevMonth.getFullYear()
    const month = prevMonth.getMonth()
    const startStr = `${year}-${String(month + 1).padStart(2, "0")}-01`
    const endStr = `${year}-${String(month + 2).padStart(2, "0")}-01`

    const { data: txs } = await supabase
        .from("transactions")
        .select("user_id, amount, type")
        .gte("date", startStr)
        .lt("date", endStr)

    if (!txs) return

    const userTotals: Record<string, { expense: number; income: number }> = {}
    for (const tx of txs) {
        if (!userTotals[tx.user_id]) userTotals[tx.user_id] = { expense: 0, income: 0 }
        if (tx.type === "expense") userTotals[tx.user_id].expense += tx.amount
        else userTotals[tx.user_id].income += tx.amount
    }

    for (const [userId, data] of Object.entries(userTotals)) {
        // Only send if today is the 1st in the user's local timezone
        const tz = await getUserTimezone(userId)
        if (localDayOfMonth(tz) !== 1) continue

        const balance = data.income - data.expense
        const emoji = balance >= 0 ? "✅" : "⚠️"
        await sendPush({
            userId,
            title: `${emoji} Cierre del mes`,
            body: `Gastos: ${formatAmt(data.expense)} · Ingresos: ${formatAmt(data.income)} · Balance: ${formatAmt(balance)}`,
            data: { screen: "reports" }
        })
    }
}

/** 11: Snapshot mensual de saldos – día 1 de cada mes
 *  Genera una "foto" de los saldos de todas las cuentas activas
 *  en la fecha del último día del mes anterior (fin de mes).
 *  Esto permite consultas históricas ultrarrápidas (O(1) en vez de recalcular toda la historia).
 *  IDEMPOTENTE: si ya existe un snapshot para esa fecha, simplemente lo actualiza.
 */
async function runMonthlySnapshot() {
    if (dayOfMonth() !== 1) return

    // Snapshot date = last day of the previous month
    const snapshotDate = new Date()
    snapshotDate.setDate(0) // day 0 of the current month = last day of previous month
    const snapshotDateStr = snapshotDate.toISOString().split("T")[0]

    console.log(`[Snapshot] Running monthly snapshot for date: ${snapshotDateStr}`)

    const { data, error } = await supabase.rpc("create_monthly_snapshot", {
        p_snapshot_date: snapshotDateStr
    })

    if (error) {
        console.error(`[Snapshot] Error running snapshot: ${error.message}`)
        throw new Error(`Snapshot failed: ${error.message}`)
    }

    console.log(`[Snapshot] Done:`, data)
}

// ─────────────────────────────────────────────────────────────────────
// Entry point
// ─────────────────────────────────────────────────────────────────────

serve(async (req: Request) => {
    // Auth: header Authorization: Bearer <CRON_SECRET> o X-Cron-Secret: <CRON_SECRET>
    // Requiere verify_jwt=false en supabase/config.toml para que la petición llegue aquí.
    const cronSecret = Deno.env.get("CRON_SECRET")
    const authHeader = req.headers.get("Authorization")
    const cronSecretHeader = req.headers.get("X-Cron-Secret") ?? req.headers.get("x-cron-secret")
    const authProvided = authHeader?.trim() ?? ""
    const authProvidedToken = authProvided.startsWith("Bearer ")
        ? authProvided.slice("Bearer ".length).trim()
        : authProvided

    const providedRaw = (cronSecretHeader ?? authProvidedToken).trim()
    const providedToken = providedRaw.startsWith("Bearer ")
        ? providedRaw.slice("Bearer ".length).trim()
        : providedRaw

    if (cronSecret && providedToken !== cronSecret) {
        // Log seguro: solo hash/longitudes (NO el secreto en claro).
        const sha256 = async (input: string) => {
            const data = new TextEncoder().encode(input)
            const digest = await crypto.subtle.digest("SHA-256", data)
            return Array.from(new Uint8Array(digest))
                .map((b) => b.toString(16).padStart(2, "0"))
                .join("")
        }
        const [providedHash, expectedHash] = await Promise.all([
            sha256(providedToken),
            sha256(cronSecret),
        ])
        console.error("[Auth] Unauthorized: CRON_SECRET mismatch", {
            providedLen: providedToken.length,
            expectedLen: cronSecret.length,
            providedSha256Prefix: providedHash.slice(0, 12),
            expectedSha256Prefix: expectedHash.slice(0, 12),
            authHeaderPresent: Boolean(authHeader),
            providedTokenPresent: Boolean(providedToken),
        })
        return new Response("Unauthorized", { status: 401 })
    }

    try {
        const results = await Promise.allSettled([
            checkSubscriptionReminders(),   // 1 & 2
            checkCreditCardDeadlines(),     // 3 & 11
            checkDebtReminders(),           // 4 & 5
            checkBudgetAlerts(),            // 6 & 7
            checkInactiveUsers(),           // 8
            sendWeeklySummary(),            // 9 (solo lunes)
            sendMonthlySummary(),           // 10 (solo día 1)
            runMonthlySnapshot(),           // 11 (solo día 1) — foto de saldos para optimizar consultas históricas
            checkCustomReminders(),         // 12 (Premium): recordatorios personalizados
        ])

        const errors = results
            .filter(r => r.status === "rejected")
            .map(r => (r as PromiseRejectedResult).reason?.message)

        return new Response(JSON.stringify({
            success: true,
            timestamp: new Date().toISOString(),
            errors: errors.length ? errors : undefined
        }), {
            headers: { "Content-Type": "application/json" }
        })
    } catch (err) {
        return new Response(JSON.stringify({ success: false, error: (err as Error).message }), {
            status: 500,
            headers: { "Content-Type": "application/json" }
        })
    }
})
