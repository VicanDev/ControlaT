package lat.contro.app.util

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Log
import com.google.android.play.core.review.ReviewManagerFactory
import lat.contro.app.BuildConfig
import lat.contro.app.data.local.SecurePreferences

/**
 * Gestor de Reseñas y Calificaciones In-App para Google Play Store.
 * 
 * Implementa la estrategia "Smart Gating" (Filtro de 5 estrellas):
 * 1. Momento de Éxito: Solo se muestra tras registrar al menos 5 transacciones.
 * 2. Pausa Inteligente: Si el usuario pospone ("Más tarde"), espera 14 días y 10 transacciones más.
 * 3. Pre-filtro de Satisfacción: Si el usuario está feliz -> Google Play Review. Si no -> Soporte directo por WhatsApp.
 * 4. Fallback Robusto: Si Google Play In-App Review API no está disponible (ej. emulador sin Play Services), redirige a la Play Store vía web/app.
 */
object InAppReviewManager {
    private const val TAG = "InAppReviewManager"
    private const val PREFS_NAME = "contro_review_prefs"

    private const val KEY_HAS_RATED = "key_has_rated_or_completed"
    private const val KEY_LAST_PROMPT_TIMESTAMP = "key_last_prompt_timestamp"
    private const val KEY_LAST_PROMPT_TX_COUNT = "key_last_prompt_tx_count"
    private const val KEY_TOTAL_TX_COUNT = "key_total_tx_count"

    // Reglas de negocio
    private const val MIN_TX_COUNT_FIRST_PROMPT = 5
    private const val MIN_TX_INCREMENT_BETWEEN_PROMPTS = 10
    private const val COOLDOWN_DAYS_BETWEEN_PROMPTS = 14
    private const val MILLIS_IN_A_DAY = 24 * 60 * 60 * 1000L

    /**
     * Incrementa el contador de transacciones del usuario.
     * Retorna `true` si se cumplen todos los requisitos para mostrar el diálogo de calificación.
     */
    fun onTransactionCreated(context: Context): Boolean {
        val prefs = SecurePreferences.getPrefs(context, PREFS_NAME)
        val currentCount = prefs.getInt(KEY_TOTAL_TX_COUNT, 0) + 1
        prefs.edit().putInt(KEY_TOTAL_TX_COUNT, currentCount).apply()

        return shouldShowReviewPrompt(context)
    }

    /**
     * Evalúa si es el momento idóneo para sugerir calificar la app.
     */
    fun shouldShowReviewPrompt(context: Context): Boolean {
        val prefs = SecurePreferences.getPrefs(context, PREFS_NAME)

        // 1. Si ya calificó o completó el flujo, NUNCA volver a molestar
        val hasRated = prefs.getBoolean(KEY_HAS_RATED, false)
        if (hasRated) return false

        val totalTx = prefs.getInt(KEY_TOTAL_TX_COUNT, 0)
        val lastPromptTime = prefs.getLong(KEY_LAST_PROMPT_TIMESTAMP, 0L)
        val lastPromptTx = prefs.getInt(KEY_LAST_PROMPT_TX_COUNT, 0)
        val now = System.currentTimeMillis()

        // 2. Primer hito: Mínimo 5 transacciones registradas
        if (lastPromptTime == 0L) {
            return totalTx >= MIN_TX_COUNT_FIRST_PROMPT
        }

        // 3. Re-intentos posteriores: Deben haber pasado al menos 14 días Y al menos 10 transacciones nuevas
        val daysElapsed = (now - lastPromptTime) / MILLIS_IN_A_DAY
        val txIncrement = totalTx - lastPromptTx

        return daysElapsed >= COOLDOWN_DAYS_BETWEEN_PROMPTS && txIncrement >= MIN_TX_INCREMENT_BETWEEN_PROMPTS
    }

    /**
     * Marca que el usuario cerró el diálogo o eligió "Más tarde".
     */
    fun markPromptDismissed(context: Context) {
        val prefs = SecurePreferences.getPrefs(context, PREFS_NAME)
        val totalTx = prefs.getInt(KEY_TOTAL_TX_COUNT, 0)
        prefs.edit()
            .putLong(KEY_LAST_PROMPT_TIMESTAMP, System.currentTimeMillis())
            .putInt(KEY_LAST_PROMPT_TX_COUNT, totalTx)
            .apply()
    }

    /**
     * Marca permanentemente que el usuario ya calificó o dejó su feedback.
     */
    fun markAsRated(context: Context) {
        val prefs = SecurePreferences.getPrefs(context, PREFS_NAME)
        prefs.edit()
            .putBoolean(KEY_HAS_RATED, true)
            .putLong(KEY_LAST_PROMPT_TIMESTAMP, System.currentTimeMillis())
            .apply()
    }

    /**
     * Lanza el flujo oficial de Google Play In-App Review.
     * Si la API de Google Play no responde o el dispositivo no cuenta con Play Store activa,
     * abre la ficha de la app directamente en Play Store de forma transparente.
     */
    fun launchGooglePlayReview(activity: Activity, onComplete: () -> Unit = {}) {
        markAsRated(activity)

        try {
            val reviewManager = ReviewManagerFactory.create(activity)
            val requestTask = reviewManager.requestReviewFlow()

            requestTask.addOnCompleteListener { task ->
                if (task.isSuccessful && task.result != null) {
                    val reviewInfo = task.result
                    val flowTask = reviewManager.launchReviewFlow(activity, reviewInfo)
                    flowTask.addOnCompleteListener {
                        // El flujo de Google Play terminó (Google no informa si el usuario escribió o no)
                        onComplete()
                    }
                } else {
                    if (BuildConfig.DEBUG) {
                        Log.w(TAG, "Google Play In-App Review requestReviewFlow falló: ${task.exception?.message}")
                    }
                    // Fallback directo a la tienda
                    openPlayStoreDirectly(activity)
                    onComplete()
                }
            }
        } catch (e: Exception) {
            if (BuildConfig.DEBUG) {
                Log.e(TAG, "Excepción al iniciar Google Play Review: ${e.message}", e)
            }
            openPlayStoreDirectly(activity)
            onComplete()
        }
    }

    /**
     * Abre directamente la página de ControlaT en Google Play Store.
     */
    fun openPlayStoreDirectly(context: Context) {
        val packageName = context.packageName
        try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$packageName")).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            }
            context.startActivity(intent)
        } catch (e: Exception) {
            // Fallback al navegador web si la app de Play Store no está instalada
            val webIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=$packageName")).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(webIntent)
        }
    }

    /**
     * Redirige al usuario al chat de soporte / sugerencias para capturar quejas en privado.
     */
    fun openSupportFeedback(context: Context, userComment: String = "") {
        markAsRated(context)
        try {
            val message = if (userComment.isNotBlank()) {
                "Hola equipo de ControlaT, tengo una sugerencia/comentario sobre la app: $userComment"
            } else {
                "Hola equipo de ControlaT, me gustaría compartirles una sugerencia para mejorar la app."
            }
            val encodedMsg = Uri.encode(message)
            val whatsappIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/51939335967?text=$encodedMsg")).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(whatsappIntent)
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }
}
