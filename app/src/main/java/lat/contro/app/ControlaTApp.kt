package lat.contro.app

import android.app.Application
import androidx.hilt.work.HiltWorkerFactory
import androidx.work.Configuration
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import dagger.hilt.android.HiltAndroidApp
import lat.contro.app.data.workers.AgentAnalysisWorker
import lat.contro.app.data.workers.DataSyncWorker
import java.util.concurrent.TimeUnit
import androidx.work.NetworkType
import androidx.work.Constraints
import javax.inject.Inject

/**
 * Aplicación principal de ControlaT.
 * Configura:
 *   - Hilt DI (@HiltAndroidApp)
 *   - WorkManager con HiltWorkerFactory para inyección en Workers
 *   - Programa AgentAnalysisWorker con periodicidad de 24 horas
 */
@HiltAndroidApp
class ControlaTApp : Application(), Configuration.Provider {

    @Inject
    lateinit var workerFactory: HiltWorkerFactory

    override val workManagerConfiguration: Configuration
        get() = Configuration.Builder()
            .setWorkerFactory(workerFactory)
            .build()

    override fun onCreate() {
        super.onCreate()
        initPostHog()
        scheduleAgentAnalysis()
        scheduleDataSync()
    }

    private fun initPostHog() {
        try {
            val apiKey = BuildConfig.POSTHOG_API_KEY
            val host = BuildConfig.POSTHOG_HOST
            if (apiKey.isNotBlank()) {
                val config = com.posthog.android.PostHogAndroidConfig(
                    apiKey = apiKey,
                    host = host
                ).apply {
                    captureScreenViews = true
                    captureDeepLinks = false
                }
                com.posthog.android.PostHogAndroid.setup(this, config)
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    /**
     * Programa el análisis de agentes financieros para ejecutarse
     * una vez al día. Si ya existe un trabajo con el mismo nombre,
     * lo mantiene (KEEP) para no reiniciar el conteo de tiempo.
     */
    private fun scheduleAgentAnalysis() {
        val agentWorkRequest = PeriodicWorkRequestBuilder<AgentAnalysisWorker>(
            repeatInterval = 24,
            repeatIntervalTimeUnit = TimeUnit.HOURS,
            flexTimeInterval = 4,
            flexTimeIntervalUnit = TimeUnit.HOURS
        ).build()

        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            AgentAnalysisWorker.WORK_NAME,
            ExistingPeriodicWorkPolicy.KEEP,
            agentWorkRequest
        )
    }

    private fun scheduleDataSync() {
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()

        val syncWorkRequest = PeriodicWorkRequestBuilder<DataSyncWorker>(
            repeatInterval = 15,
            repeatIntervalTimeUnit = TimeUnit.MINUTES
        ).setConstraints(constraints).build()

        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            DataSyncWorker.WORK_NAME,
            ExistingPeriodicWorkPolicy.KEEP,
            syncWorkRequest
        )
    }
}
