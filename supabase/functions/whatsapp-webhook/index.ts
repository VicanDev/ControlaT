// @ts-nocheck
// ═══════════════════════════════════════════════════════════════════════
// ControlaT — Supabase Edge Function: whatsapp-webhook
// ═══════════════════════════════════════════════════════════════════════
// Motor principal del Asistente de WhatsApp para ControlaT (Fase 5 + 3 Mejores Prácticas).
// Recibe mensajes de Meta, los procesa con Gemini AI, y los registra
// automáticamente en Supabase como transacciones del usuario VIP.
//
// 🏆 3 MEJORES PRÁCTICAS IMPLEMENTADAS EN CÓDIGO:
// 1. Piggybacking de ventana activa (24h): Registra whatsapp_last_interaction_at
//    para aprovechar la ventana de atencion de 24h gratis sin pagar plantillas de Meta.
// 2. Canalización Inteligente: Enruta notificaciones conversacionales a WhatsApp (si ventana activa)
//    y notificaciones informativas masivas a Push/OneSignal ($0).
// 3. Consolidación de Respuestas: Soporta mensajes múltiples ("35 almuerzo, 15 taxi")
//    insertándolos en lote y respondiendo con UNA SOLA tarjeta consolidada.
// ═══════════════════════════════════════════════════════════════════════

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { verifyMetaSignature } from "../_shared/verifyMetaSignature.ts"

// ─── Variables de entorno (configuradas en Supabase Secrets) ───
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
const WHATSAPP_TOKEN = Deno.env.get("WHATSAPP_TOKEN")!
const WHATSAPP_VERIFY_TOKEN = Deno.env.get("WHATSAPP_VERIFY_TOKEN")
const WHATSAPP_PHONE_NUMBER_ID = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID")!
const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY")!
const ONESIGNAL_REST_API_KEY = Deno.env.get("ONESIGNAL_REST_API_KEY")!
const ONESIGNAL_APP_ID = Deno.env.get("ONESIGNAL_APP_ID")!

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

const WHATSAPP_API_URL = `https://graph.facebook.com/v19.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent"

// ─── CAPA 2: Caché LRU de Deduplicación en Memoria para Webhooks ───
const PROCESSED_MSG_IDS = new Set<string>()
const MAX_MSG_HISTORY = 1000

function isMessageDuplicate(messageId?: string): boolean {
    if (!messageId) return false
    if (PROCESSED_MSG_IDS.has(messageId)) return true
    PROCESSED_MSG_IDS.add(messageId)
    if (PROCESSED_MSG_IDS.size > MAX_MSG_HISTORY) {
        const first = PROCESSED_MSG_IDS.values().next().value
        if (first) PROCESSED_MSG_IDS.delete(first)
    }
    return false
}

function triggerSheetsSync(userId: string) {
    if (!userId) return
    try {
        fetch(`${SUPABASE_URL}/functions/v1/google-sheets-oauth?action=sync-now&user_id=${userId}`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
                "Content-Type": "application/json"
            }
        }).catch((e) => console.warn("Aviso auto-sync sheets desde webhook:", e))
    } catch (_) {}
}


interface TransactionItem {
    type: "expense" | "income" | "debt_owed" | "debt_given"
    amount: number
    description: string
    account_hint?: string | null
    category_hint?: string
    date?: string | null
}

interface ParsedIntent {
    is_multi: boolean
    items: TransactionItem[]
    type?: "expense" | "income" | "debt_owed" | "debt_given" | "query" | "unknown"
    amount?: number
    description?: string
    account_hint?: string | null
    category_hint?: string
    date?: string | null
    query_type?: "balance" | "budget" | "summary" | "recent" | "help"
    confidence: "high" | "medium" | "low"
}

interface WhatsAppMessage {
    from: string
    id: string
    text?: { body: string }
    type: string
}

// ═══════════════════════════════════════════════════════════════════════
// HANDLER PRINCIPAL
// ═══════════════════════════════════════════════════════════════════════
serve(async (req) => {
    const url = new URL(req.url)

    // ── 1. Verificación del Webhook (GET) ──
    if (req.method === "GET") {
        const mode = url.searchParams.get("hub.mode")
        const token = url.searchParams.get("hub.verify_token")
        const challenge = url.searchParams.get("hub.challenge")

        if (WHATSAPP_VERIFY_TOKEN && mode === "subscribe" && token === WHATSAPP_VERIFY_TOKEN) {
            console.log("✅ Webhook verificado correctamente por Meta")
            return new Response(challenge, { status: 200 })
        }
        return new Response("Forbidden", { status: 403 })
    }

    // ── 2. Procesamiento de mensajes (POST) ──
    if (req.method === "POST") {
        try {
            const appSecret = Deno.env.get("WHATSAPP_APP_SECRET") || ""
            if (!appSecret) {
                console.error("WHATSAPP_APP_SECRET is not configured")
                return new Response("Webhook not configured", { status: 503 })
            }
            const rawBody = new Uint8Array(await req.arrayBuffer())
            if (!await verifyMetaSignature(rawBody, req.headers.get("x-hub-signature-256"), appSecret)) {
                return new Response("Forbidden", { status: 403 })
            }
            const body = JSON.parse(new TextDecoder().decode(rawBody))
            const entry = body?.entry?.[0]
            const changes = entry?.changes?.[0]
            const value = changes?.value

            if (!value?.messages?.length) {
                return new Response("OK", { status: 200 })
            }

            const message: WhatsAppMessage = value.messages[0]
            const fromPhone = message.from
            const messageText = message.text?.body?.trim()

            if (!fromPhone) {
                return new Response("OK", { status: 200 })
            }

            // ── CAPA 2: Filtro rápido de deduplicación en memoria ──
            if (message.id && isMessageDuplicate(message.id)) {
                console.log(`[WHATSAPP WEBHOOK] Mensaje duplicado en memoria (${message.id}). Ignorando re-envío de Meta.`)
                return new Response("OK", { status: 200 })
            }

            // ── 1. Buscar usuario por número de teléfono ──
            const user = await findUserByPhone(fromPhone)

            // Si el número no está vinculado en ControlaT, silencio total para evitar spam y costos de Meta
            if (!user) {
                console.log(`[WHATSAPP WEBHOOK] Mensaje de número no vinculado (${fromPhone}). Silencio total.`)
                return new Response("OK", { status: 200 })
            }

            // ── CAPA 2: Filtro de persistencia en base de datos para deduplicación ──
            if (message.id && user.whatsapp_last_message_id === message.id) {
                console.log(`[WHATSAPP WEBHOOK] Mensaje ya procesado previamente en DB (${message.id}). Ignorando.`)
                return new Response("OK", { status: 200 })
            }

            // Guardar último ID de mensaje procesado
            if (message.id) {
                supabase.from("profiles").update({ whatsapp_last_message_id: message.id }).eq("id", user.id).then(() => {})
            }

            // ── 2. Verificar Plan ControlaTodo ESTRICTO (Silencio Total si no es ControlaTodo para costo S/ 0.00) ──
            const hasPlan = await isUserControlaTodo(user)
            if (!hasPlan) {
                console.log(`[WHATSAPP WEBHOOK] Usuario ${user.id} (${fromPhone}, plan: ${user.plan_type}, tier: ${user.subscription_tier}) NO tiene Plan ControlaTodo activo. Ignorando mensaje silenciosamente.`)
                return new Response("OK", { status: 200 })
            }

            // ── 3. Si el usuario ES ControlaTodo pero envió nota de voz o multimedia ──
            if (message.type !== "text" || !messageText) {
                await sendWhatsAppMessage(fromPhone, 
                    "Hola 👋 Por ahora el Asistente de WhatsApp funciona *únicamente con mensajes de texto* para garantizar la máxima precisión en tus registros.\n\n📱 *Para registrar movimientos:*\n• Escribe *gasto* 💸 o *ingreso* 💰\n\n📊 *Para consultar:*\n• *saldo* o *balance*\n• *¿cuánto gasté hoy?*\n• *presupuestos*"
                )
                return new Response("OK", { status: 200 })
            }

            console.log(`📩 Mensaje de ControlaTodo (${fromPhone}): "${messageText}"`)

            // ── 4. Obtener cuentas reales del usuario en ControlaT ──
            const userAccounts = await getUserAccounts(user.id)

            // ── MEJOR PRÁCTICA 1: Actualizar timestamp de ventana activa (Piggybacking 24h) SOLO para usuarios válidos ──
            await updateLastInteractionTime(user.id)

            const lowerMsg = messageText.toLowerCase().trim()

            // ── A. COMANDOS GLOBALES: CANCELACIÓN / SALIR ──
            if (["cancelar", "cancel", "salir", "abortar", "0"].includes(lowerMsg)) {
                if (user.whatsapp_session) {
                    await clearUserSession(user.id)
                    await sendWhatsAppMessage(fromPhone, "❌ *Operación cancelada.*\n\nCuando quieras registrar un movimiento, escribe *gasto* o *ingreso*.")
                } else {
                    await sendWhatsAppMessage(fromPhone, "No hay ninguna operación en curso. Escribe *gasto* o *ingreso* para registrar.")
                }
                return new Response("OK", { status: 200 })
            }

            // ── B. COMANDOS GLOBALES: AYUDA / MENÚ / INICIO ──
            if (["hola", "ayuda", "comandos", "?", "menu", "inicio", "buenas", "hi", "help"].includes(lowerMsg)) {
                await clearUserSession(user.id)
                await sendEducationHelpMessage(fromPhone, user, userAccounts)
                return new Response("OK", { status: 200 })
            }

            // ── C. CONSULTAS DIRECTAS (Balance, Resumen, Gastos de Hoy, Presupuestos) ──
            const queryKeywords = [
                "balance", "saldo", "saldos", "resumen", "presupuesto", "presupuestos",
                "limite", "límite", "cuanto gaste", "cuánto gasté", "cuanto he gastado",
                "cuánto he gastado", "gastos de hoy", "gaste hoy", "gasté hoy",
                "cuanto queda", "cuánto queda", "cuanto tengo", "cuánto tengo",
                "mis cuentas", "mis tarjetas", "reporte", "estado"
            ]
            const isQuery = queryKeywords.some(kw => lowerMsg.includes(kw))
            if (isQuery) {
                await clearUserSession(user.id)
                const currency = user.currency || "PEN"
                const sym = currency === "USD" ? "$" : currency === "EUR" ? "€" : "S/"

                let queryType = "summary"
                if (lowerMsg.includes("balance") || lowerMsg.includes("saldo") || lowerMsg.includes("mis cuentas") || lowerMsg.includes("cuanto tengo") || lowerMsg.includes("cuánto tengo")) {
                    queryType = "balance"
                } else if (lowerMsg.includes("presupuesto") || lowerMsg.includes("limite") || lowerMsg.includes("límite") || lowerMsg.includes("cuanto queda") || lowerMsg.includes("cuánto queda")) {
                    queryType = "budget"
                } else if (lowerMsg.includes("hoy") || lowerMsg.includes("gaste hoy") || lowerMsg.includes("gasté hoy")) {
                    queryType = "today"
                } else {
                    queryType = "summary"
                }

                await handleQuery(queryType, user, fromPhone, sym, messageText, userAccounts)
                return new Response("OK", { status: 200 })
            }

            // ── D. GESTIÓN DE SESIÓN ACTIVA (MÁQUINA DE ESTADOS 3 PASOS) ──
            let session = user.whatsapp_session

            // Si la sesión tiene más de 15 minutos, la descartamos por inactividad
            if (session && session.created_at) {
                const ageMinutes = (Date.now() - new Date(session.created_at).getTime()) / (1000 * 60)
                if (ageMinutes > 15) {
                    session = null
                    await clearUserSession(user.id)
                }
            }

            // ─────────────────────────────────────────────────────────
            // ESTADO 1: PASO 3 (Esperando selección de cuenta/tarjeta)
            // ─────────────────────────────────────────────────────────
            if (session && session.step === "AWAITING_ACCOUNT") {
                const accounts = (session.accounts && session.accounts.length > 0) ? session.accounts : userAccounts
                // Ordenar igual que la lista mostrada (predeterminada primera)
                const sortedAccounts = [...accounts].sort((a, b) => (b.is_default ? 1 : 0) - (a.is_default ? 1 : 0))

                let selectedAccount = null

                // Intentar seleccionar por número de la lista (1, 2, 3...)
                const num = parseInt(lowerMsg, 10)
                if (!isNaN(num) && num >= 1 && num <= sortedAccounts.length) {
                    selectedAccount = sortedAccounts[num - 1]
                } else {
                    // Intentar seleccionar por nombre de la cuenta (ej: "bcp", "yape")
                    selectedAccount = sortedAccounts.find((a: any) =>
                        a.name.toLowerCase().includes(lowerMsg) || lowerMsg.includes(a.name.toLowerCase())
                    )
                }

                if (!selectedAccount) {
                    const maxNum = sortedAccounts.length
                    await sendWhatsAppMessage(fromPhone, 
                        `⚠️ No reconocí esa opción.\n\nPor favor, *escribe el número* de tu cuenta (del 1 al ${maxNum}) o escribe *cancelar*:\n\n${formatAccountList(userAccounts)}\n\n✍️ *Ejemplo:* 1`
                    )
                    return new Response("OK", { status: 200 })
                }

                // Cuenta seleccionada válidamente -> Procesar registro y limpiar sesión
                await clearUserSession(user.id)
                await executeSessionTransaction(session, selectedAccount, user, fromPhone)
                return new Response("OK", { status: 200 })
            }

            // ─────────────────────────────────────────────────────────
            // ESTADO 1.5: ESPERANDO ELECCIÓN DE TIPO (¿Gasto o Ingreso?)
            // ─────────────────────────────────────────────────────────
            if (session && session.step === "AWAITING_TYPE_CHOICE") {
                const isExpense = /^(?:1|gasto|gastos|gaste|gasté)$/i.test(lowerMsg)
                const isIncome = /^(?:2|ingreso|ingresos|ingrese|ingresé|cobro|cobré)$/i.test(lowerMsg)

                if (isExpense || isIncome) {
                    const chosenType = isExpense ? "expense" : "income"
                    const pendingText = session.pending_text || ""
                    await processMovementDetails(chosenType, pendingText, user, userAccounts, fromPhone)
                    return new Response("OK", { status: 200 })
                } else {
                    await sendWhatsAppMessage(fromPhone,
                        `💡 Por favor responde:\n\n• *1* o *gasto* 💸 si fue una salida de dinero.\n• *2* o *ingreso* 💰 si fue un dinero recibido.\n\n_(O escribe *cancelar* para anular)_`
                    )
                    return new Response("OK", { status: 200 })
                }
            }

            // ─────────────────────────────────────────────────────────
            // ESTADO 2: PASO 2 (Esperando monto y descripción)
            // ─────────────────────────────────────────────────────────
            if (session && (session.step === "AWAITING_EXPENSE_DETAILS" || session.step === "AWAITING_INCOME_DETAILS")) {
                const forcedType = session.step === "AWAITING_EXPENSE_DETAILS" ? "expense" : "income"
                await processMovementDetails(forcedType, messageText, user, userAccounts, fromPhone)
                return new Response("OK", { status: 200 })
            }

            // ─────────────────────────────────────────────────────────
            // ESTADO 3: INICIO DE FLUJO (Paso 1: Usuario escribe "gasto" o "ingreso")
            // ─────────────────────────────────────────────────────────
            const expensePrefixMatch = lowerMsg.match(/^(?:gasto|gastos|gaste|gasté|pagué|pague|compré|compre)\s+(.+)$/i)
            const incomePrefixMatch = lowerMsg.match(/^(?:ingreso|ingresos|ingrese|ingresé|cobré|cobre|me pagaron)\s+(.+)$/i)
            const isExpenseTriggerOnly = /^(?:gasto|gastos|gaste|gasté|registrar gasto|nuevo gasto)$/i.test(lowerMsg)
            const isIncomeTriggerOnly = /^(?:ingreso|ingresos|ingrese|ingresé|registrar ingreso|nuevo ingreso|cobro|cobré)$/i.test(lowerMsg)

            if (expensePrefixMatch && expensePrefixMatch[1]) {
                // Usuario escribió directo "gasto 45 cena" -> pasa a procesar y pedir cuenta
                await processMovementDetails("expense", expensePrefixMatch[1], user, userAccounts, fromPhone)
                return new Response("OK", { status: 200 })
            }

            if (incomePrefixMatch && incomePrefixMatch[1]) {
                // Usuario escribió directo "ingreso 800 quincena" -> pasa a procesar y pedir cuenta
                await processMovementDetails("income", incomePrefixMatch[1], user, userAccounts, fromPhone)
                return new Response("OK", { status: 200 })
            }

            if (isExpenseTriggerOnly) {
                await updateUserSession(user.id, {
                    step: "AWAITING_EXPENSE_DETAILS",
                    type: "expense",
                    created_at: new Date().toISOString()
                })
                await sendWhatsAppMessage(fromPhone, 
                    `¿De cuánto y en qué gastaste? ✍️\n\n_(Ejemplo: 45 cena  o  15 taxi, 3 pan)_`
                )
                return new Response("OK", { status: 200 })
            }

            if (isIncomeTriggerOnly) {
                await updateUserSession(user.id, {
                    step: "AWAITING_INCOME_DETAILS",
                    type: "income",
                    created_at: new Date().toISOString()
                })
                await sendWhatsAppMessage(fromPhone, 
                    `¿Cuánto recibiste y por qué concepto? 💰\n\n_(Ejemplo: 800 quincena  o  50 propina)_`
                )
                return new Response("OK", { status: 200 })
            }

            // ─────────────────────────────────────────────────────────
            // ESTADO 4: CUALQUIER OTRO MENSAJE O REGISTRO DIRECTO -> INDUCIR A ELEGIR GASTO O INGRESO
            // ─────────────────────────────────────────────────────────
            // Si el mensaje contiene algún número (probable monto escrito directamente, ej: "35 almuerzo")
            if (/\d+/.test(lowerMsg)) {
                await updateUserSession(user.id, {
                    step: "AWAITING_TYPE_CHOICE",
                    pending_text: messageText,
                    created_at: new Date().toISOString()
                })
                await sendWhatsAppMessage(fromPhone, 
                    `💡 Detecté *"${messageText}"*.\n\n` +
                    `¿Es un *gasto* o un *ingreso*?\n\n` +
                    `• Responde *1* o *gasto* 💸\n` +
                    `• Responde *2* o *ingreso* 💰\n\n` +
                    `_(O escribe *cancelar* para anular)_`
                )
                return new Response("OK", { status: 200 })
            }

            await sendWhatsAppMessage(fromPhone, 
                `💡 *¿Deseas registrar un Gasto o un Ingreso?*\n\n` +
                `Para registrar tus movimientos con total precisión en ControlaT:\n\n` +
                `• Escribe *gasto* 💸 si es una salida de dinero.\n` +
                `• Escribe *ingreso* 💰 si es un dinero recibido.\n\n` +
                `📊 _(También puedes escribir *resumen*, *balance*, *presupuesto* o *ayuda*)_`
            )
            return new Response("OK", { status: 200 })

        } catch (error) {
            console.error("❌ Error en webhook:", error)
            return new Response("Internal Error", { status: 500 })
        }
    }

    return new Response("Method Not Allowed", { status: 405 })
})

// ═══════════════════════════════════════════════════════════════════════
// PIGGYBACKING & CANALIZACIÓN INTELIGENTE (24H WINDOW TRACKER)
// ═══════════════════════════════════════════════════════════════════════
async function updateLastInteractionTime(userId: string) {
    try {
        await supabase
            .from("profiles")
            .update({ whatsapp_linked_at: new Date().toISOString() }) // Marca la interacción activa
            .eq("id", userId)
    } catch (e) {
        console.warn("Warn actualizando interacción:", e)
    }
}

/**
 * MEJOR PRÁCTICA 2: Canalización Inteligente
 * Determina si se debe usar WhatsApp ($0 en ventana de 24h) o Push OneSignal ($0 siempre).
 */
async function sendSmartNotification(user: any, phone: string, textMessage: string, pushTitle: string) {
    const lastInteraction = user.whatsapp_linked_at ? new Date(user.whatsapp_linked_at).getTime() : 0
    const now = new Date().getTime()
    const hoursDifference = (now - lastInteraction) / (1000 * 60 * 60)

    if (hoursDifference <= 24 && WHATSAPP_TOKEN) {
        // Ventana de 24h activa: enviamos gratis por WhatsApp (Piggybacking)
        await sendWhatsAppMessage(phone, textMessage)
    } else {
        // Fuera de ventana de 24h: canalizamos hacia Push Notification ($0 sin pagar plantilla Meta)
        await sendPushNotification(user.id, pushTitle, textMessage)
    }
}

async function sendPushNotification(userId: string, title: string, message: string) {
    if (!ONESIGNAL_REST_API_KEY || !ONESIGNAL_APP_ID) return
    try {
        await fetch("https://onesignal.com/api/v1/notifications", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Basic ${ONESIGNAL_REST_API_KEY}`
            },
            body: JSON.stringify({
                app_id: ONESIGNAL_APP_ID,
                include_external_user_ids: [userId],
                headings: { es: title },
                contents: { es: message }
            })
        })
    } catch (e) {
        console.error("Error enviando Push:", e)
    }
}

// ═══════════════════════════════════════════════════════════════════════
// GESTIÓN DE SESIÓN Y AUXILIARES DE CUENTAS (3 PASOS)
// ═══════════════════════════════════════════════════════════════════════
async function updateUserSession(userId: string, session: any) {
    try {
        await supabase
            .from("profiles")
            .update({ whatsapp_session: session })
            .eq("id", userId)
    } catch (e) {
        console.error("Error actualizando whatsapp_session:", e)
    }
}

async function clearUserSession(userId: string) {
    try {
        await supabase
            .from("profiles")
            .update({ whatsapp_session: null })
            .eq("id", userId)
    } catch (e) {
        console.error("Error limpiando whatsapp_session:", e)
    }
}

function formatAccountList(accounts: any[]): string {
    if (!accounts || accounts.length === 0) {
        return "1. *Efectivo* ⭐ _(Predeterminada)_"
    }

    // Ordenar para que la predeterminada aparezca primera
    const sorted = [...accounts].sort((a, b) => (b.is_default ? 1 : 0) - (a.is_default ? 1 : 0))

    return sorted.map((acc, index) => {
        const star = acc.is_default ? " ⭐ _(Predeterminada)_" : ""
        return `*${index + 1}.* ${acc.name}${star}`
    }).join("\n")
}

// ═══════════════════════════════════════════════════════════════════════
// BÚSQUEDA DE USUARIO
// ═══════════════════════════════════════════════════════════════════════
async function findUserByPhone(phone: string) {
    const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, is_premium, plan_type, subscription_tier, subscription_end_date, is_admin, role, currency, whatsapp_phone, whatsapp_linked_at, whatsapp_session")
        .eq("whatsapp_phone", phone)
        .maybeSingle()

    if (error) {
        console.error("Error buscando usuario:", error)
        return null
    }

    return data
}

async function isUserControlaTodo(user: any): Promise<boolean> {
    if (!user) return false

    // 1. Superadmin / Administrador o Plan ETERNO
    if (user.is_admin === true || user.role === 'admin' || String(user.plan_type).toUpperCase() === 'ETERNO') {
        return true
    }

    const now = new Date()

    // 2. Comprobar si la suscripción está vencida
    if (user.subscription_end_date && new Date(user.subscription_end_date) <= now) {
        // Suscripción expirada -> Cero acceso al bot
        return false
    }

    // 3. Normalizar campos de nivel y tipo de plan
    const tier = String(user.subscription_tier || '').toLowerCase().trim()
    const plan = String(user.plan_type || '').toLowerCase().trim()

    // 4. Verificación DIRECTA de ControlaTodo
    // IMPORTANTE: NO evaluamos `is_premium` porque `is_premium === true` también en Plan Pro.
    if (tier === 'controlatodo' || plan === 'controlatodo') {
        return true
    }

    // 5. Si el usuario tiene explícitamente Pro, Basic o Prueba, verificar si hereda ControlaTodo de su pareja
    return await checkInheritedControlaTodo(user.id, now)
}

async function checkInheritedControlaTodo(userId: string, now: Date): Promise<boolean> {
    try {
        const { data: memberships, error } = await supabase
            .from('account_members')
            .select('account_owner_id, member_user_id, status')
            .or(`member_user_id.eq.${userId},account_owner_id.eq.${userId}`)
            .eq('status', 'active')
            .limit(1)

        if (error || !memberships || memberships.length === 0) {
            return false
        }

        const m = memberships[0]
        const partnerId = m.member_user_id === userId ? m.account_owner_id : m.member_user_id
        if (!partnerId || partnerId === userId) return false

        const { data: partner, error: pError } = await supabase
            .from('profiles')
            .select('subscription_tier, plan_type, subscription_end_date, is_admin, role')
            .eq('id', partnerId)
            .maybeSingle()

        if (pError || !partner) return false

        if (partner.is_admin === true || partner.role === 'admin' || String(partner.plan_type).toUpperCase() === 'ETERNO') {
            return true
        }

        if (partner.subscription_end_date && new Date(partner.subscription_end_date) <= now) {
            return false
        }

        const partnerTier = String(partner.subscription_tier || '').toLowerCase().trim()
        const partnerPlan = String(partner.plan_type || '').toLowerCase().trim()

        return partnerTier === 'controlatodo' || partnerPlan === 'controlatodo'
    } catch (e) {
        console.error("Error verificando herencia de ControlaTodo:", e)
        return false
    }
}

async function getUserAccounts(userId: string) {
    const { data, error } = await supabase
        .from("accounts")
        .select("id, name, is_default, type, balance, credit_limit, currency")
        .eq("user_id", userId)

    if (error || !data) return []
    return data
}

function getAccountAvailable(acc: any): number {
    if (!acc) return 0
    if (acc.type === "credit") {
        const limit = Number(acc.credit_limit) || 0
        const debt = Number(acc.balance) || 0
        return Math.max(0, limit - debt)
    }
    return Number(acc.balance) || 0
}

async function resolveAccount(userId: string, accountHint?: string | null, userAccounts?: any[]): Promise<any> {
    const accounts = (userAccounts && userAccounts.length > 0) ? userAccounts : await getUserAccounts(userId)

    // 1. Si no tiene ninguna cuenta creada en ControlaT, crear "Efectivo"
    if (accounts.length === 0) {
        const { data: newAcc } = await supabase
            .from("accounts")
            .insert({
                user_id: userId,
                name: "Efectivo",
                type: "cash",
                balance: 0,
                currency: "PEN",
                is_default: true
            })
            .select("id, name, is_default, type, balance, credit_limit, currency")
            .single()

        return newAcc || { id: "", name: "Efectivo", type: "cash", balance: 0, credit_limit: 0, currency: "PEN" }
    }

    // 2. Si se especificó una pista/nombre de cuenta en el mensaje
    if (accountHint) {
        const lowerHint = accountHint.toLowerCase().trim()
        const matched = accounts.find(a =>
            a.name.toLowerCase().includes(lowerHint) ||
            lowerHint.includes(a.name.toLowerCase())
        )
        if (matched) return matched
    }

    // 3. Si no se especificó cuenta, usar la predeterminada (is_default: true)
    const defaultAcc = accounts.find(a => a.is_default)
    if (defaultAcc) return defaultAcc

    // 4. Fallback a la primera cuenta disponible del usuario
    return accounts[0]
}

// ═══════════════════════════════════════════════════════════════════════
// PARSER DE INTENCIÓN CON GEMINI AI Y RECONOCIMIENTO DE CUENTAS
// ═══════════════════════════════════════════════════════════════════════
async function parseMessageWithGemini(text: string, user: any, accounts: any[] = []): Promise<ParsedIntent> {
    const currency = user.currency || "PEN"
    const currencySymbol = currency === "USD" ? "$" : currency === "EUR" ? "€" : "S/"
    const accountNamesStr = accounts.length > 0
        ? accounts.map(a => `"${a.name}"`).join(", ")
        : `"Efectivo"`

    const todayDate = new Date().toISOString().split("T")[0]
    const todayDayOfWeek = new Date().toLocaleDateString("es-PE", { weekday: "long" })

    const prompt = `Eres el asistente financiero inteligente de ControlaT para usuarios de habla hispana, principalmente Perú y Latinoamérica.

El usuario envió este mensaje por WhatsApp: "${text}"

Cuentas del usuario en ControlaT: [ ${accountNamesStr} ]

═══════════════════════════════════════════════════
REGLAS DE CLASIFICACIÓN — LEE CON CUIDADO
═══════════════════════════════════════════════════

── GASTOS (type: "expense") ──
Usa "expense" cuando el usuario gastó, pagó, compró, consumió o desembolsó dinero.
Ejemplos de gastos en lenguaje peruano/latino coloquial:
• "35 almuerzo yape" → expense 35, Comida, yape
• "gasté 20 en taxi" → expense 20, Transporte
• "pagué 150 de luz" → expense 150, Servicios
• "compré zapatillas 200 bcp" → expense 200, Ropa
• "80 cena con amigos interbank" → expense 80, Comida
• "me cobró 50 el doctor" → expense 50, Salud
• "pasé 30 de pasaje" → expense 30, Transporte
• "fui al cine 25" → expense 25, Entretenimiento
• "recargué 10 de saldo" → expense 10, Servicios
• "mercado 120 efectivo" → expense 120, Hogar
• "uber 18 tarjeta" → expense 18, Transporte
• "farmacia 45" → expense 45, Salud
• "supermercado 350 bbva" → expense 350, Hogar
• "spotify 35" → expense 35, Entretenimiento
• "gym 120 yape" → expense 120, Salud
• "malogré 80 en uber eats" → expense 80, Comida
• "fui a tomar 60" → expense 60, Entretenimiento
• "desayuno 12 bcp" → expense 12, Comida
• "nafta 200" → expense 200, Transporte
• "ropa 180 ripley" → expense 180, Ropa
• "internet 89" → expense 89, Servicios
• "lavandería 25" → expense 25, Hogar
• "propina 10" → expense 10, Otros
• "dentista 150" → expense 150, Salud
• "matrícula 500" → expense 500, Educación
• "libro 40" → expense 40, Educación
• "pasaje a lima 80 efectivo" → expense 80, Transporte
• "35 en comida de ayer" → expense 35, Comida, date=ayer
• "almuerzo 15, taxi 8, cena 25" → 3 items expense
• "gasté 35 yape 15 bcp" → 2 items expense si hay descripciones implícitas

── DETECCIÓN DE CUENTAS ──
Si el mensaje menciona alguna cuenta del usuario o un banco/billetera conocido, asigna "account_hint".
Bancos y billeteras comunes en Perú: yape, plin, bcp, bbva, interbank (ibk), scotiabank (scotia), pichincha, mibanco, bn (banco nación), lukita, tunki, rappi, mercado pago, paypal, efectivo, cash, tarjeta, tc, td, débito, crédito.
Si no se menciona ninguna cuenta o billetera, "account_hint": null.

── DETECCIÓN DE FECHAS ──
Si el mensaje menciona:
- Una fecha relativa ("ayer", "anteayer", "hace 2 días", "el lunes", "la semana pasada") → calcula la fecha exacta en formato YYYY-MM-DD usando ${todayDate} como referencia.
- Una fecha específica ("el 15", "15 de agosto", "15/08") → conviértela a YYYY-MM-DD.
- No se menciona fecha → "date": null.

── INGRESOS (type: "income") ──
Usa "income" cuando el usuario RECIBIÓ dinero: le pagaron, le yaparon, le plinearon, cobró, vendió, recibió su sueldo, etc.
PRIORIDAD ABSOLUTA: si hay verbos de ingreso en el mensaje, siempre es "income", aunque también haya un monto y una cuenta.
Ejemplos de ingresos en lenguaje peruano/latino coloquial:
• "me pagaron 500" → income 500, Trabajo
• "me yaparon 50 jorge" → income 50, Trabajo, yape
• "me plinearon 80" → income 80, Trabajo, plin
• "me transfirieron 1500 al bcp" → income 1500, Trabajo, BCP
• "me depositaron 2000" → income 2000, Trabajo
• "cobré 300 del cliente" → income 300, Trabajo
• "cobré mi sueldo 3500" → income 3500, Trabajo
• "me llegó el sueldo 4000 bbva" → income 4000, Trabajo
• "quincena 1800 interbank" → income 1800, Trabajo
• "salario 5000" → income 5000, Trabajo
• "me abonaron 700" → income 700, Trabajo
• "recibí 200 de renta" → income 200, Otros
• "vendí mi laptop 800 yape" → income 800, Otros
• "me dieron 100 de propina" → income 100, Otros
• "ingresé 1200 al bcp" → income 1200, Trabajo
• "gané 250 en el proyecto" → income 250, Trabajo
• "me cayó 3000 del banco" → income 3000, Trabajo
• "honorarios 2500 scotiabank" → income 2500, Trabajo
• "comisión 400 yape" → income 400, Trabajo
• "me reembolsaron 150" → income 150, Otros
• "devolución 80 bcp" → income 80, Otros
• "bono 600 bbva" → income 600, Trabajo
• "gratificación 4500" → income 4500, Trabajo
• "adelanto 1000 yape" → income 1000, Trabajo
• "me cayeron 500 de la venta" → income 500, Otros
⚠️ CLAVE PARA AMBIGÜEDADES:
  - "me cobró X" → expense (alguien ME cobró a mí)
  - "cobré X" → income (YO cobré/recibí)
  - "pagué X" → expense (YO pagué)
  - "me pagaron X" → income (me pagaron A MÍ)
  - "yapé X" → expense (yo yapé/mandé dinero)
  - "me yaparon X" → income (alguien me yapó a mí)

── MÚLTIPLES ÍTEMS ──
Si el mensaje contiene múltiples registros separados por coma, "y", "más" o punto, usa is_multi: true con todos los items.
Ejemplo: "35 almuerzo yape, 8 pasaje, 15 café bcp" → 3 expense items.
Ejemplo: "me pagaron 500 y gasté 35 en taxi" → income 500 + expense 35.

── CATEGORÍAS DISPONIBLES ──
Comida: comida, almuerzo, desayuno, cena, restaurante, menú, pollo, pizza, sushi, chifa, anticucho, ceviche, fast food, delivery, uber eats, rappi food, snack, merienda, cafetería, café
Transporte: taxi, uber, beat, cabify, pasaje, bus, combi, metro, tren, micro, moto taxi, gasolina, nafta, estacionamiento, peaje, toldo, scooter
Salud: doctor, médico, farmacia, medicina, pastilla, botica, consultorio, clínica, hospital, dentista, psicólogo, óptica, lente, análisis, examen médico, gym, gimnasio, deporte
Entretenimiento: cine, teatro, concierto, Netflix, Spotify, Disney+, HBO, Prime, juego, videojuego, PlayStation, Xbox, bar, discoteca, karaoke, fiesta, cerveza, tragos, trago, licor, borraché, peña, evento
Educación: colegio, universidad, instituto, matrícula, pensión, libro, cuaderno, útiles, curso, taller, certificado, posgrado, maestría, Coursera, Udemy, Platzi
Ropa: ropa, polo, pantalón, zapatilla, tenis, zapato, camisa, vestido, falda, casaca, chompa, buzo, jeans, blazer, accesorio, cartera, mochila, Ripley, Saga, H&M, Zara
Hogar: mercado, supermercado, Wong, Metro, Plaza Vea, Tottus, limpieza, desinfectante, detergente, foco, mueble, ferretería, mantenimiento, lavandería, gas, agua, luz, electricidad, internet, cable, teléfono
Servicios: recarga, saldo, Claro, Movistar, Entel, Bitel, seguro, SOAT, notaría, trámite, multa, serenazgo, impuesto, arbitrios, agua, luz
Trabajo: herramienta, equipo, software, hosting, dominio, publicidad, flyer, material, inversión, insumo
Otros: regalo, propina, donación, caridad, mascota, veterinario, peluquería, barbería

Responde ÚNICAMENTE con un JSON válido (sin markdown, sin texto extra):

Formato para UN solo ítem o consulta:
{
  "is_multi": false,
  "type": "expense|income|debt_owed|debt_given|query|unknown",
  "amount": número_o_null,
  "description": "descripción breve y clara en español",
  "account_hint": "nombre_cuenta_o_null",
  "category_hint": "Comida|Transporte|Entretenimiento|Salud|Educación|Ropa|Hogar|Servicios|Trabajo|Otros|null",
  "date": "YYYY-MM-DD_o_null",
  "query_type": "balance|budget|summary|recent|help|null",
  "confidence": "high|medium|low"
}

Formato para MÚLTIPLES ítems:
{
  "is_multi": true,
  "items": [
    { "type": "expense", "amount": 35, "description": "almuerzo", "account_hint": "yape", "category_hint": "Comida", "date": null },
    { "type": "expense", "amount": 15, "description": "taxi", "account_hint": "bcp", "category_hint": "Transporte", "date": null }
  ],
  "confidence": "high"
}

Moneda del usuario: ${currency} (símbolo: ${currencySymbol})
Fecha de hoy: ${todayDate} (${todayDayOfWeek})`

    try {
        if (GEMINI_API_KEY) {
            const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { temperature: 0.1, maxOutputTokens: 500 }
                })
            })

            if (response.ok) {
                const data = await response.json()
                const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || ""
                const cleanJson = rawText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim()
                const parsed = JSON.parse(cleanJson) as ParsedIntent
                if (parsed && (parsed.amount || (parsed.is_multi && parsed.items?.length))) {
                    return parsed
                }
            }
        }
    } catch (error) {
        console.error("Error en Gemini API, usando fallback Regex:", error)
    }

    // ── FALLBACK PARSER POR REGEX (Robusto 100%) ──
    return parseWithRegex(text, accounts)
}

// ═══════════════════════════════════════════════════════════════════════
// MOTOR DE CATEGORIZACIÓN — NIVEL MÁXIMO
// Mapea palabras clave coloquiales peruanas/latinas a categorías de ControlaT.
// ═══════════════════════════════════════════════════════════════════════
const CATEGORY_RULES: { category: string; keywords: string[] }[] = [
    {
        category: "Comida",
        keywords: [
            "almuerzo", "cena", "desayuno", "comida", "menú", "menu", "pollo", "pizza", "sushi",
            "chifa", "ceviche", "anticucho", "hamburguesa", "sandwich", "tacos", "burrito",
            "fast food", "mcdonald", "kfc", "bembos", "metro grill", "delivery", "uber eats",
            "rappi", "pedidos ya", "café", "cafe", "cafetería", "cafeteria", "starbucks",
            "panadería", "panaderia", "snack", "merienda", "helado", "postre", "torta",
            "jugo", "gaseosa", "bebida", "chicha", "restaurante", "churrería", "churreria",
            "pollería", "polleria", "caldo", "sopa", "arroz", "tallarín", "tallarin",
            "broster", "asado", "parrilla", "menestras", "lomo", "saltado",
        ]
    },
    {
        category: "Transporte",
        keywords: [
            "taxi", "uber", "beat", "cabify", "indriver", "pasaje", "bus", "combi",
            "micro", "metro", "tren", "mototaxi", "moto taxi", "mototaxi", "colectivo",
            "gasolina", "nafta", "combustible", "grifo", "estacionamiento", "parking",
            "peaje", "toldo", "scooter", "bicicleta", "rapido", "rapidito", "flota",
            "aeropuerto", "vuelo", "pasaje aéreo", "ticket", "boleto", "movilidad"
        ]
    },
    {
        category: "Salud",
        keywords: [
            "doctor", "médico", "medico", "farmacia", "botica", "medicina", "pastilla",
            "cápsula", "capsula", "jarabe", "consultorio", "clínica", "clinica", "hospital",
            "emergencia", "dentista", "odontólogo", "odontologo", "psicólogo", "psicologo",
            "terapeuta", "óptica", "optica", "lente", "análisis", "analisis", "examen",
            "laboratorio", "radiografía", "radiografia", "ecografía", "ecografia",
            "gym", "gimnasio", "crossfit", "pilates", "yoga", "natación", "natacion",
            "vitamina", "suplemento", "proteína", "proteina", "cirugía", "cirugia"
        ]
    },
    {
        category: "Entretenimiento",
        keywords: [
            "cine", "película", "pelicula", "teatro", "concierto", "show", "evento",
            "netflix", "spotify", "disney", "hbo", "prime", "youtube premium", "crunchyroll",
            "steam", "juego", "videojuego", "playstation", "xbox", "nintendo", "pc",
            "bar", "discoteca", "karaoke", "fiesta", "reunión", "reunion", "peña",
            "cerveza", "tragos", "trago", "pisco", "ron", "whisky", "vodka", "licor",
            "borraché", "borracha", "borracho", "juerga", "carrete", "tomar",
            "museo", "galería", "galeria", "parque", "zoo", "acuario", "bowling"
        ]
    },
    {
        category: "Educación",
        keywords: [
            "colegio", "universidad", "uni", "instituto", "cibertec", "senati", "tecsup",
            "matrícula", "matricula", "pensión", "pension", "mensualidad", "libro",
            "cuaderno", "útiles", "utiles", "lapicero", "regla", "mochila escolar",
            "curso", "taller", "certificado", "posgrado", "maestría", "maestria",
            "doctorado", "diplomado", "coursera", "udemy", "platzi", "beca"
        ]
    },
    {
        category: "Ropa",
        keywords: [
            "ropa", "polo", "pantalón", "pantalon", "zapatilla", "tenis", "zapato",
            "sandalia", "bota", "camisa", "camiseta", "vestido", "falda", "short",
            "casaca", "chompa", "buzo", "jeans", "jean", "blazer", "saco", "terno",
            "accesorio", "cartera", "bolso", "correa", "cinturón", "cinturo", "gorra",
            "lentes de sol", "ripley", "saga", "oechsle", "h&m", "zara", "forever 21",
            "topitop", "gamarra", "tiendas"
        ]
    },
    {
        category: "Hogar",
        keywords: [
            "mercado", "supermercado", "wong", "metro", "plaza vea", "tottus", "vivanda",
            "limpieza", "desinfectante", "detergente", "lejía", "lejia", "escoba", "trapeador",
            "foco", "mueble", "colchón", "colchon", "sábana", "sabana", "toalla",
            "ferretería", "ferreteria", "tornillo", "pintura", "mantenimiento",
            "plomero", "gasfitero", "electricista", "técnico", "tecnico",
            "lavandería", "lavanderia", "gas", "balón de gas", "agua", "luz",
            "electricidad", "cable", "internet", "teléfono", "telefono"
        ]
    },
    {
        category: "Servicios",
        keywords: [
            "recarga", "saldo", "claro", "movistar", "entel", "bitel", "directv",
            "seguro", "soat", "notaría", "notaria", "trámite", "tramite", "multa",
            "serenazgo", "impuesto", "arbitrios", "sunat", "reniec", "pago de "
        ]
    },
    {
        category: "Trabajo",
        keywords: [
            "hosting", "dominio", "publicidad", "flyer", "material", "insumo",
            "herramienta", "equipo", "software", "licencia", "inversión", "inversion",
            "local", "alquiler de", "impresión", "impresion"
        ]
    },
    {
        category: "Otros",
        keywords: [
            "regalo", "propina", "donación", "donacion", "mascota", "veterinario",
            "peluquería", "peluqueria", "barbería", "barberia", "salón", "salon",
            "manicure", "pedicure", "spa", "baño", "bano"
        ]
    },
]

/**
 * Detecta la categoría de un gasto buscando keywords en la descripción y texto completo.
 */
function detectCategory(text: string, desc: string): string {
    const haystack = (text + " " + desc).toLowerCase()
    for (const rule of CATEGORY_RULES) {
        for (const kw of rule.keywords) {
            if (haystack.includes(kw)) return rule.category
        }
    }
    return "Otros"
}

/**
 * Detecta la cuenta usada buscando en el texto nombres de cuentas del usuario
 * y luego aliases de bancos/billeteras peruanas conocidas.
 */
function detectAccount(text: string, accounts: any[]): string | null {
    const lower = text.toLowerCase()

    // 1. Match exacto con cuentas del usuario (prioridad máxima)
    for (const acc of accounts) {
        if (lower.includes(acc.name.toLowerCase())) return acc.name
    }

    // 2. Aliases de bancos/billeteras conocidos → mapea al nombre más probable de la cuenta
    const BANK_ALIASES: { aliases: string[]; hint: string }[] = [
        { aliases: ["yape"], hint: "Yape" },
        { aliases: ["plin"], hint: "Plin" },
        { aliases: ["bcp", "banco de crédito", "banco de credito"], hint: "BCP" },
        { aliases: ["bbva", "continental"], hint: "BBVA" },
        { aliases: ["interbank", "ibk"], hint: "Interbank" },
        { aliases: ["scotiabank", "scotia"], hint: "Scotiabank" },
        { aliases: ["pichincha"], hint: "Pichincha" },
        { aliases: ["mibanco", "mi banco"], hint: "Mibanco" },
        { aliases: ["bn", "banco nación", "banco nacion", "banco de la nación"], hint: "Banco Nación" },
        { aliases: ["lukita"], hint: "Lukita" },
        { aliases: ["tunki"], hint: "Tunki" },
        { aliases: ["rappi", "rappipay"], hint: "Rappi" },
        { aliases: ["mercado pago", "mercadopago"], hint: "Mercado Pago" },
        { aliases: ["paypal"], hint: "PayPal" },
        { aliases: ["efectivo", "cash", "contado", "billete", "físico", "fisico"], hint: "Efectivo" },
        { aliases: ["tarjeta", "tc", "td", "débito", "debito", "crédito", "credito", "visa", "mastercard"], hint: "Tarjeta" },
    ]

    for (const bank of BANK_ALIASES) {
        for (const alias of bank.aliases) {
            if (lower.includes(alias)) {
                // Intentar encontrar la cuenta real del usuario que coincida con este banco
                for (const acc of accounts) {
                    if (acc.name.toLowerCase().includes(alias) || alias.includes(acc.name.toLowerCase())) {
                        return acc.name
                    }
                }
                // Si no hay cuenta registrada, devolver el hint genérico
                return bank.hint
            }
        }
    }

    return null
}

/**
 * ════════════════════════════════════════════════════════════════
 * PARSER DE FALLBACK — MOTOR REGEX NIVEL MÁXIMO PARA GASTOS
 * ════════════════════════════════════════════════════════════════
 * Se activa solo cuando Gemini falla (timeout, error de API, cuota).
 * Cubre decenas de patrones coloquiales peruanos/latinos para gastos.
 * Para ingresos y deudas, deja el campo type sin resolver (Gemini primero).
 */
function parseWithRegex(text: string, accounts: any[] = []): ParsedIntent {
    const cleanText = text.trim()
    const lowerText = cleanText.toLowerCase()

    // ── Detección de cuenta y categoría ─────────────────────────────────
    const detectedAccountHint = detectAccount(lowerText, accounts)

    // ════════════════════════════════════════════════════════════════
    // FASE 1: INGRESOS — Detección PRIORITARIA de verbos y frases de
    // ingreso en español peruano coloquial. Se evalúa ANTES que los
    // patrones de gasto para evitar falsos negativos.
    // ════════════════════════════════════════════════════════════════

    // Frases inequívocas de ingreso (me yaparon, me pagaron, cobré, etc.)
    const INCOME_PATTERNS = [
        // Voz pasiva: "me X-aron"
        /\b(?:me\s+pag[oó]|me\s+pagaron)\b/i,
        /\b(?:me\s+yap[eé]|me\s+yaparon|me\s+yaparon)\b/i,
        /\b(?:me\s+plin[eé]|me\s+plinearon|me\s+pliniaron)\b/i,
        /\b(?:me\s+transfiri[oó]|me\s+transfirieron|me\s+depositaron|me\s+deposit[oó])\b/i,
        /\b(?:me\s+abonaron|me\s+abon[oó]|me\s+mandaron|me\s+envi[oó]|me\s+enviaron)\b/i,
        /\b(?:me\s+cay[oó]|me\s+cayeron|me\s+lleg[oó]|me\s+llegaron)\b/i,
        /\b(?:me\s+dieron|me\s+di[oó]|me\s+dej[oó]|me\s+dejaron)\b/i,
        /\b(?:me\s+reembolsaron|me\s+reembolsaron|me\s+devolvieron|me\s+devolvi[oó])\b/i,
        // Primera persona activa: "cobré", "recibí", "ingresé", "gané"
        /\b(?:cobr[eé]|cobr[eé]\s+mi|cobramos)\b/i,
        /\b(?:recib[ií]|recibi[oó]|recibimos)\b/i,
        /\b(?:ingres[eé]|ingresamos)\b/i,
        /\b(?:gan[eé]|ganamos|gan[eé]\s+(?:en|con|por))\b/i,
        /\b(?:vend[ií]|vendimos|vend[ií]\s+(?:mi|el|la|los|las|un|una))\b/i,
        // Sustantivos de ingreso que siempre implican type=income
        /\b(?:sueldo|salario|quincena|quincen[a-z]*|honorarios?|comisi[oó]n|gratificaci[oó]n|aguinaldo|bono\s+(?:de|del)|bonificaci[oó]n|renta\s+(?:de|del)|dividendo|reembolso|devoluci[oó]n|depósito)\b/i,
    ]

    // Detectar verbo/frase de ingreso
    const incomeMatch = INCOME_PATTERNS.find(re => re.test(lowerText))

    if (incomeMatch) {
        // Extraer monto del texto
        const amountMatch = cleanText.match(/(?:s\/|\$|€)?\s*(\d+(?:[.,]\d+)?)\s*(?:soles?|usd|\$|€|s\/)?/i)
        if (amountMatch) {
            const amount = parseFloat(amountMatch[1].replace(",", "."))
            if (!isNaN(amount) && amount > 0) {
                // Extraer descripción: todo lo que no sea el monto ni la cuenta ni moneda
                let desc = cleanText
                    .replace(/(?:s\/|\$|€)\s*\d+(?:[.,]\d+)?\s*(?:soles?|usd|\$|€|s\/)?/gi, "")
                    .replace(/\b\d+(?:[.,]\d+)?\s*(?:soles?|usd|\$|€|s\/)?\b/gi, "")
                    .replace(/\b(?:me|el|la|los|las|un|una|del|al|en|de|por|para|a|y|con)\b/gi, " ")
                    .replace(/\s+/g, " ").trim()

                // Generar descripción legible con el verbo de ingreso
                const incomeLabels: [RegExp, string][] = [
                    [/\bsueldo\b/i, "Sueldo"],
                    [/\bsalario\b/i, "Salario"],
                    [/\bquincena\b/i, "Quincena"],
                    [/\bhonorarios?\b/i, "Honorarios"],
                    [/\bcomisi[oó]n\b/i, "Comisión"],
                    [/\bgratificaci[oó]n\b/i, "Gratificación"],
                    [/\baguinaldo\b/i, "Aguinaldo"],
                    [/\bbono\b/i, "Bono"],
                    [/\bvend[ií]\b/i, "Venta"],
                    [/\bdevoluci[oó]n|devolvieron|reembolso\b/i, "Devolución"],
                    [/\bme\s+yap/i, "Yape recibido"],
                    [/\bme\s+plin/i, "Plin recibido"],
                    [/\bme\s+pag/i, "Pago recibido"],
                    [/\bme\s+transfi|me\s+deposit/i, "Transferencia recibida"],
                    [/\bcobr[eé]\b/i, "Cobro"],
                    [/\brecib[ií]\b/i, "Ingreso"],
                    [/\bingres[eé]\b/i, "Ingreso"],
                    [/\bgan[eé]\b/i, "Ganancia"],
                    [/\bme\s+cay[oó]|me\s+lleg[oó]/i, "Ingreso"],
                ]

                let finalDesc = "Ingreso"
                for (const [pattern, label] of incomeLabels) {
                    if (pattern.test(lowerText)) { finalDesc = label; break }
                }

                // Categoría por defecto para ingresos: Trabajo
                const incomeCategory = /\brenta|alquiler|arriendo\b/i.test(lowerText) ? "Otros" : "Trabajo"

                return {
                    is_multi: false,
                    type: "income",
                    amount,
                    description: finalDesc,
                    account_hint: detectedAccountHint,
                    category_hint: incomeCategory,
                    confidence: "high"
                }
            }
        }
    }

    // ════════════════════════════════════════════════════════════════
    // FASE 2: GASTOS — patrones generales (solo si no es income)
    // ════════════════════════════════════════════════════════════════

    // Verbos explícitos de gasto (para reforzar confidence)
    const EXPENSE_VERBS = [
        /\b(?:gasté|gaste|pagué|pague|compré|compre|compr[eé]|adquirí|adquiri)\b/i,
        /\b(?:me\s+cobr[oó]|me\s+descontar[oó]n|desembolsé|desembolse)\b/i,
        /\b(?:fui\s+a|fuimos\s+a|salí\s+a\s+comer|salimos\s+a)\b/i,
        /\b(?:tomé\s+taxi|tomé\s+un|agarré\s+un|pedí\s+un\s+uber)\b/i,
        /\b(?:invité|invite|invit[eé])\b/i,
        /\b(?:recargué|recargue|recargue\s+saldo)\b/i,
        /\b(?:gasté|gaste)\b/i,
    ]
    const hasExpenseVerb = EXPENSE_VERBS.some(re => re.test(lowerText))

    // ── PATRÓN 1: Monto al inicio + descripción + cuenta ───────────────
    // "35 almuerzo yape", "150.50 supermercado bcp", "S/25 taxi"
    const p1 = cleanText.match(
        /^(?:s\/|\$|€)?\s*(\d+(?:[.,]\d+)?)\s*(?:soles?|usd|\$|€|s\/)?\s+(.+)/i
    )
    if (p1) {
        const amount = parseFloat(p1[1].replace(",", "."))
        let desc = p1[2].trim()
        // Limpiar preposiciones iniciales
        desc = desc.replace(/^(?:en|de|para|por|del|a)\s+/i, "").trim()
        if (!isNaN(amount) && amount > 0) {
            return {
                is_multi: false,
                type: "expense",
                amount,
                description: desc || "Gasto",
                account_hint: detectedAccountHint,
                category_hint: detectCategory(lowerText, desc),
                confidence: "high"
            }
        }
    }

    // ── PATRÓN 2: Verbo de gasto + monto + descripción ─────────────────
    // "gasté 25 en taxi", "pagué 150 de luz", "compré zapatillas por 200"
    const p2 = cleanText.match(
        /(?:gasté|gaste|pagué|pague|compré|compre|invité|invite|recargué|recargue)\s+(?:s\/|\$|€)?(\d+(?:[.,]\d+)?)\s*(?:soles?|usd|\$|€|s\/)?\s*(?:en|de|por|para|a)?\s*(.*)/i
    )
    if (p2) {
        const amount = parseFloat(p2[1].replace(",", "."))
        let desc = p2[2].trim() || "Gasto"
        desc = desc.replace(/^(?:en|de|para|por)\s+/i, "").trim()
        if (!isNaN(amount) && amount > 0) {
            return {
                is_multi: false,
                type: "expense",
                amount,
                description: desc || "Gasto",
                account_hint: detectedAccountHint,
                category_hint: detectCategory(lowerText, desc),
                confidence: "high"
            }
        }
    }

    // ── PATRÓN 3: Descripción + monto al final ──────────────────────────
    // "almuerzo 35", "taxi 18.50 bcp", "supermercado 350"
    const p3 = cleanText.match(
        /^(.+?)\s+(?:s\/|\$|€)?(\d+(?:[.,]\d+)?)\s*(?:soles?|usd|\$|€|s\/)?\s*$/i
    )
    if (p3) {
        const desc = p3[1].trim()
        const amount = parseFloat(p3[2].replace(",", "."))
        if (!isNaN(amount) && amount > 0 && desc.length > 0) {
            return {
                is_multi: false,
                type: "expense",
                amount,
                description: desc,
                account_hint: detectedAccountHint,
                category_hint: detectCategory(lowerText, desc),
                confidence: "medium"
            }
        }
    }

    // ── PATRÓN 4: Monto entre texto ─────────────────────────────────────
    // "cena con Jorge 45 yape", "le compré algo de 30"
    const p4 = cleanText.match(
        /^(.+?)\s+(?:s\/|\$|€)?(\d+(?:[.,]\d+)?)\s*(?:soles?|usd|\$|€)?\s+(.+)?$/i
    )
    if (p4) {
        const before = p4[1].trim()
        const amount = parseFloat(p4[2].replace(",", "."))
        const after = (p4[3] || "").trim()
        if (!isNaN(amount) && amount > 0) {
            const desc = before || after || "Gasto"
            return {
                is_multi: false,
                type: "expense",
                amount,
                description: desc,
                account_hint: detectedAccountHint,
                category_hint: detectCategory(lowerText, desc),
                confidence: "medium"
            }
        }
    }

    // ── Sin match: fallback mínimo ──────────────────────────────────────
    return { is_multi: false, type: "expense", confidence: "low" }
}

// ═══════════════════════════════════════════════════════════════════════
// MENSAJE DE EDUCACIÓN Y GUÍA PARA EL USUARIO (3 PASOS)
// ═══════════════════════════════════════════════════════════════════════
async function sendEducationHelpMessage(to: string, user: any, userAccounts: any[]) {
    const firstName = user.full_name?.split(" ")[0] || "amigo"
    const accountListStr = formatAccountList(userAccounts)

    const helpMsg = `🎉 *¡Hola ${firstName}! Te doy la bienvenida a tu Asistente de ControlaT.*

📱 *Registrar es súper fácil en 3 pasos:*

1️⃣ *Escribe el tipo de movimiento:*
• *gasto* 💸  o  *ingreso* 💰

2️⃣ *Ingresa el monto y detalle:*
• Ej: *45 cena*  o  *15 taxi, 3 pan*
• Ej: *1500 quincena*  o  *50 propina*

3️⃣ *Selecciona tu cuenta con su número:*
${accountListStr}

✍️ *¡Solo respondes con el número de la lista (ej: 1, 2, 3...) y listo!*

⚡ *Atajo rápido:* También puedes escribir directo: *gasto 45 cena* o *ingreso 1200 sueldo*.

📊 *Consultas en tiempo real:*
• *¿Cuánto gasté hoy?*
• *Resumen del mes*
• *Mi balance* o *Saldo*
• *Presupuestos*

❌ *Para cancelar en cualquier momento:* escribe *cancelar*.

¡Haz la prueba ahora! Escribe *gasto* o *ingreso* 👇`

    await sendWhatsAppMessage(to, helpMsg)
}

// ═══════════════════════════════════════════════════════════════════════
// PROCESAMIENTO GUIADO DE DETALLES Y PREGUNTA DE CUENTA (PASO 2 -> PASO 3)
// ═══════════════════════════════════════════════════════════════════════
async function processMovementDetails(
    forcedType: "expense" | "income",
    detailsText: string,
    user: any,
    userAccounts: any[],
    fromPhone: string
) {
    const parsed = await parseMessageWithGemini(detailsText, user, userAccounts)

    // Asegurar que el tipo sea el forzado
    if (!parsed.is_multi) {
        parsed.type = forcedType
    }

    const hasValidAmount = parsed.amount && parsed.amount > 0
    const hasMultiItems = parsed.is_multi && parsed.items?.length > 0

    if (!hasValidAmount && !hasMultiItems) {
        const exMsg = forcedType === "expense" ? "45 cena  o  15 taxi, 3 pan" : "1500 quincena  o  50 propina"
        await sendWhatsAppMessage(fromPhone, 
            `🤔 No pude detectar el monto.\n\nPor favor escribe el monto y descripción:\n✍️ *Ejemplo:* ${exMsg}\n\n_(O escribe *cancelar* para salir)_`
        )
        await updateUserSession(user.id, {
            step: forcedType === "expense" ? "AWAITING_EXPENSE_DETAILS" : "AWAITING_INCOME_DETAILS",
            type: forcedType,
            created_at: new Date().toISOString()
        })
        return
    }

    // Si el usuario tiene 1 sola cuenta registrada (o ninguna), registramos de inmediato
    if (userAccounts.length <= 1) {
        const singleAccount = await resolveAccount(user.id, null, userAccounts)
        await clearUserSession(user.id)
        await executeDirectTransaction(parsed, forcedType, singleAccount, user, fromPhone)
        return
    }

    // Si tiene 2 o más cuentas: Pasamos al PASO 3 (Lista numerada de cuentas)
    const newSession = {
        step: "AWAITING_ACCOUNT",
        type: forcedType,
        parsed_data: parsed,
        accounts: userAccounts,
        created_at: new Date().toISOString()
    }
    await updateUserSession(user.id, newSession)

    const questionTitle = forcedType === "expense"
        ? "¿Con qué cuenta o tarjeta pagaste? 👇"
        : "¿A qué cuenta ingresó el dinero? 👇"

    await sendWhatsAppMessage(fromPhone, 
        `${questionTitle}\n\n${formatAccountList(userAccounts)}\n\n✍️ *Escribe el número de la lista (ej: 1, 2, 3...)*`
    )
}


// ═══════════════════════════════════════════════════════════════════════
// EJECUCIÓN DIRECTA (CUANDO HAY 1 SOLA CUENTA)
// ═══════════════════════════════════════════════════════════════════════
async function executeDirectTransaction(parsed: ParsedIntent, forcedType: string, account: any, user: any, phone: string) {
    if (parsed.is_multi && parsed.items?.length > 0) {
        // Asignar el tipo forzado a todos los items si no lo tienen
        const items = parsed.items.map(it => ({ ...it, type: it.type || forcedType, account_hint: account.name }))
        await handleMultiItemIntent(items, user, [account], phone, "")
    } else {
        parsed.type = (forcedType as any) || parsed.type || "expense"
        parsed.account_hint = account.name
        await handleIntent(parsed, user, [account], phone, "")
    }
}

// ═══════════════════════════════════════════════════════════════════════
// EJECUCIÓN TRAS PASO 3 (SELECCIÓN NUMERADA DE CUENTA)
// ═══════════════════════════════════════════════════════════════════════
async function executeSessionTransaction(session: any, selectedAccount: any, user: any, phone: string) {
    const currency = user.currency || "PEN"
    const sym = currency === "USD" ? "$" : currency === "EUR" ? "€" : "S/"
    const targetType = session.type || "expense"
    const parsed = session.parsed_data || {}
    const targetDate = new Date().toISOString().split("T")[0]

    // ── A. Manejo de múltiples ítems ──
    if (parsed.is_multi && parsed.items?.length > 0) {
        const inserts = []
        let totalSum = 0
        const summaryLines = []
        const rejectedLines = []
        let currentAvail = getAccountAvailable(selectedAccount)

        for (const item of parsed.items) {
            if (!item.amount || item.amount <= 0) continue
            const isDeduction = targetType === "expense" || targetType === "debt_owed"

            if (isDeduction && Number(item.amount) > currentAvail) {
                const accSym = selectedAccount.currency === "USD" ? "$" : selectedAccount.currency === "EUR" ? "€" : "S/"
                rejectedLines.push(`• ⚠️ *${item.description || "Gasto"}* (${accSym} ${Number(item.amount).toFixed(2)}): Saldo insuf. en ${selectedAccount.name} (Disp: ${accSym} ${currentAvail.toFixed(2)})`)
                continue
            }

            if (isDeduction) {
                currentAvail -= Number(item.amount)
            }

            const categoryHint = item.category_hint || (targetType === "income" ? "Trabajo" : "Otros")
            const categoryId = await findOrCreateCategory(user.id, categoryHint)

            inserts.push({
                user_id: user.id,
                account_id: selectedAccount.id,
                type: targetType,
                amount: item.amount,
                description: item.description || (targetType === "income" ? "Ingreso WhatsApp" : "Gasto WhatsApp"),
                category_id: categoryId,
                date: targetDate,
                world: "personal",
                origin: "whatsapp"
            })
            totalSum += Number(item.amount)
            summaryLines.push(`• *${sym} ${Number(item.amount).toFixed(2)}* — ${item.description} _[${categoryHint}]_`)
        }

        if (inserts.length === 0) {
            if (rejectedLines.length > 0) {
                await sendWhatsAppMessage(phone, `❌ *No se guardó el movimiento por falta de saldo:*\n\n${rejectedLines.join("\n")}\n\nSelecciona otra cuenta o recarga fondos en la app.`)
            } else {
                await sendWhatsAppMessage(phone, "❌ No se pudo procesar la solicitud.")
            }
            return
        }

        const { error } = await supabase.from("transactions").insert(inserts)
        if (error) {
            console.error("Error insertando transacciones:", error)
            await sendWhatsAppMessage(phone, "❌ Error al guardar en la base de datos.")
            return
        }

        const headerTitle = targetType === "income" ? "✅ *Ingresos registrados con éxito* 🎉" : "✅ *Gastos registrados con éxito*"
        let responseMsg = `${headerTitle}\n\n${summaryLines.join("\n")}\n\n💳 *Cuenta:* ${selectedAccount.name}\n📊 *Total registrado:* *${sym} ${totalSum.toFixed(2)}*\n📅 *Fecha:* Hoy`
        if (rejectedLines.length > 0) {
            responseMsg += `\n\n⚠️ *Omitidos por falta de saldo:*\n${rejectedLines.join("\n")}`
        }

        await sendWhatsAppMessage(phone, responseMsg)
        return
    }

    // ── B. Manejo de ítem único ──
    const amount = parsed.amount || 0
    const description = parsed.description || (targetType === "income" ? "Ingreso" : "Gasto")
    const categoryHint = parsed.category_hint || (targetType === "income" ? "Ingresos" : "Otros")

    if (amount <= 0) {
        await sendWhatsAppMessage(phone, "❌ Monto inválido. Escribe *gasto* o *ingreso* para iniciar de nuevo.")
        return
    }

    // Validar saldo para gastos
    if (targetType === "expense") {
        const available = getAccountAvailable(selectedAccount)
        if (Number(amount) > available) {
            const isCredit = selectedAccount.type === "credit"
            const typeLabel = isCredit ? "Línea de crédito disponible" : "Saldo disponible"
            const accSym = selectedAccount.currency === "USD" ? "$" : selectedAccount.currency === "EUR" ? "€" : "S/"
            await sendWhatsAppMessage(phone, 
                `⚠️ *Saldo insuficiente en "${selectedAccount.name}"*\n\n` +
                `• ${typeLabel}: *${accSym} ${available.toFixed(2)}*\n` +
                `• Monto intentado: *${accSym} ${Number(amount).toFixed(2)}*\n\n` +
                `❌ *No se guardó el gasto* para evitar saldo negativo. Por favor recarga fondos o selecciona otra tarjeta.`
            )
            return
        }
    }

    const categoryId = await findOrCreateCategory(user.id, categoryHint)
    const { error } = await supabase.from("transactions").insert({
        user_id: user.id,
        account_id: selectedAccount.id,
        type: targetType,
        amount: amount,
        description: description,
        category_id: categoryId,
        date: targetDate,
        world: "personal",
        origin: "whatsapp"
    })

    if (error) {
        console.error("Error insertando transacción:", error)
        await sendWhatsAppMessage(phone, "❌ Error al guardar en ControlaT. Intenta nuevamente.")
        return
    }

    syncGoogleSheetIfConnected(user.id)

    if (targetType === "income") {
        await sendWhatsAppMessage(phone, 
            `✅ *¡Ingreso registrado con éxito!* 🎉\n\n` +
            `💰 *${sym} ${Number(amount).toFixed(2)}*\n` +
            `📝 ${description}\n` +
            `💳 ${selectedAccount.name}\n` +
            `🏷️ ${categoryHint}\n` +
            `📅 Hoy`
        )
    } else {
        await sendWhatsAppMessage(phone, 
            `✅ *¡Gasto registrado con éxito!*\n\n` +
            `💸 *${sym} ${Number(amount).toFixed(2)}*\n` +
            `📝 ${description}\n` +
            `💳 ${selectedAccount.name}\n` +
            `🏷️ ${categoryHint}\n` +
            `📅 Hoy`
        )
    }
}

// ═══════════════════════════════════════════════════════════════════════
// CONSOLIDACIÓN DE RESPUESTAS (MEJOR PRÁCTICA 3)
// ═══════════════════════════════════════════════════════════════════════
async function handleMultiItemIntent(items: TransactionItem[], user: any, userAccounts: any[], phone: string, originalText: string) {
    const currency = user.currency || "PEN"
    const sym = currency === "USD" ? "$" : currency === "EUR" ? "€" : "S/"

    const inserts = []
    let totalSum = 0
    const summaryLines = []
    const rejectedLines = []
    const simulatedBalances = new Map<string, number>()

    for (const item of items) {
        if (!item.amount || item.amount <= 0) continue
        const account = await resolveAccount(user.id, item.account_hint, userAccounts)
        const isDeduction = item.type === "expense" || item.type === "debt_owed" || !item.type

        if (isDeduction) {
            const currentAvail = simulatedBalances.has(account.id)
                ? simulatedBalances.get(account.id)!
                : getAccountAvailable(account)

            if (Number(item.amount) > currentAvail) {
                const accSym = account.currency === "USD" ? "$" : account.currency === "EUR" ? "€" : "S/"
                rejectedLines.push(`• ⚠️ *${item.description || "Gasto"}* (${accSym} ${Number(item.amount).toFixed(2)}): Saldo insuf. en ${account.name} (Disp: ${accSym} ${currentAvail.toFixed(2)})`)
                continue
            }
            simulatedBalances.set(account.id, currentAvail - Number(item.amount))
        }

        const categoryId = await findOrCreateCategory(user.id, item.category_hint || "Otros")
        const targetDate = (item.date && /^\d{4}-\d{2}-\d{2}$/.test(item.date))
            ? item.date
            : new Date().toISOString().split("T")[0]

        inserts.push({
            user_id: user.id,
            account_id: account.id,
            type: item.type || "expense",
            amount: item.amount,
            description: item.description || "Gasto WhatsApp",
            category_id: categoryId,
            date: targetDate,
            world: "personal",
            origin: "whatsapp"
        })
        totalSum += Number(item.amount)
        const displayDate = targetDate === new Date().toISOString().split("T")[0] ? "Hoy" : targetDate
        summaryLines.push(`• *${sym} ${Number(item.amount).toFixed(2)}* — ${item.description} _[${account.name}]_ _(${displayDate})_`)
    }

    if (inserts.length === 0) {
        if (rejectedLines.length > 0) {
            await sendWhatsAppMessage(phone, `❌ *No se registraron los movimientos por falta de saldo:*\n\n${rejectedLines.join("\n")}\n\nPor favor recarga fondos o selecciona otra cuenta.`)
        } else {
            await sendWhatsAppMessage(phone, "❌ No pude extraer montos válidos de tu mensaje. Intenta con: *35 almuerzo, 15 taxi*")
        }
        return
    }

    const { error } = await supabase.from("transactions").insert(inserts)

    if (error) {
        console.error("Error insertando lote:", error)
        await sendWhatsAppMessage(phone, "❌ Error al guardar las transacciones. Intenta de nuevo.")
        return
    }

    let responseMsg = `✅ *${inserts.length} registros guardados en lote*\n\n${summaryLines.join("\n")}\n\n📊 *Total registrado:* *${sym} ${totalSum.toFixed(2)}*`
    if (rejectedLines.length > 0) {
        responseMsg += `\n\n⚠️ *Omitidos por falta de saldo:*\n${rejectedLines.join("\n")}`
    }

    await sendWhatsAppMessage(phone, responseMsg)
    triggerSheetsSync(user.id)
}

// ═══════════════════════════════════════════════════════════════════════
// MANEJADOR DE INTENCIÓN ÚNICA
// ═══════════════════════════════════════════════════════════════════════
async function handleIntent(intent: ParsedIntent, user: any, userAccounts: any[], phone: string, originalText: string) {
    const currency = user.currency || "PEN"
    const sym = currency === "USD" ? "$" : currency === "EUR" ? "€" : "S/"
    const firstName = user.full_name?.split(" ")[0] || "amigo"
    const account = await resolveAccount(user.id, intent.account_hint, userAccounts)

    const targetDate = (intent.date && /^\d{4}-\d{2}-\d{2}$/.test(intent.date))
        ? intent.date
        : new Date().toISOString().split("T")[0]
    const displayDate = targetDate === new Date().toISOString().split("T")[0] ? "Hoy" : targetDate

    switch (intent.type) {
        case "expense": {
            if (!intent.amount || intent.amount <= 0) {
                await sendWhatsAppMessage(phone, `No pude detectar el monto 🤔\n\nIntenta con:\n• *35 almuerzo*\n• *Gasté 45.50 en taxi bcp*`)
                return
            }

            // Validar saldo disponible antes de insertar
            const available = getAccountAvailable(account)
            if (Number(intent.amount) > available) {
                const isCredit = account.type === "credit"
                const typeLabel = isCredit ? "Línea de crédito disponible" : "Saldo disponible"
                const accSym = account.currency === "USD" ? "$" : account.currency === "EUR" ? "€" : "S/"
                await sendWhatsAppMessage(phone, 
                    `⚠️ *Saldo insuficiente en "${account.name}"*\n\n` +
                    `• ${typeLabel}: *${accSym} ${available.toFixed(2)}*\n` +
                    `• Monto intentado: *${accSym} ${Number(intent.amount).toFixed(2)}*\n\n` +
                    `❌ *No se guardó el gasto* para proteger tus finanzas y evitar saldos negativos. Selecciona otra cuenta o recarga fondos en la app.`
                )
                return
            }

            const categoryId = await findOrCreateCategory(user.id, intent.category_hint || "Otros")
            const { error } = await supabase.from("transactions").insert({
                user_id: user.id,
                account_id: account.id,
                type: "expense",
                amount: intent.amount,
                description: intent.description || originalText.slice(0, 100),
                category_id: categoryId,
                date: targetDate,
                world: "personal",
                origin: "whatsapp"
            })
            if (error) {
                console.error("Error insertando gasto:", error)
                await sendWhatsAppMessage(phone, "❌ Error al guardar el gasto.")
                return
            }
            await sendWhatsAppMessage(phone, `✅ *Gasto registrado*\n\n💸 *${sym} ${intent.amount.toFixed(2)}*\n📝 ${intent.description || originalText}\n💳 ${account.name}\n🏷️ ${intent.category_hint || "Otros"}\n📅 ${displayDate}`)
            triggerSheetsSync(user.id)
            break
        }
        case "income": {
            if (!intent.amount || intent.amount <= 0) {
                await sendWhatsAppMessage(phone, `No pude detectar el monto 🤔\n\nIntenta con:\n• *Me pagaron 500 en bcp*`)
                return
            }
            const categoryId = await findOrCreateCategory(user.id, "Ingresos")
            const { error } = await supabase.from("transactions").insert({
                user_id: user.id,
                account_id: account.id,
                type: "income",
                amount: intent.amount,
                description: intent.description || originalText.slice(0, 100),
                category_id: categoryId,
                date: targetDate,
                world: "personal",
                origin: "whatsapp"
            })
            if (error) {
                console.error("Error insertando ingreso:", error)
                await sendWhatsAppMessage(phone, "❌ Error al guardar el ingreso.")
                return
            }
            await sendWhatsAppMessage(phone, `✅ *Ingreso registrado* 🎉\n\n💰 *${sym} ${intent.amount.toFixed(2)}*\n📝 ${intent.description || originalText}\n💳 ${account.name}\n📅 ${displayDate}`)
            triggerSheetsSync(user.id)
            break
        }
        case "debt_owed": {
            if (!intent.amount || intent.amount <= 0) return

            // Validar saldo disponible antes de insertar préstamo saliente
            const available = getAccountAvailable(account)
            if (Number(intent.amount) > available) {
                const isCredit = account.type === "credit"
                const typeLabel = isCredit ? "Línea de crédito disponible" : "Saldo disponible"
                const accSym = account.currency === "USD" ? "$" : account.currency === "EUR" ? "€" : "S/"
                await sendWhatsAppMessage(phone, 
                    `⚠️ *Saldo insuficiente en "${account.name}"*\n\n` +
                    `• ${typeLabel}: *${accSym} ${available.toFixed(2)}*\n` +
                    `• Monto a prestar: *${accSym} ${Number(intent.amount).toFixed(2)}*\n\n` +
                    `❌ *No se guardó el préstamo* porque no dispones de fondos suficientes en esa cuenta.`
                )
                return
            }

            const { error } = await supabase.from("transactions").insert({
                user_id: user.id,
                account_id: account.id,
                type: "expense",
                amount: intent.amount,
                description: intent.description || originalText.slice(0, 100),
                date: targetDate,
                world: "personal",
                origin: "whatsapp"
            })
            if (error) return
            await sendWhatsAppMessage(phone, `✅ *Préstamo registrado*\n\n🤝 *${sym} ${intent.amount.toFixed(2)}*\n📝 ${intent.description || originalText}\n💳 ${account.name}\n📅 ${displayDate}`)
            triggerSheetsSync(user.id)
            break
        }
        case "query": {
            await handleQuery(intent.query_type || "summary", user, phone, sym, originalText)
            break
        }
        default: {
            await sendWhatsAppMessage(phone, `Hola ${firstName} 👋 Soy tu Asistente de ControlaT.\n\nPuedo ayudarte con:\n\n💸 *Gastos:* _"35 almuerzo"_\n💰 *Ingresos:* _"Me pagaron 800"_\n📊 *Resumen:* _"¿Cuánto gasté hoy?"_\n\n✍️ *Escribe "ayuda" o "?" en cualquier momento para ver la guía completa.*`)
        }
    }
}

async function handleQuery(queryType: string, user: any, phone: string, sym: string, messageText?: string, userAccounts?: any[]) {
    try {
        const today = new Date().toISOString().split("T")[0]
        const firstOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0]
        const accounts = (userAccounts && userAccounts.length > 0) ? userAccounts : await getUserAccounts(user.id)

        // ── 1. CONSULTA: BALANCE / SALDOS DE CUENTAS ──
        if (queryType === "balance") {
            if (!accounts || accounts.length === 0) {
                await sendWhatsAppMessage(phone, "📊 No tienes cuentas registradas en ControlaT. Puedes crearlas en la app.")
                return
            }

            const sortedAccounts = [...accounts].sort((a, b) => (b.is_default ? 1 : 0) - (a.is_default ? 1 : 0))
            const lines = sortedAccounts.map((acc: any) => {
                const isCredit = acc.type === "credit"
                const avail = getAccountAvailable(acc)
                const accSym = acc.currency === "USD" ? "$" : acc.currency === "EUR" ? "€" : sym
                const star = acc.is_default ? " ⭐" : ""
                const typeTag = isCredit ? "💳 _(Línea disp.)_" : "💰 _(Saldo)_"
                return `• *${acc.name}*${star}: ${typeTag} *${accSym} ${avail.toFixed(2)}*`
            })

            const response = `📊 *Tu Balance y Cuentas*\n\n${lines.join("\n")}`
            await sendWhatsAppMessage(phone, response)
            return
        }

        // ── 2. CONSULTA: GASTOS DE HOY ──
        if (queryType === "today") {
            const { data: todayExpenses, error: tError } = await supabase
                .from("transactions")
                .select("amount, description, account:accounts(name)")
                .eq("user_id", user.id)
                .eq("type", "expense")
                .eq("date", today)
                .order("created_at", { ascending: false })

            if (tError) {
                console.error("Error consultando hoy:", tError)
                await sendWhatsAppMessage(phone, "❌ Error al consultar tus gastos de hoy.")
                return
            }

            if (!todayExpenses || todayExpenses.length === 0) {
                await sendWhatsAppMessage(phone, `🎉 *¡Hoy no has registrado gastos aún!*\n\nEscribe *gasto* cuando quieras registrar uno.`)
                return
            }

            const totalToday = todayExpenses.reduce((sum, t) => sum + Number(t.amount), 0)
            const lines = todayExpenses.map(t => {
                const accName = t.account?.name ? ` _[${t.account.name}]_` : ""
                return `• *${sym} ${Number(t.amount).toFixed(2)}* — ${t.description}${accName}`
            })

            const response = `💸 *Gastos de Hoy (${today})*\n\n${lines.join("\n")}\n\n📊 *Total gastado hoy:* *${sym} ${totalToday.toFixed(2)}*`
            await sendWhatsAppMessage(phone, response)
            return
        }

        // ── 3. CONSULTA: PRESUPUESTOS ──
        if (queryType === "budget" || (messageText && (messageText.toLowerCase().includes("presupuesto") || messageText.toLowerCase().includes("límite") || messageText.toLowerCase().includes("limite")))) {
            const { data: budgets, error: bError } = await supabase
                .from("budgets")
                .select("amount, category:categories(id, name)")
                .eq("user_id", user.id)
                .eq("month", firstOfMonth)
            
            if (bError) {
                console.error("Error obteniendo presupuestos:", bError)
                await sendWhatsAppMessage(phone, "❌ Ocurrió un error al consultar tus presupuestos.")
                return
            }

            if (!budgets || budgets.length === 0) {
                await sendWhatsAppMessage(phone, "📊 No tienes presupuestos configurados para este mes en ControlaT. Puedes crearlos en la app.")
                return
            }

            // Obtener gastos reales del mes
            const { data: expenses } = await supabase
                .from("transactions")
                .select("amount, category_id")
                .eq("user_id", user.id)
                .eq("type", "expense")
                .gte("date", firstOfMonth)
                .lte("date", today)

            const spentMap = new Map<string, number>()
            if (expenses) {
                expenses.forEach(e => {
                    if (e.category_id) {
                        spentMap.set(e.category_id, (spentMap.get(e.category_id) || 0) + Number(e.amount))
                    }
                })
            }

            const lowerMsg = messageText?.toLowerCase() || ""
            let filteredBudgets = budgets
            let specificCategorySearch = false

            // Buscamos coincidencia con categoría específica en el mensaje del usuario
            const matchedCategory = budgets.find(b => b.category && lowerMsg.includes(b.category.name.toLowerCase()))
            if (matchedCategory) {
                filteredBudgets = [matchedCategory]
                specificCategorySearch = true
            }

            const monthName = new Date().toLocaleString("es-PE", { month: "long" })
            const title = specificCategorySearch 
                ? `📊 *Presupuesto de ${filteredBudgets[0].category?.name} — ${monthName}*\n\n`
                : `📊 *Tus Presupuestos de ${monthName}*\n\n`

            const lines = filteredBudgets.map(b => {
                const catName = b.category?.name || "Otros"
                const limitVal = Number(b.amount)
                const spentVal = spentMap.get(b.category?.id || "") || 0
                const remainingVal = limitVal - spentVal
                
                const percent = limitVal > 0 ? (spentVal / limitVal) * 100 : 0
                let statusIcon = "🟢"
                if (percent >= 100) statusIcon = "🔴 Excedido!"
                else if (percent >= 80) statusIcon = "🟡 Al límite!"

                return `*${catName}*:\n• Límite: *${sym} ${limitVal.toFixed(2)}*\n• Gastado: *${sym} ${spentVal.toFixed(2)}*\n• Resta: *${sym} ${remainingVal.toFixed(2)}* ${statusIcon}\n`
            })

            await sendWhatsAppMessage(phone, title + lines.join("\n"))
            return
        }

        // ── 4. CONSULTA: RESUMEN DEL MES / DEFAULT ──
        const { data: monthTransactions } = await supabase
            .from("transactions")
            .select("type, amount, description, date, category:categories(name)")
            .eq("user_id", user.id)
            .gte("date", firstOfMonth)
            .lte("date", today)
            .order("date", { ascending: false })

        if (!monthTransactions || monthTransactions.length === 0) {
            await sendWhatsAppMessage(phone, `📊 No tienes registros este mes aún. Escribe *gasto* o *ingreso* para empezar.`)
            return
        }

        const totalExpenses = monthTransactions.filter(t => t.type === "expense").reduce((sum, t) => sum + Number(t.amount), 0)
        const totalIncome = monthTransactions.filter(t => t.type === "income").reduce((sum, t) => sum + Number(t.amount), 0)
        const balance = totalIncome - totalExpenses

        const monthName = new Date().toLocaleString("es-PE", { month: "long" })
        await sendWhatsAppMessage(phone, 
            `📊 *Resumen de ${monthName}*\n\n` +
            `💸 Gastos del mes: *${sym} ${totalExpenses.toFixed(2)}*\n` +
            `💰 Ingresos del mes: *${sym} ${totalIncome.toFixed(2)}*\n` +
            `${balance >= 0 ? "🟢" : "🔴"} Balance neto: *${sym} ${balance.toFixed(2)}*`
        )
    } catch (e) {
        console.error("Error en consulta:", e)
    }
}

async function sendWhatsAppMessage(to: string, body: string): Promise<void> {
    try {
        const response = await fetch(WHATSAPP_API_URL, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${WHATSAPP_TOKEN}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                messaging_product: "whatsapp",
                recipient_type: "individual",
                to,
                type: "text",
                text: { body }
            })
        })
        if (!response.ok) console.error("Error envío WhatsApp:", await response.text())
    } catch (e) {
        console.error("Error en sendWhatsAppMessage:", e)
    }
}

async function findOrCreateCategory(userId: string, categoryHint: string): Promise<string | null> {
    try {
        const { data: categories } = await supabase.from("categories").select("id, name").eq("user_id", userId)
        if (categories) {
            const match = categories.find(c => c.name.toLowerCase().includes(categoryHint.toLowerCase().split(" ")[0]))
            if (match) return match.id
            if (categories.length > 0) return categories[0].id
        }
        return null
    } catch (e) {
        return null
    }
}

async function syncGoogleSheetIfConnected(userId: string) {
    try {
        const { data: conn } = await supabase
            .from("user_google_sheets_connections")
            .select("spreadsheet_id")
            .eq("user_id", userId)
            .maybeSingle()
        if (conn && conn.spreadsheet_id) {
            fetch(`${SUPABASE_URL}/functions/v1/google-sheets-oauth?action=sync-now&user_id=${userId}`, {
                method: "POST",
                headers: { Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` }
            }).catch(e => console.warn("[whatsapp] Error disparando sync de Google Sheets:", e))
        }
    } catch (_) {}
}
