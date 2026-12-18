/**
 * =====================================================
 * CONTROLAT - CEREBRO DE AGENTES
 * Orquestador central de agentes heurísticos Local-First
 * =====================================================
 */

import type { Agent, AgentContext, AgentResult } from './types'
import { leakAuditorAgent } from './leakAuditor/leakAuditorAgent'
import { subscriptionConciergeAgent } from './subscriptionConcierge/subscriptionConciergeAgent'
import { predictiveRebalancingAgent } from './predictiveRebalancing/predictiveRebalancingAgent'
import { smartGoalAdjusterAgent } from './smartGoalAdjuster/smartGoalAdjusterAgent'
import { cashFlowGuardianAgent } from './cashFlowGuardian/cashFlowGuardianAgent'
import { categoryDriftDetectorAgent } from './categoryDriftDetector/categoryDriftDetectorAgent'
import { subscriptionBundlerAgent } from './subscriptionBundler/subscriptionBundlerAgent'
import { dataSentinelAgent } from './dataSentinel/dataSentinelAgent'
import { runwayGuardianAgent } from './runwayGuardian/runwayGuardianAgent'
import { currencySyncAgent } from './currencySync/currencySyncAgent'
import { onboardingGuideAgent } from './onboardingGuide/onboardingGuideAgent'

/** Registro de agentes disponibles (Dream Team) */
const AGENTS: Agent[] = [
    dataSentinelAgent,
    leakAuditorAgent,
    predictiveRebalancingAgent,
    smartGoalAdjusterAgent,
    cashFlowGuardianAgent,
    categoryDriftDetectorAgent,
    runwayGuardianAgent,
    subscriptionBundlerAgent,
    subscriptionConciergeAgent,
    currencySyncAgent,
    onboardingGuideAgent,
].sort((a, b) => a.config.priority - b.config.priority)

/**
 * Ejecuta todos los agentes habilitados y agrega resultados
 */
export async function runAgents(ctx: AgentContext): Promise<AgentResult[]> {
    const enabled = AGENTS.filter(a => a.config.enabled)
    const results: AgentResult[] = []

    for (const agent of enabled) {
        try {
            const agentResults = await agent.run(ctx)
            results.push(...agentResults)
        } catch (err) {
            console.warn(`[Agents] ${agent.config.name} failed:`, err)
        }
    }

    // Ordenar por severidad (critical > warning > success > info)
    const severityOrder: Record<string, number> = {
        critical: 0,
        warning: 1,
        success: 2,
        info: 3,
    }
    results.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity])

    return results
}

export type { Agent, AgentContext, AgentResult, AgentConfig, AgentSeverity } from './types'
export { leakAuditorAgent } from './leakAuditor/leakAuditorAgent'
export { subscriptionConciergeAgent } from './subscriptionConcierge/subscriptionConciergeAgent'
export { predictiveRebalancingAgent } from './predictiveRebalancing/predictiveRebalancingAgent'
export { smartGoalAdjusterAgent } from './smartGoalAdjuster/smartGoalAdjusterAgent'
export { cashFlowGuardianAgent } from './cashFlowGuardian/cashFlowGuardianAgent'
export { categoryDriftDetectorAgent } from './categoryDriftDetector/categoryDriftDetectorAgent'
export { subscriptionBundlerAgent } from './subscriptionBundler/subscriptionBundlerAgent'
export { dataSentinelAgent } from './dataSentinel/dataSentinelAgent'
export { runwayGuardianAgent } from './runwayGuardian/runwayGuardianAgent'
export { currencySyncAgent } from './currencySync/currencySyncAgent'
export { onboardingGuideAgent } from './onboardingGuide/onboardingGuideAgent'
