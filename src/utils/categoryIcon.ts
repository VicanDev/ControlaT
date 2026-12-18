/**
 * Utility helper to safely format category icons/emojis.
 * Prevents raw text strings like "savings", "cash", "credit", "food" from showing up as text.
 */
export function getCategoryEmoji(icon?: string | null, fallback: string = '🏷️'): string {
    if (!icon || !icon.trim()) return fallback
    const clean = icon.trim().toLowerCase()

    // 1. Mapeo exhaustivo de slugs y palabras comunes a emojis
    if (clean === 'savings' || clean === 'ahorro' || clean === 'ahorros' || clean === 'inversion' || clean === 'inversión') return '🏦'
    if (clean === 'food' || clean === 'comida' || clean === 'alimentacion' || clean === 'alimentación' || clean === 'alimentos' || clean === 'restaurant') return '🍽️'
    if (clean === 'transport' || clean === 'transporte' || clean === 'transportes' || clean === 'car' || clean === 'auto') return '🚗'
    if (clean === 'shopping' || clean === 'compras' || clean === 'compra' || clean === 'supermercado' || clean === 'cart') return '🛒'
    if (clean === 'utilities' || clean === 'servicios' || clean === 'servicio' || clean === 'luz' || clean === 'agua') return '💡'
    if (clean === 'health' || clean === 'salud' || clean === 'medicina' || clean === 'farmacia') return '🏥'
    if (clean === 'entertainment' || clean === 'entretenimiento' || clean === 'entretenimientos' || clean === 'ocio' || clean === 'cine') return '🎬'
    if (clean === 'education' || clean === 'educacion' || clean === 'educación' || clean === 'estudio' || clean === 'universidad') return '📚'
    if (clean === 'home' || clean === 'hogar' || clean === 'casa' || clean === 'vivienda') return '🏠'
    if (clean === 'personal_care' || clean === 'cuidado personal' || clean === 'cuidado_personal' || clean === 'belleza') return '💆'
    if (clean === 'debt' || clean === 'deuda' || clean === 'deudas' || clean === 'prestamos' || clean === 'prestamo') return '💸'
    if (clean === 'gifts' || clean === 'regalos' || clean === 'regalo' || clean === 'donaciones' || clean === 'donacion') return '🎁'
    if (clean === 'other' || clean === 'otros' || clean === 'otro' || clean === 'varios' || clean === 'general') return '📦'
    if (clean === 'cash' || clean === 'efectivo') return '💵'
    if (clean === 'credit' || clean === 'card' || clean === 'tarjeta') return '💳'
    if (clean === 'debit' || clean === 'debito' || clean === 'débito') return '🏦'
    if (clean === 'wallet' || clean === 'billetera') return '👛'
    if (clean === 'help' || clean === 'uncategorized' || clean === 'sin categoria' || clean === 'sin_categoria') return '🏷️'

    // 2. Si es una palabra de texto (más de 2 caracteres y sin emojis Unicode reales), retornar fallback
    if (clean.length > 2 && !/\p{Extended_Pictographic}/u.test(icon)) {
        return fallback
    }

    return icon
}

