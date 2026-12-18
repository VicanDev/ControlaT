package lat.contro.app.domain.agents

/**
 * =====================================================
 * CONTROLAT — CONTRATO DE AGENTE FINANCIERO
 * Toda implementación de agente debe satisfacer esta interface.
 * Los agentes son funciones puras: solo leen el contexto, nunca
 * modifican datos. Principio Local-First, Cero-API.
 * =====================================================
 */
interface FinancialAgent {
    /** ID único del agente (ej. "leak-auditor") */
    val id: String
    /** Nombre legible del agente (ej. "Auditor de Fugas") */
    val name: String
    /** Orden de ejecución — menor número = mayor prioridad */
    val priority: Int
    /** Si false, el agente se omite en el orquestador */
    val enabled: Boolean get() = true

    /**
     * Analiza el contexto financiero y retorna una lista de insights.
     * Puede retornar lista vacía si no hay anomalías.
     * NO debe lanzar excepciones — manejar internamente con try/catch.
     */
    fun analyze(ctx: AgentContext): List<AgentResult>
}
