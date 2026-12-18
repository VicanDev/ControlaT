package lat.contro.app.data.remote

import android.util.Log
import com.google.firebase.remoteconfig.FirebaseRemoteConfig
import com.google.firebase.remoteconfig.FirebaseRemoteConfigSettings
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import javax.inject.Inject
import javax.inject.Singleton

data class PromoBannerConfig(
    val active: Boolean = false,
    val text: String = "",
    val link: String = "",
    val platform: String = "all" // "all", "android_only", "web_only"
)

/**
 * Gestor nativo de Firebase Remote Config para la app Android.
 * Permite obtener banderas de función (feature flags), banners promocionales
 * y parámetros A/B en tiempo real sin requerir una nueva actualización en Play Store.
 */
@Singleton
class RemoteConfigManager @Inject constructor() {

    private val remoteConfig: FirebaseRemoteConfig = FirebaseRemoteConfig.getInstance()

    private val _promoBanner = MutableStateFlow(PromoBannerConfig())
    val promoBanner: StateFlow<PromoBannerConfig> = _promoBanner.asStateFlow()

    init {
        val configSettings = FirebaseRemoteConfigSettings.Builder()
            .setMinimumFetchIntervalInSeconds(3600) // Fetch cada hora en prod
            .build()
        remoteConfig.setConfigSettingsAsync(configSettings)

        // Valores por defecto
        val defaults = mapOf(
            "promo_banner_active" to false,
            "promo_banner_text" to "",
            "promo_banner_link" to "",
            "promo_banner_platform" to "all"
        )
        remoteConfig.setDefaultsAsync(defaults)

        fetchAndActivate()
    }

    fun fetchAndActivate() {
        remoteConfig.fetchAndActivate()
            .addOnCompleteListener { task ->
                if (task.isSuccessful) {
                    if (lat.contro.app.BuildConfig.DEBUG) {
                        Log.d("RemoteConfigManager", "Remote Config activado exitosamente")
                    }
                    updateConfigs()
                } else {
                    if (lat.contro.app.BuildConfig.DEBUG) {
                        Log.e("RemoteConfigManager", "Error al obtener Remote Config: ${task.exception?.message}")
                    }
                }
            }
    }

    private fun updateConfigs() {
        _promoBanner.value = PromoBannerConfig(
            active = remoteConfig.getBoolean("promo_banner_active"),
            text = remoteConfig.getString("promo_banner_text"),
            link = remoteConfig.getString("promo_banner_link"),
            platform = remoteConfig.getString("promo_banner_platform")
        )
    }

    fun getBoolean(key: String, defaultValue: Boolean = false): Boolean {
        return try {
            remoteConfig.getBoolean(key)
        } catch (e: Exception) {
            defaultValue
        }
    }

    fun getString(key: String, defaultValue: String = ""): String {
        return try {
            remoteConfig.getString(key)
        } catch (e: Exception) {
            defaultValue
        }
    }
}
