// @ts-nocheck
// Desactivamos la revisión de TS local porque estos son archivos de Deno (Supabase) y el IDE usa Node.js
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const LEMON_SECRET = Deno.env.get('LEMONSQUEEZY_WEBHOOK_SECRET')!

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

async function verifySignature(secret: string, payload: string, signature: string) {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
    );
    const signatureBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
    const hexSignature = Array.from(new Uint8Array(signatureBuffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    return hexSignature === signature;
}

serve(async (req) => {
    try {
        if (req.method !== 'POST') {
            return new Response('Method Not Allowed', { status: 405 })
        }

        const signature = req.headers.get('x-signature')
        if (!signature || !LEMON_SECRET) {
            console.error("Falta firma o secreto configurado");
            return new Response('Unauthorized', { status: 401 })
        }

        const rawBody = await req.text()
        const isValid = await verifySignature(LEMON_SECRET, rawBody, signature)

        if (!isValid) {
            console.error("Firma LemonSqueezy Inválida");
            return new Response('Invalid Signature', { status: 401 })
        }

        const body = JSON.parse(rawBody)
        const eventName = body.meta?.event_name || body.event_name;
        console.log("LemonSqueezy Event:", eventName)

        // Escuchamos cuando se crea o actualiza la orden/suscripción (Upgrades incluidos)
        if (
            eventName === 'order_created' || 
            eventName === 'subscription_created' || 
            eventName === 'subscription_updated' ||
            eventName === 'subscription_plan_changed'
        ) {
            const customerEmail = body.data?.attributes?.user_email;

            if (!customerEmail) {
                console.error("No se encontró user_email en los atributos del payload");
                return new Response('No email provided', { status: 400 });
            }

            // Determinar si es ControlaTodo o Pro, y si es Anual o Mensual
            const productName = (
                body.data?.attributes?.product_name || 
                body.data?.attributes?.first_order_item?.product_name || 
                body.data?.attributes?.variant_name || 
                ''
            ).toLowerCase();

            const amountInCents = body.data?.attributes?.total || 0;
            const isAnnual = productName.includes('anual') || productName.includes('annual') || productName.includes('year') || amountInCents >= 2000;
            const isControlaTodo = productName.includes('controlatodo') || productName.includes('controla todo') || amountInCents >= 5000;

            const monthsToAdd = isAnnual ? 12 : 1;
            const planTier = isControlaTodo ? 'controlatodo' : 'pro';

            console.log(`Activando plan [${planTier.toUpperCase()}] para ${customerEmail} por ${monthsToAdd} meses. (Producto: "${body.data?.attributes?.product_name || body.data?.attributes?.first_order_item?.product_name}", Monto: $${amountInCents / 100} USD)`);

            // Llamar al RPC en Supabase
            const { data, error } = await supabase.rpc('update_subscription_by_email', {
                p_email: customerEmail,
                p_plan_tier: planTier,
                p_months: monthsToAdd,
                p_source: 'lemon_squeezy'
            });

            if (error) {
                console.error("Error DB Supabase RPC:", error);
                return new Response(`Database Error: ${error.message}`, { status: 500 })
            }

            if (data && data.success === false) {
                console.error("Error asignando suscripción:", data.error);
                return new Response(`Assignment Error: ${data.error}`, { status: 400 });
            }

            console.log("Usuario actualizado correctamente:", data);
        }

        return new Response('Event Processed', { status: 200 })
    } catch (err) {
        console.error("Error interno del Webhook:", err)
        return new Response('Internal error', { status: 500 })
    }
})
