/**
 * =====================================================
 * CONTROLAT - AGENTE GUÍA (Smart Onboarding)
 * Analiza paneles base sin datos y sugiere configuración
 * Personalizado con nombre del usuario
 * =====================================================
 */

import type { Agent, AgentContext, AgentResult } from '../types'
import type { OnboardingSuggestionPayload } from './types'

const AGENT_ID = 'onboarding-guide'
const AGENT_NAME = 'Guía'

const PANELS = [
    { id: 'goals', name: 'metas de ahorro', route: '/goals', check: (ctx: AgentContext) => ctx.goals.length === 0 },
    { id: 'debts', name: 'deudas', route: '/debts', check: (ctx: AgentContext) => !ctx.debts || ctx.debts.length === 0 },
    { id: 'subscriptions', name: 'suscripciones', route: '/subscriptions', check: (ctx: AgentContext) => ctx.subscriptions.length === 0 },
    // Solo sugerir "registra cuentas" si NO hay ninguna. Tener 1 cuenta es completamente válido.
    { id: 'accounts', name: 'cuentas o tarjetas', route: '/accounts', check: (ctx: AgentContext) => ctx.accounts.length === 0 },
] as const

function getFirstName(profile: AgentContext['profile']): string {
    const name = profile?.full_name?.trim()
    if (!name) return ''
    const first = name.split(/\s+/)[0]
    return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase()
}

export const onboardingGuideAgent: Agent = {
    config: {
        id: AGENT_ID,
        name: AGENT_NAME,
        enabled: true,
        priority: 30,
    },
    async run(ctx: AgentContext): Promise<AgentResult[]> {
        const results: AgentResult[] = []

        // Guardia de auto-silencio: si el usuario ya tiene un perfil financiero básico
        // configurado, no interrumpir con sugerencias de onboarding que ya completó.
        const isAlreadyOnboarded = ctx.accounts.length >= 1
            && ctx.transactions.length >= 5
            && (ctx.goals.length > 0 || ctx.subscriptions.length > 0)
        if (isAlreadyOnboarded) return results

        const firstName = getFirstName(ctx.profile)
        const greeting = ctx.p(firstName ? `${firstName}, ` : '', 'Equipo, ')

        for (const panel of PANELS) {
            if (!panel.check(ctx)) continue

            const message = panel.id === 'goals'
                ? `${greeting}hemos notado que no ${ctx.p('tienes', 'tienen')} ${panel.name}. ¿${ctx.p('Quieres', 'Quieren')} configurar ${ctx.p('tu', 'su')} primer objetivo ahora?`
                : `${greeting}no ${ctx.p('tienes', 'tienen')} ${panel.name} registrados. ¿${ctx.p('Quieres', 'Quieren')} configurarlos?`

            results.push({
                agentId: AGENT_ID,
                agentName: AGENT_NAME,
                severity: 'info',
                title: `Configura ${panel.name}`,
                description: message,
                metric: `Ir a ${panel.name}`,
                payload: {
                    panelId: panel.id,
                    panelName: panel.name,
                    route: panel.route,
                } as OnboardingSuggestionPayload,
                generatedAt: new Date().toISOString(),
            })
        }

        return results
    },
}
