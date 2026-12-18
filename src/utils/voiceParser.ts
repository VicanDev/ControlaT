import { detectCategoryFromText } from './categoryKeywords'
import { format } from 'date-fns'
import { todayLocal } from './dateParser'

export interface ParsedTransaction {
    amount: number
    description: string
    type: 'income' | 'expense'
    date: string
    currency?: string
    suggestedCategory?: string
}

// Expanded synonyms for income
const INCOME_VERBS = [
    'ingreso', 'ingresó', 'ingresaron',
    'cobré', 'cobre', 'cobro',
    'gané', 'gane', 'gano',
    'me pagaron', 'me pagan',
    'recibí', 'recibi', 'recibo',
    'me dieron', 'me dan',
    'transferencia', 'transferí', 'transferi',
    'depósito', 'deposito', 'deposité', 'deposite',
    // Peruvian slang
    'me chutaron', 'me botaron', 'me cayó', 'me cayo'
]

// Expanded synonyms for expense
const EXPENSE_VERBS = [
    'gasto', 'gasté', 'gaste', 'gastado',
    'compra', 'compré', 'compre', 'comprado',
    'pago', 'pagué', 'pague', 'pagado',
    'invertí', 'inverti',
    'perdí', 'perdi',
    'salió', 'salio',
    'fue', 'costó', 'costo',
    'me cobr', // partial for "me cobraron", "me cobró"
    // Peruvian slang
    'me clavaron', 'me sacaron', 'me quitaron'
]

// Debt/loan indicators
const DEBT_INDICATORS = [
    'prestado', 'préstamo', 'prestamo', 'presta',
    'debo', 'adeudo', 'deuda', 'debe'
]


/**
 * Converts relative date expressions to actual dates
 */
export function parseAdvancedDate(text: string): string {
    const today = new Date()
    const lowerText = text.toLowerCase()

    // "hace X días"
    const daysAgoMatch = lowerText.match(/hace\s+(\d+)\s+d[ií]as?/)
    if (daysAgoMatch) {
        const days = parseInt(daysAgoMatch[1])
        const date = new Date(today)
        date.setDate(date.getDate() - days)
        return format(date, 'yyyy-MM-dd')
    }

    // "la semana pasada" (7 days ago)
    if (lowerText.includes('semana pasada')) {
        const date = new Date(today)
        date.setDate(date.getDate() - 7)
        return format(date, 'yyyy-MM-dd')
    }

    // "el mes pasado" (first day of previous month)
    if (lowerText.includes('mes pasado')) {
        const date = new Date(today)
        date.setMonth(date.getMonth() - 1)
        date.setDate(1)
        return format(date, 'yyyy-MM-dd')
    }

    // "hace X meses"
    const monthsAgoMatch = lowerText.match(/hace\s+(\d+)\s+mes(es)?/)
    if (monthsAgoMatch) {
        const months = parseInt(monthsAgoMatch[1])
        const date = new Date(today)
        date.setMonth(date.getMonth() - months)
        return format(date, 'yyyy-MM-dd')
    }

    // "hace X semanas"
    const weeksAgoMatch = lowerText.match(/hace\s+(\d+)\s+semanas?/)
    if (weeksAgoMatch) {
        const weeks = parseInt(weeksAgoMatch[1])
        const date = new Date(today)
        date.setDate(date.getDate() - (weeks * 7))
        return format(date, 'yyyy-MM-dd')
    }

    // Return null if no advanced pattern found (will use default date logic)
    return ''
}

/**
 * Detects transaction type from text
 */
export function detectTransactionType(text: string): 'income' | 'expense' | undefined {
    const lowerText = text.toLowerCase()

    // Check income verbs
    for (const verb of INCOME_VERBS) {
        if (lowerText.includes(verb)) {
            return 'income'
        }
    }

    // Check expense verbs
    for (const verb of EXPENSE_VERBS) {
        if (lowerText.includes(verb)) {
            return 'expense'
        }
    }

    // Check debt indicators (treat as expense by default)
    for (const indicator of DEBT_INDICATORS) {
        if (lowerText.includes(indicator)) {
            return 'expense'
        }
    }

    return undefined
}

/**
 * Detects currency from text
 */
export function detectCurrency(text: string): string {
    const lowerText = text.toLowerCase()

    if (lowerText.includes('dólar') || lowerText.includes('dolar') || lowerText.includes('usd') || lowerText.includes('bucks') || lowerText.includes('$') || lowerText.includes('cocos')) {
        return 'USD'
    }
    if (lowerText.includes('euro') || lowerText.includes('eur') || lowerText.includes('€')) {
        return 'EUR'
    }
    if (lowerText.includes('peso') || lowerText.includes('mxn') || lowerText.includes('cop') || lowerText.includes('clp') || lowerText.includes('ars') || lowerText.includes('uyu')) {
        // We could default to a specific peso based on user profile, but let's at least mark it as detected.
        // For now, let's assume the user context handles the specific ISO.
        return 'USD' // Placeholder for other currencies if not PEN/EUR
    }
    if (lowerText.includes('bolívar') || lowerText.includes('bolivar') || lowerText.includes('ves')) {
        return 'USD' // Placeholder
    }
    // Default
    return 'PEN'
}

/**
 * Extracts amount from text
 */
/**
 * Advanced Spanish Text-to-Number Parser
 * Handles: 0-999,999,999 + decimals
 */
function textToNumber(text: string): number | null {
    const units: { [key: string]: number } = {
        'cero': 0, 'un': 1, 'uno': 1, 'una': 1, 'dos': 2, 'tres': 3, 'cuatro': 4,
        'cinco': 5, 'seis': 6, 'siete': 7, 'ocho': 8, 'nueve': 9,
        'diez': 10, 'once': 11, 'doce': 12, 'trece': 13, 'catorce': 14,
        'quince': 15, 'dieciséis': 16, 'dieciseis': 16, 'diecisiete': 17,
        'dieciocho': 18, 'diecinueve': 19, 'veinte': 20,
        'veintiuno': 21, 'veintiun': 21, 'veintidos': 22, 'veintidós': 22,
        'veintitres': 23, 'veintitrés': 23, 'veinticuatro': 24, 'veinticinco': 25,
        'veintiseis': 26, 'veintiséis': 26, 'veintisiete': 27, 'veintiocho': 28, 'veintinueve': 29
    }
    const tens: { [key: string]: number } = {
        'treinta': 30, 'cuarenta': 40, 'cincuenta': 50,
        'sesenta': 60, 'setenta': 70, 'ochenta': 80, 'noventa': 90
    }
    const hundreds: { [key: string]: number } = {
        'cien': 100, 'ciento': 100, 'doscientos': 200, 'trescientos': 300,
        'cuatrocientos': 400, 'quinientos': 500, 'seiscientos': 600,
        'setecientos': 700, 'ochocientos': 800, 'novecientos': 900
    }
    const magnitudes: { [key: string]: number } = {
        'mil': 1000, 'millón': 1000000, 'millon': 1000000, 'millones': 1000000
    }

    // Tokenize
    const words = text.toLowerCase().replace(/,/g, '').split(/\s+/)
    let total = 0
    let currentBlock = 0
    let hasNumber = false

    for (let i = 0; i < words.length; i++) {
        const word = words[i]

        // Skip connectors
        if (word === 'y') continue

        let val = 0
        if (units[word] !== undefined) val = units[word]
        else if (tens[word] !== undefined) val = tens[word]
        else if (hundreds[word] !== undefined) val = hundreds[word]
        else if (magnitudes[word] !== undefined) {
            // Magnitude logic
            const mult = magnitudes[word]
            if (currentBlock === 0) currentBlock = 1 // Handle "mil" (implicitly 1000)
            total += currentBlock * mult
            currentBlock = 0
            hasNumber = true
            continue
        } else {
            // Unknown word - stop parsing if we are in a number sequence?
            // Actually, for "Lunch 20 soles", we want to extract "20".
            // This function expects PURE text number.
            // We need a different approach: extractNumberPhrase()
            return null
        }

        currentBlock += val
        hasNumber = true
    }

    return hasNumber ? total + currentBlock : null
}

/**
 * Detects mathematical expressions and calculates the result
 * Supports: "3 menús de 15" -> 45
 * Supports: "20 más 5 de propina" -> 25
 */
function calculateAmount(text: string): number | null {
    // 1. Multiplication Pattern ("3 de 15", "2 por 20", "4 x 10")
    // Use strict boundaries to avoid false positives
    const multRegex = /(\d+(\.\d{1,2})?)\s+(?:de|por|x)\s+(\d+(\.\d{1,2})?)/i
    const multMatch = text.match(multRegex)

    if (multMatch) {
        const factor1 = parseFloat(multMatch[1])
        const factor2 = parseFloat(multMatch[3])
        // Safety check: avoid huge multiplies if user just said random numbers? 
        // But "3 de 15" is very specific.
        return factor1 * factor2
    }

    // 2. Addition Pattern ("20 más 5", "10 con 2 de propina")
    // Note: "con" is risky because of "20 con 50" (decimals). 
    // We already handled decimals in extractAmount via "Priority 1.5".
    // So if we are here, and we see "más" or "y" (risky), let's stick to "más" or "mas".
    const addRegex = /(\d+(\.\d{1,2})?)\s+(?:más|mas)\s+(\d+(\.\d{1,2})?)/i
    const addMatch = text.match(addRegex)

    if (addMatch) {
        return parseFloat(addMatch[1]) + parseFloat(addMatch[3])
    }

    return null
}

export function extractAmount(text: string): number {
    let processedText = text.toLowerCase()

    // 0. SLANG SUPPORT (Pre-processing)
    // Peruvian Slang
    if (processedText.includes('china')) processedText = processedText.replace(/\bchina\b/g, '0.50')
    if (processedText.includes('ferro')) processedText = processedText.replace(/\bferro\b/g, '0.10')
    if (processedText.includes('quina')) processedText = processedText.replace(/\bquina\b/g, '0.50')
    if (processedText.includes('lucas')) processedText = processedText.replace(/\blucas\b/g, 'soles')
    if (processedText.includes('mangos')) processedText = processedText.replace(/\bmangos\b/g, 'soles')
    if (processedText.includes('cocos')) processedText = processedText.replace(/\bcocos\b/g, 'dólares')

    // Enhanced Number Words Map (Single words only here for direct replacement)
    const numberWords: { [key: string]: number } = {
        'un': 1, 'una': 1, 'uno': 1, 'dos': 2, 'tres': 3, 'cuatro': 4,
        'cinco': 5, 'seis': 6, 'siete': 7, 'ocho': 8, 'nueve': 9,
        'diez': 10, 'once': 11, 'doce': 12, 'trece': 13, 'catorce': 14,
        'quince': 15, 'dieciséis': 16, 'dieciseis': 16, 'diecisiete': 17,
        'dieciocho': 18, 'diecinueve': 19, 'veinte': 20,
        'veintiuno': 21, 'veintidos': 22, 'veintidós': 22, 'veintitres': 23, 'veintitrés': 23,
        'veinticuatro': 24, 'veinticinco': 25, 'veintiseis': 26, 'veintiséis': 26,
        'veintisiete': 27, 'veintiocho': 28, 'veintinueve': 29,
        'treinta': 30, 'cuarenta': 40, 'cincuenta': 50, 'sesenta': 60,
        'setenta': 70, 'ochenta': 80, 'noventa': 90, 'cien': 100, 'ciento': 100,
        'quinientos': 500, 'mil': 1000
    }

    // 1. ADVANCED: Handle Multi-word numbers (e.g. "dos mil quinientos", "cuarenta y cinco")
    // We scan for number-like phrases
    const allNumberWords = [
        ...Object.keys(numberWords),
        'y', 'doscientos', 'trescientos', 'cuatrocientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos', 'millon', 'millones'
    ]

    // Regex to find potential number phrases
    const potentialPhraseRegex = new RegExp(`\\b(${allNumberWords.join('|')})(\\s+(${allNumberWords.join('|')}))+\\b`, 'gi')

    // Replace phrases with computed values
    processedText = processedText.replace(potentialPhraseRegex, (match) => {
        // Try to convert this phrase
        const val = textToNumber(match)
        return val ? val.toString() : match
    })

    // 2. Handle remaining single words (like simple "cinco" or "veinte")
    Object.keys(numberWords).forEach(word => {
        const regex = new RegExp(`\\b${word}\\b`, 'gi')
        processedText = processedText.replace(regex, numberWords[word].toString())
    })

    // --- MATH ENGINE INJECTION ---
    // Check for math expressions BEFORE detecting simple numbers
    const calculated = calculateAmount(processedText)
    if (calculated !== null) {
        return calculated
    }
    // -----------------------------

    // Priority 1: Check for number followed by currency indicator
    const currencyAmountMatch = processedText.match(/(\d+(\.\d{1,2})?)\s*(soles?|so|s\/\.|dólar(es)?|dolar(es)?|usd|euros?|eur|pesos?|mxn|cop|clp|ars|uyu|bolívar(es)?|bolivar(es)?|ves|yen(es)?|jpy|bucks|\$|€)\b/i)

    if (currencyAmountMatch && currencyAmountMatch[1]) {
        return parseFloat(currencyAmountMatch[1])
    }

    // Priority 1.5: Handles "veinte con cincuenta" -> 20.50 AFTER textToNumber conversion 
    // (textToNumber converts words, but "20 con 50" might remain if "con" isn't handled)
    // actually textToNumber doesn't handle "con". Let's handle it here if it looks like "Number con Number"
    const decimalMatch = processedText.match(/(\d+)\s+con\s+(\d+)/i)
    if (decimalMatch) {
        return parseFloat(`${decimalMatch[1]}.${decimalMatch[2]}`)
    }

    // Priority 2: Default to first number found
    const match = processedText.match(/\d+(\.\d{1,2})?/)
    return match ? parseFloat(match[0]) : 0
}

/**
 * Splits text into multiple transactions based on connectors AND implicit patterns.
 * Supports: "y", "también", "además", "luego", "después", "otro", "una más", commas, periods.
 */
export function splitMultipleTransactions(text: string): string[] {
    // Connectors: split by these but heal segments that have no number (attach to next)
    const connectors = /[\.\;\n]|\s+(y\s+|e\s+|ni\s+|también\s+|tambien\s+|además\s+|ademas\s+|luego\s+|despues\s+|después\s+|entonces\s+|otro\s+|otra\s+|una\s+más\s+|una\s+mas\s+|otro\s+gasto\s+|otra\s+compra\s+|,\s*)/gi

    const rawSegments = text.split(connectors).map(s => s.trim()).filter(seg => seg.length > 0)

    const connectorWords = ['y', 'e', 'ni', 'también', 'tambien', 'además', 'ademas', 'luego', 'despues', 'después', 'entonces', 'otro', 'otra', 'mas', 'más']
    const filtered = rawSegments.filter(seg => !connectorWords.includes(seg.toLowerCase()))

    const healedSegments: string[] = []
    let buffer = ""

    for (let i = 0; i < filtered.length; i++) {
        const seg = filtered[i]
        const hasNumber = /\d+/.test(seg)

        if (hasNumber) {
            if (buffer) {
                healedSegments.push(`${buffer} ${seg}`)
                buffer = ""
            } else {
                healedSegments.push(seg)
            }
        } else {
            buffer = buffer ? `${buffer} ${seg}` : seg
        }
    }

    if (buffer && healedSegments.length > 0) {
        healedSegments[healedSegments.length - 1] += ` ${buffer}`
    } else if (buffer && healedSegments.length === 0) {
        return [text]
    }

    return healedSegments
}

/**
 * Expands "N [descripción] de M" into N separate transaction phrases (e.g. "3 cafés de 5" -> 3 x "café 5").
 */
function expandRepeatedTransactions(segments: string[]): string[] {
    const result: string[] = []
    const repeatRegex = /^(\d+)\s+(.+?)\s+(?:de|por|x)\s+(\d+(?:\.\d{1,2})?)(?:\s|$)/i

    for (const seg of segments) {
        const m = seg.trim().match(repeatRegex)
        if (m) {
            const count = Math.min(parseInt(m[1], 10), 20)
            const desc = m[2].trim()
            const amount = m[3]
            for (let i = 0; i < count; i++) {
                result.push(`${desc} ${amount}`)
            }
        } else {
            result.push(seg)
        }
    }
    return result
}

/**
 * Main parser: converts voice text to structured transaction(s)
 */
export function parseVoiceToTransactions(text: string): ParsedTransaction[] {
    // PROTECT NUMBER CONNECTORS ("treinta y cinco") BEFORE SPLITTING
    // We replace " y " with "##Y##" if it is surrounded by number words
    // Actually, simpler approach: we run logic on the FULL text first to convert "treinta y cinco" -> "35".
    // THEN we split.

    let processedGlobalText = text.toLowerCase()

    // 1. Convert Slang Globally
    processedGlobalText = processedGlobalText.replace(/\bchina\b/g, '0.50')
    processedGlobalText = processedGlobalText.replace(/\bferro\b/g, '0.10')
    processedGlobalText = processedGlobalText.replace(/\bquina\b/g, '0.50')
    processedGlobalText = processedGlobalText.replace(/\blucas\b/g, 'soles')
    processedGlobalText = processedGlobalText.replace(/\bmangos\b/g, 'soles')
    processedGlobalText = processedGlobalText.replace(/\bcocos\b/g, 'dólares')

    // 2. Resolve ALL Number Phrases Globally (Recursively solve "treinta y cinco" -> "35")
    const numberWordsSimple = ['un', 'una', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve',
        'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'dieciseis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte',
        'veintiuno', 'veintidos', 'veintidós', 'veintitres', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiseis', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve',
        'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa', 'cien', 'ciento', 'doscientos',
        'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos',
        'mil', 'millon', 'millones', 'y'
    ]
    const phraseRegex = new RegExp(`\\b(${numberWordsSimple.join('|')})(\\s+(${numberWordsSimple.join('|')}))+\\b`, 'gi')

    processedGlobalText = processedGlobalText.replace(phraseRegex, (match) => {
        const val = textToNumber(match)
        return val ? val.toString() : match
    })

    // 3. Resolve Single Number Words Globally (Fix for "veintitrés", "ocho", "dos")
    // This ensures splitMultipleTransactions sees digits even for single words
    const singleWordRegex = new RegExp(`\\b(${numberWordsSimple.join('|')})\\b`, 'gi')
    processedGlobalText = processedGlobalText.replace(singleWordRegex, (match) => {
        const val = textToNumber(match)
        return val ? val.toString() : match
    })

    const segments = splitMultipleTransactions(processedGlobalText)
    const expandedSegments = expandRepeatedTransactions(segments)
    const transactions: ParsedTransaction[] = []

    for (const segment of expandedSegments) {
        const amount = extractAmount(segment)

        // Limpieza de descripción ANTES para verificar si hay texto
        let description = segment
            .replace(/\d+(\.\d{1,2})?/g, '') // Remove numbers
            .replace(/soles?|so|s\/\.|dólar(es)?|dolar(es)?|usd|euros?|eur|pesos?|mxn|cop|clp|ars|uyu|bolívar(es)?|bolivar(es)?|ves|yen(es)?|jpy|bucks|\$|€/gi, '') // Remove currency words globally
            .replace(/gast[éeó]|compr[éeó]|pag[uéó]|ingres[óo]|cobr[éeó]/gi, '') // Remove verbs
            .replace(/\b(en|de|para|por|del|al)\b/gi, '') // Remove prepositions
            .trim()

        // ✨ NUEVA LÓGICA: Si NO hay monto pero el texto es claro (ej. "galletas" o "paseo"),
        // NO lo ignoramos. Lo insertamos con monto 0 para que el usuario pueda escribirlo manually en la UI final.
        if (amount === 0 && description.length < 2) continue // Solo ignorar si no hay cantidad Y la info textual es irrelevante

        // Detect type
        let type = detectTransactionType(segment)
        if (!type) {
            // Default to expense if not specified
            type = 'expense'
        }

        // Detect currency
        const currency = detectCurrency(segment)

        // Try advanced date parsing first
        let date = parseAdvancedDate(segment)

        // If no advanced date, use current date (default logic will handle "ayer", etc.)
        if (!date) {
            date = todayLocal()
        }

        // Capitalize first letter
        if (description) {
            description = description.charAt(0).toUpperCase() + description.slice(1)
        } else {
            description = type === 'income' ? 'Ingreso' : 'Gasto'
        }

        // Detect category
        const suggestedCategory = detectCategoryFromText(segment) || undefined

        transactions.push({
            amount,
            description,
            type,
            date,
            currency,
            suggestedCategory
        })
    }

    return transactions
}
