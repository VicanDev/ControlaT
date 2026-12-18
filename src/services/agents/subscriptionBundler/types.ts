/**
 * Tipos del Agente Optimizador de Bundles (Suscripciones)
 */

export interface SubscriptionBundlerPayload {
    categoryName: string
    categoryId?: string
    subscriptionCount: number
    monthlyTotal: number
    threshold: number
}
