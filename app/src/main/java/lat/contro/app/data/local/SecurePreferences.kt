package lat.contro.app.data.local

import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import lat.contro.app.BuildConfig

/**
 * Gestor centralizado de SharedPreferences cifradas (EncryptedSharedPreferences).
 * Utiliza el Android KeyStore con esquema MasterKey AES256_GCM y AES256_SIV para las claves.
 *
 * Incluye migración automática de preferencias antiguas en texto plano y fallback
 * seguro en caso de que el KeyStore presente inconsistencias a nivel de hardware.
 */
object SecurePreferences {
    private const val TAG = "SecurePreferences"

    fun getPrefs(context: Context, name: String): SharedPreferences {
        val appContext = context.applicationContext
        val secureName = "${name}_secure"

        val encryptedPrefs = try {
            val masterKey = MasterKey.Builder(appContext)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()

            EncryptedSharedPreferences.create(
                appContext,
                secureName,
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        } catch (e: Exception) {
            if (BuildConfig.DEBUG) {
                Log.w(TAG, "No se pudo inicializar EncryptedSharedPreferences ($name), usando fallback: ${e.message}")
            }
            return appContext.getSharedPreferences(name, Context.MODE_PRIVATE)
        }

        // Migración transparente de datos existentes en texto plano a cifrado
        try {
            val plainPrefs = appContext.getSharedPreferences(name, Context.MODE_PRIVATE)
            val allEntries = plainPrefs.all
            if (allEntries.isNotEmpty()) {
                val editor = encryptedPrefs.edit()
                for ((key, value) in allEntries) {
                    if (!encryptedPrefs.contains(key)) {
                        when (value) {
                            is Boolean -> editor.putBoolean(key, value)
                            is String -> editor.putString(key, value)
                            is Int -> editor.putInt(key, value)
                            is Long -> editor.putLong(key, value)
                            is Float -> editor.putFloat(key, value)
                            is Set<*> -> {
                                @Suppress("UNCHECKED_CAST")
                                editor.putStringSet(key, value as? Set<String>)
                            }
                        }
                    }
                }
                editor.apply()
                plainPrefs.edit().clear().apply()
                if (BuildConfig.DEBUG) {
                    Log.d(TAG, "Migración exitosa de $name a $secureName")
                }
            }
        } catch (e: Exception) {
            if (BuildConfig.DEBUG) {
                Log.w(TAG, "Error durante la migración de preferencias: ${e.message}")
            }
        }

        return encryptedPrefs
    }
}
