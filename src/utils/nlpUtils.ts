// =====================================================
// ADVANCED NLP UTILITIES - Transaction Parser
// Utilities avanzadas para parsing inteligente
// =====================================================

/**
 * Parse written numbers in Spanish to digits
 * "veinte" -> 20, "cincuenta" -> 50
 */
export function parseSpanishNumber(text: string): number | null {
    const numberMap: Record<string, number> = {
        'cero': 0, 'uno': 1, 'una': 1, 'dos': 2, 'tres': 3, 'cuatro': 4,
        'cinco': 5, 'seis': 6, 'siete': 7, 'ocho': 8, 'nueve': 9, 'diez': 10,
        'once': 11, 'doce': 12, 'trece': 13, 'catorce': 14, 'quince': 15,
        'dieciséis': 16, 'dieciseis': 16, 'diecisiete': 17, 'dieciocho': 18,
        'diecinueve': 19, 'veinte': 20, 'veintiuno': 21, 'veintidós': 22,
        'veintidos': 22, 'veintitrés': 23, 'veintitres': 23, 'treinta': 30,
        'cuarenta': 40, 'cincuenta': 50, 'sesenta': 60, 'setenta': 70,
        'ochenta': 80, 'noventa': 90, 'cien': 100, 'ciento': 100,
        'doscientos': 200, 'trescientos': 300, 'quinientos': 500, 'mil': 1000
    }

    const lower = text.toLowerCase()

    // Direct match
    if (numberMap[lower]) return numberMap[lower]

    // Compound numbers: "treinta y cinco" -> 35
    const compoundMatch = lower.match(/(\w+)\s+y\s+(\w+)/)
    if (compoundMatch) {
        const tens = numberMap[compoundMatch[1]] || 0
        const ones = numberMap[compoundMatch[2]] || 0
        return tens + ones
    }

    return null
}

/**
 * Extract amount with multiple currency formats
 * Supports: S/ 20, $50, USD 30, 25.50, veinte soles
 */
export function extractAmount(text: string): { amount: number | null, currency: string | null, cleanedText: string } {
    const lower = text.toLowerCase()

    // 1. Currency symbols and codes: S/ 20, $50, € 30, USD 40, PEN 100
    const currencyMatch = text.match(/(?:S\/\s*|USD\s*|\$\s*|€\s*|PEN\s*|S\.\/\s*)?([\d.,]+)(\s*(?:soles?|dólares?|dolares?|pesos?|euros?|pen|usd))?/i)

    if (currencyMatch) {
        const amountStr = currencyMatch[1].replace(',', '.')
        const amount = parseFloat(amountStr)

        let currency: string | null = null
        const prefix = text.match(/(S\/\s*|USD\s*|\$\s*|€\s*|PEN\s*|S\.\/\s*)/i)?.[0]?.toUpperCase()?.trim()
        const suffix = currencyMatch[2]?.toLowerCase()?.trim()

        if (prefix?.includes('$') || prefix?.includes('USD') || suffix?.includes('dolar') || suffix?.includes('usd')) currency = 'USD'
        else if (prefix?.includes('S/') || prefix?.includes('PEN') || prefix?.includes('S./') || suffix?.includes('sol') || suffix?.includes('pen')) currency = 'PEN'
        else if (prefix?.includes('€') || suffix?.includes('euro')) currency = 'EUR'

        if (!isNaN(amount) && amount > 0 && amount < 100000) {
            // Remove currency and amount from text
            let cleaned = text.replace(currencyMatch[0], '').trim()
            return { amount, currency, cleanedText: cleaned }
        }
    }

    // 2. Written amounts: "veinte soles", "cincuenta pesos"
    const writtenMatch = lower.match(/(cero|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciséis|dieciseis|diecisiete|dieciocho|diecinueve|veinte|veintiuno|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|doscientos|trescientos|quinientos|mil)(?:\s+y\s+\w+)?\s*(?:soles?|pesos?|dólares?|dolares?|euros?)?/i)
    if (writtenMatch) {
        let currency: string | null = null
        if (writtenMatch[0].includes('dolar')) currency = 'USD'
        else if (writtenMatch[0].includes('sol')) currency = 'PEN'
        else if (writtenMatch[0].includes('euro')) currency = 'EUR'

        const numberText = writtenMatch[0].replace(/\s*(soles?|pesos?|dólares?|dolares?|euros?)\s*/i, '').trim()
        const amount = parseSpanishNumber(numberText)
        if (amount !== null) {
            const cleaned = text.replace(writtenMatch[0], '').trim()
            return { amount, currency, cleanedText: cleaned }
        }
    }

    return { amount: null, currency: null, cleanedText: text }
}

/**
 * Smart category detection from keywords and emojis
 */
export function detectCategory(text: string): string | null {
    const lower = text.toLowerCase()

    // Emoji-based detection
    const emojiCategories: Record<string, string> = {
        '🚕': 'Transporte',
        '🚗': 'Transporte',
        '🚌': 'Transporte',
        '🍕': 'Comida',
        '🍔': 'Comida',
        '🍜': 'Comida',
        '☕': 'Comida',
        '🏠': 'Casa',
        '💡': 'Servicios',
        '📱': 'Tecnología',
        '👕': 'Ropa',
        '🎮': 'Entretenimiento',
        '💊': 'Salud',
        '✈️': 'Viajes'
    }

    for (const [emoji, category] of Object.entries(emojiCategories)) {
        if (text.includes(emoji)) return category
    }

    // Keyword-based detection (extensive)
    const categoryKeywords: Record<string, string[]> = {
        'Transporte': ['taxi', 'uber', 'cabify', 'didi', 'beat', 'bus', 'combi', 'metro', 'gasolina', 'combustible', 'estacionamiento', 'peaje'],
        'Comida': ['rappi', 'pedidosya', 'restaurant', 'restaurante', 'comida', 'almuerzo', 'cena', 'desayuno', 'pizza', 'burger', 'hamburguesa', 'pollo', 'chifa', 'café', 'coffee', 'panadería'],
        'Servicios': ['luz', 'agua', 'gas', 'internet', 'cable', 'teléfono', 'telefono', 'celular', 'electricidad', 'recibo'],
        'Entretenimiento': ['netflix', 'spotify', 'hbo', 'disney', 'amazon prime', 'youtube', 'cine', 'película', 'pelicula', 'concierto', 'teatro'],
        'Salud': ['farmacia', 'doctor', 'medicina', 'hospital', 'clínica', 'clinica', 'consulta', 'análisis', 'analisis'],
        'Educación': ['universidad', 'colegio', 'curso', 'libro', 'útiles', 'utiles', 'matrícula', 'matricula'],
        'Hogar': ['alquiler', 'renta', 'casa', 'departamento', 'muebles', 'decoración', 'decoracion', 'limpieza'],
        'Tecnología': ['celular', 'computadora', 'laptop', 'tablet', 'auriculares', 'mouse', 'teclado', 'monitor'],
        'Ropa': ['ropa', 'zapatillas', 'zapatos', 'camisa', 'pantalón', 'pantalon', 'falda', 'vestido'],
        'Supermercado': ['super', 'mercado', 'plaza vea', 'wong', 'metro', 'vivanda', 'tottus', 'verduras', 'frutas'],
        'Salud y Belleza': ['peluquería', 'peluqueria', 'salón', 'salon', 'spa', 'gimnasio', 'gym'],
        'Mascotas': ['veterinario', 'comida para perro', 'comid para gato', 'mascota', 'pet'],
    }

    for (const [category, keywords] of Object.entries(categoryKeywords)) {
        for (const keyword of keywords) {
            if (lower.includes(keyword)) {
                return category
            }
        }
    }

    return null
}

/**
 * Detect transaction type (income vs expense) from keywords
 */
export function detectTransactionType(text: string): 'income' | 'expense' {
    const lower = text.toLowerCase()

    const incomeKeywords = [
        'ingreso', 'cobré', 'cobre', 'me pagaron', 'recibí', 'recibi',
        'sueldo', 'salario', 'pago', 'ganancia', 'venta', 'vendí', 'vendi'
    ]

    for (const keyword of incomeKeywords) {
        if (lower.includes(keyword)) return 'income'
    }

    return 'expense' // Default
}

/**
 * Clean and normalize text for better parsing
 * - Remove extra spaces
 * - Fix common typos
 * - Normalize accents optionally
 */
export function normalizeText(text: string): string {
    return text
        // Common typos
        .replace(/\baier\b/gi, 'ayer')
        .replace(/\batier\b/gi, 'anteayer')
        .replace(/\bmiercles\b/gi, 'miércoles')
        .replace(/\bvienes\b/gi, 'viernes')
        // Extra spaces
        .replace(/\s+/g, ' ')
        .trim()
}
