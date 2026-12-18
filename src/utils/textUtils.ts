// =====================================================
// Text Utils - Normalización para comparación
// Usado en categorización automática (slugs, keywords)
// =====================================================

/**
 * Normaliza texto para comparación robusta:
 * - Convierte a minúsculas
 * - Elimina acentos y diacríticos (á→a, ñ→n)
 * - Elimina caracteres especiales no alfanuméricos (excepto espacios)
 * - Colapsa espacios múltiples
 */
export function normalizeForComparison(text: string): string {
    return text
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .replace(/[^\p{L}\p{N}\s]/gu, '')
        .replace(/\s+/g, ' ')
        .trim()
}
