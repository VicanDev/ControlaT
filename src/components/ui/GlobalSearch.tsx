// =====================================================
// CONTROLAT - Global Search Component
// Search transactions, debts, goals from anywhere
// =====================================================

import { useState, useEffect, useRef, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { Search, X, Receipt, CreditCard, Calendar, LayoutDashboard, Wallet, Target, PieChart, Settings, Gem, FileText, BellRing, Award, ShoppingCart, Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useTransactions } from '../../hooks/useTransactions'
import { useDebts, useSubscriptions } from '../../hooks/useDebtsAndSubscriptions'
import { useAccounts } from '../../hooks/useAccounts'
import { useWorld } from '@/context/WorldContext'
import { haptics } from '../../utils/haptics'
import { useCurrency } from '../../context/CurrencyContext'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { parseDateLocal } from '../../utils/dateParser'

interface SearchResult {
    id: string
    type: 'page' | 'account' | 'transaction' | 'debt' | 'subscription'
    title: string
    subtitle: string
    amount?: number
    icon: any
    href: string
    date?: string
}

// App Navigation Pages Dataset
const APP_PAGES: Array<{ name: string; keywords: string; href: string; icon: any; category: string }> = [
    { name: 'Inicio (Vista General)', keywords: 'dashboard resumen inicio home vista general', href: '/vista-general', icon: LayoutDashboard, category: 'Sección' },
    { name: 'Transacciones y Movimientos', keywords: 'transacciones gastos ingresos movimientos lista historial', href: '/transactions', icon: Receipt, category: 'Sección' },
    { name: 'Cuentas y Tarjetas', keywords: 'cuentas tarjetas bancos saldo bcp yape bbva interbank efectivo', href: '/accounts', icon: Wallet, category: 'Sección' },
    { name: 'Presupuestos', keywords: 'presupuestos limites categorias alerta gastos', href: '/budgets', icon: PieChart, category: 'Sección' },
    { name: 'Deudas y Préstamos', keywords: 'deudas prestamos cobranzas por pagar por cobrar', href: '/debts', icon: CreditCard, category: 'Sección' },
    { name: 'Suscripciones y Servicios', keywords: 'suscripciones servicios recargables fijos netflix spotify gym hbo', href: '/subscriptions', icon: Calendar, category: 'Sección' },
    { name: 'Metas de Ahorro', keywords: 'metas ahorro objetivos sueños bolsillos', href: '/goals', icon: Target, category: 'Sección' },
    { name: 'Análisis y Reportes', keywords: 'analisis reportes graficos estadisticas exportar pdf excel', href: '/reports', icon: PieChart, category: 'Sección' },
    { name: 'Calendario Financiero', keywords: 'calendario fechas vencimientos agendados', href: '/calendar', icon: Calendar, category: 'Sección' },
    { name: 'Impuestos y Tax Center', keywords: 'impuestos sunat igv declaraciones 8%', href: '/tax-center', icon: FileText, category: 'Sección' },
    { name: 'Recordatorios', keywords: 'recordatorios alertas avisos notificaciones', href: '/recordatorios', icon: BellRing, category: 'Sección' },
    { name: 'Logros y Nivel', keywords: 'logros nivel medallas gamificacion puntos', href: '/achievements', icon: Award, category: 'Sección' },
    { name: 'Lista de Compras', keywords: 'compras supermercado pendientes despensa', href: '/shopping-list', icon: ShoppingCart, category: 'Sección' },
    { name: 'Cuentas Compartidas / Pareja', keywords: 'cuentas compartidas pareja mancomunado familiar compartido equipo', href: '/joint-account', icon: Users, category: 'Sección' },
    { name: 'Planes y Precios (Premium)', keywords: 'planes precios suscripcion pro controla todo upgrade pro', href: '/premium', icon: Gem, category: 'Sección' },
    { name: 'Perfil y Configuración', keywords: 'perfil configuracion cuenta clave moneda datos privacidad', href: '/profile', icon: Settings, category: 'Sección' },
]

export function GlobalSearch() {
    const [isOpen, setIsOpen] = useState(false)
    const [query, setQuery] = useState('')
    const inputRef = useRef<HTMLInputElement>(null)
    const navigate = useNavigate()
    const { format: formatMoney } = useCurrency()
    const { toWorldPath, mode } = useWorld()

    // Data sources (strictly filtered by active world: personal or joint)
    const { data: transactions = [] } = useTransactions({ limit: 500, world: mode })
    const { data: debts = [] } = useDebts(mode)
    const { data: subscriptions = [] } = useSubscriptions(mode)
    const { accounts = [] } = useAccounts(mode)

    // Keyboard shortcuts: "Cmd+K", "Ctrl+K" or "/"
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const isCmdK = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k'
            const isSlash = e.key === '/' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)

            if (isCmdK || isSlash) {
                e.preventDefault()
                setIsOpen(true)
            }
            if (e.key === 'Escape') {
                setIsOpen(false)
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [])

    // Listen for custom open event
    useEffect(() => {
        const handleOpen = () => setIsOpen(true)
        window.addEventListener('open-global-search', handleOpen)
        return () => window.removeEventListener('open-global-search', handleOpen)
    }, [])

    // Focus input when opened
    useEffect(() => {
        if (isOpen) {
            setTimeout(() => inputRef.current?.focus(), 100)
        } else {
            setQuery('')
        }
    }, [isOpen])

    // Helper: Normalize accents and lowercase for fuzzy search (e.g. "café" matches "cafe")
    const normalizeText = (text: string | null | undefined = '') =>
        (text || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")

    // Search results
    const results = useMemo<SearchResult[]>(() => {
        if (!query.trim()) return []

        const q = normalizeText(query)
        const matches: SearchResult[] = []

        // 1. Search App Navigation Pages
        APP_PAGES.forEach(page => {
            if (normalizeText(page.name).includes(q) || normalizeText(page.keywords).includes(q)) {
                matches.push({
                    id: `page-${page.href}`,
                    type: 'page',
                    title: page.name,
                    subtitle: 'Ir a sección de la app',
                    icon: page.icon,
                    href: page.href
                })
            }
        })

        // 2. Search Bank Accounts
        accounts.forEach(acc => {
            const typeLabel = acc.type === 'debit' ? 'Cuenta Débito' : acc.type === 'credit' ? 'Tarjeta de Crédito' : acc.type === 'cash' ? 'Efectivo' : 'Ahorros'
            if (normalizeText(acc.name).includes(q) || normalizeText(typeLabel).includes(q)) {
                matches.push({
                    id: `acc-${acc.id}`,
                    type: 'account',
                    title: acc.name,
                    subtitle: `Cuenta • ${typeLabel}`,
                    amount: acc.balance,
                    icon: Wallet,
                    href: '/accounts'
                })
            }
        })

        // 3. Search Transactions (Description, Category, Notes, Merchant & Amount)
        transactions.forEach(tx => {
            const desc = normalizeText(tx.description)
            const cat = normalizeText(tx.category?.name)
            const notes = normalizeText((tx as any).notes || '')
            const merchant = normalizeText((tx as any).merchant_name || '')
            const amountStr = String(tx.amount || '')

            if (desc.includes(q) || cat.includes(q) || notes.includes(q) || merchant.includes(q) || amountStr.includes(q)) {
                matches.push({
                    id: tx.id,
                    type: 'transaction',
                    title: tx.description || 'Sin descripción',
                    subtitle: `${tx.category?.name || 'Sin categoría'} • ${format(parseDateLocal(tx.date), 'd MMM', { locale: es })}`,
                    amount: tx.amount * (tx.type === 'expense' ? -1 : 1),
                    icon: Receipt,
                    href: '/transactions',
                    date: tx.date
                })
            }
        })

        // 4. Search Debts
        debts.forEach(debt => {
            if (normalizeText(debt.person).includes(q) || normalizeText(debt.notes).includes(q)) {
                matches.push({
                    id: debt.id,
                    type: 'debt',
                    title: debt.person,
                    subtitle: debt.type === 'payable' ? 'Deuda por pagar' : 'Préstamo por cobrar',
                    amount: debt.amount,
                    icon: CreditCard,
                    href: '/debts'
                })
            }
        })

        // 5. Search Subscriptions
        subscriptions.forEach(sub => {
            if (normalizeText(sub.description).includes(q)) {
                matches.push({
                    id: sub.id,
                    type: 'subscription',
                    title: sub.description,
                    subtitle: `Suscripción • Vence día ${sub.billing_day}`,
                    amount: -sub.amount,
                    icon: Calendar,
                    href: '/subscriptions'
                })
            }
        })

        return matches.slice(0, 12) // Cap at 12 results
    }, [query, transactions, debts, subscriptions, accounts])

    const handleSelect = (result: SearchResult) => {
        haptics.tap()
        setIsOpen(false)
        if (result.type === 'transaction') {
            navigate(toWorldPath(result.href), {
                state: {
                    searchTerm: result.title,
                    highlightId: result.id,
                    txDate: result.date,
                }
            })
        } else {
            navigate(toWorldPath(result.href))
        }
    }

    if (!isOpen) {
        return (
            <button
                onClick={() => setIsOpen(true)}
                className="hidden lg:flex items-center gap-2.5 px-4 py-2 bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 rounded-xl text-xs font-semibold hover:bg-slate-200/80 dark:hover:bg-slate-700/80 hover:border-emerald-500/30 transition-all shadow-sm active:scale-95"
            >
                <Search size={15} className="text-slate-400" />
                <span>Buscar transacciones, cuentas, secciones...</span>
                <kbd className="ml-2 px-2 py-0.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-[10px] font-mono text-slate-400">⌘K</kbd>
            </button>
        )
    }

    return createPortal(
        <>
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[9999]"
                onClick={() => setIsOpen(false)}
            />

            {/* Search Modal */}
            <div className="fixed inset-x-4 top-20 lg:inset-x-auto lg:left-1/2 lg:-translate-x-1/2 lg:w-[600px] z-[9999]">
                <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">

                    {/* Search Input */}
                    <div className="flex items-center gap-3 p-4 border-b border-slate-100 dark:border-slate-800">
                        <Search size={20} className="text-slate-400" />
                        <input
                            ref={inputRef}
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Buscar secciones (ej. Presupuestos), cuentas (ej. BCP), o movimientos..."
                            className="flex-1 bg-transparent text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none text-base sm:text-lg font-medium"
                        />
                        <button
                            onClick={() => setIsOpen(false)}
                            className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors text-slate-400 hover:text-slate-600 dark:hover:text-white"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    {/* Results */}
                    <div className="max-h-[420px] overflow-y-auto custom-scrollbar p-2">
                        {query && results.length === 0 && (
                            <div className="p-8 text-center text-slate-500 dark:text-slate-400 text-sm font-medium">
                                No se encontraron resultados para <span className="font-bold text-slate-900 dark:text-white">"{query}"</span>
                            </div>
                        )}

                        {results.map((result) => {
                            const IconComponent = result.icon
                            return (
                                <button
                                    key={`${result.type}-${result.id}`}
                                    onClick={() => handleSelect(result)}
                                    className="w-full flex items-center gap-3.5 p-3 rounded-xl hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-all text-left group"
                                >
                                    <div className={`
                                        w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm border
                                        ${result.type === 'page' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' : ''}
                                        ${result.type === 'account' ? 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20' : ''}
                                        ${result.type === 'transaction' ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20' : ''}
                                        ${result.type === 'debt' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' : ''}
                                        ${result.type === 'subscription' ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20' : ''}
                                    `}>
                                        <IconComponent size={20} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-bold text-slate-900 dark:text-white text-sm truncate group-hover:text-emerald-500 transition-colors">
                                            {result.title}
                                        </p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-medium">
                                            {result.subtitle}
                                        </p>
                                    </div>
                                    {typeof result.amount === 'number' && (
                                        <span className={`
                                            font-black text-xs tabular-nums shrink-0 px-2 py-1 rounded-lg border
                                            ${result.amount >= 0 ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'}
                                        `}>
                                            {formatMoney(Math.abs(result.amount))}
                                        </span>
                                    )}
                                </button>
                            )
                        })}

                        {!query && (
                            <div className="p-6 text-center text-slate-400 dark:text-slate-500 text-xs font-medium space-y-1">
                                <p className="font-bold text-slate-600 dark:text-slate-300">Buscador Universal de ControlaT</p>
                                <p>Prueba buscando <span className="text-emerald-500 font-semibold">"Presupuestos"</span>, <span className="text-emerald-500 font-semibold">"BCP"</span>, <span className="text-emerald-500 font-semibold">"Netflix"</span> o <span className="text-emerald-500 font-semibold">"Supermercado"</span></p>
                            </div>
                        )}
                    </div>

                    {/* Footer */}
                    <div className="p-3 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
                        <span className="flex items-center gap-1.5">
                            Presiona <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded font-mono text-[10px]">ESC</kbd> para cerrar
                        </span>
                        <span className="font-bold">{results.length} resultados</span>
                    </div>
                </div>
            </div>
        </>,
        document.body
    )
}
