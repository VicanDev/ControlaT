// @ts-nocheck — Deno Edge Function: not checked by the Node/Vite TS server
// ═══════════════════════════════════════════════════════════════════════
// ControlaT — Supabase Edge Function: sync-sheets
// ═══════════════════════════════════════════════════════════════════════
// Endpoint oficial de sincronización en vivo para Google Sheets y Excel.
// Acceso: GET https://<project>.supabase.co/functions/v1/sync-sheets?token=ct_live_...&tab=transactions
// Formatos soportados: CSV (para =IMPORTDATA de Sheets y Power Query de Excel) y JSON.
// ═══════════════════════════════════════════════════════════════════════

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!

const CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
}

function escapeCsv(val: any): string {
    if (val === null || val === undefined) return ""
    const str = String(val)
    if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
        return `"${str.replace(/"/g, '""')}"`
    }
    return str
}

function toCsvRow(items: any[]): string {
    return items.map(escapeCsv).join(",")
}

serve(async (req: Request) => {
    // Manejo de pre-flight CORS
    if (req.method === "OPTIONS") {
        return new Response("OK", { status: 200, headers: CORS_HEADERS })
    }

    if (req.method !== "GET") {
        return new Response(JSON.stringify({ error: "Método no permitido. Usa GET." }), {
            status: 405,
            headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
        })
    }

    try {
        const url = new URL(req.url)
        const token = url.searchParams.get("token") || 
                      req.headers.get("authorization")?.replace(/^Bearer\s+/i, "")

        if (!token || !token.trim().startsWith("ct_live_")) {
            return new Response(JSON.stringify({ 
                error: "Token de sincronización ausente o inválido. Debe comenzar con 'ct_live_'." 
            }), {
                status: 401,
                headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
            })
        }

        const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

        // 1. Validar usuario dueño del token
        const { data: profile, error: profileErr } = await supabase
            .from("profiles")
            .select("id, email, full_name, is_premium, is_admin, plan_type, subscription_tier, subscription_end_date")
            .eq("sheet_sync_token", token.trim())
            .maybeSingle()

        if (profileErr || !profile) {
            return new Response(JSON.stringify({ 
                error: "Token no encontrado o revocado. Genera uno nuevo en ControlaT." 
            }), {
                status: 401,
                headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
            })
        }

        // 2. Validar que tenga Plan Pro, ControlaTodo o Prueba activa
        const tier = (profile.subscription_tier || "").toLowerCase()
        const isTrialActive = Boolean(
            profile.plan_type === "Prueba14" || 
            profile.plan_type === "Prueba30" ||
            (profile.subscription_end_date && new Date(profile.subscription_end_date) > new Date())
        )
        const isEligible = Boolean(
            profile.is_admin ||
            profile.plan_type === "ETERNO" ||
            profile.is_premium ||
            tier === "pro" ||
            tier === "controlatodo" ||
            isTrialActive
        )

        if (!isEligible) {
            return new Response(JSON.stringify({ 
                error: "La sincronización en vivo con Google Sheets y Excel requiere el Plan Pro o ControlaTodo activo." 
            }), {
                status: 403,
                headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
            })
        }

        const userId = profile.id
        const tab = (url.searchParams.get("tab") || "transactions").toLowerCase()
        const requestedFormat = (url.searchParams.get("format") || (url.searchParams.has("tab") ? "csv" : "json")).toLowerCase()

        // 3. Determinar pareja si existe cuenta mancomunada activa
        let partnerId: string | null = null
        try {
            const { data: memberRows } = await supabase
                .from("account_members")
                .select("account_owner_id, member_user_id")
                .or(`account_owner_id.eq.${userId},member_user_id.eq.${userId}`)
                .eq("status", "active")
                .limit(1)

            if (memberRows && memberRows.length > 0) {
                const row = memberRows[0]
                partnerId = row.account_owner_id === userId ? row.member_user_id : row.account_owner_id
            }
        } catch (e) {
            console.error("[sync-sheets] Error buscando pareja:", e)
        }

        // Helper: Regla de Oro de Propiedad Inalienable:
        // - Si es soltero: ve todo lo suyo (user_id = userId).
        // - Si tiene pareja: ve todo lo suyo + lo de la pareja ÚNICAMENTE si es world = 'joint'.
        const applyScope = (query: any) => {
            if (partnerId) {
                return query.or(`user_id.eq.${userId},and(user_id.eq.${partnerId},world.eq.joint)`)
            }
            return query.eq("user_id", userId)
        }

        // 4. Procesar según la pestaña solicitada
        if (tab === "transactions") {
            let txQuery = supabase
                .from("transactions")
                .select("id, date, created_at, type, amount, currency_code, exchange_rate, description, world, category:categories(name, icon), account:accounts(name, type, currency)")
                .is("mirror_of", null)
                .order("date", { ascending: false })
                .order("created_at", { ascending: false })
                .limit(2000)

            txQuery = applyScope(txQuery)
            const { data: txs, error: txErr } = await txQuery

            if (txErr) throw txErr

            if (requestedFormat === "json") {
                return new Response(JSON.stringify({ success: true, count: txs?.length || 0, data: txs }), {
                    status: 200,
                    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" }
                })
            }

            // CSV para Google Sheets / Excel
            const headers = [
                "ID", "Fecha", "Mes", "Tipo", "Categoria", "Cuenta", 
                "Monto", "Moneda", "TipoCambio", "MontoPEN", "Descripcion", "Ambito"
            ]
            const rows = [toCsvRow(headers)]

            for (const t of txs || []) {
                const dateStr = t.date || (t.created_at ? t.created_at.split("T")[0] : "")
                const monthStr = dateStr ? dateStr.substring(0, 7) : ""
                const rate = Number(t.exchange_rate) || 1
                const amt = Number(t.amount) || 0
                const amtPen = t.currency_code === "USD" ? (amt * rate) : amt

                const categoryName = t.category?.name || "Sin Categoría"
                const accountName = t.account?.name || "General"

                rows.push(toCsvRow([
                    t.id,
                    dateStr,
                    monthStr,
                    t.type === "income" ? "Ingreso" : (t.type === "expense" ? "Gasto" : "Transferencia"),
                    categoryName,
                    accountName,
                    amt.toFixed(2),
                    t.currency_code || "PEN",
                    rate.toFixed(3),
                    amtPen.toFixed(2),
                    t.description || "",
                    t.world === "joint" ? "Mancomunado" : "Personal"
                ]))
            }

            return new Response(rows.join("\r\n"), {
                status: 200,
                headers: {
                    ...CORS_HEADERS,
                    "Content-Type": "text/csv; charset=utf-8",
                    "Content-Disposition": 'inline; filename="controlat-transacciones.csv"'
                }
            })
        }

        if (tab === "budgets") {
            let bgQuery = supabase
                .from("budgets")
                .select("id, amount, month, year, world, category:categories(name, icon)")
                .order("year", { ascending: false })
                .order("month", { ascending: false })

            bgQuery = applyScope(bgQuery)
            const { data: budgets, error: bgErr } = await bgQuery

            if (bgErr) throw bgErr

            if (requestedFormat === "json") {
                return new Response(JSON.stringify({ success: true, count: budgets?.length || 0, data: budgets }), {
                    status: 200,
                    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" }
                })
            }

            const headers = ["ID", "Año", "Mes", "Periodo", "Categoria", "PresupuestoAsignado", "Ambito"]
            const rows = [toCsvRow(headers)]

            for (const b of budgets || []) {
                const monthPadded = String(b.month).padStart(2, "0")
                const period = `${b.year}-${monthPadded}`
                rows.push(toCsvRow([
                    b.id,
                    b.year,
                    b.month,
                    period,
                    b.category?.name || "General",
                    Number(b.amount || 0).toFixed(2),
                    b.world === "joint" ? "Mancomunado" : "Personal"
                ]))
            }

            return new Response(rows.join("\r\n"), {
                status: 200,
                headers: {
                    ...CORS_HEADERS,
                    "Content-Type": "text/csv; charset=utf-8",
                    "Content-Disposition": 'inline; filename="controlat-presupuestos.csv"'
                }
            })
        }

        if (tab === "goals") {
            let gQuery = supabase
                .from("goals")
                .select("id, name, target_amount, current_amount, deadline, world")
                .order("created_at", { ascending: false })

            gQuery = applyScope(gQuery)
            const { data: goals, error: gErr } = await gQuery

            if (gErr) throw gErr

            if (requestedFormat === "json") {
                return new Response(JSON.stringify({ success: true, count: goals?.length || 0, data: goals }), {
                    status: 200,
                    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" }
                })
            }

            const headers = ["ID", "Meta", "MontoObjetivo", "MontoActual", "Faltante", "PorcentajeAvance", "FechaLimite", "Ambito"]
            const rows = [toCsvRow(headers)]

            for (const g of goals || []) {
                const target = Number(g.target_amount || 0)
                const current = Number(g.current_amount || 0)
                const remaining = Math.max(0, target - current)
                const progressPct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0

                rows.push(toCsvRow([
                    g.id,
                    g.name,
                    target.toFixed(2),
                    current.toFixed(2),
                    remaining.toFixed(2),
                    `${progressPct}%`,
                    g.deadline || "Sin fecha",
                    g.world === "joint" ? "Mancomunado" : "Personal"
                ]))
            }

            return new Response(rows.join("\r\n"), {
                status: 200,
                headers: {
                    ...CORS_HEADERS,
                    "Content-Type": "text/csv; charset=utf-8",
                    "Content-Disposition": 'inline; filename="controlat-metas.csv"'
                }
            })
        }

        if (tab === "debts") {
            let dQuery = supabase
                .from("debts")
                .select("id, type, person_name, total_amount, remaining_amount, due_date, world")
                .order("created_at", { ascending: false })

            dQuery = applyScope(dQuery)
            const { data: debts, error: dErr } = await dQuery

            if (dErr) throw dErr

            if (requestedFormat === "json") {
                return new Response(JSON.stringify({ success: true, count: debts?.length || 0, data: debts }), {
                    status: 200,
                    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" }
                })
            }

            const headers = ["ID", "Tipo", "PersonaOEntidad", "MontoTotal", "SaldoPendiente", "MontoPagado", "FechaVencimiento", "Estado", "Ambito"]
            const rows = [toCsvRow(headers)]

            for (const d of debts || []) {
                const total = Number(d.total_amount || 0)
                const remaining = Number(d.remaining_amount || 0)
                const paid = Math.max(0, total - remaining)
                const status = remaining <= 0 ? "Liquidada" : "Pendiente"
                const typeLabel = d.type === "owed_by_me" ? "Por Pagar (Debo)" : "Por Cobrar (Me deben)"

                rows.push(toCsvRow([
                    d.id,
                    typeLabel,
                    d.person_name || "Sin nombre",
                    total.toFixed(2),
                    remaining.toFixed(2),
                    paid.toFixed(2),
                    d.due_date || "Sin fecha",
                    status,
                    d.world === "joint" ? "Mancomunado" : "Personal"
                ]))
            }

            return new Response(rows.join("\r\n"), {
                status: 200,
                headers: {
                    ...CORS_HEADERS,
                    "Content-Type": "text/csv; charset=utf-8",
                    "Content-Disposition": 'inline; filename="controlat-deudas.csv"'
                }
            })
        }

        if (tab === "subscriptions") {
            let sQuery = supabase
                .from("subscriptions")
                .select("id, name, amount, currency_code, billing_cycle, next_billing_date, world")
                .order("amount", { ascending: false })

            sQuery = applyScope(sQuery)
            const { data: subs, error: sErr } = await sQuery

            if (sErr) throw sErr

            if (requestedFormat === "json") {
                return new Response(JSON.stringify({ success: true, count: subs?.length || 0, data: subs }), {
                    status: 200,
                    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" }
                })
            }

            const headers = ["ID", "Servicio", "Monto", "Moneda", "Ciclo", "CostoMensualEquivalente", "ProximoCobro", "Ambito"]
            const rows = [toCsvRow(headers)]

            for (const s of subs || []) {
                const amt = Number(s.amount || 0)
                const cycle = (s.billing_cycle || "monthly").toLowerCase()
                const monthlyAmt = cycle === "yearly" ? (amt / 12) : amt

                rows.push(toCsvRow([
                    s.id,
                    s.name,
                    amt.toFixed(2),
                    s.currency_code || "PEN",
                    cycle === "yearly" ? "Anual" : "Mensual",
                    monthlyAmt.toFixed(2),
                    s.next_billing_date || "Sin fecha",
                    s.world === "joint" ? "Mancomunado" : "Personal"
                ]))
            }

            return new Response(rows.join("\r\n"), {
                status: 200,
                headers: {
                    ...CORS_HEADERS,
                    "Content-Type": "text/csv; charset=utf-8",
                    "Content-Disposition": 'inline; filename="controlat-suscripciones.csv"'
                }
            })
        }

        if (tab === "accounts") {
            let aQuery = supabase
                .from("accounts")
                .select("id, name, type, currency, balance, world")
                .order("name", { ascending: true })

            aQuery = applyScope(aQuery)
            const { data: accounts, error: aErr } = await aQuery

            if (aErr) throw aErr

            if (requestedFormat === "json") {
                return new Response(JSON.stringify({ success: true, count: accounts?.length || 0, data: accounts }), {
                    status: 200,
                    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" }
                })
            }

            const headers = ["ID", "NombreCuenta", "Tipo", "Moneda", "SaldoActual", "Ambito"]
            const rows = [toCsvRow(headers)]

            for (const a of accounts || []) {
                const bal = Number(a.balance || 0)
                let typeLabel = "Efectivo"
                if (a.type === "bank") typeLabel = "Cuenta Bancaria"
                if (a.type === "credit_card") typeLabel = "Tarjeta de Crédito"

                rows.push(toCsvRow([
                    a.id,
                    a.name,
                    typeLabel,
                    a.currency || "PEN",
                    bal.toFixed(2),
                    a.world === "joint" ? "Mancomunado" : "Personal"
                ]))
            }

            return new Response(rows.join("\r\n"), {
                status: 200,
                headers: {
                    ...CORS_HEADERS,
                    "Content-Type": "text/csv; charset=utf-8",
                    "Content-Disposition": 'inline; filename="controlat-cuentas.csv"'
                }
            })
        }

        // Si se pide "summary" (Resumen mensual de los últimos 12 meses)
        if (tab === "summary") {
            let sumQuery = supabase
                .from("transactions")
                .select("date, type, amount, currency_code, exchange_rate")
                .is("mirror_of", null)
                .order("date", { ascending: false })

            sumQuery = applyScope(sumQuery)
            const { data: txs, error: txErr } = await sumQuery

            if (txErr) throw txErr

            // Agrupar por mes
            const monthMap = new Map<string, { income: number, expense: number }>()

            for (const t of txs || []) {
                const m = t.date ? t.date.substring(0, 7) : ""
                if (!m) continue
                const rate = Number(t.exchange_rate) || 1
                const amt = Number(t.amount) || 0
                const pen = t.currency_code === "USD" ? (amt * rate) : amt

                if (!monthMap.has(m)) {
                    monthMap.set(m, { income: 0, expense: 0 })
                }
                const entry = monthMap.get(m)!
                if (t.type === "income") entry.income += pen
                if (t.type === "expense") entry.expense += pen
            }

            const sortedMonths = Array.from(monthMap.keys()).sort().reverse().slice(0, 12)
            const headers = ["Periodo", "IngresosPEN", "GastosPEN", "BalanceNetoPEN", "TasaAhorro"]
            const rows = [toCsvRow(headers)]

            for (const m of sortedMonths) {
                const { income, expense } = monthMap.get(m)!
                const net = income - expense
                const savingsRate = income > 0 ? `${Math.round((net / income) * 100)}%` : "0%"
                rows.push(toCsvRow([
                    m,
                    income.toFixed(2),
                    expense.toFixed(2),
                    net.toFixed(2),
                    savingsRate
                ]))
            }

            return new Response(rows.join("\r\n"), {
                status: 200,
                headers: {
                    ...CORS_HEADERS,
                    "Content-Type": "text/csv; charset=utf-8",
                    "Content-Disposition": 'inline; filename="controlat-resumen.csv"'
                }
            })
        }

        // Si pide all en JSON
        return new Response(JSON.stringify({
            error: "Pestaña no reconocida. Usa ?tab=transactions | budgets | goals | debts | subscriptions | accounts | summary"
        }), {
            status: 400,
            headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" }
        })

    } catch (err: any) {
        return new Response(JSON.stringify({ 
            error: "Error interno del servidor", 
            message: err?.message || String(err) 
        }), {
            status: 500,
            headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" }
        })
    }
})
