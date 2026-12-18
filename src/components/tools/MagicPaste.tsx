import { useState, useEffect } from 'react'
import { ArrowRight, X, AlertCircle, HelpCircle, Sparkles, CheckCircle, FileText } from 'lucide-react'
import { Button } from '../ui/Button'

interface MagicPasteProps {
    onParse: (data: {
        amount: number
        description: string
        date?: string
        currency?: string
        documentType?: 'boleta' | 'factura' | 'recibo' | 'none'
        ruc?: string
        confidence?: number
    }) => void
    // When true, the paste panel opens automatically on mount (used by the App Shortcut)
    autoOpen?: boolean
}

// ─────────────────────────────────────────────────────────────────────────────
// TURBO PARSER ENGINE — Internacionalizado
//
// Soporta formatos de texto del mundo real en LATAM, España y más:
//   • SMS/notificaciones bancarias: BCP, BBVA, Interbank, Scotiabank, Santander,
//     BBVA México, Bancolombia, Nequi, Davivienda, Banco Estado, Bradesco, etc.
//   • Wallets digitales: Yape, Plin, Mercado Pago, Nequi, Bizum, OXXO Pay,
//     PayPal, Clip, Khipu, Tunki, etc.
//   • Delivery/apps: Rappi, Uber Eats, Pedidos Ya, iFood
//   • Comprobantes fiscales: Boleta (Perú), Factura (CFDI MX, electrónica LATAM),
//     Nota de venta, Recibo, RUC, RFC, NIT, CUIT
//   • Formatos de fecha: ISO, DD/MM/YY, "25 de enero de 2025", "jan 25"
//   • Monedas: PEN, USD, EUR, COP, CLP, MXN, ARS, BRL, BOB, UYU, PYG, VES
// ─────────────────────────────────────────────────────────────────────────────
function parseMagicText(raw: string): {
    amount: number
    description: string
    date: string
    currency: string
    documentType: 'boleta' | 'factura' | 'recibo' | 'none'
    taxId: string       // RUC (PE) / RFC (MX) / NIT (CO) / CUIT (AR) / CNPJ (BR)
    confidence: number  // 0–100
} | null {

    const text = raw.toLowerCase()
    let confidence = 50

    // ── 1. CURRENCY DETECTION ─────────────────────────────────────────────────
    let currency = 'PEN'

    // Specific symbols / codes first (order matters — more specific before generic)
    if (/\bbrl\b|r\$|reais?/i.test(text)) { currency = 'BRL' }
    else if (/\bcop\b|pesos?\s+colom/i.test(text)) { currency = 'COP' }
    else if (/\bclp\b|pesos?\s+chilen/i.test(text)) { currency = 'CLP' }
    else if (/\bmxn\b|pesos?\s+mexic|\bcfdi\b/i.test(text)) { currency = 'MXN' }
    else if (/\bars\b|pesos?\s+argent/i.test(text)) { currency = 'ARS' }
    else if (/\buyu\b|pesos?\s+urugua/i.test(text)) { currency = 'UYU' }
    else if (/\bpyg\b|guaraní|guarani/i.test(text)) { currency = 'PYG' }
    else if (/\bbob\b|boliviano/i.test(text)) { currency = 'BOB' }
    else if (/\bves\b|bolívar|bolivar/i.test(text)) { currency = 'VES' }
    else if (/\busd\b|dólar|dolar|us\$|\$\s*\d|\bbusd\b/i.test(text)) { currency = 'USD' }
    else if (/\beur\b|euro|€/i.test(text)) { currency = 'EUR' }
    else if (/s\/\.?|soles?\b|\bpen\b/i.test(text)) { currency = 'PEN' }
    // If no match, try to infer from bank/wallet brand
    else if (/nequi|daviplata|bancolombia/i.test(text)) { currency = 'COP' }
    else if (/spei|banamex|banorte|coppel/i.test(text)) { currency = 'MXN' }
    else if (/pix\b|bradesco|itaú|nubank/i.test(text)) { currency = 'BRL' }
    else if (/bizum|ing\s+direct|santander\s+es/i.test(text)) { currency = 'EUR' }

    // ── 2. AMOUNT EXTRACTION — 7 strategies in priority order ─────────────────
    let amount = 0

    // Helper: clean and parse a number string
    const parseNum = (s: string) => {
        // Handle European notation: 1.234,56 → 1234.56
        if (/\d\.\d{3},\d/.test(s)) return parseFloat(s.replace(/\./g, '').replace(',', '.'))
        // Handle US notation with commas: 1,234.56 → 1234.56
        if (/\d,\d{3}\./.test(s)) return parseFloat(s.replace(/,/g, ''))
        // Simple comma-decimal: 34,50 → 34.50
        return parseFloat(s.replace(',', '.'))
    }

    // Strategy A — Currency prefix:  S/. 150.00 | R$ 45 | $ 200 | €80 | MXN 300
    const patA = raw.match(/(?:s\/\.?\s*|r\$\s*|us\$\s*|mxn\s*|cop\s*|clp\s*|brl\s*|ars\s*|uyu\s*|bob\s*|ves\s*|usd\s*|eur\s*|€\s*|\$\s*)([\d.,]+)/i)
    if (patA) { const v = parseNum(patA[1]); if (v > 0) amount = v }

    // Strategy B — Keyword + amount:  total: 89.50 | monto S/34 | importe $120
    if (!amount) {
        const patB = raw.match(/(?:total|monto|importe|precio|valor|cobrado|debitado?|cargado?|pagaste|abono|transferencia?)\s*[:\-]?\s*(?:[A-Z$€£R]{1,4}\/?.?\s*)?([\d.,]+)/i)
        if (patB) { const v = parseNum(patB[1]); if (v > 0) amount = v }
    }

    // Strategy C — Bank notification patterns (any country):
    //   BCP: "Consumo S/. 200" | BBVA: "Cargo de $50" | Bancolombia: "Pago de $30"
    if (!amount) {
        const patC = raw.match(/(?:consumo|cargo|retiro|compra|débito|debito|pago|cobro|recarga|abono)\s+(?:de\s+)?(?:[A-Z$€£R]{1,4}\/?.?\s*)?([\d.,]+)/i)
        if (patC) { const v = parseNum(patC[1]); if (v > 0) amount = v }
    }

    // Strategy D — Digital wallets: Yape/Plin/Nequi/Bizum/Mercado Pago
    //   "Te enviaron S/ 50" | "Recibiste $120" | "Enviaste 30,00"
    if (!amount) {
        const patD = raw.match(/(?:recibiste|enviaste|te enviaron|transferiste|te hicieron llegar|te pagaron|recibido)\s+(?:[A-Z$€£R]{1,4}\/?.?\s*)?([\d.,]+)/i)
        if (patD) { const v = parseNum(patD[1]); if (v > 0) amount = v }
    }

    // Strategy E — Total line in boleta/factura/receipt:
    //   "Total a pagar S/ 94.40" | "TOTAL $1,234.00" | "Total EUR 45,00"
    if (!amount) {
        const patE = raw.match(/total\s+(?:a\s+pagar\s+)?(?:[A-Z$€£R]{1,4}\/?.?\s*)?([\d.,]+)/i)
        if (patE) { const v = parseNum(patE[1]); if (v > 0) amount = v }
    }

    // Strategy F — Delivery/e-commerce apps:
    //   "Tu pedido costó $38" | "Cobramos MXN 250" | "Tu compra: $180"
    if (!amount) {
        const patF = raw.match(/(?:costó|costo|pedido|delivery|comanda|cobramos|tu\s+compra)\s*[:\-]?\s*(?:[A-Z$€£R]{1,4}\/?.?\s*)?([\d.,]+)/i)
        if (patF) { const v = parseNum(patF[1]); if (v > 0) amount = v }
    }

    // Strategy G — PIX (Brazil) and SPEI (Mexico):
    //   "Pix recebido: R$120,00" | "SPEI recibido $5,000"
    if (!amount) {
        const patG = raw.match(/(?:pix|spei)\s+(?:recebido|enviado|recibido)?\s*[:\-]?\s*(?:[A-Z$€£R]{1,4}\/?.?\s*)?([\d.,]+)/i)
        if (patG) { const v = parseNum(patG[1]); if (v > 0) amount = v }
    }

    // Strategy H — Loose fallback: first realistic number in the text
    if (!amount) {
        const nums = raw.match(/\b(\d{1,7}(?:[.,]\d{1,3})?)\b/g) || []
        for (const n of nums) {
            const v = parseNum(n)
            if (v > 0 && v < 10_000_000) { amount = v; confidence -= 20; break }
        }
    }

    if (amount === 0) return null
    confidence += 20

    // ── 3. DATE EXTRACTION ────────────────────────────────────────────────────
    const now = new Date()
    let date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

    const monthMap: Record<string, number> = {
        // Spanish
        ene: 0, enero: 0, feb: 1, febrero: 1, mar: 2, marzo: 2, abr: 3, abril: 3,
        may: 4, mayo: 4, jun: 5, junio: 5, jul: 6, julio: 6, ago: 7, agosto: 7,
        sep: 8, septiembre: 8, oct: 9, octubre: 9, nov: 10, noviembre: 10, dic: 11, diciembre: 11,
        // Portuguese (Brazil)
        jan: 0, fev: 1, març: 2, abr_: 3, mai: 4, junho: 5, julho: 6, ago_: 7,
        set: 8, out: 9, nov_: 10, dez: 11,
        // English
        january: 0, february: 1, march: 2, april: 3, june: 5, july: 6,
        august: 7, september: 8, october: 9, november: 10, december: 11,
    }

    // ISO 2024-12-25
    const dateISO = raw.match(/(\d{4})-(\d{2})-(\d{2})/)
    // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
    const dateDMY = raw.match(/(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/)
    // "25 de enero de 2025" | "25 jan 2025" | "jan 25, 2025"
    const dateWordES = raw.match(/(\d{1,2})\s+(?:de\s+)?(ene|enero|feb|febrero|mar|marzo|abr|abril|may|mayo|jun|junio|jul|julio|ago|agosto|sep|septiembre|oct|octubre|nov|noviembre|dic|diciembre)[a-z]*\.?\s*(?:de\s+)?(\d{2,4})?/i)
    const dateWordEN = raw.match(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})[,\s]+(\d{4})/i)

    if (dateISO) {
        date = `${dateISO[1]}-${dateISO[2]}-${dateISO[3]}`
        confidence += 10
    } else if (dateDMY) {
        let d = parseInt(dateDMY[1]), m = parseInt(dateDMY[2]) - 1
        let y = parseInt(dateDMY[3])
        // Handle MM/DD/YYYY (US format) heuristic: if first number > 12, swap
        if (d > 12 && m < 12) { /* d is day, m is month — already correct */ }
        else if (m > 11) { [d, m] = [m + 1, d - 1] } // swap if month > 11
        if (y < 100) y += 2000
        if (m >= 0 && m <= 11 && d >= 1 && d <= 31) {
            date = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
            confidence += 10
        }
    } else if (dateWordES) {
        const d = parseInt(dateWordES[1])
        const mKey = dateWordES[2].toLowerCase().substring(0, 3)
        const m = monthMap[mKey] ?? -1
        let y = dateWordES[3] ? parseInt(dateWordES[3]) : new Date().getFullYear()
        if (y < 100) y += 2000
        if (m >= 0 && d >= 1 && d <= 31) {
            date = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
            confidence += 10
        }
    } else if (dateWordEN) {
        const mKey = dateWordEN[1].toLowerCase().substring(0, 3)
        const m = monthMap[mKey] ?? -1
        const d = parseInt(dateWordEN[2])
        const y = parseInt(dateWordEN[3])
        if (m >= 0 && d >= 1 && d <= 31) {
            date = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
            confidence += 10
        }
    }

    // ── 4. DOCUMENT TYPE DETECTION ────────────────────────────────────────────
    let documentType: 'boleta' | 'factura' | 'recibo' | 'none' = 'none'

    // Factura / Invoice: CFDI (MX), factura electrónica, FE (CO), NF (BR)
    if (/factura|fact\.|invoice|cfdi|nota\s+fiscal|nf-e|f\d{3}-\d+/i.test(text)) {
        documentType = 'factura'; confidence += 10
    }
    // Boleta (PE/CL) / Ticket / Tiquete
    else if (/boleta|bol\.|b\d{3}-\d+|ticket\s+de\s+venta|tiquete/i.test(text)) {
        documentType = 'boleta'; confidence += 10
    }
    // Recibo / Voucher / Comprobante genérico
    else if (/recibo|voucher|comprobante|constancia|nota\s+de\s+venta/i.test(text)) {
        documentType = 'recibo'; confidence += 5
    }

    // ── 5. TAX ID EXTRACTION ──────────────────────────────────────────────────
    // PE: RUC 11 digits | MX: RFC 12-13 chars | CO: NIT 9 digits | AR: CUIT 11 digits | BR: CNPJ 14/CPF 11
    let taxId = ''
    const rucMatch = raw.match(/\bR\.?U\.?C\.?\s*[:\-]?\s*(\d{11})\b/i)
    const rfcMatch = raw.match(/\bR\.?F\.?C\.?\s*[:\-]?\s*([A-Z]{3,4}\d{6}[A-Z0-9]{2,3})\b/i)
    const nitMatch = raw.match(/\bN\.?I\.?T\.?\s*[:\-]?\s*(\d{9,10})\b/i)
    const cuitMatch = raw.match(/\bC\.?U\.?I\.?T\.?\s*[:\-]?\s*(\d{2}-\d{8}-\d)\b/i)
    const cnpjMatch = raw.match(/\bCNPJ\s*[:\-]?\s*([\d.\-\/]{14,18})\b/i)
    const autoRUC = raw.match(/\b(10|15|16|17|20)\d{9}\b/) // bare Peru RUC

    if (rucMatch) { taxId = rucMatch[1]; confidence += 15 }
    else if (rfcMatch) { taxId = rfcMatch[1]; confidence += 15 }
    else if (nitMatch) { taxId = nitMatch[1]; confidence += 15 }
    else if (cuitMatch) { taxId = cuitMatch[1]; confidence += 15 }
    else if (cnpjMatch) { taxId = cnpjMatch[1]; confidence += 15 }
    else if (autoRUC) { taxId = autoRUC[0]; confidence += 10 }

    // ── 6. DESCRIPTION EXTRACTION ─────────────────────────────────────────────
    let description = ''

    // Strategy A — Explicit merchant prepositions (multi-language)
    //   "Compra en McDonald's" | "Pago a Saga" | "Pago en Netflix" | "Pedido de Rappi"
    const merchantPat = raw.match(
        /(?:compra\s+en|pago\s+(?:a|en)|consumo\s+en|cargo\s+en|pedido\s+(?:de|en)?|recarga\s+a|suscripci[oó]n\s+(?:a|en)|abono\s+a|purchase\s+at|payment\s+to)\s+([^,.\n\r]{3,40})/i
    )
    if (merchantPat) { description = merchantPat[1].trim(); confidence += 15 }

    // Strategy B — Digital wallet sender
    //   "De: Juan Pérez" | "Enviado por: Maria" | "From: Pedro"
    if (!description) {
        const senderPat = raw.match(/(?:de|from|de parte de|enviado por)\s*:\s*([^\n\r,]{3,30})/i)
        if (senderPat) description = `Transferencia de ${senderPat[1].trim()}`
    }

    // Strategy C — First non-numeric line (often the store name in a ticket)
    if (!description) {
        const firstLine = raw.split(/\n/)[0]?.trim()
        if (firstLine && firstLine.length >= 3 && firstLine.length <= 45 && /[a-záéíóúñüàèìòùâêîôûãõç]/i.test(firstLine) && !/\d{4,}/.test(firstLine)) {
            description = firstLine
        }
    }

    // Strategy D — Strip boilerplate and use what's left
    if (!description) {
        let clean = raw
            // Remove bank/wallet brand names
            .replace(/\b(?:bcp|interbank|bbva|scotiabank|banco\s+\w+|yape|plin|nequi|mercado\s*pago|rappi|uber\s*eats|pedidosya|ifood|daviplata|bancolombia|nequi|banamex|banorte|santander|bradesco|itaú|nubank|bizum|paypal|clip)\b/gi, '')
            // Remove banking boilerplate
            .replace(/\b(?:tu|su|se\sha|realizó|realizaste|autorizó|tarjeta|cuenta|nro|n°|ref|folio|autorizacion|fec|hora|operacion|constancia|voucher)\b/gi, '')
            // Remove amounts
            .replace(/(?:s\/\.?|r\$|us\$|mxn|cop|clp|ars|brl|usd|eur|€|£|\$)\s*[\d.,]+/gi, '')
            .replace(/\b\d{1,7}(?:[.,]\d{1,3})?\b/g, '')
            // Remove dates & times
            .replace(/\d{1,2}[\/\-\.]\d{1,2}(?:[\/\-\.]\d{2,4})?/g, '')
            .replace(/\d{2}:\d{2}(?::\d{2})?/g, '')
            // Remove tax IDs
            .replace(/\b(?:ruc|rfc|nit|cuit|cnpj)\b.*?\d+/gi, '')
            // Remove symbols and filler words
            .replace(/[*#\-_|=]+/g, ' ')
            .replace(/\b(?:el|la|los|las|un|una|del|al|por|con|monto|saldo|total|subtotal|igv|iva|itbms)\b/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim()

        if (clean.length >= 3) description = clean.substring(0, 40).trim()
    }

    // Final cleanup
    description = description.replace(/\s+/g, ' ').trim()
    if (description.length > 0) {
        description = description.charAt(0).toUpperCase() + description.slice(1)
    }
    if (description.length > 42) description = description.substring(0, 42).trim() + '…'
    if (!description || description.length < 2) description = 'Gasto importado'

    // Cap confidence
    confidence = Math.min(confidence, 98)

    return { amount, description, date, currency, documentType, taxId, confidence }
}

// ─────────────────────────────────────────────
// COMPONENT
// ─────────────────────────────────────────────
export function MagicPaste({ onParse, autoOpen = false }: MagicPasteProps) {
    const [isOpen, setIsOpen] = useState(false)
    const [text, setText] = useState('')
    const [error, setError] = useState('')
    const [preview, setPreview] = useState<ReturnType<typeof parseMagicText> | null>(null)

    // Auto-open panel when launched from the 'Copiado Inteligente' App Shortcut
    useEffect(() => {
        if (!autoOpen) return
        const timer = setTimeout(() => setIsOpen(true), 400)
        return () => clearTimeout(timer)
    }, [autoOpen])

    // Live preview as user types
    useEffect(() => {
        if (!text.trim()) { setPreview(null); return }
        setPreview(parseMagicText(text))
        setError('')
    }, [text])

    const handleCommit = (result: NonNullable<ReturnType<typeof parseMagicText>>) => {
        onParse({
            amount: result.amount,
            description: result.description,
            date: result.date,
            currency: result.currency,
            documentType: result.documentType !== 'none' ? result.documentType : undefined,
            ruc: result.taxId || undefined,
            confidence: result.confidence,
        })
        setIsOpen(false)
        setText('')
        setPreview(null)
    }

    const handleManualParse = () => {
        setError('')
        if (!text.trim()) return
        const result = parseMagicText(text)
        if (result) { handleCommit(result) }
        else { setError('No encontré un monto válido en el texto.') }
    }

    const handleMagicClick = async () => {
        try {
            const clipText = await navigator.clipboard.readText()
            if (clipText?.trim()) {
                const result = parseMagicText(clipText)
                if (result && result.confidence >= 60) {
                    handleCommit(result)
                    return
                }
                setText(clipText)
            }
            setIsOpen(true)
        } catch {
            setIsOpen(true)
        }
    }

    const confidenceColor = (c: number) =>
        c >= 80 ? 'text-emerald-600 dark:text-emerald-400'
            : c >= 55 ? 'text-amber-500 dark:text-amber-400'
                : 'text-red-500'

    const taxIdLabel = (id: string) => {
        if (/^\d{11}$/.test(id) && /^(10|15|16|17|20)/.test(id)) return `RUC: ${id}`
        if (/^[A-Z]{3,4}\d{6}/i.test(id)) return `RFC: ${id}`
        if (/^\d{9,10}$/.test(id)) return `NIT: ${id}`
        if (/^\d{2}-\d{8}-\d$/.test(id)) return `CUIT: ${id}`
        if (/[\d.\-\/]{14,}/.test(id)) return `CNPJ: ${id}`
        return id
    }

    const docTypeLabel: Record<string, string> = {
        boleta: '🧾 Boleta', factura: '📄 Factura', recibo: '📋 Recibo', none: ''
    }

    const SUPPORTED_FORMATS = [
        'SMS Banco', 'Yape / Plin', 'Nequi', 'PIX', 'SPEI', 'Bizum',
        'Boleta / Factura', 'WhatsApp', 'Uber Eats', 'Rappi', 'Correo'
    ]

    return (
        <div className="relative">
            {!isOpen && (
                <button
                    onClick={handleMagicClick}
                    type="button"
                    className="px-3 py-1.5 bg-gradient-to-r from-blue-500/10 to-indigo-500/10 text-blue-600 dark:text-blue-300 hover:from-blue-500/20 hover:to-indigo-500/20 rounded-lg transition-all text-xs font-black flex items-center gap-2 shadow-sm border border-blue-500/20"
                    title="Pegar automáticamente del portapapeles"
                >
                    <Sparkles size={14} className="text-blue-500" />
                    <span className="tracking-wide">Copiado Inteligente</span>
                </button>
            )}

            {isOpen && (
                <div className="absolute top-10 left-0 w-80 z-50 p-4 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-gray-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-200">
                    {/* Header */}
                    <div className="flex justify-between items-center mb-3">
                        <h4 className="text-sm font-black text-gray-900 dark:text-white flex items-center gap-2 uppercase tracking-tighter">
                            <Sparkles size={14} className="text-blue-500" />
                            Copiado Inteligente
                        </h4>
                        <button
                            onClick={() => { setIsOpen(false); setText(''); setPreview(null) }}
                            className="text-gray-400 hover:text-gray-500"
                            type="button"
                        >
                            <X size={14} />
                        </button>
                    </div>

                    {/* Supported format tags */}
                    <div className="flex flex-wrap gap-1 mb-2">
                        {SUPPORTED_FORMATS.map(tag => (
                            <span key={tag} className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40">
                                {tag}
                            </span>
                        ))}
                    </div>

                    <textarea
                        className="w-full text-xs p-2.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 mb-2 resize-none"
                        rows={4}
                        placeholder="Pega aquí el texto completo: boleta/factura escaneada, correo de cobro de Rappi, voucher de Yape/Transferencia..."
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        autoFocus
                    />

                    {/* Live Preview */}
                    {preview && (
                        <div className="mb-3 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-200 dark:border-emerald-900/30 space-y-1.5">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                                    <CheckCircle size={11} /> Vista Previa
                                </span>
                                <span className={`text-[10px] font-black ${confidenceColor(preview.confidence)}`}>
                                    {preview.confidence}% confianza
                                </span>
                            </div>
                            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                                <div>
                                    <span className="text-gray-400 dark:text-gray-500">Monto</span>
                                    <p className="font-black text-gray-900 dark:text-white">
                                        {preview.currency} {preview.amount.toFixed(2)}
                                    </p>
                                </div>
                                <div>
                                    <span className="text-gray-400 dark:text-gray-500">Fecha</span>
                                    <p className="font-black text-gray-900 dark:text-white">{preview.date}</p>
                                </div>
                                <div className="col-span-2">
                                    <span className="text-gray-400 dark:text-gray-500">Descripción</span>
                                    <p className="font-black text-gray-900 dark:text-white truncate">{preview.description}</p>
                                </div>
                                {preview.documentType !== 'none' && (
                                    <div className="flex items-center gap-1">
                                        <FileText size={10} className="text-indigo-500" />
                                        <span className="font-bold text-indigo-600 dark:text-indigo-400">
                                            {docTypeLabel[preview.documentType]}
                                        </span>
                                    </div>
                                )}
                                {preview.taxId && (
                                    <div>
                                        <span className="text-gray-400 dark:text-gray-500">ID Fiscal</span>
                                        <p className="font-mono font-bold text-gray-800 dark:text-gray-200 text-[10px]">
                                            {taxIdLabel(preview.taxId)}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* No result hint */}
                    {!preview && text.trim() && (
                        <div className="flex items-start gap-1 mb-3 text-[10px] text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-slate-800 p-2 rounded border border-gray-100 dark:border-slate-700">
                            <HelpCircle size={12} className="shrink-0 mt-0.5" />
                            <p>No se detectó un monto. Asegúrate de incluir el valor del pago en el texto.</p>
                        </div>
                    )}

                    {error && (
                        <div className="flex items-start gap-1.5 text-[10px] text-red-500 mb-2 bg-red-50 dark:bg-red-900/10 p-1.5 rounded">
                            <AlertCircle size={12} className="shrink-0 mt-0.5" />
                            <p>{error}</p>
                        </div>
                    )}

                    <Button
                        size="sm"
                        onClick={handleManualParse}
                        className="w-full h-8 text-xs"
                        type="button"
                        disabled={!text.trim() || !preview}
                    >
                        {preview
                            ? `Importar ${preview.currency} ${preview.amount.toFixed(2)}`
                            : 'Procesar'
                        }
                        <ArrowRight size={12} className="ml-1" />
                    </Button>
                </div>
            )}
        </div>
    )
}
