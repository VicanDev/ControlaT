/**
 * Agente de periodo (Reportes) — un solo resultado unificado, 100 % local.
 * Sintetiza reglas en un texto tipo “informe corto”, sin varias tarjetas.
 */
import type { AgentResult, AgentSeverity } from '../types'
import { roundToCent } from '../../../utils/math'

export const REPORT_PERIOD_AGENT_ID = 'report-period'
export const REPORT_PERIOD_AGENT_NAME = 'Agente Reportes'

export interface ReportPeriodMetrics {
    current: { expense: number; income: number; balance: number }
    prev: { expense: number; income: number; balance: number }
    growth: { expense: number; income: number }
    topCategories: Array<{ categoryKey: string; name: string; amount: number }>
}

export interface BuildReportPeriodInsightsInput {
    presetLabel: string
    transactionCount: number
    metrics: ReportPeriodMetrics
    uncategorizedExpenseSharePct: number
    formatAmount: (n: number) => string
}

const severityRank: Record<AgentSeverity, number> = {
    critical: 0,
    warning: 1,
    success: 2,
    info: 3,
}

function worst(a: AgentSeverity, b: AgentSeverity): AgentSeverity {
    return severityRank[a] <= severityRank[b] ? a : b
}

function stamp(base: Omit<AgentResult, 'agentId' | 'agentName' | 'generatedAt'>): AgentResult {
    return {
        ...base,
        agentId: REPORT_PERIOD_AGENT_ID,
        agentName: REPORT_PERIOD_AGENT_NAME,
        generatedAt: new Date().toISOString(),
    }
}

/**
 * Un solo insight consolidado para la pantalla de reportes.
 */
export function buildReportPeriodInsight(input: BuildReportPeriodInsightsInput): AgentResult {
    const { presetLabel, transactionCount, metrics, uncategorizedExpenseSharePct, formatAmount } = input
    const { current, prev, growth, topCategories } = metrics

    if (transactionCount === 0) {
        return stamp({
            severity: 'info',
            title: `Sin movimientos · ${presetLabel}`,
            description:
                'No hay datos en el rango seleccionado. Cuando registres gastos o ingresos, este análisis se generará automáticamente con las mismas reglas que tus gráficos.',
        })
    }

    const top = topCategories[0]
    const topSharePct =
        top && current.expense > 0 ? (top.amount / current.expense) * 100 : 0

    const snippets: Array<{ severity: AgentSeverity; text: string }> = []

    if (current.balance < 0) {
        if (current.income > 0 && current.expense > current.income) {
            const gap = roundToCent(current.expense - current.income)
            const sev = current.expense > current.income * 1.2 ? 'critical' : 'warning'
            snippets.push({
                severity: sev,
                text: `Los egresos superan a los ingresos registrados (brecha aproximada ${formatAmount(gap)}). Conviene revisar el desglose por categoría y confirmar que no falten ingresos por registrar.`,
            })
        } else if (current.income <= 0 && current.expense > 0) {
            snippets.push({
                severity: 'warning',
                text: `Hay gastos por ${formatAmount(current.expense)} pero casi no hay ingresos en estas fechas. Si hubo entradas de dinero, regístralas para que el balance refleje la realidad.`,
            })
        }
    }

    if (prev.expense > 0) {
        if (growth.expense >= 35) {
            snippets.push({
                severity: 'critical',
                text: `El gasto subió un ${growth.expense.toFixed(1)} % frente al periodo comparado. Prioriza identificar cargos extraordinarios y las categorías que más crecieron.`,
            })
        } else if (growth.expense >= 15) {
            snippets.push({
                severity: 'warning',
                text: `El gasto va un ${growth.expense.toFixed(1)} % por encima del tramo anterior. Es un buen momento para afinar en “Top categorías” y decidir qué sostener o recortar.`,
            })
        } else if (growth.expense <= -12) {
            snippets.push({
                severity: 'success',
                text: `Bajaste el gasto un ${Math.abs(growth.expense).toFixed(1)} % respecto al periodo anterior. Si el patrón es sostenible, mantén el foco en lo que ya está funcionando.`,
            })
        }
    } else if (current.expense > 0 && prev.expense === 0) {
        snippets.push({
            severity: 'info',
            text: 'En el periodo comparado no había gastos registrados; la variación porcentual es menos representativa. Usa el gráfico y el desglose por categoría para el contexto.',
        })
    }

    if (current.expense > 0 && topSharePct >= 48 && top) {
        const label = top.name.length > 40 ? `${top.name.slice(0, 38)}…` : top.name
        snippets.push({
            severity: 'warning',
            text: `Casi la mitad o más del gasto está en «${label}» (≈ ${topSharePct.toFixed(0)} %). Concentrar tanto en un rubro aumenta el riesgo si ese gasto se dispara.`,
        })
    }

    if (current.expense > 0 && uncategorizedExpenseSharePct >= 28) {
        snippets.push({
            severity: 'warning',
            text: `El ${uncategorizedExpenseSharePct.toFixed(0)} % del gasto sigue sin categoría asignada. Clasificar esos movimientos mejora la precisión de este informe y de las alertas.`,
        })
    }

    if (prev.income > 0 && growth.income >= 12) {
        snippets.push({
            severity: 'success',
            text: `Los ingresos mejoraron un ${growth.income.toFixed(1)} % frente al periodo comparado.`,
        })
    }

    if (snippets.length === 0) {
        snippets.push({
            severity: 'info',
            text: 'No se detectan desviaciones fuertes frente al periodo comparado ni señales automáticas de riesgo. El detalle visual está en la evolución y en la distribución por categoría.',
        })
    }

    let overall: AgentSeverity = 'info'
    for (const s of snippets) {
        overall = worst(overall, s.severity)
    }

    const title =
        overall === 'critical'
            ? `Prioridad · ${presetLabel}`
            : overall === 'warning'
              ? `Revisión recomendada · ${presetLabel}`
              : overall === 'success'
                ? `Buen ritmo · ${presetLabel}`
                : `Pulso del periodo · ${presetLabel}`

    const sorted = [...snippets].sort((a, b) => severityRank[a.severity] - severityRank[b.severity])
    const picked = sorted.slice(0, 3)
    const narrative = picked.map((p) => p.text).join('\n\n')

    const metric = `Gastos ${formatAmount(current.expense)} · Ingresos ${formatAmount(current.income)} · Balance ${formatAmount(current.balance)}`

    const payload =
        uncategorizedExpenseSharePct >= 28 ? ({ route: '/transactions' } as const) : undefined

    return stamp({
        severity: overall,
        title,
        description: narrative,
        metric,
        payload,
    })
}
