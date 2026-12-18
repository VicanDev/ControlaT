import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useChartAnimationsDisabled } from '../hooks/useDevicePerformance'
import { isIOS } from '../utils/device'
import { Search, Book, Zap, Shield, HelpCircle, ChevronDown, MessageCircle, ArrowRight, UserCog, RefreshCw, TrendingUp, Wallet, PiggyBank, PlusCircle, ShoppingCart, Sparkles, Target, SlidersHorizontal, Users, Trophy, ListChecks, X } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCurrency } from '../context/CurrencyContext'
import { usePlatform } from '../context/PlatformContext'
import { supabase } from '../services/supabase'
import { Manifesto } from '../components/Manifesto'
import { ScreenHeader } from '../ui-next/components/ScreenHeader'

type HelpCenterVariant = 'default' | 'next'

export default function HelpCenter({ variant = 'default' }: { variant?: HelpCenterVariant }) {
    const navigate = useNavigate()
    const { user } = useAuth()
    const { symbol } = useCurrency()
    const { hidePremiumLockUi } = usePlatform()
    const [searchQuery, setSearchQuery] = useState('')
    const [activeCategory, setActiveCategory] = useState<string>('all')
    /** iOS PWA / bajos recursos: menos layout/Framer para no bloquear WebKit */
    const reduceMotion = useChartAnimationsDisabled() || isIOS()

    const categories = [
        { id: 'all', label: 'Todo', icon: Book, color: variant === 'next' ? 'bg-primary-50 text-primary-600 dark:bg-primary-900/20 dark:text-primary-400' : 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400' },
        { id: 'basics', label: 'Básicos', icon: Zap, color: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400' },
        { id: 'premium', label: 'Premium & IA', icon: Sparkles, color: 'bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400' },
        { id: 'account', label: 'Cuenta & Seguridad', icon: Shield, color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400' },
    ]

    const quickGuides = [
        {
            id: 'ai_assistant',
            title: 'Asistente Financiero IA',
            icon: Sparkles,
            description: 'Registra y consulta tus finanzas chateando.',
            details: `Usa el Asistente IA o el bot de WhatsApp para registrar movimientos naturalmente. Escribe "gasto" o "ingreso" para el flujo guiado, o envía el atajo "gasto 50 cena". También puedes consultar tu balance o presupuestos en tiempo real.`,
            color: 'text-purple-600 bg-gradient-to-br from-purple-50 to-indigo-50 dark:from-purple-900/10 dark:to-indigo-900/10 border-purple-100 dark:border-purple-900/20',
            premium: true
        },
        {
            id: 'budgets',
            title: 'Presupuestos y Metas',
            icon: Target,
            description: 'Límites de gasto y control mensual.',
            details: 'Define techos máximos de gasto por categoría y alcancías de ahorro con fecha límite. Recibirás alertas visuales antes de sobrepasar tus presupuestos asignados.',
            color: 'text-sky-600 bg-gradient-to-br from-sky-50 to-blue-50 dark:from-sky-900/10 dark:to-blue-900/10 border-sky-100 dark:border-sky-900/20',
            premium: true
        },
        {
            id: 'joint',
            title: 'Mundo Mancomunado (Parejas)',
            icon: Users,
            description: 'Finanzas en equipo con privacidad.',
            details: 'Administra finanzas compartidas manteniendo tu privacidad personal. Alterna entre tu Mundo Personal y Mancomunado, usa los filtros por miembro (👤 Tú, 👤 Pareja, 👥 Compartido) y controla quién aporta a cada meta.',
            color: 'text-indigo-600 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/10 dark:to-purple-900/10 border-indigo-100 dark:border-indigo-900/20',
            premium: true
        },
        {
            id: 'shopping',
            title: 'Listas de Compras Inteligentes',
            icon: ShoppingCart,
            description: 'Supermercado, recibos y repetir compra.',
            details: 'Planifica tus compras con precios estimados y registra los precios reales en la tienda. Al finalizar, la lista queda guardada como un recibo histórico protegido. Usa "Volver a comprar" (↺) para reutilizarla fácilmente en tu próxima salida.',
            color: 'text-orange-600 bg-gradient-to-br from-orange-50 to-amber-50 dark:from-orange-900/10 dark:to-amber-900/10 border-orange-100 dark:border-orange-900/20',
            premium: true
        },
        {
            id: 'goals',
            title: 'Metas de Ahorro con Fondos Reales',
            icon: Target,
            description: 'Alcanza tus objetivos financieros.',
            details: 'Define metas claras (vacaciones, laptop, fondo de emergencia). Al aportar o retirar dinero, el saldo se descuenta automáticamente de tu cuenta bancaria vinculada para que tu progreso coincida con tu dinero real.',
            color: 'text-teal-600 bg-gradient-to-br from-teal-50 to-emerald-50 dark:from-teal-900/10 dark:to-emerald-900/10 border-teal-100 dark:border-teal-900/20',
            premium: true
        },
        {
            id: 'expert-mode',
            title: 'Modo Experto vs Práctico',
            icon: SlidersHorizontal,
            description: 'Personaliza tu panel lateral.',
            details: 'Usa el interruptor de Modo en la barra lateral para alternar entre "Modo Práctico" (interfaz limpia con lo esencial) y "Modo Experto" (desbloquea Listas de Compras, Eventos, Deudas, Calendario y Auditoría 360°).',
            color: 'text-violet-600 bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-900/10 dark:to-purple-900/10 border-violet-100 dark:border-violet-900/20'
        },
        {
            id: 'events',
            title: 'Eventos y Proyectos Especiales',
            icon: Sparkles,
            description: 'Gastos de viajes, bodas y proyectos.',
            details: 'Agrupa gastos relacionados con un proyecto específico (ej. Boda, Viaje, Obra de casa) para medirlos por separado sin distorsionar tu presupuesto mensual regular.',
            color: 'text-blue-600 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/10 dark:to-indigo-900/10 border-blue-100 dark:border-blue-900/20',
            premium: true
        },
        {
            id: 'subscriptions',
            title: 'Suscripciones y Calendario',
            icon: RefreshCw,
            description: 'Controla pagos fijos y recordatorios.',
            details: 'Gestiona tus servicios mes a mes, calcula tu costo anual proyectado y sincroniza las fechas de vencimiento con el calendario de tu celular para no olvidar ningún pago.',
            color: 'text-cyan-600 bg-gradient-to-br from-cyan-50 to-blue-50 dark:from-cyan-900/10 dark:to-blue-900/10 border-cyan-100 dark:border-cyan-900/20'
        },
        {
            id: 'transactions',
            title: 'Transacciones y Cuentas',
            icon: PlusCircle,
            description: 'Ingresos, Gastos y Transferencias.',
            details: 'El núcleo de tus finanzas. Registra movimientos bajo categorías inteligentes, transfiere entre cuentas de banco o efectivo y visualiza balances actualizados en tiempo real.',
            color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-900/10 border-emerald-100 dark:border-emerald-900/20'
        },
        {
            id: 'budget',
            title: 'Presupuestos por Categoría',
            icon: PiggyBank,
            description: 'Define topes mensuales de gasto.',
            details: 'Establece un límite mensual para rubros específicos (ej. Comida, Salidas). La app te alertará con códigos de color cuando te acerques a tu tope para proteger tu capacidad de ahorro.',
            color: 'text-pink-600 bg-gradient-to-br from-pink-50 to-rose-50 dark:from-pink-900/10 dark:to-rose-900/10 border-pink-100 dark:border-pink-900/20',
            premium: true
        },
        {
            id: 'debts',
            title: 'Deudas y Préstamos',
            icon: Wallet,
            description: 'Control de cuentas por cobrar y pagar.',
            details: 'Lleva el registro de préstamos a terceros y tus deudas pendientes. Puedes registrar abonos parciales, ver vencimientos y generar reportes para cobrar con claridad.',
            color: 'text-red-500 bg-red-50 dark:bg-red-900/10 border-red-100 dark:border-red-900/20'
        },
        {
            id: 'gamification',
            title: 'Misiones y Hábitos Financieros',
            icon: Trophy,
            description: 'Gamifica tu disciplina de ahorro.',
            details: 'Mantén tu racha diaria de registro, sube de nivel financiero y desbloquea insignias al cumplir misiones que fortalecen tus hábitos de control y ahorro.',
            color: 'text-amber-600 bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-900/10 dark:to-yellow-900/10 border-amber-100 dark:border-amber-900/20'
        },
        {
            id: 'reports',
            title: 'Reportes 360° y Exportación',
            icon: TrendingUp,
            description: 'Auditoría profunda y exportación.',
            details: 'Accede a gráficos avanzados, detección de gastos hormiga y comparativas mensuales. Exporta tus registros a Excel o PDF profesional en tu moneda local.',
            color: 'text-indigo-600 bg-gradient-to-br from-indigo-50 to-violet-50 dark:from-indigo-900/10 dark:to-violet-900/10 border-indigo-100 dark:border-indigo-900/20'
        }
    ]

    const faqs = [
        {
            id: '1',
            category: 'basics',
            question: '¿Cómo registro un gasto rápido?',
            answer: `Puedes usar el botón flotante "+" en la esquina inferior (móvil) o la barra lateral (escritorio). También dispones del atajo de teclado "+" o "N", el Asistente IA o el registro express por WhatsApp.`
        },
        {
            id: '2',
            category: 'basics',
            question: '¿Qué es y cómo funciona el "Modo Experto"?',
            answer: 'El Modo Experto desbloquea todas las herramientas avanzadas en la barra lateral: Listas de Compras, Eventos/Proyectos, Deudas, Calendario y Auditoría 360°. Si prefieres una vista limpia y minimalista, puedes desactivarlo para quedarte en Modo Práctico.'
        },
        {
            id: '3',
            category: 'premium',
            question: '¿Cómo funcionan las Cuentas Mancomunadas y qué ve mi pareja?',
            answer: 'Puedes invitar a tu pareja desde "Cuenta Mancomunada". Cada miembro conserva su Mundo Personal (100% privado). En el Mundo Mancomunado ambos ven las cuentas y gastos familiares, pudiendo filtrar movimientos por "Tú", "Pareja" o "Compartido". Además, las metas personales solo pueden ser abonadas por su respectivo dueño.'
        },
        {
            id: '3b',
            category: 'premium',
            question: '¿Mi pareja o invitado tiene que pagar otra suscripción?',
            answer: 'No. El Plan ControlaTodo incluye 2 cuentas bajo una misma suscripción. Basta con que el titular tenga activo el Plan ControlaTodo e invite a su pareja; el invitado accede a todos los beneficios y herramientas conjuntas sin ningún costo adicional.'
        },
        {
            id: '4',
            category: 'premium',
            question: '¿Por qué una lista de compras finalizada queda bloqueada y cómo uso "Volver a comprar"?',
            answer: 'Al pulsar "Finalizar", la lista se convierte en un recibo histórico protegido para que no se alteren los números de tus gastos ya pagados. Si deseas hacer la misma compra más adelante, pulsa "Volver a comprar" (↺) y se creará una copia activa con los mismos productos, categorías y cantidades sin alterar el historial.'
        },
        {
            id: '5',
            category: 'premium',
            question: '¿Qué comandos entiende el Asistente IA?',
            answer: `Puedes escribirle o hablarle de forma natural: "Gasto ${symbol}50 en taxi", "Pagué la luz ${symbol}120 con BCP", "¿Cuánto he gastado en restaurantes este mes?", o "Dame un consejo para ahorrar".`
        },
        {
            id: '6',
            category: 'premium',
            question: '¿Cómo vinculo mis metas de ahorro con mis cuentas bancarias?',
            answer: 'Al crear o editar una meta de ahorro, puedes asociarla a una cuenta bancaria. Cuando pulses "+ Ahorrar", la app transferirá virtualmente ese dinero de tu cuenta a la meta, descontándolo del saldo disponible para que tus números cuadren con tu dinero real.'
        },
        {
            id: '7',
            category: 'basics',
            question: '¿Cómo creo un presupuesto mensual?',
            answer: 'Ve a "Presupuestos" en el menú, selecciona una categoría (ej. Comida) y define tu límite mensual. La app te avisará con códigos de color e insignias cuando te acerques al tope.'
        },
        {
            id: '8',
            category: 'basics',
            question: '¿Puedo sincronizar mis pagos con el calendario de mi celular?',
            answer: 'Sí. En las secciones de Suscripciones y Deudas encontrarás la opción de añadir recordatorios de vencimiento directamente a Google Calendar o al calendario nativo de tu teléfono.'
        },
        {
            id: '9',
            category: 'basics',
            question: '¿Puedo exportar mis reportes?',
            answer: `Sí. En Reportes 360°, Historial, Centro de Impuestos y Listas de Compras encontrarás botones para descargar reportes completos en Excel o PDF listos para imprimir o auditar.`
        },
        {
            id: '10',
            category: 'account',
            question: '¿Mis datos están seguros y protegidos?',
            answer: 'Totalmente. Tu información está protegida con cifrado de grado bancario (AES-256 / SSL) tanto en tu dispositivo como en la nube. Tus datos son 100% privados: nunca se venden ni se comparten con terceros.'
        },
    ]

    const isSearching = searchQuery.trim().length > 0
    const query = searchQuery.trim().toLowerCase()

    const filteredFaqs = faqs.filter(faq => {
        const matchesSearch = !isSearching || faq.question.toLowerCase().includes(query) || faq.answer.toLowerCase().includes(query)
        const matchesCategory = isSearching || activeCategory === 'all' || faq.category === activeCategory
        return matchesSearch && matchesCategory
    })

    const filteredQuickGuides = quickGuides.filter(guide => {
        if (!isSearching) return true
        return guide.title.toLowerCase().includes(query) ||
            guide.description.toLowerCase().includes(query) ||
            guide.details.toLowerCase().includes(query)
    })

    const totalResults = (isSearching ? filteredFaqs.length + filteredQuickGuides.length : 0)

    const handleGoToProfile = () => {
        navigate('/profile')
    }

    const handleRestartTutorial = () => {
        if (!user) return
        const confirmReset = window.confirm("¿Quieres reiniciar el tour guiado de la aplicación? Esto se reflejará en todos tus dispositivos.")
        if (!confirmReset) return

        const run = async () => {
            localStorage.removeItem(`tutorial_completed_${user.id}`)
            sessionStorage.setItem('controlat_start_tour', 'true')

            // Patch local cache immediately
            const cachedKey = `profile_cache_${user.id}`
            const cached = localStorage.getItem(cachedKey)
            if (cached) {
                try {
                    const parsed = JSON.parse(cached)
                    parsed.has_seen_tutorial = false
                    localStorage.setItem(cachedKey, JSON.stringify(parsed))
                } catch {}
            }
            window.dispatchEvent(new CustomEvent('controlat-profile-changed', { detail: { has_seen_tutorial: false } }))

            try {
                await supabase.from('profiles').update({ has_seen_tutorial: false }).eq('id', user.id)
            } catch (error) {
                console.error('Error resetting tutorial flag:', error)
            }

            navigate('/vista-general?tour=true')
        }

        // iOS: diferir un tick para no encadenar confirm + escritura + navegación en el mismo frame
        if (isIOS()) {
            setTimeout(() => void run(), 0)
        } else {
            void run()
        }
    }

    const heroBlurA = variant === 'next' ? 'bg-primary-500/50' : 'bg-blue-500/50'
    const heroBlurB = 'bg-purple-500/50'

    return (
        <div className="space-y-8 pb-24 max-w-5xl mx-auto">
            {variant === 'next' && (
                <ScreenHeader
                    title="Centro de ayuda"
                    subtitle="Búsqueda, guías rápidas y preguntas frecuentes"
                    showBack
                />
            )}
            {/* Header Area with Spotlight Search */}
            <div className="relative overflow-hidden bg-slate-900 rounded-3xl p-8 sm:p-12 text-center text-white mb-8">
                <div className="absolute top-0 left-0 w-full h-full overflow-hidden opacity-20 pointer-events-none">
                    <div className={`absolute top-[-50%] left-[-20%] w-[80%] h-[80%] ${heroBlurA} rounded-full blur-[100px]`} />
                    <div className={`absolute bottom-[-50%] right-[-20%] w-[80%] h-[80%] ${heroBlurB} rounded-full blur-[100px]`} />
                </div>

                <div className="relative z-10 space-y-6 max-w-2xl mx-auto">
                    {reduceMotion ? (
                        <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full text-sm font-medium backdrop-blur-md border border-white/20">
                            <HelpCircle size={14} /> Centro de Ayuda
                        </div>
                    ) : (
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full text-sm font-medium backdrop-blur-md border border-white/20"
                        >
                            <HelpCircle size={14} /> Centro de Ayuda
                        </motion.div>
                    )}

                    <h1 className="text-3xl sm:text-4xl font-bold">
                        ¿Cómo podemos ayudarte?
                    </h1>

                    <div className="relative group">
                        <div className={`absolute inset-y-0 left-4 flex items-center pointer-events-none text-slate-400 transition-colors ${variant === 'next' ? 'group-focus-within:text-primary-400' : 'group-focus-within:text-blue-400'}`}>
                            <Search size={20} />
                        </div>
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Buscar respuestas (ej. presupuestos, metas, deudas, pareja)..."
                            className={`w-full pl-12 pr-12 py-4 bg-white/10 border border-white/20 rounded-2xl backdrop-blur-xl focus:bg-white/20 outline-none text-lg transition-all placeholder:text-slate-400 ${variant === 'next' ? 'focus:border-primary-400/50' : 'focus:border-blue-400/50'}`}
                        />
                        {searchQuery && (
                            <button
                                onClick={() => setSearchQuery('')}
                                className="absolute inset-y-0 right-4 flex items-center text-slate-400 hover:text-white transition-colors"
                                title="Limpiar búsqueda"
                            >
                                <X size={20} />
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* SI HAY BÚSQUEDA ACTIVA: MOSTRAR RESULTADOS INMEDIATOS */}
            {isSearching ? (
                <div className="space-y-8 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between px-2">
                        <div>
                            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                                Resultados para <span className="text-primary-600 dark:text-primary-400">"{searchQuery.trim()}"</span>
                            </h2>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                                {totalResults} {totalResults === 1 ? 'resultado encontrado' : 'resultados encontrados'}
                            </p>
                        </div>
                        <button
                            onClick={() => setSearchQuery('')}
                            className="px-3 py-1.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl transition-all flex items-center gap-1"
                        >
                            <X size={14} /> Limpiar búsqueda
                        </button>
                    </div>

                    {/* Guías Rápidas Coincidentes */}
                    {filteredQuickGuides.length > 0 && (
                        <div className="space-y-4">
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white px-2 flex items-center gap-2">
                                <Book size={18} className="text-primary-500" />
                                Guías Rápidas ({filteredQuickGuides.length})
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {filteredQuickGuides.map((guide) => (
                                    <GlossaryCard key={guide.id} guide={guide} reduceMotion={reduceMotion} />
                                ))}
                            </div>
                        </div>
                    )}

                    {/* FAQs Coincidentes */}
                    {filteredFaqs.length > 0 && (
                        <div className="space-y-4">
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white px-2 flex items-center gap-2">
                                <HelpCircle size={18} className="text-primary-500" />
                                Preguntas Frecuentes ({filteredFaqs.length})
                            </h3>
                            <div className="grid gap-3">
                                {reduceMotion ? (
                                    filteredFaqs.map((faq) => <FaqItem key={faq.id} item={faq} reduceMotion variant={variant} />)
                                ) : (
                                    <AnimatePresence>
                                        {filteredFaqs.map((faq) => (
                                            <FaqItem key={faq.id} item={faq} variant={variant} />
                                        ))}
                                    </AnimatePresence>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Estado Vacío */}
                    {totalResults === 0 && (
                        <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 p-8">
                            <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
                                <Search size={28} />
                            </div>
                            <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-1">
                                No encontramos resultados para "{searchQuery.trim()}"
                            </h3>
                            <p className="text-slate-500 dark:text-slate-400 text-sm max-w-md mx-auto mb-6">
                                Prueba con palabras clave como <span className="font-semibold text-slate-700 dark:text-slate-300">presupuestos</span>, <span className="font-semibold text-slate-700 dark:text-slate-300">metas</span>, <span className="font-semibold text-slate-700 dark:text-slate-300">deudas</span>, <span className="font-semibold text-slate-700 dark:text-slate-300">pareja</span> o <span className="font-semibold text-slate-700 dark:text-slate-300">exportar</span>.
                            </p>
                            <button
                                onClick={() => setSearchQuery('')}
                                className="px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-sm transition-all inline-flex items-center gap-2 shadow-sm"
                            >
                                Ver todas las guías y preguntas
                            </button>
                        </div>
                    )}
                </div>
            ) : (
                <>
                    {/* Quick Actions Grid */}
                    <div className={`grid grid-cols-1 ${!hidePremiumLockUi ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4`}>
                        {!hidePremiumLockUi && (
                            <Link
                                to="/funciones-y-planes"
                                className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl hover:border-purple-500 dark:hover:border-purple-500 transition-all shadow-sm hover:shadow-md relative overflow-hidden block"
                            >
                                <div className="flex items-start gap-4 relative z-10">
                                    <div className="p-3 bg-purple-100 dark:bg-purple-900/30 rounded-xl text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform">
                                        <ListChecks size={24} />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-lg text-slate-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">Funciones y planes</h3>
                                        <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Qué incluye tu plan gratuito y qué desbloqueas con la suscripción de pago.</p>
                                    </div>
                                </div>
                            </Link>
                        )}

                        <div
                            onClick={handleGoToProfile}
                            className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl cursor-pointer hover:border-indigo-500 dark:hover:border-indigo-500 transition-all shadow-sm hover:shadow-md relative overflow-hidden"
                        >
                            <div className="flex items-start gap-4 relative z-10">
                                <div className="p-3 bg-indigo-100 dark:bg-indigo-900/30 rounded-xl text-indigo-600 dark:text-indigo-400 group-hover:scale-110 transition-transform">
                                    <UserCog size={24} />
                                </div>
                                <div>
                                    <h3 className="font-bold text-lg text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">Editar Perfil</h3>
                                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Cambia tu nombre, objetivo financiero y preferencias de tu cuenta.</p>
                                </div>
                            </div>
                        </div>

                        <div
                            onClick={handleRestartTutorial}
                            className={`group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl cursor-pointer transition-all shadow-sm hover:shadow-md relative overflow-hidden ${variant === 'next' ? 'hover:border-primary-500 dark:hover:border-primary-500' : 'hover:border-blue-500 dark:hover:border-blue-500'}`}
                        >
                            <div className="flex items-start gap-4 relative z-10">
                                <div className={`p-3 rounded-xl group-hover:scale-110 transition-transform ${variant === 'next' ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400' : 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'}`}>
                                    <RefreshCw size={24} />
                                </div>
                                <div>
                                    <h3 className={`font-bold text-lg text-slate-900 dark:text-white transition-colors ${variant === 'next' ? 'group-hover:text-primary-600 dark:group-hover:text-primary-400' : 'group-hover:text-blue-600 dark:group-hover:text-blue-400'}`}>Ver Tour Guiado</h3>
                                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Repetir el recorrido interactivo por las funciones de la app.</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Interactive Glossary / Quick Guides */}
                    <div className="space-y-4">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white px-2">Guías Rápidas</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {quickGuides.map((guide) => (
                                <GlossaryCard key={guide.id} guide={guide} reduceMotion={reduceMotion} />
                            ))}
                        </div>
                    </div>

                    {/* Filosofía técnica - Manifesto de Privacidad */}
                    <div className="space-y-4">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white px-2">Nuestra filosofía técnica</h2>
                        <Manifesto variant="full" />
                    </div>

                    {/* FAQ Section */}
                    <div className="space-y-6 pt-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-2">
                            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Preguntas Frecuentes</h2>

                            {/* Categories Filter */}
                            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                                {categories.map(cat => (
                                    <button
                                        key={cat.id}
                                        onClick={() => setActiveCategory(cat.id)}
                                        className={`px-3 py-1.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all flex items-center gap-2 ${activeCategory === cat.id
                                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-md'
                                            : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'
                                            }`}
                                    >
                                        {activeCategory === cat.id && <cat.icon size={14} />}
                                        {cat.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="grid gap-3">
                            {reduceMotion ? (
                                filteredFaqs.map((faq) => <FaqItem key={faq.id} item={faq} reduceMotion variant={variant} />)
                            ) : (
                                <AnimatePresence>
                                    {filteredFaqs.map((faq) => (
                                        <FaqItem key={faq.id} item={faq} variant={variant} />
                                    ))}
                                </AnimatePresence>
                            )}
                        </div>
                    </div>
                </>
            )}

            {/* Support Action */}
            <div className="mt-8 pt-8 border-t border-slate-200 dark:border-slate-800">
                <div
                    onClick={() => window.open('https://wa.me/51977908954?text=Necesito%20ayuda%20con%20ControlaT', '_blank')}
                    className="bg-gradient-to-r from-emerald-500 to-teal-600 rounded-2xl p-1 cursor-pointer shadow-lg hover:shadow-emerald-500/20 transition-all group"
                >
                    <div className="bg-white dark:bg-slate-900 rounded-xl p-4 flex items-center justify-between group-hover:bg-opacity-95 transition-all">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                                <MessageCircle size={24} />
                            </div>
                            <div>
                                <h3 className="font-bold text-lg text-slate-900 dark:text-white">¿Aún tienes dudas?</h3>
                                <p className="text-slate-500 dark:text-slate-400 text-sm">Habla con nuestro equipo de soporte por WhatsApp.</p>
                            </div>
                        </div>
                        <div className="hidden sm:flex text-emerald-600 font-bold items-center gap-1 pr-4">
                            Contactar <ArrowRight size={18} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

function GlossaryCard({ guide, reduceMotion }: { guide: any; reduceMotion?: boolean }) {
    const [isOpen, setIsOpen] = useState(false)

    const cardClass = `cursor-pointer rounded-2xl p-5 border transition-all relative overflow-hidden ${guide.color} ${isOpen ? 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-slate-950 ring-current' : 'hover:scale-[1.02]'}`

    if (reduceMotion) {
        return (
            <div onClick={() => setIsOpen(!isOpen)} className={cardClass}>
                <div className="flex items-start justify-between relative z-10">
                    <div className="flex flex-col gap-3">
                        <guide.icon size={28} className="mb-1" />
                        <div>
                            <h3 className="font-bold text-lg leading-tight">{guide.title}</h3>
                            {!isOpen && <p className="text-xs opacity-80 mt-1 line-clamp-2">{guide.description}</p>}
                        </div>
                    </div>
                    {isOpen && (
                        <div className="absolute top-2 right-2 opacity-50">
                            <ArrowRight size={16} />
                        </div>
                    )}
                </div>
                {isOpen && <div className="mt-3 text-sm opacity-90 leading-relaxed font-medium">{guide.details}</div>}
            </div>
        )
    }

    return (
        <motion.div
            layout
            onClick={() => setIsOpen(!isOpen)}
            className={cardClass}
        >
            <div className="flex items-start justify-between relative z-10">
                <div className="flex flex-col gap-3">
                    <guide.icon size={28} className="mb-1" />
                    <div>
                        <h3 className="font-bold text-lg leading-tight">{guide.title}</h3>
                        {!isOpen && <p className="text-xs opacity-80 mt-1 line-clamp-2">{guide.description}</p>}
                    </div>
                </div>
                {isOpen && (
                    <div className="absolute top-2 right-2 opacity-50">
                        <ArrowRight size={16} />
                    </div>
                )}
            </div>

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-3 text-sm opacity-90 leading-relaxed font-medium"
                    >
                        {guide.details}
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    )
}

function FaqItem({ item, reduceMotion, variant = 'default' }: { item: any; reduceMotion?: boolean; variant?: HelpCenterVariant }) {
    const [isOpen, setIsOpen] = useState(false)
    const isNext = variant === 'next'

    const rowClass = `group bg-white dark:bg-slate-900 rounded-2xl border transition-all cursor-pointer ${isOpen
        ? isNext ? 'border-primary-500 dark:border-primary-500 shadow-md' : 'border-blue-500 dark:border-blue-500 shadow-md'
        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'}`

    const titleOpen = isNext ? 'text-primary-600 dark:text-primary-400' : 'text-blue-600 dark:text-blue-400'
    const chevronOpen = isNext ? 'text-primary-500' : 'text-blue-500'

    if (reduceMotion) {
        return (
            <div onClick={() => setIsOpen(!isOpen)} className={rowClass}>
                <div className="p-5 flex justify-between items-start gap-4">
                    <h3 className={`font-semibold text-lg transition-colors ${isOpen ? titleOpen : 'text-slate-800 dark:text-slate-200'}`}>
                        {item.question}
                    </h3>
                    <div className={`text-slate-400 mt-1 transition-transform duration-300 ${isOpen ? `rotate-180 ${chevronOpen}` : 'group-hover:text-slate-600'}`}>
                        <ChevronDown size={20} />
                    </div>
                </div>
                {isOpen && (
                    <div className="px-5 pb-5 text-slate-600 dark:text-slate-400 leading-relaxed overflow-hidden">
                        {item.answer}
                    </div>
                )}
            </div>
        )
    }

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            onClick={() => setIsOpen(!isOpen)}
            className={rowClass}
        >
            <div className="p-5 flex justify-between items-start gap-4">
                <h3 className={`font-semibold text-lg transition-colors ${isOpen ? titleOpen : 'text-slate-800 dark:text-slate-200'}`}>
                    {item.question}
                </h3>
                <div className={`text-slate-400 mt-1 transition-transform duration-300 ${isOpen ? `rotate-180 ${chevronOpen}` : 'group-hover:text-slate-600'}`}>
                    <ChevronDown size={20} />
                </div>
            </div>
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                    >
                        <div className="px-5 pb-5 text-slate-600 dark:text-slate-400 leading-relaxed">
                            {item.answer}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    )
}

