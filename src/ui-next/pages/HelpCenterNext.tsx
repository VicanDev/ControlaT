import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Book, Zap, Shield, HelpCircle, ChevronDown, MessageCircle, ArrowRight, RefreshCw, TrendingUp, Wallet, PiggyBank, PlusCircle, ShoppingCart, Sparkles, Target, Users, SlidersHorizontal, Trophy, ListChecks, X } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { useCurrency } from '@/context/CurrencyContext'
import { supabase } from '@/services/supabase'
import { Manifesto } from '@/components/Manifesto'
import { ScreenHeader } from '@/ui-next/components/ScreenHeader'
import { cn } from '@/lib/utils'
import { isIOS } from '@/utils/device'
import { useChartAnimationsDisabled } from '@/hooks/useDevicePerformance'
import { useMyMemberships } from '@/hooks/useJointAccount'
import { usePlatform } from '@/context/PlatformContext'
import { usePlan } from '@/hooks/usePlan'

export default function HelpCenterNext() {
    const navigate = useNavigate()
    const { user } = useAuth()
    const { symbol } = useCurrency()
    const { hidePremiumLockUi } = usePlatform()
    const { isControlaTodo, hasJointAccount } = usePlan()
    const [searchQuery, setSearchQuery] = useState('')
    const [activeCategory, setActiveCategory] = useState<string>('all')
    const reduceMotion = useChartAnimationsDisabled() || isIOS()

    const { data: myMemberships } = useMyMemberships(user?.id)
    const isJoint = hasJointAccount && isControlaTodo && Boolean(myMemberships && myMemberships.length > 0)

    const categories = [
        { id: 'all', label: 'Todo', icon: Book, color: 'bg-primary-50 text-primary-600 dark:bg-primary-900/20 dark:text-primary-400' },
        { id: 'basics', label: 'Básicos', icon: Zap, color: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400' },
        { id: 'alliance', label: 'Pareja', icon: Users, color: 'bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400', show: isJoint },
        { id: 'premium', label: 'Plus & IA', icon: Sparkles, color: 'bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400' },
        { id: 'account', label: 'Cuenta', icon: Shield, color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400' },
    ].filter(c => c.show !== false)

    const quickGuides = [
        {
            id: 'ai_assistant',
            title: 'Asistente Financiero IA',
            icon: Sparkles,
            description: 'Registra y consulta tus finanzas chateando.',
            details: `Usa el Asistente IA o el bot de WhatsApp para registrar movimientos naturalmente. Escribe "gasto" o "ingreso" para el flujo guiado, o envía el atajo "gasto 50 cena". También puedes consultar tu balance o presupuestos en tiempo real.`,
            color: 'text-purple-600 bg-purple-50 dark:bg-purple-900/20 dark:text-purple-400 border-purple-100 dark:border-purple-900/30',
            premium: true
        },
        {
            id: 'budgets',
            title: 'Presupuestos y Metas',
            icon: Target,
            description: 'Límites de gasto y control mensual.',
            details: `Define techos máximos de gasto por categoría y alcancías de ahorro con fecha límite. Recibirás alertas visuales antes de sobrepasar tus presupuestos asignados.`,
            color: 'text-sky-600 bg-sky-50 dark:bg-sky-900/20 dark:text-sky-400 border-sky-100 dark:border-sky-900/30',
            premium: true
        },
        {
            id: 'joint',
            title: 'Mundo Mancomunado (Parejas)',
            icon: Users,
            description: 'Finanzas en equipo con privacidad.',
            details: 'Administra finanzas compartidas manteniendo tu privacidad personal. Alterna entre tu Mundo Personal y Mancomunado, usa los filtros por miembro (👤 Tú, 👤 Pareja, 👥 Compartido) y controla quién aporta a cada meta.',
            color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/30',
            premium: true
        },
        {
            id: 'shopping',
            title: 'Listas de Compras Inteligentes',
            icon: ShoppingCart,
            description: 'Supermercado, recibos y repetir compra.',
            details: 'Planifica tus compras con precios estimados y registra los precios reales en la tienda. Al finalizar, la lista queda guardada como un recibo histórico protegido. Usa "Volver a comprar" (↺) para reutilizarla fácilmente en tu próxima salida.',
            color: 'text-orange-600 bg-orange-50 dark:bg-orange-900/20 dark:text-orange-400 border-orange-100 dark:border-orange-900/30',
            premium: true
        },
        {
            id: 'goals',
            title: 'Metas de Ahorro con Fondos Reales',
            icon: Target,
            description: 'Alcanza tus sueños y sincroniza saldo.',
            details: 'Define metas claras (vacaciones, laptop, fondo de emergencia). Al aportar o retirar dinero, el saldo se descuenta automáticamente de tu cuenta bancaria vinculada para que tu progreso coincida con tu dinero real.',
            color: 'text-teal-600 bg-teal-50 dark:bg-teal-900/20 dark:text-teal-400 border-teal-100 dark:border-teal-900/30',
            premium: true
        },
        {
            id: 'expert-mode',
            title: 'Modo Experto vs Práctico',
            icon: SlidersHorizontal,
            description: 'Personaliza tu panel lateral.',
            details: 'Usa el interruptor de Modo en la barra lateral para alternar entre "Modo Práctico" (interfaz limpia con lo esencial) y "Modo Experto" (desbloquea Listas de Compras, Eventos, Deudas, Calendario y Auditoría 360°).',
            color: 'text-violet-600 bg-violet-50 dark:bg-violet-900/20 dark:text-violet-400 border-violet-100 dark:border-violet-900/30'
        },
        {
            id: 'events',
            title: 'Eventos y Proyectos Especiales',
            icon: Sparkles,
            description: 'Gastos de viajes, bodas y proyectos.',
            details: 'Agrupa gastos relacionados con un proyecto específico (ej. Boda, Viaje, Obra de casa) para medirlos por separado sin distorsionar tu presupuesto mensual regular.',
            color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20 dark:text-blue-400 border-blue-100 dark:border-blue-900/30',
            premium: true
        },
        {
            id: 'subscriptions',
            title: 'Suscripciones y Calendario',
            icon: RefreshCw,
            description: 'Controla pagos fijos y recordatorios.',
            details: 'Gestiona tus servicios mes a mes, calcula tu costo anual proyectado y sincroniza las fechas de vencimiento con el calendario de tu celular para no olvidar ningún pago.',
            color: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-900/20 dark:text-cyan-400 border-cyan-100 dark:border-cyan-900/30'
        },
        {
            id: 'transactions',
            title: 'Transacciones y Cuentas',
            icon: PlusCircle,
            description: 'Ingresos, Gastos y Transferencias.',
            details: 'El núcleo de tus finanzas. Registra movimientos bajo categorías inteligentes, transfiere entre cuentas de banco o efectivo y visualiza balances actualizados en tiempo real.',
            color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/30'
        },
        {
            id: 'budget',
            title: 'Presupuestos por Categoría',
            icon: PiggyBank,
            description: 'Define topes mensuales de gasto.',
            details: 'Establece un límite mensual para rubros específicos (ej. Comida, Salidas). La app te alertará con códigos de color cuando te acerques a tu tope para proteger tu capacidad de ahorro.',
            color: 'text-pink-600 bg-pink-50 dark:bg-pink-900/20 dark:text-pink-400 border-pink-100 dark:border-pink-900/30',
            premium: true
        },
        {
            id: 'debts',
            title: 'Deudas y Préstamos',
            icon: Wallet,
            description: 'Control de cuentas por cobrar y pagar.',
            details: 'Lleva el registro de préstamos a terceros y tus deudas pendientes. Puedes registrar abonos parciales, ver vencimientos y generar reportes para cobrar con claridad.',
            color: 'text-red-600 bg-red-50 dark:bg-red-900/20 dark:text-red-400 border-red-100 dark:border-red-900/30'
        },
        {
            id: 'gamification',
            title: 'Misiones y Hábitos Financieros',
            icon: Trophy,
            description: 'Gamifica tu disciplina de ahorro.',
            details: 'Mantén tu racha diaria de registro, sube de nivel financiero y desbloquea insignias al cumplir misiones que fortalecen tus hábitos de control y ahorro.',
            color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20 dark:text-amber-400 border-amber-100 dark:border-amber-900/30'
        },
        {
            id: 'reports',
            title: 'Reportes 360° y Exportación',
            icon: TrendingUp,
            description: 'Auditoría profunda y exportación.',
            details: 'Accede a gráficos avanzados, detección de gastos hormiga y comparativas mensuales. Exporta tus registros a Excel o PDF profesional en tu moneda local.',
            color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/30'
        }
    ]

    const faqs = [
        {
            id: '1',
            category: 'basics',
            question: '¿Cómo registro un gasto rápido?',
            answer: `Puedes usar el botón flotante "+" en la parte central o inferior. También dispones del Asistente IA o el registro express por WhatsApp.`
        },
        {
            id: '2',
            category: 'basics',
            question: '¿Qué es y cómo funciona el "Modo Experto"?',
            answer: 'El Modo Experto desbloquea todas las herramientas avanzadas en la barra lateral: Listas de Compras, Eventos/Proyectos, Deudas, Calendario y Auditoría 360°. Si prefieres una vista limpia y minimalista, puedes desactivarlo para quedarte en Modo Práctico.'
        },
        {
            id: '3',
            category: 'alliance',
            question: '¿Cómo funcionan las Cuentas Mancomunadas y qué ve mi pareja?',
            answer: 'Puedes invitar a tu pareja desde "Cuenta Mancomunada". Cada miembro conserva su Mundo Personal (100% privado). En el Mundo Mancomunado ambos ven las cuentas y gastos familiares, pudiendo filtrar movimientos por "Tú", "Pareja" o "Compartido". Además, las metas personales solo pueden ser abonadas por su respectivo dueño.'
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
            answer: `Intenta decirle cosas naturales como: "Gasto ${symbol}50 en taxi", "Pagué la luz ${symbol}120 con BCP", "¿Cuánto gasté en comida este mes?", o "Dame un consejo de ahorro".`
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
            answer: `Sí. En Reportes 360°, Historial, Centro de Impuestos y Listas de Compras verás botones "Exportar Excel" o "PDF". También dispones de copias de seguridad JSON globales en la pantalla "Más".`
        },
        {
            id: '10',
            category: 'account',
            question: '¿Mis datos están seguros y protegidos?',
            answer: 'Totalmente. Tu información está protegida con cifrado de grado bancario (AES-256 / SSL) tanto en tu dispositivo como en la nube. Tus datos son 100% privados: nunca se venden ni se comparten con terceros.'
        },
        {
            id: '11',
            category: 'alliance',
            question: '¿Mi pareja o invitado tiene que pagar una suscripción adicional?',
            answer: `No. El Plan ControlaTodo incluye 2 cuentas bajo una misma suscripción. Basta con que el titular tenga activo el Plan ControlaTodo e invite a su pareja; el invitado accede a todos los beneficios y herramientas conjuntas sin ningún costo adicional.`
        },
        {
            id: '12',
            category: 'alliance',
            question: '¿Puedo desconectar mi cuenta de la alianza?',
            answer: `Sí, en el panel de Gestión de Alianza puedes disolver la conexión. Los datos volverán a ser personales pero se mantendrá el historial de lo registrado mientras estuvieron conectados.`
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

    const handleRestartTutorial = () => {
        if (!user) return
        const confirmReset = window.confirm("¿Quieres reiniciar el tour guiado de la aplicación?")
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
        if (isIOS()) setTimeout(() => void run(), 0)
        else void run()
    }

    return (
        <div className="pb-28">
            <ScreenHeader
                title="Centro de ayuda"
                subtitle="Búsqueda rápida, guías y tutoriales"
                showBack
            />

            {/* Glassmorphic Search Hero */}
            <div className="px-4 py-6 mb-2">
                <div className="relative overflow-hidden bg-slate-900 rounded-[2rem] p-8 text-center text-white shadow-xl shadow-slate-900/10 dark:shadow-none">
                    <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-40">
                        <div className="absolute top-[-50%] left-[-20%] w-[80%] h-[80%] bg-primary-500/50 rounded-full blur-[80px]" />
                        <div className="absolute bottom-[-50%] right-[-20%] w-[80%] h-[80%] bg-purple-500/50 rounded-full blur-[80px]" />
                    </div>

                    <div className="relative z-10 space-y-5 max-w-sm mx-auto">
                        <div className="inline-flex items-center justify-center w-12 h-12 bg-white/10 rounded-2xl backdrop-blur-md border border-white/20 mb-2">
                            <HelpCircle size={24} className="text-white" />
                        </div>
                        <h1 className="text-2xl font-bold leading-tight">
                            {isJoint 
                                ? <><span className="text-primary-300">Bienvenidos</span> a su Alianza</>
                                : <>¿En qué podemos <span className="text-primary-300">ayudarte?</span></>
                            }
                        </h1>
                        <p className="text-sm font-medium text-slate-300 opacity-80 mb-2">
                            {isJoint 
                                ? "¿En qué podemos ayudar a su equipo hoy?"
                                : "Búsqueda rápida, guías y tutoriales"
                            }
                        </p>
                        <div className="relative group">
                            <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-primary-400 transition-colors">
                                <Search size={20} />
                            </div>
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Buscar respuestas (ej. presupuestos, metas, deudas, pareja)..."
                                className="w-full pl-12 pr-12 py-4 bg-white/10 border border-white/20 rounded-2xl backdrop-blur-xl focus:bg-white/20 outline-none text-base transition-all placeholder:text-slate-400 focus:border-primary-400/50 focus:ring-4 focus:ring-primary-500/20"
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
            </div>

            {/* SI HAY BÚSQUEDA ACTIVA: RESULTADOS INMEDIATOS */}
            {isSearching ? (
                <div className="px-4 space-y-6 mb-10 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between px-1">
                        <div>
                            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                                Resultados para <span className="text-primary-600 dark:text-primary-400">"{searchQuery.trim()}"</span>
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {totalResults} {totalResults === 1 ? 'resultado encontrado' : 'resultados encontrados'}
                            </p>
                        </div>
                        <button
                            onClick={() => setSearchQuery('')}
                            className="px-3 py-1.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl transition-all flex items-center gap-1"
                        >
                            <X size={14} /> Limpiar
                        </button>
                    </div>

                    {/* Guías Rápidas Coincidentes */}
                    {filteredQuickGuides.length > 0 && (
                        <div className="space-y-3">
                            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 px-1">
                                Guías Rápidas ({filteredQuickGuides.length})
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {filteredQuickGuides.map((guide) => (
                                    <GlossaryCardNext key={guide.id} guide={guide} />
                                ))}
                            </div>
                        </div>
                    )}

                    {/* FAQs Coincidentes */}
                    {filteredFaqs.length > 0 && (
                        <div className="space-y-3">
                            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 px-1">
                                Preguntas Frecuentes ({filteredFaqs.length})
                            </h3>
                            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-gray-100 dark:border-white/5 divide-y divide-gray-100 dark:divide-white/5 overflow-hidden">
                                {reduceMotion ? (
                                    filteredFaqs.map((faq) => <FaqItemNext key={faq.id} item={faq} reduceMotion />)
                                ) : (
                                    <AnimatePresence>
                                        {filteredFaqs.map((faq) => (
                                            <FaqItemNext key={faq.id} item={faq} />
                                        ))}
                                    </AnimatePresence>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Estado Vacío */}
                    {totalResults === 0 && (
                        <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 p-6">
                            <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4 text-slate-400">
                                <Search size={26} />
                            </div>
                            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-1">
                                No encontramos resultados para "{searchQuery.trim()}"
                            </h3>
                            <p className="text-slate-500 dark:text-slate-400 text-xs max-w-xs mx-auto mb-5">
                                Prueba buscando <span className="font-semibold text-slate-700 dark:text-slate-300">presupuestos</span>, <span className="font-semibold text-slate-700 dark:text-slate-300">metas</span>, <span className="font-semibold text-slate-700 dark:text-slate-300">deudas</span> o <span className="font-semibold text-slate-700 dark:text-slate-300">pareja</span>.
                            </p>
                            <button
                                onClick={() => setSearchQuery('')}
                                className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-xs transition-all inline-flex items-center gap-2 shadow-sm"
                            >
                                Ver todo el centro de ayuda
                            </button>
                        </div>
                    )}
                </div>
            ) : (
                <>
                    {/* Acciones Rápidas (Grid 2 cols) */}
                    <div className="px-4 mb-8">
                        <div className="grid grid-cols-2 gap-3">
                            {!hidePremiumLockUi ? (
                                <Link
                                    to="/funciones-y-planes"
                                    className="p-4 rounded-[1.5rem] bg-white dark:bg-slate-900 border border-gray-100 dark:border-white/5 active:scale-95 transition-transform flex flex-col items-center justify-center gap-2 text-center"
                                >
                                    <div className="w-10 h-10 rounded-full bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center text-purple-600 dark:text-purple-400">
                                        <ListChecks size={20} />
                                    </div>
                                    <span className="font-bold text-sm text-slate-800 dark:text-white">Ver planes</span>
                                </Link>
                            ) : (
                                <a
                                    href="https://wa.me/51977908954?text=Hola%20ControlaT,%20necesito%20asistencia%20técnica%20con%20la%20app"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-4 rounded-[1.5rem] bg-white dark:bg-slate-900 border border-gray-100 dark:border-white/5 active:scale-95 transition-transform flex flex-col items-center justify-center gap-2 text-center"
                                >
                                    <div className="w-10 h-10 rounded-full bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center text-purple-600 dark:text-purple-400">
                                        <MessageCircle size={20} />
                                    </div>
                                    <span className="font-bold text-sm text-slate-800 dark:text-white">Soporte</span>
                                </a>
                            )}
                            <button
                                onClick={handleRestartTutorial}
                                className="p-4 rounded-[1.5rem] bg-white dark:bg-slate-900 border border-gray-100 dark:border-white/5 active:scale-95 transition-transform flex flex-col items-center justify-center gap-2 text-center"
                            >
                                <div className="w-10 h-10 rounded-full bg-primary-50 dark:bg-primary-900/20 flex items-center justify-center text-primary-600 dark:text-primary-400">
                                    <RefreshCw size={20} />
                                </div>
                                <span className="font-bold text-sm text-slate-800 dark:text-white">Tour App</span>
                            </button>
                        </div>
                    </div>

                    {/* Guías Rápidas - Carrusel Horizontal (UI-Next spec) */}
                    <div className="mb-10">
                        <div className="flex items-center justify-between px-5 mb-4">
                            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Aprende ControlaT</h2>
                        </div>
                        <div className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide px-4 pb-4 space-x-3 items-stretch">
                            {quickGuides.map((guide) => (
                                <GlossaryCardNext key={guide.id} guide={guide} />
                            ))}
                        </div>
                    </div>

                    {/* Filosofía técnica */}
                    <div className="px-4 mb-10">
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mb-4 px-1">Nuestra promesa</h2>
                        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-gray-100 dark:border-white/5 opacity-90 overflow-hidden">
                           <Manifesto variant="full" />
                        </div>
                    </div>

                    {/* Preguntas Frecuentes */}
                    <div className="px-4 space-y-4 mb-12">
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white px-1">Dudas comunes</h2>
                        
                        {/* Categorías (Pills) */}
                        <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-2">
                            {categories.map(cat => (
                                <button
                                    key={cat.id}
                                    onClick={() => setActiveCategory(cat.id)}
                                    className={cn(
                                        "shrink-0 px-4 py-2 rounded-full text-sm font-bold transition-all flex items-center gap-2 border",
                                        activeCategory === cat.id
                                            ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-sm"
                                            : "bg-white dark:bg-slate-900 border-gray-200 dark:border-white/10 text-slate-500 dark:text-slate-400"
                                    )}
                                >
                                    {activeCategory === cat.id && <cat.icon size={14} />}
                                    {cat.label}
                                </button>
                            ))}
                        </div>

                        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-gray-100 dark:border-white/5 divide-y divide-gray-100 dark:divide-white/5 overflow-hidden">
                            {reduceMotion ? (
                                filteredFaqs.map((faq) => <FaqItemNext key={faq.id} item={faq} reduceMotion />)
                            ) : (
                                <AnimatePresence>
                                    {filteredFaqs.map((faq) => (
                                        <FaqItemNext key={faq.id} item={faq} />
                                    ))}
                                </AnimatePresence>
                            )}
                        </div>
                    </div>
                </>
            )}

            {/* WhatsApp Floating/Sticky-like Card at Bottom */}
            <div className="px-4">
                <button
                    onClick={() => window.open('https://wa.me/51977908954?text=Necesito%20ayuda%20con%20ControlaT', '_blank')}
                    className="w-full relative overflow-hidden group bg-emerald-500 text-white rounded-[2rem] p-5 shadow-lg shadow-emerald-500/20 active:scale-[0.98] transition-all text-left flex items-center gap-5"
                >
                    <div className="absolute inset-0 bg-gradient-to-r from-teal-400 to-emerald-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="relative z-10 w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-md shrink-0">
                        <MessageCircle size={28} />
                    </div>
                    <div className="relative z-10 flex-1">
                        <h3 className="font-bold text-lg leading-tight mb-0.5">
                            {isJoint ? "Asistencia para Parejas" : "Contactar equipo"}
                        </h3>
                        <p className="font-medium text-emerald-100 text-sm">
                            {isJoint ? "Chatea con soporte por WhatsApp" : "Chatea por WhatsApp"}
                        </p>
                    </div>
                    <div className="relative z-10 w-10 h-10 flex items-center justify-center bg-white/20 rounded-full shrink-0">
                        <ArrowRight size={20} />
                    </div>
                </button>
            </div>
        </div>
    )
}

function GlossaryCardNext({ guide }: { guide: any }) {
    const [isOpen, setIsOpen] = useState(false)

    const toggleOpen = () => setIsOpen(!isOpen)

    return (
        <div 
            className="w-[280px] sm:w-[320px] shrink-0 snap-center"
        >
            <div 
                className={cn(
                    "h-full p-5 rounded-[1.5rem] border transition-all cursor-pointer relative overflow-hidden bg-white dark:bg-slate-900 border-gray-100 dark:border-white/5",
                    isOpen ? "ring-2 ring-primary-500 border-transparent shadow-md" : "hover:-translate-y-1 hover:shadow-md active:scale-[0.98]"
                )}
                onClick={toggleOpen}
            >
                {/* Background Decor */}
                <div className={cn("absolute -top-10 -right-10 w-32 h-32 rounded-full blur-[50px] opacity-20 pointer-events-none", guide.color.split(' ')[0], guide.color.split(' ')[1])} />
                
                <div className="relative z-10 flex flex-col h-full gap-3">
                    <div className={cn("inline-flex w-12 h-12 items-center justify-center rounded-2xl border", guide.color)}>
                        <guide.icon size={24} />
                    </div>
                    
                    <div className="flex-1">
                        <h3 className="font-bold text-[17px] text-slate-800 dark:text-slate-100 leading-tight mb-1">{guide.title}</h3>
                        <p className={cn("text-sm text-slate-500 dark:text-slate-400 font-medium leading-snug transition-all", isOpen ? "opacity-0 h-0 hidden" : "opacity-100")}>
                            {guide.description}
                        </p>
                    </div>

                    <AnimatePresence>
                        {isOpen && (
                            <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="pt-3 border-t border-gray-100 dark:border-white/5 mt-1"
                            >
                                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                                    {guide.details}
                                </p>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Expand Indicator */}
                    <div className="flex items-center text-xs font-bold text-primary-600 dark:text-primary-400 gap-1.5 mt-auto pt-2">
                        {isOpen ? 'Menos detalles' : 'Saber más'}
                        <ChevronDown size={14} className={cn("transition-transform", isOpen && "rotate-180")} />
                    </div>
                </div>
            </div>
        </div>
    )
}

function FaqItemNext({ item, reduceMotion }: { item: any; reduceMotion?: boolean }) {
    const [isOpen, setIsOpen] = useState(false)

    return (
        <motion.div
            layout={!reduceMotion}
            onClick={() => setIsOpen(!isOpen)}
            className="group cursor-pointer bg-transparent"
        >
            <div className="p-5 flex justify-between items-start gap-4">
                <h3 className={cn(
                    "font-bold text-[15px] sm:text-base transition-colors leading-snug",
                    isOpen ? "text-primary-600 dark:text-primary-400" : "text-slate-800 dark:text-slate-200"
                )}>
                    {item.question}
                </h3>
                <div className={cn(
                    "shrink-0 w-8 h-8 flex items-center justify-center rounded-full transition-all text-slate-400 bg-gray-50 dark:bg-slate-800",
                    isOpen && "bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 rotate-180"
                )}>
                    <ChevronDown size={18} />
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
                        <div className="px-5 pb-5 pt-1 text-sm text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                            {item.answer}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    )
}
