// =====================================================
// CONTROLAT - GEMINI AI SERVICE
// Servicio para generar insights con Gemini Pro
// (Delegado al proxy seguro en Supabase Edge Function)
// =====================================================

import type { Transaction } from '../types'
import type { AIInsight, InsightSource } from '../types/jointAccount'
import { supabase } from './supabase'
import { todayLocal } from '../utils/dateParser'
import geminiServiceProxy from './geminiProxy'

// =====================================================
// CONFIGURACIÓN
// =====================================================

const CACHE_DURATION_HOURS = 24
const DAILY_QUOTA_LIMIT = 1500

// =====================================================
// GEMINI CLIENT
// =====================================================

export const geminiService = {
    /**
     * Generar insight usando Gemini Pro vía Supabase Edge Function (proxy seguro)
     */
    async generateInsight(
        userId: string,
        transactions: Transaction[],
        forceRefresh = false
    ): Promise<AIInsight> {
        try {
            // 1. Verificar cache primero (si no es refresh forzado)
            if (!forceRefresh) {
                const cached = await this.getCachedInsight(userId)
                if (cached) {
                    return cached
                }
            }

            // 2. Verificar quota diaria
            const quotaUsed = await this.getQuotaUsed()
            if (quotaUsed >= DAILY_QUOTA_LIMIT) {
                throw new Error('QUOTA_EXCEEDED')
            }

            // 3. Generar insight a través del proxy seguro
            const insight = await geminiServiceProxy.generateInsight(userId, transactions)

            // 4. Guardar en cache
            await this.cacheInsight(insight)

            // 5. Incrementar contador de quota
            await this.incrementQuota()

            return insight

        } catch (error) {
            console.error('Error generating insight with Gemini Proxy:', error)
            throw error
        }
    },

    /**
     * Construir prompt para Gemini
     */
    buildPrompt(transactions: Transaction[]): string {
        // Últimas 30 transacciones
        const recentTransactions = transactions.slice(0, 30)

        // Calcular totales
        const income = recentTransactions
            .filter(t => t.type === 'income')
            .reduce((sum: number, t: Transaction) => sum + Number(t.amount), 0)

        const expense = recentTransactions
            .filter(t => t.type === 'expense')
            .reduce((sum: number, t: Transaction) => sum + Number(t.amount), 0)

        // Top categorías
        const categoryTotals: Record<string, number> = {}
        recentTransactions
            .filter(t => t.type === 'expense')
            .forEach((t: Transaction) => {
                const cat = (t.category || 'Otros') as string
                categoryTotals[cat] = (categoryTotals[cat] || 0) + Number(t.amount)
            })

        const topCategories = Object.entries(categoryTotals)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 5)
            .map(([cat, amount]) => `${cat}: S/. ${amount.toFixed(2)}`)
            .join(', ')

        return `Actúa como un asesor financiero personal experto en finanzas de Perú.

Analiza estos datos financieros del usuario de las últimas ${recentTransactions.length} transacciones:

📊 Resumen:
- Ingresos totales: S/. ${income.toFixed(2)}
- Gastos totales: S/. ${expense.toFixed(2)}
- Balance: S/. ${(income - expense).toFixed(2)}
- Top categorías de gasto: ${topCategories}

📝 Transacciones recientes (últimas 10):
${recentTransactions.slice(0, 10).map(t =>
            `- ${t.type === 'income' ? '💰' : '💸'} ${t.description}: S/. ${t.amount} (${t.category || 'Sin categoría'})`
        ).join('\n')}

Genera UN insight personalizado en español que incluya:
1. 📊 El patrón o tendencia MÁS IMPORTANTE detectado
2. 💡 UNA recomendación específica y accionable
3. 🎯 Predicción o consejo para el próximo mes

Requisitos:
- Máximo 120 palabras
- Tono amigable pero profesional
- Enfócate en LO MÁS RELEVANTE
- Usa emojis moderadamente
- Sé específico con números
- Habla en segunda persona ("Tú gastaste...")

No incluyas saludos ni despedidas, ve directo al punto.`
    },

    /**
     * Obtener fecha de expiración (24 horas)
     */
    getExpirationDate(): string {
        const date = new Date()
        date.setHours(date.getHours() + CACHE_DURATION_HOURS)
        return date.toISOString()
    },

    /**
     * Guardar insight en cache
     */
    async cacheInsight(insight: AIInsight): Promise<void> {
        try {
            const { error } = await supabase
                .from('ai_insights_cache')
                .upsert({
                    user_id: insight.user_id,
                    insight: insight.insight,
                    source: insight.source,
                    quality: insight.quality,
                    generated_at: insight.generated_at,
                    expires_at: insight.expires_at,
                    metadata: insight.metadata
                }, {
                    onConflict: 'user_id'
                })

            if (error) {
                console.error('Error caching insight:', error)
            }
        } catch (error) {
            console.error('Error saving to cache:', error)
        }
    },

    /**
     * Obtener insight cacheado si existe y no expiró
     */
    async getCachedInsight(userId: string): Promise<AIInsight | null> {
        try {
            const { data, error } = await supabase
                .from('ai_insights_cache')
                .select('*')
                .eq('user_id', userId)
                .gt('expires_at', new Date().toISOString())
                .order('generated_at', { ascending: false })
                .limit(1)
                .single()

            if (error || !data) return null

            return {
                id: data.id,
                user_id: data.user_id,
                insight: data.insight,
                source: data.source as InsightSource,
                quality: data.quality,
                generated_at: data.generated_at,
                expires_at: data.expires_at,
                metadata: data.metadata || {}
            }
        } catch (error) {
            return null
        }
    },

    /**
     * Obtener uso de quota del día
     */
    async getQuotaUsed(): Promise<number> {
        try {
            const today = todayLocal()

            const { data } = await supabase
                .from('ai_quota_log')
                .select('requests_used')
                .eq('date', today)
                .single()

            return data?.requests_used || 0
        } catch {
            return 0
        }
    },

    /**
     * Incrementar contador de quota
     */
    async incrementQuota(): Promise<void> {
        try {
            const today = todayLocal()

            await supabase.rpc('increment_ai_quota', {
                p_date: today
            })
        } catch (error) {
            console.error('Error incrementing quota:', error)
        }
    },

    /**
     * Verificar si el servicio está configurado (vía Edge Function proxy)
     */
    isConfigured(): boolean {
        return Boolean(import.meta.env.VITE_SUPABASE_URL)
    }
}
