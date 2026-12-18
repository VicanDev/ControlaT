package lat.contro.app.domain.agents.impl

import lat.contro.app.domain.agents.AgentContext
import lat.contro.app.domain.agents.AgentResult
import lat.contro.app.domain.agents.AgentSeverity
import lat.contro.app.domain.agents.FinancialAgent
import javax.inject.Inject

/**
 * =====================================================
 * AGENTE: GUÍA (Smart Onboarding)
 * Port bancario de onboardingGuideAgent.ts:
 *   - Analiza paneles base sin datos y sugiere configuración
 *   - Personalizado con nombre del usuario
 *   - Solo sugiere registrar cuentas si NO hay ninguna (tener 1 cuenta es totalmente válido)
 * =====================================================
 */
class OnboardingGuideAgent @Inject constructor() : FinancialAgent {

    override val id = "onboarding-guide"
    override val name = "Guía"
    override val priority = 30

    private data class OnboardingPanel(
        val id: String,
        val name: String,
        val route: String,
        val isMissing: (AgentContext) -> Boolean
    )

    private val panels = listOf(
        OnboardingPanel("goals", "metas de ahorro", "goals") { it.goals.isEmpty() },
        OnboardingPanel("debts", "deudas", "debts") { it.debts.isEmpty() },
        OnboardingPanel("subscriptions", "suscripciones", "subscriptions") { it.subscriptions.isEmpty() },
        OnboardingPanel("accounts", "cuentas o tarjetas", "accounts") { it.accounts.isEmpty() }
    )

    override fun analyze(ctx: AgentContext): List<AgentResult> {
        val results = mutableListOf<AgentResult>()

        // Guardia de auto-silencio: si el usuario ya tiene un perfil financiero básico
        // configurado (cuenta + transacciones + al menos una meta O suscripción),
        // no interrumpir con sugerencias de onboarding.
        val isAlreadyOnboarded = ctx.accounts.isNotEmpty()
            && ctx.transactions.size >= 5
            && (ctx.goals.isNotEmpty() || ctx.subscriptions.isNotEmpty())
        if (isAlreadyOnboarded) return results

        val firstName = ctx.userName.trim().split(Regex("\\s+")).firstOrNull()?.replaceFirstChar { it.uppercase() } ?: ""
        val greeting = ctx.p(if (firstName.isNotBlank()) "$firstName, " else "", "Equipo, ")

        for (panel in panels) {
            if (!panel.isMissing(ctx)) continue

            val message = if (panel.id == "goals") {
                "${greeting}hemos notado que no ${ctx.p("tienes", "tienen")} ${panel.name}. ¿${ctx.p("Quieres", "Quieren")} configurar ${ctx.p("tu", "su")} primer objetivo ahora?"
            } else {
                "${greeting}no ${ctx.p("tienes", "tienen")} ${panel.name} registrados. ¿${ctx.p("Quieres", "Quieren")} configurarlos?"
            }

            results.add(
                AgentResult(
                    agentId = id,
                    agentName = name,
                    severity = AgentSeverity.INFO,
                    title = "Configura ${panel.name}",
                    description = message,
                    metric = "Ir a ${panel.name}",
                    navigationRoute = panel.route
                )
            )
        }

        return results
    }
}

