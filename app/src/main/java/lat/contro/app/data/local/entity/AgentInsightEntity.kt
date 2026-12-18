package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.agents.AgentResult
import lat.contro.app.domain.agents.AgentSeverity

/**
 * =====================================================
 * ENTIDAD ROOM: AGENT INSIGHT
 * Persiste los resultados del Dream Team de Agentes.
 * - Sobrevive al cerrar la app
 * - Descartable por el usuario (isDismissed)
 * - Marcable como leído (isRead)
 * - Limpieza automática de insights viejos leídos (>7 días)
 * =====================================================
 */
@Entity(tableName = "agent_insights")
data class AgentInsightEntity(
    @PrimaryKey
    val id: String,
    val agentId: String,
    val agentName: String,
    /** Nombre del enum AgentSeverity: CRITICAL, WARNING, SUCCESS, INFO */
    val severityName: String,
    val title: String,
    val description: String,
    val metric: String? = null,
    val change: Double? = null,
    /** Ruta de navegación al tocar la card (ej. "accounts", "debts") */
    val navigationRoute: String? = null,
    /** Mundo al que pertenece el insight: "personal" o "joint" */
    val worldMode: String = "personal",
    val isRead: Boolean = false,
    val isDismissed: Boolean = false,
    /** Timestamp epoch ms de generación */
    val generatedAt: Long = System.currentTimeMillis()
) {
    fun toAgentResult(): AgentResult = AgentResult(
        agentId = agentId,
        agentName = agentName,
        severity = runCatching { AgentSeverity.valueOf(severityName) }.getOrDefault(AgentSeverity.INFO),
        title = title,
        description = description,
        metric = metric,
        change = change,
        navigationRoute = navigationRoute
    )

    val severity: AgentSeverity
        get() = runCatching { AgentSeverity.valueOf(severityName) }.getOrDefault(AgentSeverity.INFO)
}
