/**
 * =====================================================
 * CONTROLAT - FOUNDERS CLUB
 * Oferta limitada para los primeros 100 suscriptores PRO
 * =====================================================
 */

export const FOUNDERS_CLUB = {
    /** Cupos totales de la oferta */
    MAX_SLOTS: 100,

    /** Precio de Fundador (de por vida mientras mantengan suscripción) */
    FOUNDER_PRICE_MONTHLY: 'S/ 9.90',
    FOUNDER_PRICE_UNIT: '/mes',

    /** Precio regular (una vez agotados los 100 cupos Founders) */
    REGULAR_PRICE_MONTHLY: 'S/ 12.90',
    REGULAR_PRICE_UNIT: '/mes',

    /** Link MercadoPago Plan Mensual (Fundador - S/ 9.90) */
    FOUNDER_MONTHLY_LINK: 'https://www.mercadopago.com.pe/subscriptions/checkout?preapproval_plan_id=3a96b03116de43059befcd757f49fc4a',

    /**
     * Link MercadoPago Plan Mensual Regular (S/ 12.90)
     * ⚠️  TODO: Cuando llegues a ~80 fundadores, crea un plan de S/ 12.90 en MercadoPago
     *     y reemplaza este link con el nuevo preapproval_plan_id.
     *     Por seguridad, apunta al plan de S/ 9.90 hasta entonces.
     */
    REGULAR_MONTHLY_LINK: 'https://www.mercadopago.com.pe/subscriptions/checkout?preapproval_plan_id=3a96b03116de43059befcd757f49fc4a',
} as const

export function getFoundersSlotsLeft(count: number): number {
    return Math.max(0, FOUNDERS_CLUB.MAX_SLOTS - count)
}

export function isFoundersOfferActive(count: number): boolean {
    return count < FOUNDERS_CLUB.MAX_SLOTS
}
