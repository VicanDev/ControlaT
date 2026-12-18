// @ts-nocheck
// Desactivamos la revisión de TS local porque estos son archivos de Deno (Supabase) y el IDE usa Node.js
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const MP_ACCESS_TOKEN = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN')
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

serve(async (req) => {
    try {
        if (req.method !== 'POST') {
            return new Response('OK (GET/OPTIONS Ping)', { status: 200 })
        }

        const url = new URL(req.url);
        let body: any = {};
        try {
            const raw = await req.text();
            if (raw && raw.trim().length > 0) {
                body = JSON.parse(raw);
            }
        } catch (_) {
            body = {};
        }

        console.log("MercadoPago Webhook Payload:", body);

        // Extraer ID y acción (puede venir en body o en query params)
        const action = body.action || body.type || url.searchParams.get('topic') || url.searchParams.get('type') || 'unknown';
        const dataId = body.data?.id || body.id || url.searchParams.get('id') || url.searchParams.get('data.id');

        // Si es un ping de prueba sin ID real, respondemos 200 OK inmediatamente
        if (!dataId || dataId === '123456') {
            console.log("Ping de prueba recibido exitosamente.");
            return new Response('OK (Test Ping)', { status: 200 })
        }

        // Consultar a la API de MP para obtener detalles del pago
        try {
            const mpResponse = await fetch(`https://api.mercadopago.com/v1/payments/${dataId}`, {
                headers: {
                    'Authorization': `Bearer ${MP_ACCESS_TOKEN}`
                }
            });

            if (!mpResponse.ok) {
                console.warn(`No se pudo obtener detalles de MP para ID ${dataId}:`, await mpResponse.text());
                return new Response('OK (Payment not found in MP)', { status: 200 });
            }

            const paymentData = await mpResponse.json();
            console.log("Payment Details:", paymentData);

            if (paymentData.status === 'approved') {
                const payerEmail = paymentData.payer?.email;
                if (!payerEmail) {
                    console.warn('No email in payment payload');
                    return new Response('OK (No email)', { status: 200 });
                }

                const description = (paymentData.description || paymentData.reason || '').toLowerCase();
                const amount = paymentData.transaction_amount || 0;

                // Determinar si es ControlaTodo (S/ 24.90 o S/ 199.90) o Pro (S/ 9.90 o S/ 79.90)
                const isControlaTodo = description.includes('controlatodo') || description.includes('controla todo') || (amount >= 150) || (amount >= 18 && amount < 50);
                const isAnnual = description.includes('anual') || description.includes('annual') || (amount >= 50);

                const monthsToAdd = isAnnual ? 12 : 1;
                const planTier = isControlaTodo ? 'controlatodo' : 'pro';

                console.log(`Otorgando Plan [${planTier.toUpperCase()}] a ${payerEmail} por ${monthsToAdd} meses (Monto: S/ ${amount}).`);

                // Llamar al RPC en Supabase para actualizar la BD:
                const { data, error } = await supabase.rpc('update_subscription_by_email', {
                    p_email: payerEmail,
                    p_plan_tier: planTier,
                    p_months: monthsToAdd,
                    p_source: 'mercadopago'
                });

                if (error) {
                    console.error("Error actualizando Supabase:", error);
                    return new Response(`Error DB: ${error.message}`, { status: 500 });
                }

                console.log("Usuario actualizado con éxito:", data);
            }
        } catch (fetchErr) {
            console.error("Error procesando pago MP:", fetchErr);
            return new Response('OK (Processed with warning)', { status: 200 });
        }

        return new Response('OK', { status: 200 });
    } catch (err) {
        console.error("Error interno:", err);
        return new Response('Internal error', { status: 500 });
    }
})
