// =====================================================
// Gemini Service - Supabase Edge Function Proxy
// API key segura en el servidor (nunca en el browser).
// Migrado de Vercel Serverless → Supabase Edge Functions.
// =====================================================

import type { Transaction } from '../types'
import type { AIInsight } from '../types/jointAccount'
import type { CurrencyCode } from '../context/CurrencyContext'
import { logger } from '../utils/logger'

// URL de la Edge Function de Supabase (usa la variable de entorno del proyecto)
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const EDGE_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/gemini`

export const geminiServiceProxy = {
    /**
     * Genera un insight de IA vía Supabase Edge Function (proxy seguro).
     * La API key de Gemini nunca llega al browser.
     */
    async generateInsight(
        userId: string,
        transactions: Transaction[],
        currencyCode: CurrencyCode = 'PEN'
    ): Promise<AIInsight> {
        logger.log('🤖 Generating insight via Supabase Edge Function...')

        const response = await fetch(EDGE_FUNCTION_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                // La anon key autentica la llamada a la Edge Function
                'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY as string,
                'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY as string}`,
            },
            body: JSON.stringify({
                transactions: transactions.slice(0, 30),
                accountType: 'personal',
                currencyCode,
            }),
        })

        if (!response.ok) {
            const errorText = await response.text()
            throw new Error(`Supabase Edge Function error: ${response.status} - ${errorText}`)
        }

        const data = await response.json()

        if (!data.success) {
            throw new Error(data.error || 'Failed to generate insight from Edge Function')
        }

        const insight: AIInsight = {
            id: crypto.randomUUID(),
            user_id: userId,
            insight: data.insight,
            source: 'gemini',
            quality: 100,
            generated_at: new Date().toISOString(),
            expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 horas
            metadata: {
                transactions_count: transactions.length,
                generated_with: data.tier ?? 'gemini-1.5-flash',
                currency: currencyCode,
            },
        }

        logger.log('✅ Insight generated via Supabase Edge Function (Quality: 100%)')
        return insight
    },
}

export default geminiServiceProxy
