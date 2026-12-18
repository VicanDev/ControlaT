// @ts-nocheck — Deno Edge Function: not checked by the Node/Vite TS server
// ═══════════════════════════════════════════════════════════════════════
// ControlaT — Supabase Edge Function: welcome-trial
// ═══════════════════════════════════════════════════════════════════════
// Invocada vía Database Webhook al INSERT en la tabla `profiles`
// POST https://<project>.supabase.co/functions/v1/welcome-trial
//
// Envía una notificación push de bienvenida via OneSignal cuando un
// usuario nuevo activa su período de prueba gratuita de 30 días.
// ═══════════════════════════════════════════════════════════════════════

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const ONESIGNAL_APP_ID = "c09717fa-529d-499d-9a2e-6e32df2bc0dd"
const ONESIGNAL_REST_KEY = Deno.env.get("ONESIGNAL_REST_API_KEY")!
const ONESIGNAL_API = "https://onesignal.com/api/v1/notifications"

const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
)

async function sendWelcomePush(userId: string, firstName: string) {
    const name = firstName?.split(" ")[0] || "amigo"

    const payload = {
        app_id: ONESIGNAL_APP_ID,
        include_aliases: { external_id: [userId] },
        target_channel: "push",
        headings: { es: `🎉 ¡Bienvenido a ControlaT, ${name}!` },
        contents: {
            es: `Tu prueba Premium de 30 días ya está activa. Explora presupuestos, metas, IA financiera y mucho más. ¡Empieza ahora!`
        },
        data: { screen: "vista-general" },
        ios_sound: "default",
        android_channel_id: "controlat_reminders",
        // Delay 30 seconds to ensure user has completed onboarding
        send_after: new Date(Date.now() + 30_000).toISOString(),
        ttl: 86400
    }

    const res = await fetch(ONESIGNAL_API, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Key ${ONESIGNAL_REST_KEY}`
        },
        body: JSON.stringify(payload)
    })

    if (!res.ok) {
        const err = await res.text()
        console.error(`[OneSignal] Welcome push error for ${userId}:`, err)
        return false
    }

    console.log(`[welcome-trial] ✅ Welcome push sent to user ${userId}`)
    return true
}

async function sendDay10Reminder(userId: string, firstName: string) {
    // Called by the daily cron (send-notifications) — this is a placeholder
    // to show the day-10 reminder logic which should be added there
    const name = firstName?.split(" ")[0] || "amigo"

    const payload = {
        app_id: ONESIGNAL_APP_ID,
        include_aliases: { external_id: [userId] },
        target_channel: "push",
        headings: { es: `⏳ ${name}, tu prueba termina en 4 días` },
        contents: {
            es: "Activa tu plan para no perder el acceso a todas las funciones Premium. ¡Tenemos el mejor precio para ti!"
        },
        data: { screen: "premium" },
        ios_sound: "default",
        ttl: 86400
    }

    const res = await fetch(ONESIGNAL_API, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Key ${ONESIGNAL_REST_KEY}`
        },
        body: JSON.stringify(payload)
    })

    return res.ok
}

// ─────────────────────────────────────────────────────────────────────
// Entry point — receives the Supabase Database Webhook payload
// ─────────────────────────────────────────────────────────────────────

serve(async (req: Request) => {
    // Validate webhook secret
    const secret = req.headers.get("x-webhook-secret")
    const expectedSecret = Deno.env.get("WEBHOOK_SECRET")
    if (expectedSecret && secret !== expectedSecret) {
        return new Response("Unauthorized", { status: 401 })
    }

    try {
        const body = await req.json()

        // Handle Database Webhook (INSERT on profiles table)
        if (body.type === "INSERT" && body.table === "profiles") {
            const record = body.record
            const userId = record.id
            const fullName = record.full_name || ""
            const isPremium = record.is_premium === true
            const trialEnd = record.subscription_end_date

            // Only send welcome if this is a new trial user
            if (!userId) {
                return new Response(JSON.stringify({ skipped: "no user id" }), { status: 200 })
            }

            if (!isPremium || !trialEnd) {
                // Try to get the profile again after a brief delay (profile may not be fully set yet)
                await new Promise(resolve => setTimeout(resolve, 2000))
                const { data: profile } = await supabase
                    .from("profiles")
                    .select("is_premium, subscription_end_date, full_name")
                    .eq("id", userId)
                    .single()

                if (!profile?.is_premium) {
                    return new Response(JSON.stringify({ skipped: "not premium trial" }), { status: 200 })
                }

                await sendWelcomePush(userId, profile.full_name || fullName)
            } else {
                await sendWelcomePush(userId, fullName)
            }

            return new Response(JSON.stringify({ success: true, userId }), {
                headers: { "Content-Type": "application/json" }
            })
        }

        // Handle day-10 reminder (called manually or via cron with specific payload)
        if (body.type === "DAY_10_REMINDER") {
            const { userId, fullName } = body
            if (!userId) return new Response("Missing userId", { status: 400 })
            await sendDay10Reminder(userId, fullName)
            return new Response(JSON.stringify({ success: true }), {
                headers: { "Content-Type": "application/json" }
            })
        }

        return new Response(JSON.stringify({ skipped: "unhandled event type" }), {
            status: 200,
            headers: { "Content-Type": "application/json" }
        })

    } catch (err) {
        console.error("[welcome-trial] Error:", err)
        return new Response(JSON.stringify({ success: false, error: (err as Error).message }), {
            status: 500,
            headers: { "Content-Type": "application/json" }
        })
    }
})
