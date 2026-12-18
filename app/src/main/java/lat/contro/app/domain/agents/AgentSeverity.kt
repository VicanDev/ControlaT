package lat.contro.app.domain.agents

/**
 * =====================================================
 * CONTROLAT — SEVERIDAD DE AGENTES
 * Orden: CRITICAL > WARNING > SUCCESS > INFO
 * =====================================================
 */
enum class AgentSeverity(val order: Int, val colorHex: String, val emoji: String) {
    CRITICAL(0, "#EF4444", "🔴"),
    WARNING(1, "#F59E0B", "⚠️"),
    SUCCESS(2, "#10B981", "✅"),
    INFO(3, "#6366F1", "💡")
}
