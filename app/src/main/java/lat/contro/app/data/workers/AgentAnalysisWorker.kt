package lat.contro.app.data.workers

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.hilt.work.HiltWorker
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import dagger.assisted.Assisted
import dagger.assisted.AssistedInject
import io.github.jan.supabase.auth.auth
import lat.contro.app.MainActivity
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.agents.AgentSeverity
import lat.contro.app.domain.model.WorldType
import lat.contro.app.domain.usecase.RunAgentsUseCase

/**
 * =====================================================
 * WORKER: ANÁLISIS DE AGENTES EN SEGUNDO PLANO
 * Se ejecuta 1 vez al día mediante PeriodicWorkRequest.
 * 
 * Flujo:
 *   1. Obtiene userId desde Supabase auth (sesión activa)
 *   2. Ejecuta RunAgentsUseCase (los 11 agentes)
 *   3. Para cada insight CRITICAL o WARNING → push notification nativa
 * =====================================================
 */
@HiltWorker
class AgentAnalysisWorker @AssistedInject constructor(
    @Assisted private val context: Context,
    @Assisted workerParams: WorkerParameters,
    private val runAgentsUseCase: RunAgentsUseCase
) : CoroutineWorker(context, workerParams) {

    override suspend fun doWork(): Result {
        return try {
            val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                ?: return Result.success() // Sin sesión activa, no hay nada que analizar

            val worldMode = WorldType.PERSONAL // TODO: leer preferencia guardada del usuario

            val results = runAgentsUseCase.invoke(
                userId = userId,
                worldMode = worldMode,
                currency = "PEN"
            )

            // Solo notificar CRITICAL y WARNING
            val alertResults = results.filter {
                it.severity == AgentSeverity.CRITICAL || it.severity == AgentSeverity.WARNING
            }.take(3) // Máximo 3 notificaciones para no ser spam

            if (alertResults.isNotEmpty()) {
                createNotificationChannel()
                alertResults.forEachIndexed { index, result ->
                    sendNotification(
                        notificationId = 1000 + index,
                        title = "${result.severity.emoji} ${result.title}",
                        message = result.description.take(150)
                    )
                }
            }

            Result.success()
        } catch (e: Exception) {
            android.util.Log.e("AgentAnalysisWorker", "Error en análisis: ${e.message}")
            Result.retry()
        }
    }

    private fun createNotificationChannel() {
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Recomendaciones Inteligentes",
            NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
            description = "Alertas y recomendaciones de tus agentes financieros"
        }
        val notificationManager = context.getSystemService(NotificationManager::class.java)
        notificationManager.createNotificationChannel(channel)
    }

    private fun sendNotification(notificationId: Int, title: String, message: String) {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
        }
        val pendingIntent = PendingIntent.getActivity(
            context, notificationId, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val largeIcon = try {
            android.graphics.BitmapFactory.decodeResource(context.resources, lat.contro.app.R.drawable.logo_controlat_img)
        } catch (_: Exception) { null }

        val notificationBuilder = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(lat.contro.app.R.drawable.ic_notification)
            .setColor(androidx.core.content.ContextCompat.getColor(context, lat.contro.app.R.color.emerald_500))
            .setContentTitle(title)
            .setContentText(message)
            .setStyle(NotificationCompat.BigTextStyle().bigText(message))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setContentIntent(pendingIntent)
            .setAutoCancel(true)

        if (largeIcon != null) {
            notificationBuilder.setLargeIcon(largeIcon)
        }

        val notification = notificationBuilder.build()
        val notificationManager = context.getSystemService(NotificationManager::class.java)
        notificationManager.notify(notificationId, notification)
    }

    companion object {
        const val CHANNEL_ID = "controlat_agents"
        const val WORK_NAME = "AgentAnalysisWorker"
    }
}
