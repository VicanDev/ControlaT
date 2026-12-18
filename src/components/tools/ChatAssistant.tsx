import { useState, useRef, useEffect, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useWorld } from '../../context/WorldContext'
import { Send, X, Bot } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Input } from '../ui/Input'
import { transactionService } from '../../services/transactions'
import { debtService } from '../../services/debts'
import { budgetService } from '../../services/budgets'
import { subscriptionService } from '../../services/subscriptions'
import { useCurrency } from '../../context/CurrencyContext'
import { useProfile } from '../../context/ProfileContext'
import { useAuth } from '../../context/AuthContext'
import { hasAgentAccess } from '../../utils/tierConfig'
import { useGamification } from '../../features/gamification/context/GamificationContext'
import { supabase } from '../../services/supabase'
import type { Transaction, Budget, Subscription } from '../../types'
import { PremiumModal } from '../PremiumModal'
import { parseDateLocal } from '../../utils/dateParser'
import { extractDateFromText } from '../../utils/dateParser'
import { extractAmount, detectCategory, detectTransactionType, normalizeText } from '../../utils/nlpUtils'
import { isIOS } from '../../utils/device'
import { usePlatform } from '../../context/PlatformContext'

interface Message {
    id: string
    text: string
    sender: 'user' | 'bot'
    timestamp: Date
    action?: 'navigate' | 'toggle_theme' | 'none'
    actionLabel?: string
    actionPath?: string
}

const toLocalDateString = (date: Date): string => {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

export function ChatAssistant() {
    const { mode } = useWorld()
    const queryClient = useQueryClient()
    const navigate = useNavigate()
    const { user } = useAuth()
    const { format: formatMoney, symbol, currency } = useCurrency()
    const { isPremium, profile, isAdmin } = useProfile()
    const { hidePremiumLockUi } = usePlatform()
    const { checkMission } = useGamification()
    const agentAccess = hasAgentAccess(profile ?? null) || isPremium

    const [isOpen, setIsOpen] = useState(false)
    const [showPremiumModal, setShowPremiumModal] = useState(false)

    // Helper para pluralización simple de sustantivos/adjetivos
    const p = (singular: string, plural: string) => mode === 'joint' ? plural : singular

    // Auxiliar para pluralizar verbos y posesivos en modo Alianza (Latino)
    const plur = (term: 'su' | 'sus' | 'han' | 'tienen' | 'son' | 'están' | 'quieren' | 'pueden' | 'te' | 'tu') => {
        if (mode !== 'joint') {
            switch (term) {
                case 'su': return 'tu'
                case 'sus': return 'tus'
                case 'han': return 'has'
                case 'tienen': return 'tienes'
                case 'son': return 'eres'
                case 'están': return 'estás'
                case 'quieren': return 'quieres'
                case 'pueden': return 'puedes'
                case 'te': return 'te'
                case 'tu': return 'tu'
            }
        }
        return term
    }

    const [messages, setMessages] = useState<Message[]>([
        {
            id: '1',
            text: `¡Hola! Soy ${plur('su')} asistente ${p('IA', 'de Alianza')}. ¿Cómo ${plur('te')} puedo ayudar hoy con ${plur('sus')} finanzas ${p('personales', 'de equipo')}? 👫✨`,
            sender: 'bot',
            timestamp: new Date()
        }
    ])
    const [input, setInput] = useState('')
    const [isTyping, setIsTyping] = useState(false)
    const messagesEndRef = useRef<HTMLDivElement>(null)

    // Load data cache
    const [transactions, setTransactions] = useState<Transaction[]>([])
    const [debts, setDebts] = useState<any[]>([])
    const [budgets, setBudgets] = useState<Budget[]>([])
    const [subscriptions, setSubscriptions] = useState<Subscription[]>([])

    const loadData = useCallback(async () => {
        const txs = await transactionService.getTransactions(100, undefined, mode)
        const dbs = await debtService.getDebts(mode)
        const bgs = await budgetService.getBudgets(new Date(), {}, mode) 
        const subs = await subscriptionService.getSubscriptions(mode)

        setTransactions(txs)
        setDebts(dbs)
        setBudgets(bgs)
        setSubscriptions(subs)
    }, [mode])

    const scrollToBottom = useCallback(() => {
        const behavior: ScrollBehavior = isIOS() ? 'auto' : 'smooth'
        messagesEndRef.current?.scrollIntoView({ behavior })
    }, [])

    useEffect(() => {
        if (!isOpen) return
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            void loadData()
        }
        if (isIOS()) {
            const t = setTimeout(run, 400)
            return () => clearTimeout(t)
        }
        if (typeof requestIdleCallback !== 'undefined') {
            const id = requestIdleCallback(run, { timeout: 2500 })
            return () => cancelIdleCallback(id)
        }
        const t = setTimeout(run, 0)
        return () => clearTimeout(t)
    }, [isOpen, loadData])

    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible' || !isOpen) return
            void loadData()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [isOpen, loadData])

    // Listen for external open events (e.g. from FAB)
    useEffect(() => {
        const handleOpen = () => {
            setIsOpen(true)
            setTimeout(() => {
                const behavior: ScrollBehavior = isIOS() ? 'auto' : 'smooth'
                messagesEndRef.current?.scrollIntoView({ behavior })
            }, 300)
        }

        window.addEventListener('open-chat-assistant', handleOpen)
        return () => window.removeEventListener('open-chat-assistant', handleOpen)
    }, [])

    // 📣 Emit state changes to keep UI clean (hide FAB when chat is open)
    useEffect(() => {
        const event = new CustomEvent('chat-assistant-visibility', { detail: { isOpen } })
        window.dispatchEvent(event)
    }, [isOpen])

    useEffect(() => {
        scrollToBottom()
    }, [messages, scrollToBottom])

    const handleSend = async (e?: React.FormEvent, textOverride?: string) => {
        e?.preventDefault()

        // 🚨 STRICT PREMIUM GATE 🚨
        if (!isPremium && !isAdmin) {
            setShowPremiumModal(true)
            setMessages(prev => [...prev, {
                id: Date.now().toString(),
                text: "🔒 Función Premium. Gestiona tu suscripción en la web.",
                sender: 'bot',
                timestamp: new Date()
            }])
            return
        }

        const textToSend = textOverride || input
        if (!textToSend.trim()) return

        const userMsg: Message = { id: Date.now().toString(), text: textToSend, sender: 'user', timestamp: new Date() }
        setMessages(prev => [...prev, userMsg])
        setInput('')
        setIsTyping(true)

        // Allow async processing (thinking)
        setTimeout(async () => {
            let replyText = ""
            let action: any = null

            try {
                const rawReply = await processQuery(textToSend)
                replyText = rawReply

                // Check if reply is JSON (Action)
                if (rawReply.startsWith('{')) {
                    const parsed = JSON.parse(rawReply)
                    replyText = parsed.text
                    action = parsed
                }
            } catch (err) {
                console.error(err)
                replyText = "Tuve un error procesando eso. 😵"
            }

            const botMsg: Message = { id: (Date.now() + 1).toString(), text: replyText, sender: 'bot', timestamp: new Date() }
            setMessages(prev => [...prev, botMsg])
            setIsTyping(false)

            // Execute Action
            if (action?.action === 'navigate' && action.path) {
                setTimeout(() => navigate(action.path), 1000)
            }

            checkMission('USE_CHATBOT') // Gamification Trigger
        }, 800)
    }

    const processQuery = async (query: string): Promise<string> => {
        // Normalize text first (fix typos, clean spaces)
        const q = normalizeText(query.toLowerCase())
        const originalQuery = query

        // =========================================================
        // DEBT/LOAN COMMANDS - Priority (before transactions)
        // =========================================================

        // "Le presté 100 a Juan" / "Presté 50 a María"
        const loanMatch = q.match(/(?:le\s+)?prest[ée]\s+(\d+(?:[.,]\d+)?)\s+(?:a|de)\s+(.+)/i)
        if (loanMatch) {
            const amount = parseFloat(loanMatch[1].replace(',', '.'))
            const person = loanMatch[2].trim()

            try {
                await debtService.createDebt({
                    person,
                    amount,
                    type: 'receivable', // They owe you
                    auto_create_transaction: true
                })

                loadData()

                return `✅ 💰 ${p('Registré préstamo', 'Hemos registrado el préstamo')} de ${formatMoney(amount)} a ${person}. ${p('Tu saldo se actualizó', 'Vuestro saldo de equipo se actualizó')} y se creó el registro de deuda.`
            } catch (err) {
                return "Error registrando el préstamo."
            }
        }

        // "Me debe 100 Juan" / "Juan me debe 50"
        const owesMatch = q.match(/(?:(.+?)\s+)?me\s+debe\s+(\d+(?:[.,]\d+)?)(?:\s+(.+))?/i)
        if (owesMatch) {
            const person = owesMatch[1]?.trim() || owesMatch[3]?.trim() || 'Persona'
            const amount = parseFloat(owesMatch[2].replace(',', '.'))

            try {
                await debtService.createDebt({
                    person,
                    amount,
                    type: 'receivable',
                    auto_create_transaction: true
                })

                loadData()

                return `✅ 💰 ${p('Registré que', 'He registrado que')} ${person} ${p('te debe', 'les debe')} ${formatMoney(amount)}. ${p('Se actualizó tu saldo', 'Se actualizó su balance de equipo')}.`
            } catch (err) {
                return "Error registrando la deuda."
            }
        }

        // "Juan me pagó 50" / "Me pagó 50 Juan" / "Cobré 50 de Juan"
        const paidMeMatch = q.match(/(?:(.+?)\s+)?(?:me\s+pag[óo]|cobr[ée])\s+(\d+(?:[.,]\d+)?)(?:\s+(?:de\s+)?(.+))?/i)
        if (paidMeMatch && !q.includes('sueldo') && !q.includes('ingreso')) { // Avoid conflict with income transactions
            const person = paidMeMatch[1]?.trim() || paidMeMatch[3]?.trim()
            const amount = parseFloat(paidMeMatch[2].replace(',', '.'))

            if (person) {
                try {
                    // Find active debt from this person
                    const debts = await debtService.getDebts()
                    const activeDebt = debts.find(d =>
                        d.person.toLowerCase().includes(person.toLowerCase()) &&
                        d.type === 'receivable' &&
                        d.status === 'pending'
                    )

                    if (activeDebt) {
                        await debtService.recordPayment(activeDebt.id, amount, null)
                        loadData()

                        const remaining = Number(activeDebt.amount) - Number(activeDebt.paid_amount) - amount
                        if (remaining <= 0) {
                            return `✅ 💰 ${p('Registré pago', 'Hemos registrado el pago')} de ${formatMoney(amount)} de ${person}. ¡Deuda saldada! ${p('Se actualizó tu saldo', 'Su saldo se actualizó')}.`
                        } else {
                            return `✅ 💰 ${p('Registré pago', 'Hemos registrado el pago')} de ${formatMoney(amount)} de ${person}. Resta: ${formatMoney(remaining)}. ${p('Se actualizó tu saldo', 'Su saldo se actualizó')}.`
                        }
                    } else {
                        // Create as income transaction if no debt found
                        return `${p('No encontré una deuda activa', 'No he encontrado una deuda activa')} de ${person}. ¿${p('Quieres registrarlo', 'Queréis registrarlo')} como ingreso? Di "ingreso ${amount} de ${person}"`
                    }
                } catch (err) {
                    return "Error registrando el pago."
                }
            }
        }

        // "Debo 100 a Juan" / "Le debo 50 a María"
        const ownDebtMatch = q.match(/(?:le\s+)?debo\s+(\d+(?:[.,]\d+)?)\s+(?:a|de)\s+(.+)/i)
        if (ownDebtMatch) {
            const amount = parseFloat(ownDebtMatch[1].replace(',', '.'))
            const person = ownDebtMatch[2].trim()

            try {
                // For payables, we usually don't create transaction until you pay
                await debtService.createDebt({
                    person,
                    amount,
                    type: 'payable', // You owe them
                    auto_create_transaction: false // Don't affect balance yet
                })

                loadData()

                return `✅ 📝 ${p('Registré que debes', 'He registrado que debéis')} ${formatMoney(amount)} a ${person}. Cuando ${p('pagues', 'paguéis')}, dime "${p('Pagué', 'Pagamos')} ${amount} a ${person}".`
            } catch (err) {
                return "Error registrando la deuda."
            }
        }

        // "Pagué 50 a Juan" (paying back)
        const paidThemMatch = q.match(/pagu[ée]\s+(\d+(?:[.,]\d+)?)\s+(?:a|de)\s+(.+)/i)
        if (paidThemMatch && !q.includes('en') && !q.includes('por')) { // Avoid conflict with "pagué 50 en comida"
            const amount = parseFloat(paidThemMatch[1].replace(',', '.'))
            const person = paidThemMatch[2].trim()

            try {
                // Find active debt to this person
                const debts = await debtService.getDebts()
                const activeDebt = debts.find(d =>
                    d.person.toLowerCase().includes(person.toLowerCase()) &&
                    d.type === 'payable' &&
                    d.status === 'pending'
                )

                if (activeDebt) {
                    await debtService.recordPayment(activeDebt.id, amount, null)
                    loadData()

                    const remaining = Number(activeDebt.amount) - Number(activeDebt.paid_amount) - amount
                    if (remaining <= 0) {
                        return `✅ 💸 ${p('Registré pago', 'He registrado el pago')} de ${formatMoney(amount)} a ${person}. ¡Deuda saldada! ${p('Se actualizó tu saldo', 'Su balance se actualizó')}.`
                    } else {
                        return `✅ 💸 ${p('Registré pago', 'He registrado el pago')} de ${formatMoney(amount)} a ${person}. ${p('Debes', 'Deben')}: ${formatMoney(remaining)}. ${p('Se actualizó tu saldo', 'Su balance se actualizó')}.`
                    }
                } else {
                    // No active debt, fall through to regular transaction
                    return `${p('No encontré una deuda activa con', 'No he encontrado una deuda activa con')} ${person}. ¿${p('Quieres registrarlo', 'Queréis registrarlo')} como gasto? Di "${p('gasto', 'gastamos')} ${amount} en ${person}"`
                }
            } catch (err) {
                return "Error registrando el pago."
            }
        }

        // ---------------------------------------------------------
        // WRITE MODE (Create Transaction) - BEAST MODE 🚀
        // ---------------------------------------------------------

        // PHASE 1: Extract amount with multi-currency NLP support
        const { amount: extractedAmount, currency: detectedCurrency, cleanedText: textAfterAmount } = extractAmount(originalQuery)

        let amount: number | null = extractedAmount
        let rawDescription = textAfterAmount

        // PHASE 2: Fallback to regex if NLP didn't find amount
        if (!amount) {
            // Try Pattern 1: Keyword + Amount + Description
            let writeMatch = q.match(/(?:gasto|pago|pagué|compré|gasté|pagó|ingreso|cobré|cobre|recibí|recibi)\s+([\d.,]+)\s+(.+)/i)

            if (writeMatch) {
                const amountStr = writeMatch[1].replace(',', '.')
                amount = parseFloat(amountStr)
                rawDescription = writeMatch[2].trim()
            } else {
                // Try Pattern 2: Description + Amount
                const pattern2 = q.match(/^(.+?)\s+([\d.,]+)(?:\s+(.*))?$/i)
                if (pattern2) {
                    const amountStr = pattern2[2].replace(',', '.')
                    const potentialAmount = parseFloat(amountStr)

                    if (potentialAmount > 0 && potentialAmount < 100000) {
                        amount = potentialAmount
                        rawDescription = pattern2[1].trim() + (pattern2[3] ? ' ' + pattern2[3].trim() : '')
                    }
                }
            }
        }

        if (amount && amount > 0 && rawDescription) {
            // ============================================
            // SUPER SMART DATE INTELLIGENCE
            // ============================================

            // Use new smart parser to extract date and clean description
            const { date: parsedDate, cleanedText } = extractDateFromText(rawDescription)

            // parsedDate is NEVER null (defaults to today if no date found)
            // cleanedText has all date keywords removed

            const targetDate = parsedDate!
            const cleanDescription = cleanedText.replace(/\s+/g, ' ').trim()

            // Capitalize first letter for better presentation
            const finalDescription = cleanDescription.charAt(0).toUpperCase() + cleanDescription.slice(1)

            // -------------------------

            try {
                // ============================================
                // BEAST MODE: Smart Category Detection 🧠
                // ============================================

                // Try NLP-based category detection first (emojis + keywords)
                let categoryId: string | undefined
                const detectedCategoryName = detectCategory(originalQuery)

                // Fetch categories from DB
                const { data: categories } = await supabase.from('categories').select('id, name').limit(50)

                if (detectedCategoryName) {
                    // Try exact match first
                    categoryId = categories?.find(c => c.name === detectedCategoryName)?.id
                }

                // Match category by DB names
                if (!categoryId) {
                    const matchedCat = categories?.find(c => cleanDescription.toLowerCase().includes(c.name.toLowerCase()))
                    if (matchedCat) categoryId = matchedCat.id
                }

                // LEVEL 3 FAREWELL: Historical Intelligence 🧠
                // If still no category, look at past user behavior
                if (!categoryId) {
                    const similarTx = transactions.find(t =>
                        t.description.toLowerCase().includes(cleanDescription.toLowerCase()) ||
                        cleanDescription.toLowerCase().includes(t.description.toLowerCase())
                    )
                    if (similarTx && similarTx.category_id) {
                        categoryId = similarTx.category_id
                    }
                }

                // Final fallback: "Otros" or first category
                if (!categoryId) {
                    categoryId = categories?.find(c => c.name === 'Otros' || c.name === 'General')?.id || categories?.[0]?.id
                }

                if (!categoryId) return `Error: ${p('No encontré categorías', 'No he encontrado categorías')} para asignar la transacción. 🛑`
                if (!user) return `Error: ${p('No se pudo identificar al usuario', 'No os he podido identificar')}.`

                // Detect transaction type (income vs expense) using NLP
                const transactionType = detectTransactionType(originalQuery)

                await transactionService.addTransaction({
                    amount,
                    description: finalDescription,
                    category_id: categoryId,
                    date: toLocalDateString(targetDate),
                    type: transactionType,
                    user_id: user.id,
                    currency: (detectedCurrency as any) || undefined,
                    world: mode 
                })

                queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
                queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
                queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
                loadData()

                // Format friendly date reply with type emoji
                const dateOptions: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }
                const dateStr = targetDate.toLocaleDateString('es-ES', dateOptions)

                const typeEmoji = transactionType === 'income' ? '💰' : '💸'
                const personPrefix = mode === 'joint' ? '¡Listo! Hemos registrado' : '¡Listo! Registré'
                const typeText = transactionType === 'income' ? 'ingreso' : 'gasto'
                const categoryEmoji = detectedCategoryName ? ' 🎯' : ''

                return `✅ ${typeEmoji} ${personPrefix} ${formatMoney(amount)} como ${typeText} en "${finalDescription}"${categoryEmoji} con fecha: ${dateStr}.`
            } catch (err) {
                console.error('Transaction save error:', err)
                return "Hubo un error guardando la transacción. Intenta de nuevo."
            }
        }


        // ---------------------------------------------------------
        // READ MODES & ANALYTICS
        // ---------------------------------------------------------

        // 0. Cerebro de Agentes — resumen de insights en el chat
        if ((q.includes('agentes') || q.includes('cerebro') || q.includes('dream team') || q.includes('resumen del equipo') || q.includes('qué dicen mis agentes') || q.includes('que dicen mis agentes') || q.includes('insights') || q.includes('alertas del equipo')) && !q.includes('qué es') && !q.includes('que es')) {
            if (!agentAccess) {
                return `${p('El análisis inteligente (dónde se te va la plata, cuántos días te alcanza, suscripciones) es parte de ControlaTodo. Desbloquea también presupuestos, metas y más.', 'El análisis inteligente de equipo (dónde se les va el dinero, suscripciones compartidas) es parte de ControlaTodo. Desbloqueen también sus presupuestos de Pareja.')}`
            }
            const cached = queryClient.getQueryData<{ results: unknown[] }>(['agent-insights', user?.id, currency, agentAccess])
            const results = (cached?.results ?? []) as Array<{ agentName: string; title: string; description: string; severity: string; metric?: string }>
            if (results.length === 0) {
                return "Aún no tengo el resumen del análisis. Abre la Vista General para que se actualice y vuelve a preguntar, o di \"Ir a Vista General\" para ver el panel completo."
            }
            const severityEmoji: Record<string, string> = { critical: '🚨', warning: '⚠️', success: '✅', info: 'ℹ️' }
            let reply = `🧠 **Análisis** (${results.length} aviso${results.length !== 1 ? 's' : ''}):\n\n`
            results.slice(0, 8).forEach((r) => {
                const em = severityEmoji[r.severity] || '•'
                reply += `${em} **${r.agentName}:** ${r.title}\n   ${r.description}\n`
                if (r.metric) reply += `   → ${r.metric}\n`
            })
            if (results.length > 8) reply += `\n... y ${results.length - 8} más.\n`
            reply += `\n💡 ${p('Di "Ir a Vista General" para ver el panel completo.', 'Di "Ir a Alianza" para ver su panel de equipo.')}`
            return reply
        }

        // 1. Total Expenses / Income & Category Queries
        if (q.includes('gastos') || q.includes('gaste') || q.includes('gasto') || q.includes('egresos') || q.includes('cuanto gaste') || q.includes('he gastado')) {
            const expenses = transactions.filter(t => t.type === 'expense')
            if (q.includes('total') || q.includes('mes') || q.includes('todo') || q === 'cuanto gaste' || q === 'mis gastos') {
                const total = expenses.reduce((acc, t) => acc + (Number(t.amount) * (Number(t.exchange_rate) || 1)), 0)
                return `${p('El total de tus gastos registrados es', 'El total de sus gastos de equipo registrados es')} ${formatMoney(total)}.`
            }

            // Detect category or search keyword
            const detectedCategoryName = detectCategory(originalQuery)
            const cleanWords = q
                .replace(/gastos|gaste|gasto|egresos|cuanto|he|gastado|en|de|mi|mis|el|la|los|las|[¿?.,!]/g, ' ')
                .trim()
                .split(/\s+/)
                .filter(w => w.length > 0)

            const searchTarget = cleanWords[0] || detectedCategoryName?.toLowerCase()

            if (searchTarget || detectedCategoryName) {
                const matches = expenses.filter(t => {
                    const catName = t.category?.name ? normalizeText(t.category.name) : ''
                    const desc = t.description ? normalizeText(t.description) : ''
                    return (
                        (detectedCategoryName && (catName.includes(normalizeText(detectedCategoryName)) || desc.includes(normalizeText(detectedCategoryName)))) ||
                        (searchTarget && (catName.includes(searchTarget) || desc.includes(searchTarget)))
                    )
                })

                const displayName = detectedCategoryName || searchTarget || "este concepto"
                if (matches.length > 0) {
                    const sum = matches.reduce((acc, t) => acc + (Number(t.amount) * (Number(t.exchange_rate) || 1)), 0)
                    return `💸 ${p('Has gastado un total de', 'Habéis gastado un total de')} **${formatMoney(sum)}** en **${displayName}** (en ${matches.length} transacciones).`
                }
                return `ℹ️ ${p('No tienes gastos registrados aún en', 'No tenéis gastos registrados aún en')} **${displayName}** (total: ${formatMoney(0)}).`
            }
        }

        // 2. Balance
        if (q.includes('saldo') || q.includes('balance') || q.includes('tengo')) {
            const income = transactions.filter(t => t.type === 'income').reduce((acc, t) => acc + (Number(t.amount) * (Number(t.exchange_rate) || 1)), 0)
            const expense = transactions.filter(t => t.type === 'expense').reduce((acc, t) => acc + (Number(t.amount) * (Number(t.exchange_rate) || 1)), 0)
            return `${p('Tu saldo actual es', 'Su saldo de Pareja actual es')} ${formatMoney(income - expense)}.`
        }

        // 3. Debts
        if (q.includes('deuda') || q.includes('debo') || q.includes('deben')) {
            const iOwe = debts.filter(d => d.type === 'payable' && d.status === 'pending')
            const theyOwe = debts.filter(d => d.type === 'receivable' && d.status === 'pending')

            if (q.includes('debo')) {
                const total = iOwe.reduce((acc, d) => acc + (d.amount - d.paid_amount), 0)
                return `${p('Debes un total de', 'Debéis un total de')} ${formatMoney(total)}.`
            }
            if (q.includes('deben') || q.includes('prestar') || q.includes('presté')) {
                const total = theyOwe.reduce((acc, d) => acc + (d.amount - d.paid_amount), 0)
                return `${p('Te deben un total de', 'Os deben un total de')} ${formatMoney(total)}.`
            }
            return `${p('Tienes', 'Tenéis')} ${iOwe.length} deudas por pagar y ${theyOwe.length} préstamos por cobrar.`
        }

        // 4. Enhanced Help Menu
        if (q.includes('ayuda') || q.includes('help') || q.includes('qué puedes hacer')) {
            return `🤖 **Asistente IA - Comandos Disponibles:**

📝 **${p('Registrar Gastos', 'Registrar Gastos de Equipo')}:**
• "${p('Gasto 15 taxi', 'Gastamos 15 taxi')}"
• "${p('Pagué 50 en luz', 'Pagamos 50 en luz')}"
• "Café 4.50"

⚡ **Funciones Smart:**
• "Registro express por WhatsApp" (Info)
• "Widgets de acceso rápido" (Info)
• "${p('Análisis de mi salud financiera', 'Análisis de nuestra salud financiera')}"

📊 **Consultas:**
• "¿Cuánto ${p('gasté', 'hemos gastado')} en comida?"
• "${p('Mi saldo actual', 'Nuestro saldo de Alianza')}"
• "Gasto más alto"
• "Comparar con mes pasado"
• "Qué dicen mis agentes" (${p('resumen del análisis', 'resumen de equipo')})

🗓️ **Filtros:**
• "Gastos de hoy"
• "Total de ayer"
• "Gastos esta semana"

🚀 **Navegación Total:**
• "Ir a Impuestos"
• "Ver Eventos"
• "Abrir Lista de Compras"
• "Logros y Niveles"
• "Cuenta Mancomunada"
• "Reportes Avanzados"

💎 **Gestión de Cuentas:**
• "${p('Ver mis Tarjetas', 'Ver nuestras Tarjetas')}"
• "Presupuestos"
• "Pagos Recurrentes"

¡${p('Prueba', 'Probad')} mencionar cualquier sección! 🧠
${isAdmin ? "\n👑 **Comandos Admin:**\n• 'Panel Admin'\n• 'Usuarios registrados'" : ""}
`;
        }

        // Simple greetings
        if (q.includes('hola')) {
            return "¡Hola! 👋 Pregúntame sobre tus finanzas o escribe 'ayuda' para ver todo lo que puedo hacer.";
        }

        // 5. Fun / Gamification (Dynamic Tips Engine 💡)
        if (q.includes('consejo') || q.includes('tip') || q.includes('recomiendame') || q.includes('recomendación')) {
            const tips = [
                "💡 **La Regla 50/30/20:** Intenta destinar 50% a necesidades, 30% a gustos y 20% a ahorro/inversión.",
                "💡 **Págate a ti primero:** Apenas recibas tu sueldo, separa tu ahorro ANTES de pagar cualquier otra cosa.",
                "💡 **Gastos Hormiga:** Ese café diario de 10 unidades de tu moneda te cuesta 3,650 al año. ¿Vale la pena?",
                "💡 **Fondo de Emergencia:** Tu primera meta debe ser juntar 3 meses de gastos básicos para imprevistos.",
                "💡 **No compres por impulso:** Si quieres algo caro, espera 72 horas. Si aún lo quieres, cómpralo.",
                "💡 **Invierte, no solo ahorres:** La inflación se come tus ahorros. Busca opciones de bajo riesgo para empezar.",
                "💡 **Revisa tus suscripciones:** ¿Realmente usas ese streaming? Cancelar una suscripción es dinero 'gratis' al mes.",
                "💡 **Usa la tarjeta de crédito a tu favor:** Solo gasta lo que puedes pagar a fin de mes para ganar puntos sin pagar intereses.",
                "💡 **Diversifica:** 'No pongas todos los huevos en la misma canasta'. Aplica para inversiones y fuentes de ingreso.",
                "💡 **El tiempo es dinero:** Automatiza tus pagos y ahorros para no perder tiempo (ni pagar moras por olvido).",
                "💡 **Salud es riqueza:** Un chequeo médico preventivo es más barato que una urgencia. Cuídate.",
                "💡 **Define tu 'Porqué':** Ahorrar es aburrido si no tienes una meta emocionante (viaje, casa, libertad).",
                "💡 **Compra calidad:** A veces 'lo barato sale caro'. Un buen par de zapatos dura más que tres baratos.",
                "💡 **Aprende a decir NO:** No tienes que ir a todas las salidas ni poner dinero en todos los regalos grupales."
            ];
            const randomTip = tips[Math.floor(Math.random() * tips.length)];
            return `${randomTip}\n\n(${p('Pregúntame', 'Preguntadme')} de nuevo para otro consejo 😉)`;
        }

        // 6. Purchase Simulator / Savings Goal
        if ((q.includes('comprar') || q.includes('ahorrar')) && /\d/.test(q)) {
            const match = q.match(/\d+/);
            if (match) {
                const targetAmount = parseInt(match[0], 10);
                const totalIncome = transactions.filter(t => t.type === 'income').reduce((acc, t) => acc + (Number(t.amount) * (Number(t.exchange_rate) || 1)), 0)
                const totalExpense = transactions.filter(t => t.type === 'expense').reduce((acc, t) => acc + (Number(t.amount) * (Number(t.exchange_rate) || 1)), 0)
                const currentBalance = totalIncome - totalExpense;

                if (currentBalance >= targetAmount) {
                    return `¡Buenas noticias! ${p('Tu saldo actual es', 'Su saldo actual es')} ${formatMoney(currentBalance)}, así que ya ${p('te alcanza', 'les alcanza')} para comprar eso de ${formatMoney(targetAmount)}. 🎉`;
                } else {
                    const missing = targetAmount - currentBalance;
                    const estimatedMonthlySavings = totalIncome > 0 ? (totalIncome * 0.2) : 100;

                    if (estimatedMonthlySavings <= 0) {
                        return `Actualmente te faltan ${formatMoney(missing)}. Para lograrlo, necesitas generar más ingresos o reducir gastos.`;
                    }

                    const months = Math.ceil(missing / estimatedMonthlySavings);
                    return `Para llegar a ${formatMoney(targetAmount)}, ${p('te faltan', 'os faltan')} ${formatMoney(missing)}. Si ${p('ahorras', 'ahorráis')} aprox. ${formatMoney(estimatedMonthlySavings)} al mes, lo ${p('lograrías', 'lograríais')} en unos ${months} meses. 🚀`;
                }
            }
        }

        // 7. Advanced Analytics (Max, Top Category, Average)
        // 7a. Max Expense
        if (q.includes('más alto') || q.includes('mas alto') || q.includes('más caro') || q.includes('mas caro')) {
            const expenses = transactions.filter(t => t.type === 'expense');
            if (expenses.length === 0) return `${p('No tienes gastos registrados aún', 'No tenéis gastos registrados aún en el equipo')}.`;

            const max = expenses.reduce((prev, current) => {
                const prevVal = Number(prev.amount) * (Number(prev.exchange_rate) || 1)
                const currVal = Number(current.amount) * (Number(current.exchange_rate) || 1)
                return prevVal > currVal ? prev : current
            });
            const maxVal = Number(max.amount) * (Number(max.exchange_rate) || 1)
            return `${p('Tu gasto más alto registrado fue de', 'Su gasto en pareja más alto fue de')} ${formatMoney(maxVal)} en "${max.description || max.category?.name}".`;
        }

        // 7b. Top Category
        if (q.includes('en qué gasto más') || q.includes('en que gasto mas') || q.includes('categoría')) {
            const expenses = transactions.filter(t => t.type === 'expense');
            const catTotals: Record<string, number> = {};

            expenses.forEach(t => {
                const catName = t.category?.name || 'Otros';
                catTotals[catName] = (catTotals[catName] || 0) + (Number(t.amount) * (Number(t.exchange_rate) || 1));
            });

            let maxCat = '';
            let maxVal = 0;
            Object.entries(catTotals).forEach(([cat, val]) => {
                if (val > maxVal) {
                    maxVal = val;
                    maxCat = cat;
                }
            });

            if (maxCat) {
                return `Tu categoría principal es "${maxCat}" con un total de ${formatMoney(maxVal)}. 📉`;
            } else {
                return "Necesito más datos para saber cuál es tu categoría principal.";
            }
        }

        // 👑 NIVEL SUPREMO: Asesor Financiero Inteligente 🧠💰
        // "Qué hago con 1000 soles?" / "Tengo 500 extra" / "En qué invierto"
        if (q.includes('que hago') || q.includes('qué hago') || q.includes('me sobra') || q.includes('extra') || q.includes('invierto') || q.includes('invertir') || q.includes('consejo')) {

            // 1. Extract amount if present
            const numbers = q.match(/\d+(\.\d+)?/g);
            let amountAvailable = numbers ? parseFloat(numbers[0]) : 0;

            // 2. Analyze Financial Health based on Real Data
            const activeDebts = debts.filter(d => d.type === 'payable' && d.status === 'pending');
            const totalDebt = activeDebts.reduce((acc, d) => acc + (d.amount - d.paid_amount), 0);

            // Scenario A: User provides an amount (e.g., "Qué hago con 5000")
            if (amountAvailable > 0) {
                if (totalDebt > 0) {
                    // Strategy: Debt Avalanche (High interest/priority)
                    return `🚨 **Alerta Financiera:** Detecto que ${p('tienes deudas pendientes', 'tenéis deudas pendientes como equipo')} por ${formatMoney(totalDebt)}.
                    
📉 **Mi recomendación Suprema:**
1. ${p('Usa esos', 'Usen esos')} ${formatMoney(amountAvailable)} para liquidar o reducir ${p('tu deuda', 'su deuda')}. ¡Los intereses son ${p('tu', 'su')} peor enemigo!
2. Prioridad: ${p('Págale', 'Pagadles')} a ${activeDebts[0].person} (${formatMoney(activeDebts[0].amount - activeDebts[0].paid_amount)}).

¡Estar libre de deudas es la mejor inversión! 🛡️`;
                } else {
                    // Strategy: Wealth Building (50/30/20 or Investment)
                    const invest = amountAvailable * 0.20;
                    const fun = amountAvailable * 0.30;
                    const savings = amountAvailable * 0.50;

                    return `✨ **¡Excelente posición!** No tienes deudas urgentes. Aquí mi plan maestro para tus ${formatMoney(amountAvailable)}:

📊 **Estrategia Inteligente:**
• 🏦 **50% (${formatMoney(savings)}):** Ahorro seguro / Fondo de Emergencia.
• 🚀 **20% (${formatMoney(invest)}):** ¡Inversión! (Haz que el dinero trabaje).
• 🎉 **30% (${formatMoney(fun)}):** Disfrútalo (te lo mereces).

¿Te gustaría registrar ese ahorro ahora? 😉`;
                }
            }

            // Scenario B: General Advice (No specific amount)
            if (q.includes('invierto') || q.includes('invertir')) {
                return `🧠 **Filosofía de Inversión Suprema:**
Antes de invertir, confirma:
1. ¿Tienes deudas malas (intereses altos)? -> **Págalas primero.**
2. ¿Tienes un fondo de emergencia (3-6 meses de gastos)? -> **Créalo.**
3. ¿Te sobra dinero a fin de mes? -> **S&P 500, ETFs o Bienes Raíces.**

Si cumples los pasos 1 y 2, ¡estás listo para multiplicar tu capital! 🚀`;
            }

            // Catch-all Advice
            return `🤖 **Análisis de Estado:**
• Deudas: ${totalDebt > 0 ? formatMoney(totalDebt) + " (⚠️ Atención)" : "0 (✅ Excelente)"}
• Presupuestos: ${budgets.length} activos.

${p('Responde', 'Responded')} con una cantidad (ej: "Qué hago con 1000", "tengo 500 extra") para darte un plan exacto de distribución.`;
        }

        // 7c. Averages
        if (q.includes('promedio') || q.includes('media')) {
            const expenses = transactions.filter(t => t.type === 'expense');
            if (expenses.length === 0) return "No hay datos para calcular el promedio.";
            const total = expenses.reduce((acc, t) => acc + (Number(t.amount) * (Number(t.exchange_rate) || 1)), 0);
            const avg = total / expenses.length;
            return `El promedio de ${p('tus gastos', 'sus gastos en pareja')} es de ${formatMoney(avg)} por transacción.`;
        }

        // 8. Time Filters
        if (q.includes('hoy') || q.includes('ayer') || q.includes('semana')) {
            const now = new Date();
            const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
            const startOfYesterday = startOfDay - 86400000;
            const startOfWeek = now.getTime() - (7 * 86400000);

            let filteredTxs = transactions.filter(t => t.type === 'expense');
            let periodName = "";

            if (q.includes('hoy')) {
                filteredTxs = filteredTxs.filter(t => parseDateLocal(t.date).getTime() >= startOfDay);
                periodName = "hoy";
            } else if (q.includes('ayer')) {
                filteredTxs = filteredTxs.filter(t => {
                    const d = parseDateLocal(t.date).getTime();
                    return d >= startOfYesterday && d < startOfDay;
                });
                periodName = "ayer";
            } else if (q.includes('semana')) {
                filteredTxs = filteredTxs.filter(t => parseDateLocal(t.date).getTime() >= startOfWeek);
                periodName = "en los últimos 7 días";
            }

            if (filteredTxs.length === 0) return `${p('No tienes gastos registrados', 'No habéis registrado gastos')} ${periodName}.`;

            const total = filteredTxs.reduce((acc, t) => acc + (Number(t.amount) * (Number(t.exchange_rate) || 1)), 0);
            return `${p('Total gastado', 'Total gastado por el equipo')} ${periodName}: ${formatMoney(total)}. (${filteredTxs.length} transacciones)`;
        }

        // 9. Currency Converter
        if (q.includes('convertir') || q.includes('cambio') || q.includes('dólares')) {
            const numbers = q.match(/\d+(\.\d+)?/g);
            if (numbers && numbers.length >= 2) {
                const amount = parseFloat(numbers[0]);
                const rate = parseFloat(numbers[1]);
                const result = amount * rate;
                return `💵 ${amount} x ${rate} = ${result.toFixed(2)}. (Cambio calculado)`;
            } else if (numbers && numbers.length === 1) {
                return "Para convertir, necesito el monto y el tipo de cambio. Ej: 'convertir 50 dólares a 3.85'.";
            }
        }

        // 10. Budgets
        if (q.includes('presupuesto') || q.includes('límite') || q.includes('meta')) {
            if (budgets.length === 0) return "No tienes presupuestos definidos para este mes.";
            const keywords = q.split(' ');
            const categoryBudget = budgets.find(b => keywords.some(k => b.category?.name.toLowerCase().includes(k)));

            if (categoryBudget) {
                const remaining = categoryBudget.amount - (categoryBudget.spent || 0);
                const status = remaining > 0 ? "te queda" : "te has excedido por";
                return `En ${categoryBudget.category?.name} has gastado ${formatMoney(categoryBudget.spent || 0)} de ${formatMoney(categoryBudget.amount)}. ${status === "te queda" ? "✅" : "⚠️"} Aún ${status} ${formatMoney(Math.abs(remaining))}.`;
            }

            const overBudget = budgets.filter(b => (b.spent || 0) > b.amount);
            if (overBudget.length > 0) {
                return `⚠️ Alerta: Te has excedido en ${overBudget.length} presupuestos (${overBudget.map(b => b.category?.name).join(', ')}). ¡Revisa tus límites!`;
            }
            return "✅ Todos tus presupuestos están bajo control este mes. Recuerda que ahora puedes crear **presupuestos ILIMITADOS** para organizar mejor tus gastos. 🚀";
        }

        // 11. Subscriptions
        if (q.includes('suscripciones') || q.includes('suscripcion') || q.includes('fijos')) {
            const activeSubs = subscriptions.filter(s => s.active);
            const totalMonthly = activeSubs.reduce((acc, s) => acc + Number(s.amount), 0);

            // Prediction Logic
            const today = new Date().getDate();
            const upcoming = activeSubs.filter(s => {
                const day = s.billing_day;
                return day >= today && day <= today + 5;
            });

            let warning = "";
            if (upcoming.length > 0) {
                warning = `\n\n⚠️ **Atención:** Se acercan los pagos de: ${upcoming.map(u => u.description).join(', ')}.`;
            }

            return `Tienes ${activeSubs.length} suscripciones activas que suman ${formatMoney(totalMonthly)} al mes.${warning}`;
        }

        // 12. Admin Boardcast (Level 3 Exclusive)
        if (isAdmin && (q.startsWith('anuncio') || q.startsWith('anunciar'))) {
            const message = q.replace(/^anunciar\s+|^anuncio\s+/i, '').trim();
            if (message.length < 5) return "El anuncio es muy corto. Escribe: 'Anunciar [mensaje]'";

            try {
                return JSON.stringify({ text: "📢 Abriendo herramienta de difusión...", action: 'navigate', path: '/admin/broadcast' });
            } catch (e) {
                return "Error al intentar crear anuncio.";
            }
        }

        // 12. Specific Search
        if (q.includes('pagué') || q.includes('pague') || q.includes('compré') || q.includes('compre')) {
            const cleanQ = q.replace('pagué', '').replace('pague', '').replace('compré', '').replace('compre', '').replace('el', '').replace('la', '').trim();
            const found = transactions.find(t => t.description.toLowerCase().includes(cleanQ) || t.category?.name.toLowerCase().includes(cleanQ));
            if (found) {
                return `Sí, encontré un gasto de ${formatMoney(found.amount)} en "${found.description}" el ${parseDateLocal(found.date).toLocaleDateString()}. ✅`;
            } else {
                return `No encontré ningún gasto reciente relacionado con "${cleanQ}". 🕵️`;
            }
        }

        // 13. Premium Plans & Pricing (NEW KNOWLEDGE)
        if (q.includes('precio') || q.includes('costo') || q.includes('planes') || q.includes('premium') || q.includes('pagar')) {
            return `💎 **Planes Premium Disponibles:**

¿Te interesa alguno? Dime "quiero el anual" o "quiero el mensual". 🚀`;
        }

        if (q.includes('quiero el anual') || q.includes('plan anual')) {
            return JSON.stringify({
                text: "¡Excelente elección! 🧠 El Plan Anual es el más inteligente. Te llevo a ver la oferta...",
                action: 'navigate',
                path: '/premium'
            });
        }

        if (q.includes('quiero el mensual') || q.includes('plan mensual')) {
            return JSON.stringify({
                text: "¡Genial! Flexibilidad total para ti. Vamos a ver los detalles...",
                action: 'navigate',
                path: '/premium'
            });
        }

        if (q.includes('voz') || q.includes('hablar')) return "💬 **Registro Rápido:** Para máxima precisión y velocidad, puedes registrar tus gastos escribiendo aquí en el chat, mediante nuestro bot de WhatsApp 24/7 o con los widgets de acceso rápido en tu celular.";
        if (q.includes('ia') || q.includes('inteligencia') || q.includes('analisis')) return "🧠 **Análisis Inteligente (IA):** Uso algoritmos avanzados para detectar patrones en tus gastos, alertarte sobre presupuestos y darte consejos personalizados para que ahorres más.";

        // 15. Personality & General
        if (q.includes('quién eres') || q.includes('quien eres')) return "Soy **ControlaT**, tu asistente financiero personal potenciado con IA. 🤖💪 Mi misión es que el dinero deje de ser un estrés para ti.";
        if (q.includes('chiste')) return "¿Por qué el libro de matemáticas estaba triste? Porque tenía demasiados problemas... 😅 (Mejor pregúntame sobre tu saldo).";
        if (q.includes('gracias')) return "¡De nada! Es un placer ayudarte a construir tu libertad financiera. 🛡️💰";
        if (q.includes('inteligente') || q.includes('listo') || q.includes('nivel')) return "¡Gracias! Estoy en constante evolución. Acabo de recibir una actualización con *Análisis Inteligente* y mejor categorización de gastos. 🚀";

        // 16. Context Awareness (Currency & Country)
        if (q.includes('moneda') || q.includes('pais') || q.includes('país') || q.includes('configuración')) {
            const currencyCode = symbol || formatMoney(0).replace(/[0-9.,\s]/g, ''); // Extract symbol fallback
            return `🏠 **Contexto Actual:**\n\n• **Moneda:** Estoy operando en ${currencyCode} (${user?.user_metadata?.currency || 'Detectado'}).\n• **Región:** Adaptado a tu perfil (${user?.user_metadata?.country || 'Global'}).\n\nPuedes cambiar esto en tu Perfil si te mudas o prefieres otra divisa base. 🌍`;
        }

        if (q.includes('ir') || q.includes('ver') || q.includes('abrir') || q.includes('mostrar') || q.includes('lleva') || q.includes('voy')) {
            // Dashboard/Inicio/Vista General
            if (q.includes('dashboard') || q.includes('inicio') || q.includes('principal') || q.includes('home') || q.includes('vista') || q.includes('general')) {
                return JSON.stringify({ text: "Abriendo la Vista General... 📊", action: 'navigate', path: '/vista-general' });
            }
            // Reportes
            if (q.includes('reportes') || q.includes('reporte') || q.includes('graficos') || q.includes('gráficos') || q.includes('estadisticas')) {
                return JSON.stringify({ text: "Abriendo la sección de Reportes... 📊", action: 'navigate', path: '/reports' });
            }
            // Transacciones
            if (q.includes('transacciones') || q.includes('transaccion') || q.includes('movimientos') || q.includes('movimiento') || q.includes('historico') || q.includes('histórico')) {
                return JSON.stringify({ text: "Te llevo a tus Transacciones. 📝", action: 'navigate', path: '/transactions' });
            }
            // Presupuestos (Límites)
            if (q.includes('presupuestos') || q.includes('presupuesto') || q.includes('límites') || q.includes('limites') || q.includes('tope')) {
                return JSON.stringify({ text: "Vamos a tus Presupuestos. 🐷", action: 'navigate', path: '/budgets' });
            }
            // Metas (Ahorro / Objetivos)
            if (q.includes('metas') || q.includes('meta') || q.includes('objetivos') || q.includes('ahorro')) {
                return JSON.stringify({ text: "Abriendo tus Metas de Ahorro. 🎯", action: 'navigate', path: '/goals' });
            }
            // Deudas
            if (q.includes('deudas') || q.includes('deuda') || q.includes('prestamos') || q.includes('préstamos') || q.includes('prestamo')) {
                return JSON.stringify({ text: "Abriendo gestor de Deudas y Préstamos. 💸", action: 'navigate', path: '/debts' });
            }
            // Calendario
            if (q.includes('calendario') || q.includes('fechas') || q.includes('dias') || q.includes('días')) {
                return JSON.stringify({ text: "Abriendo el Calendario financiero. 📅", action: 'navigate', path: '/calendar' });
            }
            // Suscripciones/Pagos Recurrentes
            if (q.includes('suscripciones') || q.includes('suscripcion') || q.includes('recurrentes') || q.includes('fijos') || q.includes('netflix') || q.includes('spotify')) {
                return JSON.stringify({ text: "Abriendo Pagos Recurrentes... 📆", action: 'navigate', path: '/subscriptions' });
            }
            // Impuestos
            if (q.includes('impuestos') || q.includes('sunat') || q.includes('tributos') || q.includes('retenciones')) {
                return JSON.stringify({ text: "Accediendo al Centro de Impuestos. 🏛️", action: 'navigate', path: '/taxes' });
            }
            // Eventos
            if (q.includes('eventos') || q.includes('fiesta') || q.includes('viaje') || q.includes('cumpleaños')) {
                return JSON.stringify({ text: "Planificador de Eventos activado. 🎉", action: 'navigate', path: '/events' });
            }
            // Logros y Niveles
            if (q.includes('logros') || q.includes('niveles') || q.includes('juego') || q.includes('puntos')) {
                return JSON.stringify({ text: "Vamos a ver tu progreso y medallas. 🏆", action: 'navigate', path: '/achievements' });
            }
            // Lista de Compras
            if (q.includes('compras') || q.includes('supermercado') || q.includes('lista')) {
                return JSON.stringify({ text: "Abriendo tu Lista de Compras inteligente. 🛒", action: 'navigate', path: '/shopping' });
            }
            // Cuentas y Tarjetas
            if (q.includes('cuentas') || q.includes('tarjetas') || q.includes('banco') || q.includes('efectivo')) {
                return JSON.stringify({ text: "Gestionando tus Cuentas y Tarjetas. 💳", action: 'navigate', path: '/accounts' });
            }
            // Cuenta Mancomunada
            if (q.includes('mancomunada') || q.includes('compartida') || q.includes('pareja') || q.includes('socio')) {
                return JSON.stringify({ text: "Accediendo a la Cuenta Mancomunada. 🤝", action: 'navigate', path: '/joint-account' });
            }
            // Ayuda
            if (q.includes('ayuda') || q.includes('help') || q.includes('soporte') || q.includes('tutorial')) {
                return JSON.stringify({ text: "Abriendo el Centro de Ayuda. ❓", action: 'navigate', path: '/help' });
            }
            // Perfil
            if (q.includes('perfil') || q.includes('cuenta') || q.includes('configuración') || q.includes('configuracion') || q.includes('moneda') || q.includes('pais')) {
                return JSON.stringify({ text: "Yendo a tu Perfil y Configuración. 👤", action: 'navigate', path: '/profile' });
            }
            // Admin Specific
            if (isAdmin && (q.includes('admin') || q.includes('panel') || q.includes('usuarios'))) {
                return JSON.stringify({ text: "👑 Accediendo al Panel de Control Maestro...", action: 'navigate', path: '/admin' });
            }
        }

        // NEW 3: Module Definitions (Knowledge Base) 📚
        if (q.includes('qué es') || q.includes('para qué sirve') || q.includes('como funciona')) {
            if (q.includes('impuestos') || q.includes('sunat')) return "🏛️ **Impuestos:** Aquí puedes calcular tus retenciones, IGV/IVA y organizar tus pagos tributarios para evitar multas.";
            if (q.includes('eventos')) return "🎉 **Eventos:** Organiza viajes, fiestas o salidas grupales. Divide gastos entre amigos y lleva el control de quién pagó qué.";
            if (q.includes('lista') || q.includes('compras')) return "🛒 **Lista de Compras:** Anota lo que necesitas del súper. Al marcar como comprado, ¡puedo registrar el gasto automáticamente!";
            if (q.includes('logros') || q.includes('juego')) return "🏆 **Gamificación:** Gana experiencia (XP) por registrar gastos y ahorrar. ¡Sube de nivel y desbloquea insignias financieras!";
            if (q.includes('mancomunada')) return "🤝 **Cuenta Mancomunada:** Gestiona finanzas en pareja. Ambos ven los mismos movimientos y comparten presupuestos. ¡Amor y cuentas claras!";
            if (q.includes('presupuestos')) return "🐷 **Presupuestos:** Establece límites de gasto por categoría (ej. Comida, Transporte). Te avisaré si te estás acercando al límite.";
        }

        // NEW 4: User Recognition 👤
        if (q.includes('mi nombre') || q.includes('quien soy') || q.includes('quién soy') || q.includes('sabes mi nombre')) {
            const name = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || "Usuario";
            return `¡Claro! Eres **${name}**. El dueño de este imperio financiero. 👑`;
        }

        // NEW 2: Advanced Day-vs-Day Analysis (Level 4) 🧠📊⚡
        if (q.includes('mes pasado') || q.includes('comparado') || q.includes('diferencia')) {
            const now = new Date();
            const currentMonth = now.getMonth();
            const lastMonth = currentMonth === 0 ? 11 : currentMonth - 1;
            const currentYear = now.getFullYear();
            const lastMonthYear = currentMonth === 0 ? currentYear - 1 : currentYear;
            const dayOfMonth = now.getDate(); // Comparison limit (Day X)

            // Helper to get totals for specific range (Day 1 to Day X)
            const getRangeData = (month: number, year: number, limitDay: number) => {
                const txs = transactions.filter(t => {
                    const d = parseDateLocal(t.date);
                    return d.getMonth() === month &&
                        d.getFullYear() === year &&
                        d.getDate() <= limitDay; // STRICT RANGE
                });

                const expense = txs.filter(t => t.type === 'expense').reduce((acc, t) => acc + Number(t.amount), 0);
                const income = txs.filter(t => t.type === 'income').reduce((acc, t) => acc + Number(t.amount), 0);

                // Group by category to find specific pain points
                const catTotals: Record<string, number> = {};
                txs.filter(t => t.type === 'expense').forEach(t => {
                    const catName = t.category?.name || 'Otros';
                    catTotals[catName] = (catTotals[catName] || 0) + Number(t.amount);
                });

                return { expense, income, savings: income - expense, catTotals, count: txs.length };
            };

            const currData = getRangeData(currentMonth, currentYear, dayOfMonth);
            const prevData = getRangeData(lastMonth, lastMonthYear, dayOfMonth);

            // 1. Strict Total Diff
            const diff = currData.expense - prevData.expense;
            const diffText = diff > 0 ? `gastando ${formatMoney(diff)} MÁS` : `gastando ${formatMoney(Math.abs(diff))} MENOS`;

            // 2. Velocity (Daily Burn Rate)
            const currVelocity = currData.expense / dayOfMonth;
            const prevVelocity = prevData.expense / dayOfMonth;
            const velocityDiff = currVelocity - prevVelocity;

            // 3. Category "Inflation" Check (Biggest Increase vs Same Period)
            let maxIncreaseCat = '';
            let maxIncreaseVal = 0;

            Object.keys(currData.catTotals).forEach(cat => {
                const currVal = currData.catTotals[cat] || 0;
                const prevVal = prevData.catTotals[cat] || 0;
                const increase = currVal - prevVal;
                if (increase > maxIncreaseVal) {
                    maxIncreaseVal = increase;
                    maxIncreaseCat = cat;
                }
            });

            // Build "Pro" Report
            let report = `📊 **Versus: Día 1 al ${dayOfMonth} (Comparación Justa):**\n\n`;

            report += `💰 **Global:** Estás ${diffText} que en los primeros ${dayOfMonth} días del mes pasado.\n`;
            report += `• Mes Pasado (${dayOfMonth} días): ${formatMoney(prevData.expense)}\n`;
            report += `• Este Mes (${dayOfMonth} días): ${formatMoney(currData.expense)}\n\n`;

            if (maxIncreaseCat) {
                report += `🚨 **Alerta:** En comparación al mismo periodo, tu gasto en **${maxIncreaseCat}** subió +${formatMoney(maxIncreaseVal)}.\n`;
            }

            if (velocityDiff > 1) {
                report += `⚡ **Velocidad:** Estás gastando ${symbol} ${velocityDiff.toFixed(1)} diarios más rápido que el mes pasado. ¡Frena un poco! 🛑\n`;
            } else if (velocityDiff < -1) {
                report += `🐢 **Velocidad:** Vas más lento (ahorrando ${symbol} ${Math.abs(velocityDiff).toFixed(1)} diarios extra). ¡Sigue así! 👏\n`;
            }

            return report;
        }

        // NEW 3: Smart Hybrid Projection 🧠
        if (q.includes('proyección') || q.includes('fin de mes') || q.includes('terminaré')) {
            const now = new Date();
            const day = now.getDate();
            const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
            const remainingDays = daysInMonth - day;

            // 1. Filter expenses for current month
            const monthExpenses = transactions.filter(t => t.type === 'expense' && parseDateLocal(t.date).getMonth() === now.getMonth());
            const totalSpentSoFar = monthExpenses.reduce((acc, t) => acc + Number(t.amount), 0);

            if (day === 0 || monthExpenses.length === 0) return "Apenas empieza el mes o no tienes gastos. ¡Todo por escribir!";

            // 2. Separate "Fixed/Subscription" vs "Variable" vs "Outliers"
            // We use the loaded 'subscriptions' to identify fixed costs match
            const activeSubNames = subscriptions.filter(s => s.active).map(s => s.description.toLowerCase());

            let fixedSpent = 0;
            let variableSpent = 0;
            let outlierSpent = 0;
            let variableCount = 0;

            // Calculate mean to find outliers
            const mean = totalSpentSoFar / monthExpenses.length;
            const threshold = mean * 3; // Simple outlier detection (3x average)

            monthExpenses.forEach(t => {
                const desc = t.description.toLowerCase();
                const isSub = activeSubNames.some(sub => desc.includes(sub));

                if (isSub) {
                    fixedSpent += Number(t.amount); // It's a subscription we already paid
                } else if (Number(t.amount) > threshold && Number(t.amount) > 200) {
                    outlierSpent += Number(t.amount); // It's a one-off big expense (like rent, furniture)
                } else {
                    variableSpent += Number(t.amount); // Regular daily variation
                    variableCount++;
                }
            });

            // 3. Calculate "Variable Daily Average" (Real daily burn rate)
            // If we have variable expenses, divide by days passed. If not, use 0.
            const variableDailyAvg = variableSpent / day;

            // 4. Calculate "Future Fixed Costs" (Pending subscriptions)
            const today = now.getDate();
            const pendingSubs = subscriptions.filter(s => s.active && s.billing_day > today);
            const pendingFixedCost = pendingSubs.reduce((acc, s) => acc + Number(s.amount), 0);

            // 5. Final Projection Formula
            const projectedVariable = variableDailyAvg * remainingDays;
            const finalProjection = totalSpentSoFar + projectedVariable + pendingFixedCost;

            // Messaging
            let explanation = `📊 **Proyección Inteligente:**\n`;
            explanation += `• Gastado hasta hoy: ${formatMoney(totalSpentSoFar)}\n`;

            if (outlierSpent > 0) {
                explanation += `• Detecté gastos "únicos" por ${formatMoney(outlierSpent)} (no los proyecto a futuro).\n`;
            }

            explanation += `• Tu ritmo diario real es de aprox. ${formatMoney(variableDailyAvg)} (gastos hormiga/variables).\n`;

            if (pendingFixedCost > 0) {
                explanation += `• Faltan pagar ${formatMoney(pendingFixedCost)} en suscripciones este mes.\n`;
            }

            explanation += `\n🔮 **Predicción Final:** Cerrarás el mes con aprox. **${formatMoney(finalProjection)}**`;

            return explanation;
        }

        // NEW 4: Financial Health Check (Level Up!)
        if (q.includes('analisis') || q.includes('análisis') || q.includes('salud') || q.includes('diagnostico') || q.includes('diagnóstico') || q.includes('cómo voy') || q.includes('como voy')) {
            const income = transactions.filter(t => t.type === 'income').reduce((acc, t) => acc + Number(t.amount), 0);
            const expense = transactions.filter(t => t.type === 'expense').reduce((acc, t) => acc + Number(t.amount), 0);

            if (income === 0 && expense === 0) return "Necesito que registres movimientos para darte un diagnóstico.";

            const savingsRate = income > 0 ? ((income - expense) / income) * 100 : 0;
            const overBudgetCount = budgets.filter(b => (b.spent || 0) > b.amount).length;

            let status = "";
            let emoji = "";

            if (savingsRate >= 20) {
                status = "¡Excelente! 🌟 Estás ahorrando más del 20% de tus ingresos.";
                emoji = "🚀";
            } else if (savingsRate > 0) {
                status = "Estás en verde, pero tu ahorro es menor al ideal (20%).";
                emoji = "⚠️";
            } else {
                status = "¡Alerta Roja! 🚨 Estás gastando más de lo que ganas.";
                emoji = "📉";
            }

            const budgetMsg = overBudgetCount > 0
                ? `Tienes ${overBudgetCount} categorías excedidas.`
                : "Tus presupuestos se ven bien.";

            return `🩺 **Diagnóstico Financiero:**\n\n${emoji} **Salud:** ${status}\n💰 **Ahorro Actual:** ${savingsRate.toFixed(1)}%\n📊 **Control:** ${budgetMsg}\n\n💡 *Consejo:* ${savingsRate < 20 ? "Intenta recortar gastos hormiga esta semana." : "¡Vas genial! Considera invertir el excedente."}`;
        }

        // Smart Fallback with contextual suggestions
        const suggestions = [
            "📊 'Ir a Vista General'",
            "💰 '¿Cuánto gasté en comida?'",
            "📈 'Comparar con mes pasado'",
            "🎯 'Mis presupuestos'",
            "💸 'Proyección fin de mes'",
            "📝 'Gasto 20 taxi' (registrar gasto)",
        ];

        const randomSuggestion = suggestions[Math.floor(Math.random() * suggestions.length)];
        return `No estoy seguro de entender eso. 🤔\n\n💡 Intenta: ${randomSuggestion}\n\nO escribe "ayuda" para ver todo lo que puedo hacer.`;
    }

    // Compliance Play Store / TWA / PWA instalada: usuarios free no deben ver candados ni upsell.
    if (hidePremiumLockUi && !isPremium) return null

    return (
        <>
            <PremiumModal isOpen={showPremiumModal} onClose={() => setShowPremiumModal(false)} />

            {/* Floating Trigger was removed to prevent duplication with FAB */}

            {/* Chat Window */}
            {isOpen && (
                <div className="fixed bottom-6 right-6 w-80 md:w-96 h-[500px] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-slate-800 flex flex-col z-50 animate-in slide-in-from-bottom-10 fade-in duration-300 overflow-hidden">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-4 flex justify-between items-center text-white">
                        <div className="flex items-center gap-2">
                            <Bot size={20} className="animate-pulse" />
                            <span className="font-bold">Asistente IA Pro</span>
                        </div>
                        <button onClick={() => setIsOpen(false)} className="hover:bg-white/20 p-1 rounded-full text-white/90 hover:text-white transition">
                            <X size={20} />
                        </button>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50 dark:bg-slate-950 scrollbar-thin">
                        <div className="text-xs text-center text-gray-400 my-2">-- Hoy --</div>
                        {messages.map(msg => (
                            <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[85%] p-3.5 rounded-2xl text-sm leading-relaxed shadow-sm ${msg.sender === 'user'
                                    ? 'bg-indigo-600 text-white rounded-br-none'
                                    : 'bg-white dark:bg-slate-800 text-gray-800 dark:text-gray-200 border border-gray-100 dark:border-slate-700 rounded-bl-none'
                                    }`}>
                                    {msg.text}
                                </div>
                            </div>
                        ))}
                        {isTyping && (
                            <div className="flex justify-start">
                                <div className="bg-white dark:bg-slate-800 p-3 rounded-2xl rounded-bl-none border border-gray-100 dark:border-slate-700 shadow-sm flex gap-1">
                                    <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce"></span>
                                    <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce delay-100"></span>
                                    <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce delay-200"></span>
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Suggestions Chips (Expanded) */}
                    {messages.length === 1 && (
                        <div className="px-4 pb-3 pt-1 flex flex-wrap gap-2 max-h-32 overflow-y-auto scrollbar-thin">
                            <button onClick={() => handleSend(undefined, "Gastos de hoy")} className="text-xs bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 px-3 py-1.5 rounded-full border border-indigo-100 dark:border-indigo-800 hover:bg-indigo-100 transition flex items-center gap-1">
                                📅 Hoy
                            </button>
                            <button onClick={() => handleSend(undefined, "Proyección fin de mes")} className="text-xs bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 px-3 py-1.5 rounded-full border border-purple-100 dark:border-purple-800 hover:bg-purple-100 transition flex items-center gap-1">
                                🔮 Proyección
                            </button>
                            <button onClick={() => handleSend(undefined, "Comparar con mes pasado")} className="text-xs bg-cyan-50 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300 px-3 py-1.5 rounded-full border border-cyan-100 dark:border-cyan-800 hover:bg-cyan-100 transition flex items-center gap-1">
                                ⚖️ Mes vs Mes
                            </button>
                            <button onClick={() => handleSend(undefined, "Mi saldo")} className="text-xs bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 px-3 py-1.5 rounded-full border border-emerald-100 dark:border-emerald-800 hover:bg-emerald-100 transition flex items-center gap-1">
                                💰 Saldo
                            </button>
                            <button onClick={() => handleSend(undefined, "Ir a Reportes")} className="text-xs bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 px-3 py-1.5 rounded-full border border-gray-200 dark:border-slate-700 hover:bg-gray-200 transition flex items-center gap-1">
                                📊 Ver Reportes
                            </button>
                            <button onClick={() => handleSend(undefined, "Ir a Presupuestos")} className="text-xs bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-3 py-1.5 rounded-full border border-amber-100 dark:border-amber-800 hover:bg-amber-100 transition flex items-center gap-1">
                                🐖 Presupuestos
                            </button>
                            <button onClick={() => handleSend(undefined, "Tip financiero")} className="text-xs bg-pink-50 dark:bg-pink-900/30 text-pink-700 dark:text-pink-300 px-3 py-1.5 rounded-full border border-pink-100 dark:border-pink-800 hover:bg-pink-100 transition flex items-center gap-1">
                                💡 Tip
                            </button>
                            {agentAccess && (
                                <button onClick={() => handleSend(undefined, "Qué dicen mis agentes")} className="text-xs bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 px-3 py-1.5 rounded-full border border-violet-100 dark:border-violet-800 hover:bg-violet-100 transition flex items-center gap-1">
                                    🧠 Cerebro
                                </button>
                            )}
                        </div>
                    )}

                    {/* Input */}
                    <form onSubmit={handleSend} className="p-3 bg-white dark:bg-slate-900 border-t border-gray-100 dark:border-slate-800">
                        <div className="relative">
                            <Input
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Escribe o usa un atajo..."
                                className="pr-10 rounded-xl border-gray-200 dark:border-slate-700 focus:ring-indigo-500"
                            />
                            <button
                                type="submit"
                                disabled={!input.trim()}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-indigo-600 disabled:text-gray-300 hover:scale-110 transition-transform"
                            >
                                <Send size={20} />
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </>
    )
}
