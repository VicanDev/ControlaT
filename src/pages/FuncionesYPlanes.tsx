import { useState } from 'react'
import { Link } from 'react-router-dom'
import { 
    Check, 
    HelpCircle, 
    ArrowRight, 
    LayoutDashboard, 
    X, 
    Zap, 
    Crown, 
    MessageCircle, 
    Smartphone, 
    ShieldCheck, 
    ChevronDown, 
    ChevronUp
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { usePlan } from '@/hooks/usePlan'
import { ScreenHeader } from '../ui-next/components/ScreenHeader'
import { Button } from '@/components/ui/Button'

type FuncionesVariant = 'default' | 'next'

interface ComparisonRow {
    name: string
    subtext?: string
    basic: boolean | string
    pro: boolean | string
    controlatodo: boolean | string
}

interface ComparisonCategory {
    title: string
    icon: any
    items: ComparisonRow[]
}

const COMPARISON_DATA: ComparisonCategory[] = [
    {
        title: '📊 Control Diario y Registros',
        icon: LayoutDashboard,
        items: [
            { name: 'Registros al mes', basic: 'Hasta 80', pro: 'Ilimitados', controlatodo: 'Ilimitados' },
            { name: 'Modo Práctico (vista ágil en 2s)', basic: true, pro: true, controlatodo: true },
            { name: 'Cuentas y tarjetas multimoneda', basic: true, pro: true, controlatodo: true },
            { name: 'Deudas y préstamos personales', basic: true, pro: true, controlatodo: true },
            { name: 'Análisis y reportes mensuales', basic: true, pro: true, controlatodo: true },
            { name: 'Calendario de vencimientos', basic: 'Historial', pro: 'Con Proyección', controlatodo: 'Con Proyección' },
            { name: 'Modo Offline y PWA instalable', basic: true, pro: true, controlatodo: true },
            { name: 'Copias de seguridad / Exportar datos', basic: true, pro: true, controlatodo: true },
        ]
    },
    {
        title: '⚡ Suite de Gestión Pro',
        icon: Zap,
        items: [
            { name: 'Modo Experto (herramientas avanzadas)', basic: false, pro: true, controlatodo: true },
            { name: 'Presupuestos mensuales por categoría', basic: 'Hasta 3', pro: 'Ilimitados', controlatodo: 'Ilimitados' },
            { name: 'Metas de ahorro inteligentes', basic: 'Hasta 3', pro: 'Ilimitadas', controlatodo: 'Ilimitadas' },
            { name: 'Lista de compras inteligente (con precios y recibos)', basic: false, pro: true, controlatodo: true },
            { name: 'Suscripciones y gastos fijos recurrentes', basic: false, pro: true, controlatodo: true },
            { name: 'Eventos y proyectos (viajes/obras)', basic: false, pro: true, controlatodo: true },
            { name: 'Centro de comprobantes e impuestos', basic: false, pro: true, controlatodo: true },
            { 
                name: 'Sincronización en vivo con Google Sheets', 
                subtext: 'Hoja Maestra viva y bidireccional en tu Google Drive sincronizada al segundo.',
                basic: false, 
                pro: true, 
                controlatodo: true 
            },
            { name: 'Exportación contable (PDF / Excel / CSV)', basic: false, pro: true, controlatodo: true },
        ]
    },
    {
        title: '📱 Automatización Inteligente (Android)',
        icon: Smartphone,
        items: [
            { 
                name: 'Widgets Nativos de Escritorio', 
                subtext: 'Consulta tu balance en tiempo real y registra movimientos con 1 toque desde la pantalla de inicio de tu celular.',
                basic: false, 
                pro: true, 
                controlatodo: true 
            },
            { 
                name: 'Categorización instantánea por IA', 
                subtext: 'Asigna cuenta, categoría y tipo de movimiento automáticamente.',
                basic: false, 
                pro: true, 
                controlatodo: true 
            },
        ]
    },
    {
        title: '💬 Conectividad y Pareja',
        icon: MessageCircle,
        items: [
            { 
                name: 'Asistente de WhatsApp 24/7', 
                subtext: 'Envía mensajes de texto a ControlaT por WhatsApp y tus gastos se registran al instante.',
                basic: false, 
                pro: false, 
                controlatodo: true 
            },
            { 
                name: 'Cuentas Compartidas / Pareja', 
                subtext: 'Una sola suscripción cubre a ambos miembros (Dueño + Invitado) sin ningún costo extra.',
                basic: false, 
                pro: false, 
                controlatodo: true 
            },
            { 
                name: 'Mundo Pareja Sincronizado', 
                subtext: 'Presupuestos conjuntos, gastos compartidos y reportes en tiempo real.',
                basic: false, 
                pro: false, 
                controlatodo: true 
            },
        ]
    }
]

function CellValue({ value }: { value: boolean | string }) {
    if (typeof value === 'boolean') {
        return value ? (
            <div className="w-6 h-6 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center mx-auto">
                <Check size={14} strokeWidth={3} />
            </div>
        ) : (
            <div className="w-6 h-6 rounded-full bg-slate-200/50 dark:bg-slate-800 text-slate-400 dark:text-slate-600 flex items-center justify-center mx-auto">
                <X size={13} strokeWidth={2.5} />
            </div>
        )
    }
    return <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{value}</span>
}

export default function FuncionesYPlanes({ variant = 'default' }: { variant?: FuncionesVariant }) {
    const { isBasic, isPro, isControlaTodo, badgeText } = usePlan()
    const [showFullTable, setShowFullTable] = useState(false)
    const isNext = variant === 'next'

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 text-slate-900 dark:text-slate-100">
            <div className="max-w-5xl mx-auto px-4 py-8 sm:py-12 space-y-10">
                
                {/* ── HEADER DE NAVEGACIÓN ── */}
                {isNext ? (
                    <ScreenHeader
                        title="Funciones y Planes 🚀"
                        subtitle="Conoce a fondo lo que incluye cada plan de ControlaT y elige el copiloto financiero perfecto para ti."
                        showBack
                        className="mb-6"
                    />
                ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
                        <div>
                            <Link
                                to="/help"
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors mb-3"
                            >
                                <HelpCircle size={15} />
                                Volver al Centro de Ayuda
                            </Link>
                            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                                Funciones y Planes 🚀
                            </h1>
                            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
                                Transparencia total: compara las herramientas de cada nivel y desbloquea el máximo potencial de tus finanzas.
                            </p>
                        </div>
                        <div className="flex items-center gap-2 self-start sm:self-auto">
                            <span className="text-xs text-slate-400 font-medium">Plan Activo:</span>
                            <span className="px-3 py-1 bg-purple-500/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-300 border border-purple-500/30 rounded-full text-xs font-black uppercase tracking-wider">
                                {badgeText}
                            </span>
                        </div>
                    </div>
                )}

                {/* ── 1. CARDS PRINCIPALES DE LOS 3 PLANES ── */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
                    
                    {/* PLAN BÁSICO */}
                    <div className="rounded-3xl p-6 sm:p-7 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between relative overflow-hidden transition-all hover:shadow-md">
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                    Gratis Siempre
                                </span>
                                {isBasic && (
                                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">
                                        ✓ Tu Plan
                                    </span>
                                )}
                            </div>

                            <div>
                                <h3 className="text-xl font-black text-slate-900 dark:text-white">Plan Básico</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Control diario esencial para tus gastos personales.</p>
                            </div>

                            <div className="pt-2">
                                <span className="text-3xl font-black text-slate-900 dark:text-white">S/ 0</span>
                                <span className="text-xs text-slate-400 font-medium ml-1">/ para siempre</span>
                            </div>

                            <div className="h-px bg-slate-100 dark:bg-slate-800 my-4" />

                            <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 font-medium">
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-emerald-500 shrink-0" />
                                    <span>Hasta 80 movimientos / mes</span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-emerald-500 shrink-0" />
                                    <span>Modo Práctico (registro en 2 segundos)</span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-emerald-500 shrink-0" />
                                    <span>Cuentas y tarjetas multimoneda</span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-emerald-500 shrink-0" />
                                    <span>Control de deudas y préstamos</span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-emerald-500 shrink-0" />
                                    <span>Hasta 3 presupuestos y 3 metas</span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-emerald-500 shrink-0" />
                                    <span>Análisis y reportes mensuales</span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-emerald-500 shrink-0" />
                                    <span>Modo Offline y PWA instalable</span>
                                </li>
                            </ul>
                        </div>

                        <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-800">
                            {isBasic ? (
                                <div className="w-full py-2.5 text-center text-xs font-bold text-slate-400 bg-slate-100 dark:bg-slate-800/50 rounded-xl">
                                    Plan Actual Activo
                                </div>
                            ) : (
                                <div className="w-full py-2.5 text-center text-xs font-bold text-slate-400">
                                    Nivel Base
                                </div>
                            )}
                        </div>
                    </div>

                    {/* PLAN PRO */}
                    <div className="rounded-3xl p-6 sm:p-7 bg-gradient-to-b from-emerald-950/20 via-slate-900 to-slate-900 border-2 border-emerald-500/60 shadow-xl shadow-emerald-500/10 flex flex-col justify-between relative overflow-hidden transition-all hover:scale-[1.01]">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/15 rounded-full blur-2xl pointer-events-none" />

                        <div className="space-y-4 relative z-10">
                            <div className="flex items-center justify-between">
                                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500 text-white shadow-md shadow-emerald-500/30">
                                    ⚡ Más Popular
                                </span>
                                {isPro && (
                                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded-md">
                                        ✓ Tu Plan
                                    </span>
                                )}
                            </div>

                            <div>
                                <h3 className="text-xl font-black text-white flex items-center gap-1.5">
                                    Plan Pro <Zap size={18} className="text-amber-400 fill-amber-400" />
                                </h3>
                                <p className="text-xs text-slate-300 mt-1">Automatización total y registros ilimitados para 1 usuario.</p>
                            </div>

                            <div className="pt-2">
                                <div className="flex items-baseline gap-1">
                                    <span className="text-3xl font-black text-white">S/ 9.90</span>
                                    <span className="text-xs text-emerald-400 font-bold">/ mes</span>
                                </div>
                                <span className="text-[11px] text-slate-400 block mt-0.5">o S/ 99 al año (ahorra 2 meses)</span>
                            </div>

                            <div className="h-px bg-slate-800 my-4" />

                            <ul className="space-y-2.5 text-xs text-slate-200 font-medium">
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-emerald-400 shrink-0 font-bold" />
                                    <span><strong>Registros Ilimitados</strong> sin tope mensual</span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-emerald-400 shrink-0" />
                                    <span><strong>Modo Experto</strong> (gráficos y proyecciones)</span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-emerald-400 shrink-0" />
                                    <span><strong>Presupuestos y Metas Ilimitadas</strong></span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-emerald-400 shrink-0" />
                                    <span><strong>Detección de Pagos en Android</strong> (Yape/PLIN)</span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-emerald-400 shrink-0" />
                                    <span><strong>Sincronización con Google Sheets</strong> (Drive)</span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-emerald-400 shrink-0" />
                                    <span>Exportación contable (PDF / Excel / CSV)</span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-emerald-400 shrink-0" />
                                    <span>Centro Tributario y control de impuestos</span>
                                </li>
                            </ul>
                        </div>

                        <div className="pt-6 mt-6 border-t border-slate-800 relative z-10">
                            {isPro ? (
                                <div className="w-full py-2.5 text-center text-xs font-bold text-emerald-300 bg-emerald-500/20 border border-emerald-500/40 rounded-xl">
                                    Plan Pro Activo ✓
                                </div>
                            ) : (
                                <Link to="/pricing" className="block">
                                    <Button className="w-full bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs py-3 rounded-xl shadow-lg shadow-emerald-500/30">
                                        Elegir Plan Pro ⚡
                                    </Button>
                                </Link>
                            )}
                        </div>
                    </div>

                    {/* PLAN CONTROLATODO */}
                    <div className="rounded-3xl p-6 sm:p-7 bg-gradient-to-b from-purple-950/30 via-slate-900 to-slate-900 border-2 border-purple-500/60 shadow-xl shadow-purple-500/10 flex flex-col justify-between relative overflow-hidden transition-all hover:scale-[1.01]">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/20 rounded-full blur-2xl pointer-events-none" />

                        <div className="space-y-4 relative z-10">
                            <div className="flex items-center justify-between">
                                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-500/30">
                                    👑 Suite Completa
                                </span>
                                {isControlaTodo && (
                                    <span className="text-[10px] font-bold text-purple-300 bg-purple-500/20 px-2 py-0.5 rounded-md">
                                        ✓ Tu Plan
                                    </span>
                                )}
                            </div>

                            <div>
                                <h3 className="text-xl font-black text-white flex items-center gap-1.5">
                                    ControlaTodo <Crown size={18} className="text-amber-400 fill-amber-400" />
                                </h3>
                                <p className="text-xs text-slate-300 mt-1">Cuentas en Pareja + Asistente de WhatsApp con Inteligencia Artificial.</p>
                            </div>

                            <div className="pt-2">
                                <div className="flex items-baseline gap-1">
                                    <span className="text-3xl font-black text-white">S/ 24.90</span>
                                    <span className="text-xs text-purple-400 font-bold">/ mes</span>
                                </div>
                                <span className="text-[11px] text-slate-400 block mt-0.5">o S/ 199 al año (cubre a los 2 miembros)</span>
                            </div>

                            <div className="h-px bg-slate-800 my-4" />

                            <ul className="space-y-2.5 text-xs text-slate-200 font-medium">
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-purple-400 shrink-0 font-bold" />
                                    <span><strong>Todo lo incluido en el Plan Pro</strong></span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-purple-400 shrink-0 font-bold" />
                                    <span><strong>Asistente de WhatsApp 24/7</strong> (Audio y Texto)</span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-purple-400 shrink-0 font-bold" />
                                    <span><strong>Cuentas Compartidas / Pareja</strong> (1 pago = 2 cuentas)</span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-purple-400 shrink-0" />
                                    <span><strong>Mundo Pareja Sincronizado</strong> en tiempo real</span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-purple-400 shrink-0" />
                                    <span>Roles de pareja (Dueño, Editor, Visualizador)</span>
                                </li>
                                <li className="flex items-center gap-2.5">
                                    <Check size={15} className="text-purple-400 shrink-0" />
                                    <span>Sincronización multi-dispositivo en la nube</span>
                                </li>
                            </ul>
                        </div>

                        <div className="pt-6 mt-6 border-t border-slate-800 relative z-10">
                            {isControlaTodo ? (
                                <div className="w-full py-2.5 text-center text-xs font-bold text-purple-300 bg-purple-500/20 border border-purple-500/40 rounded-xl">
                                    Plan ControlaTodo Activo 👑
                                </div>
                            ) : (
                                <Link to="/pricing" className="block">
                                    <Button className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-black text-xs py-3 rounded-xl shadow-lg shadow-purple-500/30">
                                        Elegir ControlaTodo 💎
                                    </Button>
                                </Link>
                            )}
                        </div>
                    </div>
                </div>

                {/* ── 2. BOTÓN INTERACTIVO PARA EXPANDIR LA MATRIZ COMPARATIVA COMPLETA ── */}
                <div className="text-center pt-2">
                    <button
                        onClick={() => setShowFullTable(!showFullTable)}
                        className="inline-flex items-center gap-2 px-6 py-3.5 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-sm font-bold rounded-2xl border border-slate-700/60 shadow-lg transition-all"
                    >
                        <span>{showFullTable ? 'Ocultar tabla comparativa' : 'Ver tabla comparativa completa'}</span>
                        {showFullTable ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </button>
                </div>

                {/* ── 3. TABLA COMPARATIVA DETALLADA (COLLAPSIBLE / EXPANDABLE) ── */}
                <AnimatePresence>
                    {showFullTable && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.3 }}
                            className="overflow-hidden"
                        >
                            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-x-auto">
                                <table className="w-full text-left border-collapse min-w-[620px]">
                                    <thead>
                                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50">
                                            <th className="p-4 sm:p-5 text-xs font-black uppercase text-slate-500 dark:text-slate-400">Funcionalidad</th>
                                            <th className="p-4 sm:p-5 text-xs font-black uppercase text-center text-slate-700 dark:text-slate-300 w-32">Básico</th>
                                            <th className="p-4 sm:p-5 text-xs font-black uppercase text-center text-emerald-600 dark:text-emerald-400 w-36 bg-emerald-500/5">Pro ⚡</th>
                                            <th className="p-4 sm:p-5 text-xs font-black uppercase text-center text-purple-600 dark:text-purple-400 w-40 bg-purple-500/5">ControlaTodo 💎</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {COMPARISON_DATA.map((cat, cIdx) => (
                                            <>
                                                <tr key={`cat-${cIdx}`} className="bg-slate-50/50 dark:bg-slate-800/30">
                                                    <td colSpan={4} className="p-3.5 px-5 font-black text-xs text-slate-900 dark:text-white uppercase tracking-wider">
                                                        {cat.title}
                                                    </td>
                                                </tr>
                                                {cat.items.map((row, rIdx) => (
                                                    <tr key={`row-${cIdx}-${rIdx}`} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                                                        <td className="p-4 sm:px-5">
                                                            <div className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-200">{row.name}</div>
                                                            {row.subtext && (
                                                                <div className="text-[11px] text-slate-400 mt-0.5 max-w-md leading-relaxed">{row.subtext}</div>
                                                            )}
                                                        </td>
                                                        <td className="p-4 text-center">
                                                            <CellValue value={row.basic} />
                                                        </td>
                                                        <td className="p-4 text-center bg-emerald-500/5">
                                                            <CellValue value={row.pro} />
                                                        </td>
                                                        <td className="p-4 text-center bg-purple-500/5">
                                                            <CellValue value={row.controlatodo} />
                                                        </td>
                                                    </tr>
                                                ))}
                                            </>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* ── 4. PREGUNTAS FRECUENTES SOBRE PLANES ── */}
                <div className="rounded-3xl p-6 sm:p-8 bg-slate-100/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 space-y-4">
                    <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                        <ShieldCheck size={20} className="text-indigo-500" />
                        Preguntas Frecuentes
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/50 space-y-1.5">
                            <p className="font-bold text-slate-900 dark:text-white">¿Mi pareja tiene que pagar en ControlaTodo?</p>
                            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                                No. Una sola suscripción de ControlaTodo cubre a los dos integrantes. Tú invitas a tu pareja desde la app y ella recibe todos los beneficios sin pagar nada adicional.
                            </p>
                        </div>
                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/50 space-y-1.5">
                            <p className="font-bold text-slate-900 dark:text-white">¿Qué pasa si paso de ControlaTodo a Pro?</p>
                            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                                El plan Pro es individual. Si pasas a Pro, mantienes todas tus herramientas personales ilimitadas, mientras que el espacio de pareja se pausa y tu invitado vuelve al plan Básico.
                            </p>
                        </div>
                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/50 space-y-1.5">
                            <p className="font-bold text-slate-900 dark:text-white">¿Cómo funciona el Asistente de WhatsApp?</p>
                            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                                Vinculas tu número y le escribes con lenguaje natural. Puedes registrar gastos o ingresos guiado paso a paso o con atajos ("gasto 45 cena"), y consultar tu balance o presupuestos en tiempo real.
                            </p>
                        </div>
                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/50 space-y-1.5">
                            <p className="font-bold text-slate-900 dark:text-white">¿Puedo cancelar o cambiar de plan cuando quiera?</p>
                            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                                Sí, en cualquier momento desde tu panel de facturación. Si cancelas, mantendrás tus beneficios hasta que concluya el período pagado.
                            </p>
                        </div>
                    </div>
                </div>

                {/* ── FOOTER ACTIONS ── */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                    <Link
                        to="/help"
                        className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-900 dark:hover:text-white text-xs font-bold transition-colors"
                    >
                        <HelpCircle size={16} />
                        Centro de Ayuda y Tutoriales
                    </Link>
                    <Link
                        to="/pricing"
                        className="inline-flex items-center gap-2 text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 text-xs font-bold transition-colors"
                    >
                        <span>Ir a la página de contratación</span>
                        <ArrowRight size={14} />
                    </Link>
                </div>

            </div>
        </div>
    )
}
