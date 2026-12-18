package lat.contro.app.data.local.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow
import lat.contro.app.data.local.entity.AgentInsightEntity

/**
 * =====================================================
 * DAO: AGENT INSIGHTS
 * Acceso a la tabla de insights persistidos del Dream Team.
 * =====================================================
 */
@Dao
interface AgentInsightDao {

    /** Insights activos (no descartados) del mundo indicado, más recientes primero */
    @Query("""
        SELECT * FROM agent_insights 
        WHERE isDismissed = 0 AND worldMode = :worldMode
        ORDER BY 
            CASE severityName 
                WHEN 'CRITICAL' THEN 0 
                WHEN 'WARNING' THEN 1 
                WHEN 'SUCCESS' THEN 2 
                ELSE 3 
            END ASC,
            generatedAt DESC
    """)
    fun getActiveInsights(worldMode: String): Flow<List<AgentInsightEntity>>

    /** Snapshot único (sin Flow) para uso en Workers */
    @Query("""
        SELECT * FROM agent_insights 
        WHERE isDismissed = 0 AND worldMode = :worldMode
        ORDER BY generatedAt DESC
    """)
    suspend fun getActiveInsightsOnce(worldMode: String): List<AgentInsightEntity>

    /** Insertar o actualizar insights (REPLACE por PrimaryKey) */
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertInsights(insights: List<AgentInsightEntity>)

    /** Insertar o actualizar un solo insight */
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertInsight(insight: AgentInsightEntity)

    /** Marcar un insight como descartado */
    @Query("UPDATE agent_insights SET isDismissed = 1 WHERE id = :insightId")
    suspend fun dismissInsight(insightId: String)

    /** Marcar un insight como leído */
    @Query("UPDATE agent_insights SET isRead = 1 WHERE id = :insightId")
    suspend fun markInsightRead(insightId: String)

    /** Eliminar insights que ya no están activos tras la última auditoría del orquestador (Auto-Healing) */
    @Query("DELETE FROM agent_insights WHERE worldMode = :worldMode AND id NOT IN (:activeIds)")
    suspend fun deleteStaleInsights(worldMode: String, activeIds: List<String>)

    /** Eliminar todos los insights de un mundo específico */
    @Query("DELETE FROM agent_insights WHERE worldMode = :worldMode")
    suspend fun deleteAllInsightsForWorld(worldMode: String)

    /** Eliminar todos los insights (para pruebas o logout) */
    @Query("DELETE FROM agent_insights")
    suspend fun clearAll()

    /** Eliminar insights leídos antiguos para mantener la base de datos limpia */
    @Query("DELETE FROM agent_insights WHERE isRead = 1 AND generatedAt < :beforeTimestamp")
    suspend fun deleteOldReadInsights(beforeTimestamp: Long)

    /** Contar insights críticos o de warning no leídos (para badge) */
    @Query("""
        SELECT COUNT(*) FROM agent_insights 
        WHERE isDismissed = 0 AND isRead = 0 
        AND (severityName = 'CRITICAL' OR severityName = 'WARNING')
        AND worldMode = :worldMode
    """)
    fun countUnreadCritical(worldMode: String): Flow<Int>
}
