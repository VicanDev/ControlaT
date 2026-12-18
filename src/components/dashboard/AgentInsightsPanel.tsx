/**
 * =====================================================
 * CONTROLAT - AGENT INSIGHTS PANEL
 * Panel de insights del Cerebro de Agentes (Local-First)
 * Minimalista | Profesional | Paleta por severidad
 * =====================================================
 */

import { Link, useNavigate } from 'react-router-dom'
import { useAgentInsights } from '../../hooks/useAgentInsights'
import { useProfile } from '../../context/ProfileContext'
import { hasAgentAccess, PENDING_STATE_COPY, PLAY_STORE_WEB_NOTE, WEB_UPGRADE_COPY } from '../../utils/tierConfig'
import { FOUNDERS_CLUB } from '../../config/foundersClub'
import { usePlatform } from '../../context/PlatformContext'
import { AlertTriangle, Sparkles, Loader2, Zap, FlaskConical, ArrowRight } from 'lucide-react'
import { AgentResultCard, getAgentNavigation } from '../agents/AgentResultCard'
import { SkeletonInsightCard } from '../ui/Skeleton'
import { Modal } from '../ui/Modal'
import { SimulationModal } from './SimulationModal'
import { simulateRunway } from '../../services/simulation/SimulationEngine'
import { useState } from 'react'
import { useCurrency } from '../../context/CurrencyContext'
import { useBreakpoint } from '@/hooks/useResponsive'

function severityBadge(sev: string) {
    if (sev === 'critical') return { dot: 'bg-red-500', text: 'Crítico', textClass: 'text-red-600 dark:text-red-400' }
    if (sev === 'warning') return { dot: 'bg-amber-500', text: 'Atención', textClass: 'text-amber-700 dark:text-amber-300' }
    if (sev === 'success') return { dot: 'bg-emerald-500', text: 'OK', textClass: 'text-emerald-700 dark:text-emerald-300' }
    return { dot: 'bg-slate-400', text: 'Info', textClass: 'text-slate-600 dark:text-slate-300' }
}

function AgentInsightsSkeleton() {
    return (
        <div className="space-y-3">
            <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-700 animate-pulse" />
                <div className="space-y-1">
                    <div className="h-4 w-40 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                    <div className="h-3 w-24 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                </div>
            </div>
            <SkeletonInsightCard />
            <SkeletonInsightCard />
            <SkeletonInsightCard />
        </div>
    )
}

function AgentInsightsEmpty() {
    return (
        <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-4">
                <Sparkles size={28} className="text-slate-400 dark:text-slate-500" />
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white text-base mb-2">
                Todo en orden
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-[260px] leading-relaxed">
                Los agentes han analizado tus datos y no encontraron alertas. Sigue registrando transacciones para recibir insights personalizados.
            </p>
        </div>
    )
}

/** Estado Pendiente (Silent Tiering - Play Store compliant) + nota sutil para web */
function AgentInsightsPending({ showWebNote }: { showWebNote: boolean }) {
    return (
        <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-4">
                <Loader2 size={28} className="text-slate-400 dark:text-slate-500 animate-spin" />
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white text-base mb-2">
                {PENDING_STATE_COPY.title}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-[280px] leading-relaxed">
                {PENDING_STATE_COPY.description}
            </p>
            {showWebNote && (
                <p className="mt-4 text-xs text-slate-400 dark:text-slate-500 max-w-[260px] leading-relaxed">
                    {PLAY_STORE_WEB_NOTE}
                </p>
            )}
        </div>
    )
}

/** Modo Venta Pro (Web only) - candado, precios, CTA */
function AgentInsightsUpgrade() {
    return (
        <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 flex items-center justify-center mb-4">
                <Sparkles size={28} className="text-amber-600 dark:text-amber-400" strokeWidth={2} />
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white text-base mb-2">
                {WEB_UPGRADE_COPY.title}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-[300px] leading-relaxed mb-4">
                {WEB_UPGRADE_COPY.description}
            </p>
            <div className="flex items-baseline gap-1 mb-4">
                <span className="text-2xl font-bold text-slate-900 dark:text-white">
                    {FOUNDERS_CLUB.FOUNDER_PRICE_MONTHLY}
                </span>
                <span className="text-slate-500 dark:text-slate-400 text-sm">{WEB_UPGRADE_COPY.priceUnit}</span>
            </div>
            <Link
                to="/premium"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:from-emerald-700 hover:to-teal-700 shadow-lg shadow-emerald-500/25 transition-all hover:-translate-y-0.5"
            >
                <Zap size={16} />
                {WEB_UPGRADE_COPY.cta}
            </Link>
        </div>
    )
}

export function AgentInsightsPanel() {
    const { profile, isPremium } = useProfile()
    const { isPlayStore, canShowUpgradeUI, hidePremiumLockUi } = usePlatform()
    const { symbol } = useCurrency()
    const navigate = useNavigate()
    const isDesktop = useBreakpoint('md')
    const [simulationOpen, setSimulationOpen] = useState(false)
    const [selected, setSelected] = useState<any | null>(null)
    const agentAccess = hasAgentAccess(profile ?? null) || isPremium
    const { data, isLoading, isError } = useAgentInsights()
    const insights = data?.results
    const agentContext = data?.context

    if (!agentAccess) {
        return (
            <div className="bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-2xl border border-slate-200/60 dark:border-slate-700/50 overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800/80">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-slate-100 flex items-center justify-center">
                            <Sparkles size={16} className="text-white dark:text-slate-900" />
                        </div>
                        <div>
                            <h2 className="font-bold text-slate-900 dark:text-white text-base">
                                Qué revisar hoy
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Lo que necesita tu atención y sugerencias
                            </p>
                        </div>
                    </div>
                </div>
                <div className="p-4 sm:p-5">
                    {canShowUpgradeUI && !hidePremiumLockUi ? (
                        <AgentInsightsUpgrade />
                    ) : (
                        <AgentInsightsPending showWebNote={isPlayStore} />
                    )}
                </div>
            </div>
        )
    }

    if (isLoading) {
        return (
            <div className="bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-2xl border border-slate-200/60 dark:border-slate-700/50 p-6">
                <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-700 animate-pulse" />
                    <div>
                        <div className="h-4 w-36 bg-slate-200 dark:bg-slate-700 rounded animate-pulse mb-1" />
                        <div className="h-3 w-28 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                    </div>
                </div>
                <AgentInsightsSkeleton />
            </div>
        )
    }

    if (isError) {
        return (
            <div className="bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-2xl border border-slate-200/60 dark:border-slate-700/50 p-6">
                <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
                    <AlertTriangle size={20} />
                    <p className="text-sm font-medium">No se pudieron cargar los insights. Intenta de nuevo más tarde.</p>
                </div>
            </div>
        )
    }

    const hasInsights = insights && insights.length > 0

    const compactItems = (() => {
        if (!insights || insights.length === 0) return []
        // En móvil: 1 fila por agente (la señal más importante)
        const byAgent = new Map<string, any>()
        const rank: Record<string, number> = { critical: 0, warning: 1, success: 2, info: 3 }
        for (const r of insights) {
            const key = String(r.agentId ?? r.agentName ?? r.title)
            const prev = byAgent.get(key)
            if (!prev) {
                byAgent.set(key, r)
                continue
            }
            if ((rank[r.severity] ?? 9) < (rank[prev.severity] ?? 9)) byAgent.set(key, r)
        }
        return Array.from(byAgent.values())
    })()

    const handleSimulate = async (amount: number, type: 'expense' | 'income') => {
        if (!agentContext) return []
        return simulateRunway(agentContext, { amount, type })
    }

    return (
        <div className="bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-2xl border border-slate-200/60 dark:border-slate-700/50 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-slate-100 flex items-center justify-center">
                            <Sparkles size={16} className="text-white dark:text-slate-900" />
                        </div>
                        <div>
                            <h2 className="font-bold text-slate-900 dark:text-white text-base">
                                Qué revisar hoy
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Lo que necesita tu atención y sugerencias
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setSimulationOpen(true)}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                        <FlaskConical size={14} />
                        Simular Escenario
                    </button>
                </div>
            </div>

            <div className="p-4 sm:p-5">
                {hasInsights ? (
                    isDesktop ? (
                        <div className="space-y-3">
                            {insights.map((r, i) => (
                                <AgentResultCard key={`${r.agentId}-${r.generatedAt}-${i}`} result={r} showCta />
                            ))}
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                {compactItems.length} agentes con señales hoy. Toca uno para ver detalle.
                            </p>

                            <div className="rounded-xl border border-slate-200/60 dark:border-slate-700/50 overflow-hidden bg-white/40 dark:bg-slate-900/40">
                                {compactItems.map((r) => {
                                    const sev = severityBadge(String(r.severity))
                                    return (
                                        <button
                                            key={`${r.agentId}-${r.generatedAt}`}
                                            type="button"
                                            onClick={() => setSelected(r)}
                                            className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/60 dark:hover:bg-slate-800/40 transition-colors border-b last:border-b-0 border-slate-100 dark:border-slate-800"
                                        >
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className={`h-2 w-2 rounded-full ${sev.dot}`} />
                                                    <span className={`text-[10px] font-black uppercase tracking-widest ${sev.textClass}`}>
                                                        {r.agentName}
                                                    </span>
                                                </div>
                                                <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white truncate">
                                                    {r.title}
                                                </p>
                                            </div>
                                            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 shrink-0">
                                                {sev.text}
                                            </span>
                                        </button>
                                    )
                                })}
                            </div>

                            <Modal
                                isOpen={!!selected}
                                onClose={() => setSelected(null)}
                                title={selected ? String(selected.agentName ?? 'Detalle') : 'Detalle'}
                            >
                                {selected && (
                                    <div className="space-y-4">
                                        <AgentResultCard result={selected} showCta={false} />
                                        {(() => {
                                            const nav = getAgentNavigation(selected)
                                            return (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelected(null)
                                                        navigate(nav.route)
                                                    }}
                                                    className="w-full h-12 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold hover:bg-slate-800 dark:hover:bg-white transition-all flex items-center justify-center gap-2 shadow-lg active:scale-95"
                                                >
                                                    <span>{nav.label}</span>
                                                    <ArrowRight size={16} />
                                                </button>
                                            )
                                        })()}
                                    </div>
                                )}
                            </Modal>
                        </div>
                    )
                ) : (
                    <AgentInsightsEmpty />
                )}
            </div>

            <SimulationModal
                isOpen={simulationOpen}
                onClose={() => setSimulationOpen(false)}
                onSimulate={handleSimulate}
                currencySymbol={symbol}
            />
        </div>
    )
}
