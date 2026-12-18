package lat.contro.app.domain.agents

/**
 * =====================================================
 * CONTROLAT — RESULTADO DE AGENTE
 * Resultado genérico emitido por cualquier agente financiero.
 * Misma estructura que AgentResult<T> del sistema TypeScript original.
 * =====================================================
 */
data class AgentResult(
    /** ID único del agente que lo generó (ej. "leak-auditor") */
    val agentId: String,
    /** Nombre legible del agente (ej. "Auditor de Fugas") */
    val agentName: String,
    /** Severidad: CRITICAL > WARNING > SUCCESS > INFO */
    val severity: AgentSeverity,
    /** Título corto del insight (ej. "Gasto inusual en Restaurantes") */
    val title: String,
    /** Descripción completa para el usuario */
    val description: String,
    /** Métrica destacada opcional (ej. "S/ 850.00", "~12 días") */
    val metric: String? = null,
    /** Variación porcentual opcional (ej. 38.5 = +38.5%) */
    val change: Double? = null,
    /** Ruta de navegación sugerida al tocar la card (ej. "accounts", "debts") */
    val navigationRoute: String? = null,
    /** Timestamp ISO 8601 de generación */
    val generatedAt: String = java.time.Instant.now().toString()
)
