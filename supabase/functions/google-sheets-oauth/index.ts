// @ts-nocheck — Deno Edge Function
// ═══════════════════════════════════════════════════════════════════════
// ControlaT — Supabase Edge Function: google-sheets-oauth
// ═══════════════════════════════════════════════════════════════════════
// Flujo OAuth 2.0 y sincronización automática con Google Sheets & Drive
// ═══════════════════════════════════════════════════════════════════════

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
const GOOGLE_CLIENT_ID = (Deno.env.get("GOOGLE_SHEETS_CLIENT_ID") || "1055568795546-htvulo9ketdgkq1g1r5anl9h0jkd7v59.apps.googleusercontent.com").replace(/['"\s]/g, "")
const GOOGLE_CLIENT_SECRET = (Deno.env.get("GOOGLE_SHEETS_CLIENT_SECRET") || "").replace(/['"\s]/g, "")

const CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
}

serve(async (req: Request) => {
    if (req.method === "OPTIONS") {
        return new Response("OK", { status: 200, headers: CORS_HEADERS })
    }

    try {
        const url = new URL(req.url)
        const action = url.searchParams.get("action") || "status"
        const INTERNAL_SYNC_SECRET = Deno.env.get("INTERNAL_SYNC_SECRET") || ""
        const authHeader = req.headers.get("Authorization") || ""
        const secretHeader = req.headers.get("x-sync-secret") || ""
        const jwt = authHeader.replace(/^Bearer\s+/i, "")

        if (!authHeader && !secretHeader) {
            return new Response(JSON.stringify({ error: "No autorizado. Token de sesión o secret requerido." }), {
                status: 401,
                headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
            })
        }

        const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
        let userId = ""
        let userEmail = ""

        if ((INTERNAL_SYNC_SECRET && (secretHeader === INTERNAL_SYNC_SECRET || jwt === INTERNAL_SYNC_SECRET)) || (SUPABASE_SERVICE_ROLE_KEY && jwt === SUPABASE_SERVICE_ROLE_KEY)) {
            userId = url.searchParams.get("user_id") || ""
            if (!userId) {
                return new Response(JSON.stringify({ error: "Falta user_id para llamadas de servicio." }), {
                    status: 400,
                    headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
                })
            }
        } else {
            const { data: { user }, error: userErr } = await supabase.auth.getUser(jwt)

            if (userErr || !user) {
                console.error("Auth error in google-sheets-oauth:", userErr)
                return new Response(JSON.stringify({ error: "Sesión inválida o expirada." }), {
                    status: 401,
                    headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
                })
            }

            userId = user.id
            userEmail = user.email || ""
        }

        // ─────────────────────────────────────────────────────────────
        // 1. GENERAR URL DE AUTORIZACIÓN (1-Click Google OAuth)
        // ─────────────────────────────────────────────────────────────
        if (action === "auth-url") {
            const redirectUri = url.searchParams.get("redirect_uri") || "http://localhost:5173/settings/profile"
            const params = new URLSearchParams({
                client_id: GOOGLE_CLIENT_ID,
                redirect_uri: redirectUri,
                response_type: "code",
                scope: "openid email profile https://www.googleapis.com/auth/drive.file",
                access_type: "offline",
                prompt: "consent",
                state: JSON.stringify({ userId, redirectUri })
            })

            const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`

            return new Response(JSON.stringify({ url: authUrl }), {
                status: 200,
                headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
            })
        }

        // ─────────────────────────────────────────────────────────────
        // 2. INTERCAMBIAR CÓDIGO POR TOKENS Y CREAR LA HOJA OFICIAL
        // ─────────────────────────────────────────────────────────────
        if (action === "exchange") {
            const body = await req.json()
            const code = body.code
            const redirectUri = body.redirect_uri || "http://localhost:5173/settings/profile"

            if (!code) {
                return new Response(JSON.stringify({ error: "Falta el código de autorización de Google." }), {
                    status: 400,
                    headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
                })
            }

            // Canjear código por tokens de Google
            const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({
                    code,
                    client_id: GOOGLE_CLIENT_ID,
                    client_secret: GOOGLE_CLIENT_SECRET,
                    redirect_uri: redirectUri,
                    grant_type: "authorization_code",
                })
            })

            const tokenData = await tokenRes.json()
            if (!tokenRes.ok || !tokenData.access_token) {
                console.error("Error intercambiando código Google:", tokenData)
                return new Response(JSON.stringify({ error: "Error autorizando con Google", details: tokenData }), {
                    status: 400,
                    headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
                })
            }

            const accessToken = tokenData.access_token
            const refreshToken = tokenData.refresh_token
            const expiresIn = tokenData.expires_in || 3600
            const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString()

            // Obtener email de Google
            let googleEmail = userEmail
            try {
                const uInfoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
                    headers: { Authorization: `Bearer ${accessToken}` }
                })
                const uInfo = await uInfoRes.json()
                if (uInfo.email) googleEmail = uInfo.email
            } catch (_) {}

            // Crear la Hoja Maestra Oficial con los 7 Módulos en su Google Drive
            let spreadsheetId = ""

            // Intento 1: Sheets API directa
            try {
                const createSheetRes = await fetch("https://sheets.googleapis.com/v4/spreadsheets", {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        properties: {
                            title: "ControlaT — Mis Finanzas Personales"
                        },
                        sheets: [
                            { properties: { title: "Dashboard", gridProperties: { rowCount: 60, columnCount: 15 } } },
                            { properties: { title: "Movimientos", gridProperties: { rowCount: 1000, columnCount: 15 } } },
                            { properties: { title: "Presupuestos", gridProperties: { rowCount: 100, columnCount: 10 } } },
                            { properties: { title: "Suscripciones", gridProperties: { rowCount: 100, columnCount: 10 } } },
                            { properties: { title: "Deudas y Cobros", gridProperties: { rowCount: 100, columnCount: 10 } } },
                            { properties: { title: "Metas de Ahorro", gridProperties: { rowCount: 100, columnCount: 10 } } },
                            { properties: { title: "Cuentas y Saldos", gridProperties: { rowCount: 50, columnCount: 10 } } }
                        ]
                    })
                })
                const sheetData = await createSheetRes.json()
                if (createSheetRes.ok && sheetData.spreadsheetId) {
                    spreadsheetId = sheetData.spreadsheetId
                } else {
                    console.warn("Sheets API directa no disponible con drive.file, pasando a Drive API:", sheetData)
                }
            } catch (e) {
                console.warn("Excepción en Sheets API directa:", e)
            }

            // Intento 2: Drive API v3 (100% compatible con drive.file scope no sensible)
            if (!spreadsheetId) {
                const driveRes = await fetch("https://www.googleapis.com/drive/v3/files", {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        name: "ControlaT — Mis Finanzas Personales",
                        mimeType: "application/vnd.google-apps.spreadsheet"
                    })
                })
                const driveData = await driveRes.json()
                if (!driveRes.ok || !driveData.id) {
                    console.error("Error creando archivo con Drive API:", driveData)
                    return new Response(JSON.stringify({ error: "Error creando la hoja en Google Drive", details: driveData }), {
                        status: 500,
                        headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
                    })
                }
                spreadsheetId = driveData.id

                // Inicializar las 7 pestañas en la hoja creada mediante batchUpdate
                try {
                    await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
                        method: "POST",
                        headers: {
                            Authorization: `Bearer ${accessToken}`,
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            requests: [
                                { updateSheetProperties: { properties: { sheetId: 0, title: "Dashboard" }, fields: "title" } },
                                { addSheet: { properties: { title: "Movimientos" } } },
                                { addSheet: { properties: { title: "Presupuestos" } } },
                                { addSheet: { properties: { title: "Suscripciones" } } },
                                { addSheet: { properties: { title: "Deudas y Cobros" } } },
                                { addSheet: { properties: { title: "Metas de Ahorro" } } },
                                { addSheet: { properties: { title: "Cuentas y Saldos" } } }
                            ]
                        })
                    })
                } catch (bErr) {
                    console.warn("Aviso inicializando pestañas en spreadsheet:", bErr)
                }
            }

            const spreadsheetUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`

            // Cargar datos actuales de los 7 módulos y escribirlos en la hoja
            await populateInitialSpreadsheet(supabase, userId, spreadsheetId, accessToken)

            // Guardar en la base de datos
            const { error: saveErr } = await supabase
                .from("user_google_sheets_connections")
                .upsert({
                    user_id: userId,
                    google_email: googleEmail,
                    spreadsheet_id: spreadsheetId,
                    spreadsheet_url: spreadsheetUrl,
                    refresh_token: refreshToken || "",
                    access_token: accessToken,
                    token_expires_at: expiresAt,
                    is_syncing: true,
                    last_synced_at: new Date().toISOString(),
                    updated_at: new Date().toISOString()
                })

            if (saveErr) {
                console.error("Error guardando conexión:", saveErr)
            }

            return new Response(JSON.stringify({
                success: true,
                spreadsheet_id: spreadsheetId,
                spreadsheet_url: spreadsheetUrl,
                google_email: googleEmail
            }), {
                status: 200,
                headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
            })
        }

        // ─────────────────────────────────────────────────────────────
        // 3. CONSULTAR ESTADO DE CONEXIÓN
        // ─────────────────────────────────────────────────────────────
        if (action === "status") {
            const { data: conn } = await supabase
                .from("user_google_sheets_connections")
                .select("google_email, spreadsheet_id, spreadsheet_url, is_syncing, last_synced_at")
                .eq("user_id", userId)
                .maybeSingle()

            return new Response(JSON.stringify({
                is_connected: Boolean(conn && conn.spreadsheet_url),
                google_email: conn?.google_email || null,
                spreadsheet_id: conn?.spreadsheet_id || null,
                spreadsheet_url: conn?.spreadsheet_url || null,
                is_syncing: conn?.is_syncing ?? false,
                last_synced_at: conn?.last_synced_at || null
            }), {
                status: 200,
                headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
            })
        }

        // ─────────────────────────────────────────────────────────────
        // 3.1 INSPECCIONAR DASHBOARD (Para verificar valores y fórmulas)
        // ─────────────────────────────────────────────────────────────
        if (action === "inspect-dash") {
            const { data: conn } = await supabase
                .from("user_google_sheets_connections")
                .select("*")
                .eq("user_id", userId)
                .maybeSingle()

            if (!conn || !conn.spreadsheet_id) {
                return new Response(JSON.stringify({ error: "No conectado" }), { status: 400, headers: CORS_HEADERS })
            }

            const readRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${conn.spreadsheet_id}/values/Dashboard!A1:I34`, {
                headers: { Authorization: `Bearer ${conn.access_token}` }
            })
            const readData = await readRes.json()
            return new Response(JSON.stringify(readData), { status: 200, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } })
        }
        if (action === "disconnect") {
            await supabase
                .from("user_google_sheets_connections")
                .delete()
                .eq("user_id", userId)

            return new Response(JSON.stringify({ success: true, message: "Desconectado exitosamente." }), {
                status: 200,
                headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
            })
        }

        // ─────────────────────────────────────────────────────────────
        // 5. SINCRONIZAR MANUALMENTE AHORA (Sync All Tabs)
        // ─────────────────────────────────────────────────────────────
        if (action === "sync-now") {
            const { data: conn } = await supabase
                .from("user_google_sheets_connections")
                .select("*")
                .eq("user_id", userId)
                .maybeSingle()

            if (!conn || !conn.spreadsheet_id) {
                return new Response(JSON.stringify({ error: "No tienes una hoja de cálculo vinculada." }), {
                    status: 400,
                    headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
                })
            }

            if (conn.is_syncing === false) {
                return new Response(JSON.stringify({ success: true, message: "Sincronización en pausa por el usuario." }), {
                    status: 200,
                    headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
                })
            }

            // Debounce de 2 segundos para evitar sobrecarga en inserts rápidos
            if (conn.last_synced_at) {
                const diffMs = Date.now() - new Date(conn.last_synced_at).getTime()
                if (diffMs < 2000) {
                    return new Response(JSON.stringify({ success: true, message: "Sincronización reciente (debounced)." }), {
                        status: 200,
                        headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
                    })
                }
            }

            const validToken = await getValidGoogleToken(supabase, conn)
            if (!validToken) {
                return new Response(JSON.stringify({ error: "Sesión de Google expirada. Vuelve a vincular tu cuenta." }), {
                    status: 401,
                    headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
                })
            }

            await populateInitialSpreadsheet(supabase, userId, conn.spreadsheet_id, validToken)

            await supabase
                .from("user_google_sheets_connections")
                .update({ last_synced_at: new Date().toISOString() })
                .eq("user_id", userId)

            return new Response(JSON.stringify({ success: true, message: "Hoja de cálculo sincronizada exitosamente." }), {
                status: 200,
                headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
            })
        }

        return new Response(JSON.stringify({ error: "Acción no reconocida." }), {
            status: 400,
            headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
        })

    } catch (err: any) {
        console.error("Error en google-sheets-oauth:", err)
        return new Response(JSON.stringify({ error: "Error del servidor", message: err?.message || String(err) }), {
            status: 500,
            headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
        })
    }
})

// ═══════════════════════════════════════════════════════════════════════
// HELPER: OBTENER O RENOVAR ACCESS_TOKEN DE GOOGLE
// ═══════════════════════════════════════════════════════════════════════
async function getValidGoogleToken(supabase: any, conn: any): Promise<string | null> {
    if (conn.access_token && conn.token_expires_at && new Date(conn.token_expires_at) > new Date(Date.now() + 60000)) {
        return conn.access_token
    }

    if (!conn.refresh_token) return null

    try {
        const refreshRes = await fetch("https://oauth2.googleapis.com/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                client_id: GOOGLE_CLIENT_ID,
                client_secret: GOOGLE_CLIENT_SECRET,
                refresh_token: conn.refresh_token,
                grant_type: "refresh_token"
            })
        })

        const refreshData = await refreshRes.json()
        if (refreshData.access_token) {
            const newExpires = new Date(Date.now() + (refreshData.expires_in || 3600) * 1000).toISOString()
            await supabase
                .from("user_google_sheets_connections")
                .update({
                    access_token: refreshData.access_token,
                    token_expires_at: newExpires,
                    updated_at: new Date().toISOString()
                })
                .eq("user_id", conn.user_id)

            return refreshData.access_token
        }
    } catch (err) {
        console.error("Error renovando token de Google:", err)
    }

    return null
}

// ═══════════════════════════════════════════════════════════════════════
// HELPER: POBLAR Y FORMATEAR CON DISEÑO EJECUTIVO EN GOOGLE SHEETS
// ═══════════════════════════════════════════════════════════════════════
async function populateInitialSpreadsheet(supabase: any, userId: string, spreadsheetId: string, accessToken: string) {
    // 0. Obtener ID de pareja si tiene cuenta mancomunada activa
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
        console.error("Error buscando pareja:", e)
    }

    const applyScope = (query: any) => {
        if (partnerId) {
            return query.or(`user_id.eq.${userId},and(user_id.eq.${partnerId},world.eq.joint)`)
        }
        return query.eq("user_id", userId)
    }

    // 1. Obtener Transacciones con columnas reales
    let txQuery = supabase
        .from("transactions")
        .select("id, date, created_at, type, amount, currency, exchange_rate, description, world, category:categories(name), account:accounts(name)")
        .is("mirror_of", null)
        .order("date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(2000)
    txQuery = applyScope(txQuery)
    const { data: txs, error: txErr } = await txQuery
    if (txErr) console.error("Error obteniendo transacciones:", txErr)

    // 2. Obtener Presupuestos con columnas reales (month es date, sin columna year)
    let bgQuery = supabase
        .from("budgets")
        .select("id, amount, month, currency, world, category:categories(name)")
        .order("month", { ascending: false })
    bgQuery = applyScope(bgQuery)
    const { data: budgets, error: bgErr } = await bgQuery
    if (bgErr) console.error("Error obteniendo presupuestos:", bgErr)

    // 3. Obtener Suscripciones con columnas reales (description, billing_day, next_payment_date)
    let subQuery = supabase
        .from("subscriptions")
        .select("id, description, amount, billing_day, active, next_payment_date, frequency, currency, world")
        .order("amount", { ascending: false })
    subQuery = applyScope(subQuery)
    const { data: subs, error: subErr } = await subQuery
    if (subErr) console.error("Error obteniendo suscripciones:", subErr)

    // 4. Obtener Deudas con columnas reales (person, total_amount, paid_amount)
    let debtQuery = supabase
        .from("debts")
        .select("id, person, description, total_amount, paid_amount, due_date, type, status, currency, world")
        .order("created_at", { ascending: false })
    debtQuery = applyScope(debtQuery)
    const { data: debts, error: debtErr } = await debtQuery
    if (debtErr) console.error("Error obteniendo deudas:", debtErr)

    // 5. Obtener Metas con columnas reales
    let goalQuery = supabase
        .from("goals")
        .select("id, name, target_amount, current_amount, deadline, currency, world")
        .order("created_at", { ascending: false })
    goalQuery = applyScope(goalQuery)
    const { data: goals, error: goalErr } = await goalQuery
    if (goalErr) console.error("Error obteniendo metas:", goalErr)

    // 6. Obtener Cuentas
    let accQuery = supabase
        .from("accounts")
        .select("id, name, type, currency, balance, world")
        .order("name", { ascending: true })
    accQuery = applyScope(accQuery)
    const { data: accounts, error: accErr } = await accQuery
    if (accErr) console.error("Error obteniendo cuentas:", accErr)

    // ─── LIMPIAR CONTENIDO PREVIO DE LAS 7 HOJAS ───
    try {
        await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchClear`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                ranges: [
                    "Dashboard!A1:Z100",
                    "Movimientos!A1:Z2500",
                    "Presupuestos!A1:Z500",
                    "Suscripciones!A1:Z500",
                    "'Deudas y Cobros'!A1:Z500",
                    "'Metas de Ahorro'!A1:Z500",
                    "'Cuentas y Saldos'!A1:Z500"
                ]
            })
        })
    } catch (clearErr) {
        console.warn("Aviso al limpiar celdas:", clearErr)
    }

    // ─── CONSTRUIR DATOS PARA CADA PESTAÑA ───

    // 0. Extraer meses disponibles para el selector dinámico
    const distinctMonthsSet = new Set<string>()
    for (const t of txs || []) {
        const dStr = t.date || (t.created_at ? t.created_at.split("T")[0] : "")
        if (dStr && dStr.length >= 7) {
            distinctMonthsSet.add(dStr.substring(0, 7))
        }
    }
    const sortedMonths = Array.from(distinctMonthsSet).sort().reverse()
    const monthOptions = ["TODOS LOS TIEMPOS", ...sortedMonths]

    // 0.1 Extraer top categorías de gasto para resumen y gráfico
    const catTotals: Record<string, number> = {}
    for (const t of txs || []) {
        if (t.type === "expense") {
            const cName = t.category?.name || "Sin categoría"
            const amt = Number(t.amount) || 0
            const rate = Number(t.exchange_rate) || 1
            const pen = t.currency === "USD" ? amt * rate : amt
            catTotals[cName] = (catTotals[cName] || 0) + pen
        }
    }
    const sortedCats = Object.entries(catTotals)
        .sort((a, b) => b[1] - a[1])
        .map(e => e[0])

    const defaultFill = ["Alimentación", "Vivienda", "Transporte", "Servicios", "Salud", "Educación", "Otros"]
    const topCatNames: string[] = []
    for (const c of sortedCats) {
        if (topCatNames.length < 7 && !topCatNames.includes(c)) {
            topCatNames.push(c)
        }
    }
    for (const c of defaultFill) {
        if (topCatNames.length < 7 && !topCatNames.includes(c)) {
            topCatNames.push(c)
        }
    }

    // A. Dashboard Ejecutivo (34 filas con estructura 100% determinista y 9 columnas A-I)
    const dashRows: any[][] = [
        // Fila 1 (Índice 0): Título Ejecutivo
        ["🌱 CONTROLAT — RESUMEN FINANCIERO EJECUTIVO", "", "", "", "", "", "", "", ""],
        // Fila 2 (Índice 1): Subtítulo
        ["Sincronización en vivo • Datos consolidados de tus 7 módulos financieros", "", "", "", "", "", "", "", ""],
        // Fila 3 (Índice 2): Barra de Filtros Interactivos (Periodo y Ámbito)
        ["", "📅 PERIODO:", "TODOS LOS TIEMPOS", "👥 ÁMBITO:", "TODOS", "💡 Filtra por mes y/o ámbito para recalcular los indicadores y gráficos al instante.", "", "", ""],
        // Fila 4 (Índice 3): Separador
        ["", "", "", "", "", "", "", "", ""],
        // Fila 5 (Índice 4): Títulos KPI
        ["INGRESOS DEL PERIODO (PEN)", "", "GASTOS DEL PERIODO (PEN)", "", "BALANCE NETO (PEN)", "", "TOTAL EN CUENTAS (PEN)", "", ""],
        // Fila 6 (Índice 5): Fórmulas Dinámicas KPI (Reactiva a Periodo C3 y Ámbito E3 con fallback seguro a TODOS)
        [
            '=IF(AND(OR($C$3="", $C$3="TODOS LOS TIEMPOS"), OR($E$3="", $E$3="TODOS")), SUMIF(Movimientos!D:D, "Ingreso", Movimientos!J:J), IF(OR($C$3="", $C$3="TODOS LOS TIEMPOS"), SUMIFS(Movimientos!J:J, Movimientos!D:D, "Ingreso", Movimientos!L:L, $E$3), IF(OR($E$3="", $E$3="TODOS"), SUMIFS(Movimientos!J:J, Movimientos!D:D, "Ingreso", Movimientos!C:C, $C$3), SUMIFS(Movimientos!J:J, Movimientos!D:D, "Ingreso", Movimientos!C:C, $C$3, Movimientos!L:L, $E$3))))', "",
            '=IF(AND(OR($C$3="", $C$3="TODOS LOS TIEMPOS"), OR($E$3="", $E$3="TODOS")), SUMIF(Movimientos!D:D, "Gasto", Movimientos!J:J), IF(OR($C$3="", $C$3="TODOS LOS TIEMPOS"), SUMIFS(Movimientos!J:J, Movimientos!D:D, "Gasto", Movimientos!L:L, $E$3), IF(OR($E$3="", $E$3="TODOS"), SUMIFS(Movimientos!J:J, Movimientos!D:D, "Gasto", Movimientos!C:C, $C$3), SUMIFS(Movimientos!J:J, Movimientos!D:D, "Gasto", Movimientos!C:C, $C$3, Movimientos!L:L, $E$3))))', "",
            '=A6-C6', "",
            '=IF(OR($E$3="", $E$3="TODOS"), SUM(\'Cuentas y Saldos\'!E:E), SUMIF(\'Cuentas y Saldos\'!F:F, $E$3, \'Cuentas y Saldos\'!E:E))', "", ""
        ],
        // Fila 7 (Índice 6): Separador
        ["", "", "", "", "", "", "", "", ""],
        // Fila 8 (Índice 7): Encabezados Sección 1
        ["💳 DISTRIBUCIÓN DE CUENTAS (SALDOS REALES)", "", "", "", "", "🔔 PRÓXIMAS SUSCRIPCIONES Y SERVICIOS", "", "", ""],
        // Fila 9 (Índice 8): Subencabezados Sección 1
        ["Cuenta", "Tipo", "Moneda", "Saldo Actual", "Ámbito", "Servicio", "Vencimiento", "Monto", "Estado • Ámbito"]
    ]

    // Filas 10 a 15 (Índice 9 a 14): 6 filas fijas para Cuentas y Suscripciones
    for (let i = 0; i < 6; i++) {
        const rowNum = i + 2
        const accName = `=IFERROR(INDEX('Cuentas y Saldos'!B:B, ${rowNum}), "—")`
        const accType = `=IFERROR(INDEX('Cuentas y Saldos'!C:C, ${rowNum}), "—")`
        const accCurr = `=IFERROR(INDEX('Cuentas y Saldos'!D:D, ${rowNum}), "—")`
        const accBal  = `=IFERROR(INDEX('Cuentas y Saldos'!E:E, ${rowNum}), 0)`
        const accAmb  = `=IFERROR(INDEX('Cuentas y Saldos'!F:F, ${rowNum}), "—")`

        const subName = `=IFERROR(INDEX(Suscripciones!B:B, ${rowNum}), "—")`
        const subDate = `=IFERROR(INDEX(Suscripciones!G:G, ${rowNum}), "—")`
        const subAmt  = `=IFERROR(INDEX(Suscripciones!C:C, ${rowNum}), 0)`
        const subStat = `=IFERROR(INDEX(Suscripciones!H:H, ${rowNum}) & " • " & INDEX(Suscripciones!I:I, ${rowNum}), "—")`

        dashRows.push([accName, accType, accCurr, accBal, accAmb, subName, subDate, subAmt, subStat])
    }

    // Fila 16 (Índice 15): Separador
    dashRows.push(["", "", "", "", "", "", "", "", ""])

    // Fila 17 (Índice 16): Encabezados Sección 2
    dashRows.push(["🎯 METAS DE AHORRO Y DEUDAS", "", "", "", "", "📊 INDICADORES CLAVE DE SALUD FINANCIERA", "", "", ""])

    // Fila 18 (Índice 17): Subencabezados Sección 2
    dashRows.push(["Métrica", "", "", "Monto en PEN", "", "Indicador", "", "Valor Calculado", ""])

    // Filas 19 a 22 (Índice 18 a 21): 4 Filas de Métricas e Indicadores Clave
    dashRows.push(["Total Ahorrado en Metas", "", "", "=IF(OR($E$3=\"\", $E$3=\"TODOS\"), SUM('Metas de Ahorro'!D:D), SUMIF('Metas de Ahorro'!I:I, $E$3, 'Metas de Ahorro'!D:D))", "", "Tasa de Ahorro", "", '=IF(A6>0, (A6-C6)/A6, 0)', ""])
    dashRows.push(["Total Deudas por Pagar", "", "", '=IF(OR($E$3="", $E$3="TODOS"), SUMIF(\'Deudas y Cobros\'!B:B, "Por Pagar*", \'Deudas y Cobros\'!F:F), SUMIFS(\'Deudas y Cobros\'!F:F, \'Deudas y Cobros\'!B:B, "Por Pagar*", \'Deudas y Cobros\'!J:J, $E$3))', "", "Total Deuda Activa", "", '=D20', ""])
    dashRows.push(["Total Cuentas por Cobrar", "", "", '=IF(OR($E$3="", $E$3="TODOS"), SUMIF(\'Deudas y Cobros\'!B:B, "Por Cobrar*", \'Deudas y Cobros\'!F:F), SUMIFS(\'Deudas y Cobros\'!F:F, \'Deudas y Cobros\'!B:B, "Por Cobrar*", \'Deudas y Cobros\'!J:J, $E$3))', "", "Total a Recuperar", "", '=D21', ""])
    dashRows.push(["Compromiso Mensual en Suscripciones", "", "", "=IF(OR($E$3=\"\", $E$3=\"TODOS\"), SUM(Suscripciones!C:C), SUMIF(Suscripciones!I:I, $E$3, Suscripciones!C:C))", "", "Ratio Deuda / Fondos en Cuentas", "", '=IF(G6>0, D20/G6, 0)', ""])

    // Fila 23 (Índice 22): Separador
    dashRows.push(["", "", "", "", "", "", "", "", ""])

    // Fila 24 (Índice 23): Encabezados Sección 3
    dashRows.push(["🏷️ TOP CATEGORÍAS DE GASTOS", "", "", "", "", "📈 DISTRIBUCIÓN GRÁFICA DE GASTOS", "", "", ""])

    // Fila 25 (Índice 24): Subencabezados Sección 3
    dashRows.push(["Categoría", "", "Gasto en PEN", "% Total", "Barra Visual", "Gráfico Donut Chart Interactivo", "", "", ""])

    // Filas 26 a 32 (Índice 25 a 31): 7 Filas de Categorías con Fórmulas Dinámicas y Sparkline
    topCatNames.forEach((catName, idx) => {
        const rowNum = 26 + idx
        dashRows.push([
            catName, "",
            `=IF(AND(OR($C$3="", $C$3="TODOS LOS TIEMPOS"), OR($E$3="", $E$3="TODOS")), SUMIFS(Movimientos!J:J, Movimientos!D:D, "Gasto", Movimientos!E:E, A${rowNum}), IF(OR($C$3="", $C$3="TODOS LOS TIEMPOS"), SUMIFS(Movimientos!J:J, Movimientos!D:D, "Gasto", Movimientos!E:E, A${rowNum}, Movimientos!L:L, $E$3), IF(OR($E$3="", $E$3="TODOS"), SUMIFS(Movimientos!J:J, Movimientos!D:D, "Gasto", Movimientos!E:E, A${rowNum}, Movimientos!C:C, $C$3), SUMIFS(Movimientos!J:J, Movimientos!D:D, "Gasto", Movimientos!E:E, A${rowNum}, Movimientos!C:C, $C$3, Movimientos!L:L, $E$3))))`,
            `=IF($C$6>0, C${rowNum}/$C$6, 0)`,
            `=IF(C${rowNum}>0, SPARKLINE(C${rowNum}, {"charttype", "bar"; "max", $C$6; "color1", "#059669"}), "")`,
            "", "", "", ""
        ])
    })

    // Fila 33 (Índice 32): Total Top Categorías
    dashRows.push(["Total Top Categorías", "", "=SUM(C26:C32)", '=IF($C$6>0, C33/$C$6, 0)', "", "", "", "", ""])

    // Fila 34 (Índice 33): Separador
    dashRows.push(["", "", "", "", "", "", "", "", ""])

    // B. Movimientos
    const txRows: any[][] = [
        ["ID", "Fecha", "Mes", "Tipo", "Categoría", "Cuenta", "Monto Original", "Moneda", "Tipo de Cambio", "Monto en PEN", "Descripción", "Ámbito"]
    ]
    for (const t of txs || []) {
        const dStr = t.date || (t.created_at ? t.created_at.split("T")[0] : "")
        const mStr = dStr ? dStr.substring(0, 7) : ""
        const rate = Number(t.exchange_rate) || 1
        const amt = Number(t.amount) || 0
        const curr = t.currency || "PEN"
        const pen = curr === "USD" ? amt * rate : amt
        txRows.push([
            t.id,
            dStr,
            mStr,
            t.type === "income" ? "Ingreso" : (t.type === "expense" ? "Gasto" : "Transferencia"),
            t.category?.name || "General",
            t.account?.name || "Efectivo",
            amt,
            curr,
            rate,
            pen,
            t.description || "",
            t.world === "joint" ? "Mancomunado" : "Personal"
        ])
    }

    // C. Presupuestos
    const bgRows: any[][] = [
        ["ID", "Año", "Mes", "Periodo", "Categoría", "Presupuesto Asignado (PEN)", "Moneda", "Ámbito"]
    ]
    for (const b of budgets || []) {
        const mStr = b.month ? String(b.month) : ""
        const yr = mStr ? mStr.substring(0, 4) : ""
        const mo = mStr ? mStr.substring(5, 7) : ""
        bgRows.push([
            b.id,
            yr,
            mo,
            mStr ? mStr.substring(0, 7) : "",
            b.category?.name || "General",
            Number(b.amount || 0),
            b.currency || "PEN",
            b.world === "joint" ? "Mancomunado" : "Personal"
        ])
    }

    // D. Suscripciones
    const subRows: any[][] = [
        ["ID", "Servicio", "Monto", "Moneda", "Frecuencia", "Día de Cobro", "Próximo Cobro", "Estado", "Ámbito"]
    ]
    for (const s of subs || []) {
        subRows.push([
            s.id,
            s.description || "Servicio",
            Number(s.amount || 0),
            s.currency || "PEN",
            s.frequency === "yearly" ? "Anual" : "Mensual",
            s.billing_day || 1,
            s.next_payment_date || "—",
            s.active !== false ? "Activo" : "Pausado",
            s.world === "joint" ? "Mancomunado" : "Personal"
        ])
    }

    // E. Deudas y Cobros
    const debtRows: any[][] = [
        ["ID", "Tipo", "Persona / Entidad", "Monto Total", "Pagado / Amortizado", "Saldo Pendiente", "Moneda", "Vencimiento", "Estado", "Ámbito"]
    ]
    for (const d of debts || []) {
        const tot = Number(d.total_amount || 0)
        const paid = Number(d.paid_amount || 0)
        const rem = Math.max(0, tot - paid)
        debtRows.push([
            d.id,
            d.type === "payable" ? "Por Pagar (Debo)" : "Por Cobrar (Me deben)",
            d.person || d.description || "Sin nombre",
            tot,
            paid,
            rem,
            d.currency || "PEN",
            d.due_date || "—",
            d.status === "paid" ? "Pagado" : "Activo",
            d.world === "joint" ? "Mancomunado" : "Personal"
        ])
    }

    // F. Metas de Ahorro
    const goalRows: any[][] = [
        ["ID", "Meta", "Monto Objetivo", "Monto Ahorrado", "Faltante", "% Avance", "Moneda", "Fecha Límite", "Ámbito"]
    ]
    for (const g of goals || []) {
        const tgt = Number(g.target_amount || 0)
        const cur = Number(g.current_amount || 0)
        const rem = Math.max(0, tgt - cur)
        const pct = tgt > 0 ? (cur / tgt) : 0
        goalRows.push([
            g.id,
            g.name || "Meta",
            tgt,
            cur,
            rem,
            pct,
            g.currency || "PEN",
            g.deadline || "—",
            g.world === "joint" ? "Mancomunado" : "Personal"
        ])
    }

    // G. Cuentas y Saldos
    const accRows: any[][] = [
        ["ID", "Nombre de Cuenta", "Tipo de Cuenta", "Moneda", "Saldo Actual", "Ámbito"]
    ]
    for (const a of accounts || []) {
        let typeLabel = "Efectivo"
        if (a.type === "bank") typeLabel = "Cuenta Bancaria"
        if (a.type === "credit" || a.type === "credit_card") typeLabel = "Tarjeta de Crédito"
        if (a.type === "savings") typeLabel = "Cuenta de Ahorros"
        accRows.push([
            a.id,
            a.name,
            typeLabel,
            a.currency || "PEN",
            Number(a.balance || 0),
            a.world === "joint" ? "Mancomunado" : "Personal"
        ])
    }

    // ─── ESCRIBIR DATOS (values:batchUpdate) ───
    try {
        const writeRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                valueInputOption: "USER_ENTERED",
                data: [
                    { range: "Dashboard!A1:I" + dashRows.length, values: dashRows },
                    { range: "Movimientos!A1:L" + Math.max(2, txRows.length), values: txRows },
                    { range: "Presupuestos!A1:H" + Math.max(2, bgRows.length), values: bgRows },
                    { range: "Suscripciones!A1:I" + Math.max(2, subRows.length), values: subRows },
                    { range: "'Deudas y Cobros'!A1:J" + Math.max(2, debtRows.length), values: debtRows },
                    { range: "'Metas de Ahorro'!A1:I" + Math.max(2, goalRows.length), values: goalRows },
                    { range: "'Cuentas y Saldos'!A1:F" + Math.max(2, accRows.length), values: accRows }
                ]
            })
        })

        if (!writeRes.ok) {
            console.error("Error escribiendo valores:", await writeRes.text())
        }
    } catch (writeErr) {
        console.error("Excepción escribiendo valores:", writeErr)
    }

    // ─── APLICAR FORMATO Y DISEÑO EJECUTIVO (batchUpdate) ───
    try {
        const metaRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets(properties,charts)`, {
            headers: { Authorization: `Bearer ${accessToken}` }
        })
        const metaData = await metaRes.json()
        const sheetMap = new Map<string, number>()
        for (const s of metaData.sheets || []) {
            sheetMap.set(s.properties.title, s.properties.sheetId)
        }

        const requests: any[] = []

        // 0. Eliminar gráficos previos en Dashboard para evitar duplicados
        for (const s of metaData.sheets || []) {
            if (s.properties.title === "Dashboard" && s.charts?.length) {
                for (const c of s.charts) {
                    requests.push({
                        deleteEmbeddedObject: {
                            objectId: c.chartId
                        }
                    })
                }
            }
        }

        // 1. Color de pestañas y congelar filas
        for (const [title, sId] of sheetMap.entries()) {
            if (sId === undefined) continue
            let tabColor = { red: 0.02, green: 0.59, blue: 0.41 }
            let frozenRows = 1
            if (title === "Dashboard") {
                frozenRows = 0
                tabColor = { red: 0.024, green: 0.306, blue: 0.231 }
            } else if (title === "Movimientos") {
                tabColor = { red: 0.14, green: 0.39, blue: 0.92 }
            } else if (title === "Presupuestos") {
                tabColor = { red: 0.96, green: 0.62, blue: 0.04 }
            } else if (title === "Suscripciones") {
                tabColor = { red: 0.88, green: 0.11, blue: 0.28 }
            } else if (title === "Deudas y Cobros") {
                tabColor = { red: 0.93, green: 0.27, blue: 0.18 }
            } else if (title === "Metas de Ahorro") {
                tabColor = { red: 0.55, green: 0.36, blue: 0.96 }
            } else if (title === "Cuentas y Saldos") {
                tabColor = { red: 0.05, green: 0.65, blue: 0.55 }
            }

            requests.push({
                updateSheetProperties: {
                    properties: {
                        sheetId: sId,
                        tabColor,
                        gridProperties: { frozenRowCount: frozenRows, hideGridlines: false }
                    },
                    fields: "tabColor,gridProperties(frozenRowCount,hideGridlines)"
                }
            })
        }

        // 2. Encabezados de las 6 pestañas de datos (Fila 1) y FILTROS AUTOMÁTICOS
        const dataSheetsConfig = [
            { title: "Movimientos", rows: Math.max(2, txRows.length), cols: 12 },
            { title: "Presupuestos", rows: Math.max(2, bgRows.length), cols: 8 },
            { title: "Suscripciones", rows: Math.max(2, subRows.length), cols: 9 },
            { title: "Deudas y Cobros", rows: Math.max(2, debtRows.length), cols: 10 },
            { title: "Metas de Ahorro", rows: Math.max(2, goalRows.length), cols: 9 },
            { title: "Cuentas y Saldos", rows: Math.max(2, accRows.length), cols: 6 }
        ]

        for (const ds of dataSheetsConfig) {
            const sId = sheetMap.get(ds.title)
            if (sId === undefined) continue

            // Formato de encabezado (Verde esmeralda oscuro, texto blanco, centrado, altura 34px)
            requests.push({
                repeatCell: {
                    range: {
                        sheetId: sId,
                        startRowIndex: 0,
                        endRowIndex: 1,
                        startColumnIndex: 0,
                        endColumnIndex: ds.cols
                    },
                    cell: {
                        userEnteredFormat: {
                            backgroundColor: { red: 0.024, green: 0.306, blue: 0.231 },
                            textFormat: { bold: true, fontSize: 10, foregroundColor: { red: 1.0, green: 1.0, blue: 1.0 } },
                            horizontalAlignment: "CENTER",
                            verticalAlignment: "MIDDLE",
                            wrapStrategy: "WRAP"
                        }
                    },
                    fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment,wrapStrategy)"
                }
            })

            requests.push({
                updateDimensionProperties: {
                    range: { sheetId: sId, dimension: "ROWS", startIndex: 0, endIndex: 1 },
                    properties: { pixelSize: 34 },
                    fields: "pixelSize"
                }
            })

            // Altura uniforme para filas de datos
            requests.push({
                updateDimensionProperties: {
                    range: { sheetId: sId, dimension: "ROWS", startIndex: 1, endIndex: Math.min(1000, ds.rows) },
                    properties: { pixelSize: 26 },
                    fields: "pixelSize"
                }
            })

            // BOTÓN DE FILTRO NATIVO (setBasicFilter)
            requests.push({
                setBasicFilter: {
                    filter: {
                        range: {
                            sheetId: sId,
                            startRowIndex: 0,
                            endRowIndex: ds.rows,
                            startColumnIndex: 0,
                            endColumnIndex: ds.cols
                        }
                    }
                }
            })
        }

        // Helper para anchos de columna
        const applyColWidths = (sId: number, widths: number[]) => {
            widths.forEach((w, idx) => {
                requests.push({
                    updateDimensionProperties: {
                        range: { sheetId: sId, dimension: "COLUMNS", startIndex: idx, endIndex: idx + 1 },
                        properties: { pixelSize: w },
                        fields: "pixelSize"
                    }
                })
            })
        }

        // 3. Anchos, alineaciones y formatos numéricos por pestaña

        // 3.1 MOVIMIENTOS
        const movId = sheetMap.get("Movimientos")
        if (movId !== undefined) {
            applyColWidths(movId, [90, 110, 90, 110, 160, 170, 120, 85, 95, 135, 320, 120])
            requests.push({
                repeatCell: {
                    range: { sheetId: movId, startRowIndex: 1, endRowIndex: 2500, startColumnIndex: 0, endColumnIndex: 12 },
                    cell: { userEnteredFormat: { verticalAlignment: "MIDDLE" } },
                    fields: "userEnteredFormat.verticalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: movId, startRowIndex: 1, endRowIndex: 2500, startColumnIndex: 0, endColumnIndex: 1 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER", textFormat: { fontSize: 8, foregroundColor: { red: 0.45, green: 0.50, blue: 0.55 } } } },
                    fields: "userEnteredFormat(horizontalAlignment,textFormat)"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: movId, startRowIndex: 1, endRowIndex: 2500, startColumnIndex: 1, endColumnIndex: 5 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
                    fields: "userEnteredFormat.horizontalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: movId, startRowIndex: 1, endRowIndex: 2500, startColumnIndex: 7, endColumnIndex: 9 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
                    fields: "userEnteredFormat.horizontalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: movId, startRowIndex: 1, endRowIndex: 2500, startColumnIndex: 11, endColumnIndex: 12 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
                    fields: "userEnteredFormat.horizontalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: movId, startRowIndex: 1, endRowIndex: 2500, startColumnIndex: 6, endColumnIndex: 7 },
                    cell: { userEnteredFormat: { numberFormat: { type: "NUMBER", pattern: "#,##0.00" }, horizontalAlignment: "RIGHT" } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment)"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: movId, startRowIndex: 1, endRowIndex: 2500, startColumnIndex: 8, endColumnIndex: 9 },
                    cell: { userEnteredFormat: { numberFormat: { type: "NUMBER", pattern: "0.00" }, horizontalAlignment: "CENTER" } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment)"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: movId, startRowIndex: 1, endRowIndex: 2500, startColumnIndex: 9, endColumnIndex: 10 },
                    cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" }, horizontalAlignment: "RIGHT", textFormat: { bold: true } } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment,textFormat)"
                }
            })
        }

        // 3.2 PRESUPUESTOS
        const bgId = sheetMap.get("Presupuestos")
        if (bgId !== undefined) {
            applyColWidths(bgId, [90, 80, 80, 95, 180, 170, 85, 120])
            requests.push({
                repeatCell: {
                    range: { sheetId: bgId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 0, endColumnIndex: 8 },
                    cell: { userEnteredFormat: { verticalAlignment: "MIDDLE" } },
                    fields: "userEnteredFormat.verticalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: bgId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 1, endColumnIndex: 4 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
                    fields: "userEnteredFormat.horizontalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: bgId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 6, endColumnIndex: 8 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
                    fields: "userEnteredFormat.horizontalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: bgId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 5, endColumnIndex: 6 },
                    cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" }, horizontalAlignment: "RIGHT", textFormat: { bold: true } } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment,textFormat)"
                }
            })
        }

        // 3.3 SUSCRIPCIONES
        const subId = sheetMap.get("Suscripciones")
        if (subId !== undefined) {
            applyColWidths(subId, [90, 220, 120, 85, 110, 100, 120, 100, 120])
            requests.push({
                repeatCell: {
                    range: { sheetId: subId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 0, endColumnIndex: 9 },
                    cell: { userEnteredFormat: { verticalAlignment: "MIDDLE" } },
                    fields: "userEnteredFormat.verticalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: subId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 3, endColumnIndex: 9 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
                    fields: "userEnteredFormat.horizontalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: subId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 2, endColumnIndex: 3 },
                    cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" }, horizontalAlignment: "RIGHT", textFormat: { bold: true } } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment,textFormat)"
                }
            })
        }

        // 3.4 DEUDAS Y COBROS
        const debtId = sheetMap.get("Deudas y Cobros")
        if (debtId !== undefined) {
            applyColWidths(debtId, [90, 160, 210, 130, 130, 140, 85, 120, 100, 120])
            requests.push({
                repeatCell: {
                    range: { sheetId: debtId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 0, endColumnIndex: 10 },
                    cell: { userEnteredFormat: { verticalAlignment: "MIDDLE" } },
                    fields: "userEnteredFormat.verticalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: debtId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 1, endColumnIndex: 2 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER", textFormat: { bold: true } } },
                    fields: "userEnteredFormat(horizontalAlignment,textFormat)"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: debtId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 6, endColumnIndex: 10 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
                    fields: "userEnteredFormat.horizontalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: debtId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 3, endColumnIndex: 5 },
                    cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" }, horizontalAlignment: "RIGHT" } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment)"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: debtId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 5, endColumnIndex: 6 },
                    cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" }, horizontalAlignment: "RIGHT", textFormat: { bold: true } } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment,textFormat)"
                }
            })
        }

        // 3.5 METAS DE AHORRO
        const goalId = sheetMap.get("Metas de Ahorro")
        if (goalId !== undefined) {
            applyColWidths(goalId, [90, 210, 130, 130, 130, 110, 85, 120, 120])
            requests.push({
                repeatCell: {
                    range: { sheetId: goalId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 0, endColumnIndex: 9 },
                    cell: { userEnteredFormat: { verticalAlignment: "MIDDLE" } },
                    fields: "userEnteredFormat.verticalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: goalId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 2, endColumnIndex: 5 },
                    cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" }, horizontalAlignment: "RIGHT" } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment)"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: goalId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 5, endColumnIndex: 6 },
                    cell: { userEnteredFormat: { numberFormat: { type: "PERCENT", pattern: "0.0%" }, horizontalAlignment: "CENTER", textFormat: { bold: true } } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment,textFormat)"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: goalId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 6, endColumnIndex: 9 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
                    fields: "userEnteredFormat.horizontalAlignment"
                }
            })
        }

        // 3.6 CUENTAS Y SALDOS (Amplitud generosa para llenar la vista)
        const accId = sheetMap.get("Cuentas y Saldos")
        if (accId !== undefined) {
            applyColWidths(accId, [100, 280, 190, 110, 180, 160])
            requests.push({
                repeatCell: {
                    range: { sheetId: accId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 0, endColumnIndex: 6 },
                    cell: { userEnteredFormat: { verticalAlignment: "MIDDLE" } },
                    fields: "userEnteredFormat.verticalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: accId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 2, endColumnIndex: 4 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
                    fields: "userEnteredFormat.horizontalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: accId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 5, endColumnIndex: 6 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
                    fields: "userEnteredFormat.horizontalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: accId, startRowIndex: 1, endRowIndex: 500, startColumnIndex: 4, endColumnIndex: 5 },
                    cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" }, horizontalAlignment: "RIGHT", textFormat: { bold: true } } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment,textFormat)"
                }
            })
        }

        // 4. ESTILOS Y ESTRUCTURA DEL DASHBOARD EJECUTIVO (9 Columnas A - I)
        const dashId = sheetMap.get("Dashboard")
        if (dashId !== undefined) {
            // 0. Deshacer cualquier celda combinada previa para evitar solapamientos y celdas ocultas
            requests.push({
                unmergeCells: {
                    range: {
                        sheetId: dashId,
                        startRowIndex: 0,
                        endRowIndex: 60,
                        startColumnIndex: 0,
                        endColumnIndex: 15
                    }
                }
            })

            // Anchos generosos y equilibrados para ocupar completamente la pantalla hasta columna I (~1500 px)
            applyColWidths(dashId, [200, 140, 200, 150, 140, 220, 140, 140, 170])

            // Alturas de filas deterministas (34 filas)
            const rowHeights: Record<number, number> = {
                0: 40,  // Row 1: Titular Principal
                1: 24,  // Row 2: Subtítulo
                2: 32,  // Row 3: Selectores de Periodo y Ámbito
                3: 10,  // Row 4: Separador
                4: 26,  // Row 5: KPI Headers
                5: 42,  // Row 6: KPI Values
                6: 12,  // Row 7: Separador
                7: 32,  // Row 8: Sección 1 Headers
                8: 24,  // Row 9: Subheaders
                9: 24, 10: 24, 11: 24, 12: 24, 13: 24, 14: 24, // Rows 10-15: Cuentas & Subs
                15: 12, // Row 16: Separador
                16: 32, // Row 17: Sección 2 Headers (Metas & Indicadores)
                17: 24, // Row 18: Subheaders
                18: 26, 19: 26, 20: 26, 21: 26, // Rows 19-22: Indicadores
                22: 12, // Row 23: Separador
                23: 32, // Row 24: Sección 3 Headers (Categorías & Gráfico)
                24: 24, // Row 25: Subheaders
                25: 24, 26: 24, 27: 24, 28: 24, 29: 24, 30: 24, 31: 24, // Rows 26-32: Categorías
                32: 26, // Row 33: Total Categorías
                33: 14  // Row 34: Separador
            }
            for (const [rStr, h] of Object.entries(rowHeights)) {
                requests.push({
                    updateDimensionProperties: {
                        range: { sheetId: dashId, dimension: "ROWS", startIndex: Number(rStr), endIndex: Number(rStr) + 1 },
                        properties: { pixelSize: h },
                        fields: "pixelSize"
                    }
                })
            }

            // Celdas combinadas (Merges de 9 columnas)
            const merges = [
                // Banner
                { sr: 0, er: 1, sc: 0, ec: 9 },
                { sr: 1, er: 2, sc: 0, ec: 9 },
                // Filtro Periodo y Ámbito (F3:I3 para instrucción)
                { sr: 2, er: 3, sc: 5, ec: 9 },
                // Tarjetas KPI (Row 5 & 6)
                { sr: 4, er: 5, sc: 0, ec: 2 },
                { sr: 5, er: 6, sc: 0, ec: 2 },
                { sr: 4, er: 5, sc: 2, ec: 4 },
                { sr: 5, er: 6, sc: 2, ec: 4 },
                { sr: 4, er: 5, sc: 4, ec: 6 },
                { sr: 5, er: 6, sc: 4, ec: 6 },
                { sr: 4, er: 5, sc: 6, ec: 9 },
                { sr: 5, er: 6, sc: 6, ec: 9 },
                // Sección 1 Headers (Row 8)
                { sr: 7, er: 8, sc: 0, ec: 5 },
                { sr: 7, er: 8, sc: 5, ec: 9 },
                // Sección 2 Headers (Row 17)
                { sr: 16, er: 17, sc: 0, ec: 5 },
                { sr: 16, er: 17, sc: 5, ec: 9 },
                // Sección 2 Subheaders (Row 18)
                { sr: 17, er: 18, sc: 0, ec: 3 },
                { sr: 17, er: 18, sc: 3, ec: 5 },
                { sr: 17, er: 18, sc: 5, ec: 7 },
                { sr: 17, er: 18, sc: 7, ec: 9 },
                // Sección 2 Data Rows (Rows 19-22)
                { sr: 18, er: 19, sc: 0, ec: 3 },
                { sr: 18, er: 19, sc: 3, ec: 5 },
                { sr: 18, er: 19, sc: 5, ec: 7 },
                { sr: 18, er: 19, sc: 7, ec: 9 },

                { sr: 19, er: 20, sc: 0, ec: 3 },
                { sr: 19, er: 20, sc: 3, ec: 5 },
                { sr: 19, er: 20, sc: 5, ec: 7 },
                { sr: 19, er: 20, sc: 7, ec: 9 },

                { sr: 20, er: 21, sc: 0, ec: 3 },
                { sr: 20, er: 21, sc: 3, ec: 5 },
                { sr: 20, er: 21, sc: 5, ec: 7 },
                { sr: 20, er: 21, sc: 7, ec: 9 },

                { sr: 21, er: 22, sc: 0, ec: 3 },
                { sr: 21, er: 22, sc: 3, ec: 5 },
                { sr: 21, er: 22, sc: 5, ec: 7 },
                { sr: 21, er: 22, sc: 7, ec: 9 },

                // Sección 3 Headers (Row 24)
                { sr: 23, er: 24, sc: 0, ec: 5 },
                { sr: 23, er: 24, sc: 5, ec: 9 },
                // Sección 3 Subheaders (Row 25)
                { sr: 24, er: 25, sc: 0, ec: 2 },
                { sr: 24, er: 25, sc: 5, ec: 9 },
                // Sección 3 Categorías (Rows 26-32)
                { sr: 25, er: 26, sc: 0, ec: 2 },
                { sr: 26, er: 27, sc: 0, ec: 2 },
                { sr: 27, er: 28, sc: 0, ec: 2 },
                { sr: 28, er: 29, sc: 0, ec: 2 },
                { sr: 29, er: 30, sc: 0, ec: 2 },
                { sr: 30, er: 31, sc: 0, ec: 2 },
                { sr: 31, er: 32, sc: 0, ec: 2 },
                // Sección 3 Total (Row 33)
                { sr: 32, er: 33, sc: 0, ec: 2 }
            ]
            for (const m of merges) {
                requests.push({
                    mergeCells: {
                        range: { sheetId: dashId, startRowIndex: m.sr, endRowIndex: m.er, startColumnIndex: m.sc, endColumnIndex: m.ec },
                        mergeType: "MERGE_ALL"
                    }
                })
            }

            // Banner Principal (Fila 0 y 1)
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 9 },
                    cell: {
                        userEnteredFormat: {
                            backgroundColor: { red: 0.024, green: 0.306, blue: 0.231 },
                            textFormat: { bold: true, fontSize: 14, foregroundColor: { red: 1, green: 1, blue: 1 } },
                            horizontalAlignment: "CENTER",
                            verticalAlignment: "MIDDLE"
                        }
                    },
                    fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 1, endRowIndex: 2, startColumnIndex: 0, endColumnIndex: 9 },
                    cell: {
                        userEnteredFormat: {
                            backgroundColor: { red: 0.024, green: 0.306, blue: 0.231 },
                            textFormat: { fontSize: 9, italic: true, foregroundColor: { red: 0.65, green: 0.95, blue: 0.81 } },
                            horizontalAlignment: "CENTER",
                            verticalAlignment: "MIDDLE"
                        }
                    },
                    fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)"
                }
            })

            // Barra de Filtros: Periodo y Ámbito (Fila 3, índice 2)
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 2, endRowIndex: 3, startColumnIndex: 1, endColumnIndex: 2 },
                    cell: {
                        userEnteredFormat: {
                            textFormat: { bold: true, fontSize: 10, foregroundColor: { red: 0.024, green: 0.306, blue: 0.231 } },
                            horizontalAlignment: "RIGHT",
                            verticalAlignment: "MIDDLE"
                        }
                    },
                    fields: "userEnteredFormat(textFormat,horizontalAlignment,verticalAlignment)"
                }
            })
            // Celda C3: Selector de Periodo con Validación de Datos
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 2, endRowIndex: 3, startColumnIndex: 2, endColumnIndex: 3 },
                    cell: {
                        userEnteredFormat: {
                            backgroundColor: { red: 0.925, green: 0.992, blue: 0.961 },
                            textFormat: { bold: true, fontSize: 10, foregroundColor: { red: 0.016, green: 0.471, blue: 0.341 } },
                            horizontalAlignment: "CENTER",
                            verticalAlignment: "MIDDLE"
                        }
                    },
                    fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)"
                }
            })
            requests.push({
                setDataValidation: {
                    range: { sheetId: dashId, startRowIndex: 2, endRowIndex: 3, startColumnIndex: 2, endColumnIndex: 3 },
                    rule: {
                        condition: {
                            type: "ONE_OF_LIST",
                            values: monthOptions.map(m => ({ userEnteredValue: m }))
                        },
                        showCustomUi: true,
                        strict: false
                    }
                }
            })

            // Celda D3: Etiqueta Ámbito
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 2, endRowIndex: 3, startColumnIndex: 3, endColumnIndex: 4 },
                    cell: {
                        userEnteredFormat: {
                            textFormat: { bold: true, fontSize: 10, foregroundColor: { red: 0.024, green: 0.306, blue: 0.231 } },
                            horizontalAlignment: "RIGHT",
                            verticalAlignment: "MIDDLE"
                        }
                    },
                    fields: "userEnteredFormat(textFormat,horizontalAlignment,verticalAlignment)"
                }
            })
            // Celda E3: Selector de Ámbito con Validación de Datos (TODOS / Personal / Mancomunado)
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 2, endRowIndex: 3, startColumnIndex: 4, endColumnIndex: 5 },
                    cell: {
                        userEnteredFormat: {
                            backgroundColor: { red: 0.937, green: 0.965, blue: 1.0 },
                            textFormat: { bold: true, fontSize: 10, foregroundColor: { red: 0.114, green: 0.306, blue: 0.851 } },
                            horizontalAlignment: "CENTER",
                            verticalAlignment: "MIDDLE"
                        }
                    },
                    fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)"
                }
            })
            requests.push({
                setDataValidation: {
                    range: { sheetId: dashId, startRowIndex: 2, endRowIndex: 3, startColumnIndex: 4, endColumnIndex: 5 },
                    rule: {
                        condition: {
                            type: "ONE_OF_LIST",
                            values: [
                                { userEnteredValue: "TODOS" },
                                { userEnteredValue: "Personal" },
                                { userEnteredValue: "Mancomunado" }
                            ]
                        },
                        showCustomUi: true,
                        strict: false
                    }
                }
            })

            // Instrucción de Filtro (F3:I3)
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 2, endRowIndex: 3, startColumnIndex: 5, endColumnIndex: 9 },
                    cell: {
                        userEnteredFormat: {
                            textFormat: { italic: true, fontSize: 9, foregroundColor: { red: 0.35, green: 0.40, blue: 0.45 } },
                            verticalAlignment: "MIDDLE"
                        }
                    },
                    fields: "userEnteredFormat(textFormat,verticalAlignment)"
                }
            })

            // Tarjeta 1: Ingresos (A5:B6, índices 4 y 5)
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 4, endRowIndex: 5, startColumnIndex: 0, endColumnIndex: 2 },
                    cell: {
                        userEnteredFormat: {
                            backgroundColor: { red: 0.925, green: 0.992, blue: 0.961 },
                            textFormat: { bold: true, fontSize: 10, foregroundColor: { red: 0.016, green: 0.471, blue: 0.341 } },
                            horizontalAlignment: "CENTER",
                            verticalAlignment: "MIDDLE"
                        }
                    },
                    fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 5, endRowIndex: 6, startColumnIndex: 0, endColumnIndex: 2 },
                    cell: {
                        userEnteredFormat: {
                            backgroundColor: { red: 0.941, green: 0.992, blue: 0.957 },
                            textFormat: { bold: true, fontSize: 18, foregroundColor: { red: 0.016, green: 0.471, blue: 0.341 } },
                            numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" },
                            horizontalAlignment: "CENTER",
                            verticalAlignment: "MIDDLE"
                        }
                    },
                    fields: "userEnteredFormat(backgroundColor,textFormat,numberFormat,horizontalAlignment,verticalAlignment)"
                }
            })

            // Tarjeta 2: Gastos (C5:D6, índices 4 y 5)
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 4, endRowIndex: 5, startColumnIndex: 2, endColumnIndex: 4 },
                    cell: {
                        userEnteredFormat: {
                            backgroundColor: { red: 1.0, green: 0.945, blue: 0.949 },
                            textFormat: { bold: true, fontSize: 10, foregroundColor: { red: 0.745, green: 0.071, blue: 0.239 } },
                            horizontalAlignment: "CENTER",
                            verticalAlignment: "MIDDLE"
                        }
                    },
                    fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 5, endRowIndex: 6, startColumnIndex: 2, endColumnIndex: 4 },
                    cell: {
                        userEnteredFormat: {
                            backgroundColor: { red: 1.0, green: 0.961, blue: 0.961 },
                            textFormat: { bold: true, fontSize: 18, foregroundColor: { red: 0.863, green: 0.149, blue: 0.149 } },
                            numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" },
                            horizontalAlignment: "CENTER",
                            verticalAlignment: "MIDDLE"
                        }
                    },
                    fields: "userEnteredFormat(backgroundColor,textFormat,numberFormat,horizontalAlignment,verticalAlignment)"
                }
            })

            // Tarjeta 3: Balance Neto (E5:F6, índices 4 y 5)
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 4, endRowIndex: 5, startColumnIndex: 4, endColumnIndex: 6 },
                    cell: {
                        userEnteredFormat: {
                            backgroundColor: { red: 0.937, green: 0.965, blue: 1.0 },
                            textFormat: { bold: true, fontSize: 10, foregroundColor: { red: 0.114, green: 0.306, blue: 0.851 } },
                            horizontalAlignment: "CENTER",
                            verticalAlignment: "MIDDLE"
                        }
                    },
                    fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 5, endRowIndex: 6, startColumnIndex: 4, endColumnIndex: 6 },
                    cell: {
                        userEnteredFormat: {
                            backgroundColor: { red: 0.973, green: 0.980, blue: 0.988 },
                            textFormat: { bold: true, fontSize: 18, foregroundColor: { red: 0.145, green: 0.388, blue: 0.922 } },
                            numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" },
                            horizontalAlignment: "CENTER",
                            verticalAlignment: "MIDDLE"
                        }
                    },
                    fields: "userEnteredFormat(backgroundColor,textFormat,numberFormat,horizontalAlignment,verticalAlignment)"
                }
            })

            // Tarjeta 4: Total en Cuentas (G5:I6, índices 4 y 5)
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 4, endRowIndex: 5, startColumnIndex: 6, endColumnIndex: 9 },
                    cell: {
                        userEnteredFormat: {
                            backgroundColor: { red: 0.961, green: 0.953, blue: 1.0 },
                            textFormat: { bold: true, fontSize: 10, foregroundColor: { red: 0.427, green: 0.157, blue: 0.851 } },
                            horizontalAlignment: "CENTER",
                            verticalAlignment: "MIDDLE"
                        }
                    },
                    fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 5, endRowIndex: 6, startColumnIndex: 6, endColumnIndex: 9 },
                    cell: {
                        userEnteredFormat: {
                            backgroundColor: { red: 0.980, green: 0.961, blue: 1.0 },
                            textFormat: { bold: true, fontSize: 18, foregroundColor: { red: 0.486, green: 0.227, blue: 0.929 } },
                            numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" },
                            horizontalAlignment: "CENTER",
                            verticalAlignment: "MIDDLE"
                        }
                    },
                    fields: "userEnteredFormat(backgroundColor,textFormat,numberFormat,horizontalAlignment,verticalAlignment)"
                }
            })

            // Títulos de Sección (Filas 8, 17 y 24; índices 7, 16, 23)
            for (const r of [7, 16, 23]) {
                requests.push({
                    repeatCell: {
                        range: { sheetId: dashId, startRowIndex: r, endRowIndex: r + 1, startColumnIndex: 0, endColumnIndex: 5 },
                        cell: {
                            userEnteredFormat: {
                                backgroundColor: { red: 0.024, green: 0.306, blue: 0.231 },
                                textFormat: { bold: true, fontSize: 11, foregroundColor: { red: 1, green: 1, blue: 1 } },
                                horizontalAlignment: "CENTER",
                                verticalAlignment: "MIDDLE"
                            }
                        },
                        fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)"
                    }
                })
                requests.push({
                    repeatCell: {
                        range: { sheetId: dashId, startRowIndex: r, endRowIndex: r + 1, startColumnIndex: 5, endColumnIndex: 9 },
                        cell: {
                            userEnteredFormat: {
                                backgroundColor: { red: 0.024, green: 0.306, blue: 0.231 },
                                textFormat: { bold: true, fontSize: 11, foregroundColor: { red: 1, green: 1, blue: 1 } },
                                horizontalAlignment: "CENTER",
                                verticalAlignment: "MIDDLE"
                            }
                        },
                        fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)"
                    }
                })
            }

            // Subtítulos de Tablas (Filas 9, 18 y 25; índices 8, 17, 24)
            for (const r of [8, 17, 24]) {
                requests.push({
                    repeatCell: {
                        range: { sheetId: dashId, startRowIndex: r, endRowIndex: r + 1, startColumnIndex: 0, endColumnIndex: 9 },
                        cell: {
                            userEnteredFormat: {
                                backgroundColor: { red: 0.886, green: 0.910, blue: 0.941 },
                                textFormat: { bold: true, fontSize: 9, foregroundColor: { red: 0.059, green: 0.090, blue: 0.165 } },
                                horizontalAlignment: "CENTER",
                                verticalAlignment: "MIDDLE"
                            }
                        },
                        fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)"
                    }
                })
            }

            // Sección 1: Formatos de Moneda y Alineación de Cuentas y Suscripciones (Filas 10 a 15, índices 9 a 15)
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 9, endRowIndex: 15, startColumnIndex: 0, endColumnIndex: 9 },
                    cell: { userEnteredFormat: { verticalAlignment: "MIDDLE" } },
                    fields: "userEnteredFormat.verticalAlignment"
                }
            })
            // Saldo Actual Cuenta (Col D, col 3-4): Moneda derecha bold
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 9, endRowIndex: 15, startColumnIndex: 3, endColumnIndex: 4 },
                    cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" }, horizontalAlignment: "RIGHT", textFormat: { bold: true } } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment,textFormat)"
                }
            })
            // Monto Suscripción (Col H, col 7-8): Moneda derecha bold
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 9, endRowIndex: 15, startColumnIndex: 7, endColumnIndex: 8 },
                    cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" }, horizontalAlignment: "RIGHT", textFormat: { bold: true } } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment,textFormat)"
                }
            })
            // Tipo, Moneda, Ámbito, Vencimiento, Estado: Centrados
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 9, endRowIndex: 15, startColumnIndex: 1, endColumnIndex: 3 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
                    fields: "userEnteredFormat.horizontalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 9, endRowIndex: 15, startColumnIndex: 4, endColumnIndex: 5 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
                    fields: "userEnteredFormat.horizontalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 9, endRowIndex: 15, startColumnIndex: 6, endColumnIndex: 7 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
                    fields: "userEnteredFormat.horizontalAlignment"
                }
            })
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 9, endRowIndex: 15, startColumnIndex: 8, endColumnIndex: 9 },
                    cell: { userEnteredFormat: { horizontalAlignment: "CENTER" } },
                    fields: "userEnteredFormat.horizontalAlignment"
                }
            })

            // Sección 2: Formatos de Metas e Indicadores (Filas 19 a 22, índices 18 a 22)
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 18, endRowIndex: 22, startColumnIndex: 0, endColumnIndex: 9 },
                    cell: { userEnteredFormat: { verticalAlignment: "MIDDLE" } },
                    fields: "userEnteredFormat.verticalAlignment"
                }
            })
            // Col D:E (Valores en PEN de la columna izquierda): Moneda derecha bold
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 18, endRowIndex: 22, startColumnIndex: 3, endColumnIndex: 5 },
                    cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" }, horizontalAlignment: "RIGHT", textFormat: { bold: true } } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment,textFormat)"
                }
            })
            // Fila 19 (Índice 18): Tasa de Ahorro (Col H:I) -> PORCENTAJE
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 18, endRowIndex: 19, startColumnIndex: 7, endColumnIndex: 9 },
                    cell: { userEnteredFormat: { numberFormat: { type: "PERCENT", pattern: "0.0%" }, horizontalAlignment: "CENTER", textFormat: { bold: true } } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment,textFormat)"
                }
            })
            // Fila 20 y 21 (Índices 19 y 20): Total Deuda Activa y Total a Recuperar (Col H:I) -> MONEDA
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 19, endRowIndex: 21, startColumnIndex: 7, endColumnIndex: 9 },
                    cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" }, horizontalAlignment: "RIGHT", textFormat: { bold: true } } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment,textFormat)"
                }
            })
            // Fila 22 (Índice 21): Ratio Deuda / Cuentas (Col H:I) -> PORCENTAJE
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 21, endRowIndex: 22, startColumnIndex: 7, endColumnIndex: 9 },
                    cell: { userEnteredFormat: { numberFormat: { type: "PERCENT", pattern: "0.0%" }, horizontalAlignment: "CENTER", textFormat: { bold: true } } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment,textFormat)"
                }
            })

            // Sección 3: Formatos de Top Categorías de Gasto (Filas 26 a 33, índices 25 a 33)
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 25, endRowIndex: 33, startColumnIndex: 0, endColumnIndex: 5 },
                    cell: { userEnteredFormat: { verticalAlignment: "MIDDLE" } },
                    fields: "userEnteredFormat.verticalAlignment"
                }
            })
            // Col A:B: Nombre de Categoría bold
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 25, endRowIndex: 33, startColumnIndex: 0, endColumnIndex: 2 },
                    cell: { userEnteredFormat: { textFormat: { bold: true } } },
                    fields: "userEnteredFormat.textFormat"
                }
            })
            // Col C: Gasto en PEN -> Moneda derecha bold
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 25, endRowIndex: 33, startColumnIndex: 2, endColumnIndex: 3 },
                    cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "\"S/.\" #,##0.00" }, horizontalAlignment: "RIGHT", textFormat: { bold: true } } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment,textFormat)"
                }
            })
            // Col D: % del Total -> Porcentaje centrado
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 25, endRowIndex: 33, startColumnIndex: 3, endColumnIndex: 4 },
                    cell: { userEnteredFormat: { numberFormat: { type: "PERCENT", pattern: "0.0%" }, horizontalAlignment: "CENTER", textFormat: { bold: true } } },
                    fields: "userEnteredFormat(numberFormat,horizontalAlignment,textFormat)"
                }
            })
            // Fila 33 (Índice 32): Fila Total con fondo suave
            requests.push({
                repeatCell: {
                    range: { sheetId: dashId, startRowIndex: 32, endRowIndex: 33, startColumnIndex: 0, endColumnIndex: 5 },
                    cell: {
                        userEnteredFormat: {
                            backgroundColor: { red: 0.94, green: 0.96, blue: 0.98 },
                            textFormat: { bold: true }
                        }
                    },
                    fields: "userEnteredFormat(backgroundColor,textFormat)"
                }
            })

            // GRÁFICO NATIVO DONUT CHART (Distribución de Gastos por Categoría, anclado en Columna F)
            requests.push({
                addChart: {
                    chart: {
                        spec: {
                            title: "Distribución de Gastos por Categoría",
                            titleTextFormat: {
                                bold: true,
                                fontSize: 11,
                                foregroundColor: { red: 0.024, green: 0.306, blue: 0.231 }
                            },
                            pieChart: {
                                legendPosition: "RIGHT_LEGEND",
                                pieHole: 0.45,
                                domain: {
                                    sourceRange: {
                                        sources: [
                                            {
                                                sheetId: dashId,
                                                startRowIndex: 25,
                                                endRowIndex: 32,
                                                startColumnIndex: 0,
                                                endColumnIndex: 1
                                            }
                                        ]
                                    }
                                },
                                series: {
                                    sourceRange: {
                                        sources: [
                                            {
                                                sheetId: dashId,
                                                startRowIndex: 25,
                                                endRowIndex: 32,
                                                startColumnIndex: 2,
                                                endColumnIndex: 3
                                            }
                                        ]
                                    }
                                }
                            }
                        },
                        position: {
                            overlayPosition: {
                                anchorCell: {
                                    sheetId: dashId,
                                    rowIndex: 24,
                                    columnIndex: 5
                                },
                                offsetXPixels: 8,
                                offsetYPixels: 6,
                                widthPixels: 580,
                                heightPixels: 280
                            }
                        }
                    }
                }
            })
        }

        // Ejecutar todas las peticiones de formato en lotes de hasta 70
        const CHUNK_SIZE = 70
        for (let i = 0; i < requests.length; i += CHUNK_SIZE) {
            const chunk = requests.slice(i, i + CHUNK_SIZE)
            const fmtRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ requests: chunk })
            })
            if (!fmtRes.ok) {
                console.warn(`Aviso en lote de formato (${i}-${i + chunk.length}):`, await fmtRes.text())
            }
        }

    } catch (fmtErr) {
        console.error("Excepción aplicando estilos visuales:", fmtErr)
    }
}

