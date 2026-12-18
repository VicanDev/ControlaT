// @ts-nocheck — Deno Edge Function: not checked by the Node/Vite TS server
// ═══════════════════════════════════════════════════════════════════════
// ControlaT — Supabase Edge Function: gemini
// ═══════════════════════════════════════════════════════════════════════
// Proxy seguro para Gemini AI. La API key nunca llega al browser.
// POST https://<project>.supabase.co/functions/v1/gemini
// Body: { transactions: Transaction[], accountType?: string, currencyCode?: string }
// ═══════════════════════════════════════════════════════════════════════

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent"

// ─────────────────────────────────────────────────────────────────────
// Orígenes permitidos (CORS restringido — no más wildcard "*")
// ─────────────────────────────────────────────────────────────────────
const ALLOWED_ORIGINS = [
    "https://controla-t.vercel.app",
    "https://contro.lat",
    "https://www.contro.lat",
    "https://app.contro.lat",
    // Dev local — QUITAR EN PRODUCCIÓN si se desea mayor restricción
    "http://localhost:5173",
    "http://localhost:4173",
]

function getCorsHeaders(requestOrigin: string | null): Record<string, string> {
    const origin = requestOrigin && ALLOWED_ORIGINS.includes(requestOrigin)
        ? requestOrigin
        : ALLOWED_ORIGINS[0] // Fallback al dominio principal
    return {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
        "Access-Control-Allow-Credentials": "true",
        "Content-Type": "application/json",
        "Vary": "Origin",
    }
}

// ─────────────────────────────────────────────────────────────────────
// Whitelist de valores permitidos para prevenir prompt injection
// ─────────────────────────────────────────────────────────────────────
const VALID_ACCOUNT_TYPES = new Set(["personal", "joint", "family", "business"])
const VALID_CURRENCY_CODES = new Set(["PEN", "USD", "EUR", "MXN", "COP", "ARS", "BRL", "CLP", "BOB", "UYU"])

// ─────────────────────────────────────────────────────────────────────
// Build the AI prompt from transaction data
// ─────────────────────────────────────────────────────────────────────
function buildPrompt(transactions: any[], currencyCode = "PEN", accountType = "personal"): string {
    const sym: Record<string, string> = { PEN: "S/.", USD: "$", EUR: "€", MXN: "$", COP: "$", ARS: "$" }
    const symbol = sym[currencyCode] ?? currencyCode

    const recentTransactions = transactions.slice(0, 30)

    const income = recentTransactions
        .filter((t: any) => t.type === "income")
        .reduce((sum: number, t: any) => sum + Number(t.amount), 0)

    const expense = recentTransactions
        .filter((t: any) => t.type === "expense")
        .reduce((sum: number, t: any) => sum + Number(t.amount), 0)

    const categoryTotals: Record<string, number> = {}
    recentTransactions
        .filter((t: any) => t.type === "expense")
        .forEach((t: any) => {
            const cat = t.category?.name ?? t.category ?? "Otros"
            categoryTotals[cat] = (categoryTotals[cat] ?? 0) + Number(t.amount)
        })

    const topCategories = Object.entries(categoryTotals)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5)
        .map(([cat, amount]) => `${cat}: ${symbol} ${amount.toFixed(2)}`)
        .join(", ")

    const recentList = recentTransactions
        .slice(0, 10)
        .map((t: any) => {
            const icon = t.type === "income" ? "💰" : "💸"
            const cat = t.category?.name ?? t.category ?? "Sin categoría"
            return `- ${icon} ${t.description}: ${symbol} ${Number(t.amount).toFixed(2)} (${cat})`
        })
        .join("\n")

    return `Actúa como un asesor financiero personal experto en finanzas de América Latina.
Tipo de cuenta: ${accountType}.

Analiza estos datos financieros del usuario de las últimas ${recentTransactions.length} transacciones:

📊 Resumen:
- Ingresos totales: ${symbol} ${income.toFixed(2)}
- Gastos totales: ${symbol} ${expense.toFixed(2)}
- Balance: ${symbol} ${(income - expense).toFixed(2)}
- Top categorías de gasto: ${topCategories || "Sin datos"}

📝 Transacciones recientes (últimas 10):
${recentList || "Sin transacciones recientes"}

Genera UN insight personalizado en español que incluya:
1. 📊 El patrón o tendencia MÁS IMPORTANTE detectado
2. 💡 UNA recomendación específica y accionable
3. 🎯 Predicción o consejo para el próximo mes

Requisitos:
- Máximo 120 palabras
- Tono amigable pero profesional
- Enfócate en LO MÁS RELEVANTE
- Usa emojis moderadamente
- Sé específico con números usando el símbolo de moneda ${symbol}
- Habla en segunda persona ("Tú gastaste...")

No incluyas saludos ni despedidas, ve directo al punto.`
}

// ─────────────────────────────────────────────────────────────────────
// Entry point
// ─────────────────────────────────────────────────────────────────────
serve(async (req: Request) => {
    const requestOrigin = req.headers.get("Origin")
    const corsHeaders = getCorsHeaders(requestOrigin)

    // Handle CORS preflight
    if (req.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: corsHeaders })
    }

    // Only allow POST
    if (req.method !== "POST") {
        return new Response(
            JSON.stringify({ success: false, error: "Method not allowed" }),
            { status: 405, headers: corsHeaders }
        )
    }

    try {
        // ── FIX CRÍTICO-2: Verificar JWT del usuario autenticado ──────────────
        const authHeader = req.headers.get("Authorization")
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            console.warn("[Gemini] Request sin Authorization header")
            return new Response(
                JSON.stringify({ success: false, error: "Unauthorized: se requiere sesión activa" }),
                { status: 401, headers: corsHeaders }
            )
        }

        // Validar el token contra Supabase Auth
        const supabaseUrl = Deno.env.get("SUPABASE_URL")
        const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")

        if (!supabaseUrl || !supabaseServiceKey) {
            console.error("[Gemini] Variables de entorno de Supabase no configuradas")
            return new Response(
                JSON.stringify({ success: false, error: "Server configuration error" }),
                { status: 500, headers: corsHeaders }
            )
        }

        const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)
        const token = authHeader.replace("Bearer ", "").trim()
        const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token)

        if (authError || !user) {
            console.warn("[Gemini] Token inválido o expirado:", authError?.message)
            return new Response(
                JSON.stringify({ success: false, error: "Unauthorized: token inválido o expirado" }),
                { status: 401, headers: corsHeaders }
            )
        }
        // ─────────────────────────────────────────────────────────────────────

        // Get API key from secure environment (never exposed to browser)
        const apiKey = Deno.env.get("GEMINI_API_KEY")
        if (!apiKey) {
            console.error("[Gemini] GEMINI_API_KEY secret not configured")
            return new Response(
                JSON.stringify({ success: false, error: "API key not configured on server" }),
                { status: 500, headers: corsHeaders }
            )
        }

        // Parse request body
        let body: any
        try {
            body = await req.json()
        } catch {
            return new Response(
                JSON.stringify({ success: false, error: "Invalid JSON body" }),
                { status: 400, headers: corsHeaders }
            )
        }

        const { transactions, accountType: rawAccountType, currencyCode: rawCurrencyCode } = body

        // ── FIX MEDIO-5: Whitelist de valores para prevenir prompt injection ──
        const accountType = VALID_ACCOUNT_TYPES.has(rawAccountType) ? rawAccountType : "personal"
        const currencyCode = VALID_CURRENCY_CODES.has(rawCurrencyCode) ? rawCurrencyCode : "PEN"
        // ─────────────────────────────────────────────────────────────────────

        if (!transactions || !Array.isArray(transactions)) {
            return new Response(
                JSON.stringify({ success: false, error: "transactions array is required" }),
                { status: 400, headers: corsHeaders }
            )
        }

        // Build prompt from transaction data
        const prompt = buildPrompt(transactions, currencyCode, accountType)

        // Call Gemini API
        const geminiRes = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                    temperature: 0.7,
                    maxOutputTokens: 300,
                    topP: 0.8,
                    topK: 40,
                },
            }),
        })

        if (!geminiRes.ok) {
            const errText = await geminiRes.text()
            console.error("[Gemini] API error:", geminiRes.status, errText)
            throw new Error(`Gemini API responded with ${geminiRes.status}`)
        }

        const geminiData = await geminiRes.json()
        const insight = geminiData.candidates?.[0]?.content?.parts?.[0]?.text?.trim()

        if (!insight) {
            throw new Error("Gemini returned an empty response")
        }

        console.log(`[Gemini] ✅ Insight generated (user: ${user.id}, ${transactions.length} transactions, ${currencyCode})`)

        return new Response(
            JSON.stringify({
                success: true,
                insight,
                tier: "gemini-1.5-flash",
                timestamp: new Date().toISOString(),
            }),
            { status: 200, headers: corsHeaders }
        )

    } catch (err: any) {
        console.error("[Gemini] Unhandled error:", err?.message)
        return new Response(
            JSON.stringify({ success: false, error: err?.message ?? "Internal server error" }),
            { status: 500, headers: corsHeaders }
        )
    }
})
