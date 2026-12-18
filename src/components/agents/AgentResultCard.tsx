import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Info, ArrowRight, Lightbulb } from 'lucide-react'
import type { AgentResult, AgentSeverity } from '../../services/agents'
import { PrivacyMask } from '../ui/PrivacyMask'

export interface AgentNavInfo {
    route: string
    label: string
    actionTip?: string
}

export function getAgentNavigation(result: AgentResult): AgentNavInfo {
    const payloadRoute = (result.payload as { route?: string } | null)?.route
    const id = String(result.agentId || '').toLowerCase().replace(/_/g, '-')
    const name = String(result.agentName || '').toLowerCase()

    if (id.includes('subscription') || name.includes('suscrip')) {
        return {
            route: payloadRoute || '/subscriptions',
            label: 'Gestionar Suscripciones',
            actionTip: 'Revisa tus suscripciones activas y cancela servicios repetidos o que no utilices.',
        }
    }

    if (id.includes('runway') || id.includes('flow') || id.includes('cash') || name.includes('guardián') || name.includes('guardian')) {
        return {
            route: payloadRoute || '/debts',
            label: 'Auditar Deudas y Liquidez',
            actionTip: 'Verifica los vencimientos de tus tarjetas y préstamos para asegurar que tu saldo cubra las cuotas.',
        }
    }

    if (id.includes('leak') || id.includes('fuga') || id.includes('hormiga') || name.includes('fuga')) {
        return {
            route: payloadRoute || '/transactions',
            label: 'Auditar Movimientos',
            actionTip: 'Filtra tus compras recientes para identificar y recortar pequeños gastos diarios acumulados.',
        }
    }

    if (id.includes('goal') || id.includes('meta') || name.includes('meta')) {
        return {
            route: payloadRoute || '/goals',
            label: 'Ajustar Metas de Ahorro',
            actionTip: 'Modifica tu objetivo de ahorro mensual o distribuye aportes a tus alcancías.',
        }
    }

    if (id.includes('rebalancing') || id.includes('budget') || id.includes('presupuesto') || name.includes('presupuesto')) {
        return {
            route: payloadRoute || '/budgets',
            label: 'Ajustar Presupuestos',
            actionTip: 'Transfiere saldo de categorías con margen a aquellas que estén cerca de su límite.',
        }
    }

    if (id.includes('category') || id.includes('drift') || name.includes('categoría') || name.includes('categoria')) {
        return {
            route: payloadRoute || '/reports',
            label: 'Ver Reportes y Gráficos',
            actionTip: 'Revisa la distribución mensual de gastos para entender dónde se concentró la mayor salida de dinero.',
        }
    }

    if (id.includes('sentinel') || id.includes('data') || id.includes('account') || id.includes('currency') || name.includes('cuenta')) {
        return {
            route: payloadRoute || '/accounts',
            label: 'Ver Cuentas y Tarjetas',
            actionTip: 'Actualiza los saldos de tus cuentas o concilia los registros con tu estado de cuenta.',
        }
    }

    if (id.includes('onboarding') || id.includes('guide') || name.includes('guía') || name.includes('inicio')) {
        return {
            route: payloadRoute || '/transactions',
            label: 'Registrar Movimiento',
            actionTip: 'Agrega tus gastos e ingresos del día para que los agentes calibren tus diagnósticos.',
        }
    }

    return {
        route: payloadRoute || '/vista-general',
        label: 'Ver en ControlaT',
        actionTip: 'Revisa el módulo correspondiente para mantener tus finanzas al día.',
    }
}

const SEVERITY_CONFIG: Record<
    AgentSeverity,
    {
        icon: typeof AlertTriangle
        bg: string
        border: string
        text: string
        accent: string
        btnBg: string
    }
> = {
    critical: {
        icon: AlertTriangle,
        bg: 'bg-red-50 dark:bg-red-950/30',
        border: 'border-red-200 dark:border-red-900/50',
        text: 'text-red-900 dark:text-red-200',
        accent: 'text-red-600 dark:text-red-400',
        btnBg: 'bg-red-600 hover:bg-red-700 text-white',
    },
    warning: {
        icon: AlertTriangle,
        bg: 'bg-amber-50 dark:bg-amber-950/30',
        border: 'border-amber-200 dark:border-amber-900/50',
        text: 'text-amber-950 dark:text-amber-100',
        accent: 'text-amber-800 dark:text-amber-300',
        btnBg: 'bg-amber-600 hover:bg-amber-700 text-white',
    },
    success: {
        icon: CheckCircle2,
        bg: 'bg-emerald-50 dark:bg-emerald-950/30',
        border: 'border-emerald-200 dark:border-emerald-900/50',
        text: 'text-emerald-950 dark:text-emerald-100',
        accent: 'text-emerald-800 dark:text-emerald-300',
        btnBg: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    },
    info: {
        icon: Info,
        bg: 'bg-slate-100 dark:bg-slate-900/80',
        border: 'border-slate-200 dark:border-slate-700/60',
        text: 'text-slate-900 dark:text-slate-100',
        accent: 'text-slate-700 dark:text-slate-300',
        btnBg: 'bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white',
    },
}

export function AgentResultCard({
    result,
    privacyWrapMetric = false,
    showCta = false,
}: {
    result: AgentResult
    /** En reportes: difuminar solo la línea de métrica cuando privacidad está activa */
    privacyWrapMetric?: boolean
    /** En Vista General: mostrar botón CTA directo */
    showCta?: boolean
}) {
    const config = SEVERITY_CONFIG[result.severity] || SEVERITY_CONFIG.info
    const Icon = config.icon
    const nav = getAgentNavigation(result)

    const metricNode = result.metric ? (
        <Link
            to={nav.route}
            className={`mt-2 inline-flex items-center gap-1 text-xs font-bold underline underline-offset-2 ${config.accent} hover:opacity-80 transition-opacity`}
        >
            {result.metric} →
        </Link>
    ) : null

    return (
        <div
            className={`rounded-2xl border p-4 sm:p-5 transition-all duration-200 shadow-sm ${config.bg} ${config.border}`}
            data-severity={result.severity}
        >
            <div className="flex items-start gap-3.5">
                <div
                    className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${config.accent} bg-white/80 dark:bg-black/40 shadow-sm border border-black/5 dark:border-white/5`}
                >
                    <Icon size={20} strokeWidth={2.5} />
                </div>
                <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                        <p className={`text-[11px] font-black uppercase tracking-wider ${config.accent}`}>
                            {result.agentName}
                        </p>
                    </div>

                    <h4 className="font-black text-gray-950 dark:text-white text-sm sm:text-base leading-snug">
                        {result.title}
                    </h4>

                    <p className={`text-xs sm:text-sm ${config.text} leading-relaxed whitespace-pre-line`}>
                        {result.description}
                    </p>

                    {privacyWrapMetric && metricNode ? <PrivacyMask>{metricNode}</PrivacyMask> : metricNode}

                    {/* Guía de acción clara (Cómo resolverlo) */}
                    {nav.actionTip && (
                        <div className="mt-2.5 p-2.5 rounded-xl bg-white/60 dark:bg-slate-950/40 border border-black/5 dark:border-white/5 flex items-start gap-2">
                            <Lightbulb size={14} className="text-amber-500 shrink-0 mt-0.5" />
                            <p className="text-[11px] text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                                <strong className="text-slate-900 dark:text-white font-bold">Cómo resolverlo: </strong>
                                {nav.actionTip}
                            </p>
                        </div>
                    )}

                    {/* Botón de acción directo para ir al problema */}
                    {showCta && (
                        <div className="pt-2">
                            <Link
                                to={nav.route}
                                className={`inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl font-bold text-xs shadow-md transition-all duration-150 hover:scale-[1.02] active:scale-[0.98] ${config.btnBg}`}
                            >
                                <span>{nav.label}</span>
                                <ArrowRight size={14} />
                            </Link>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

