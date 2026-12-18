package lat.contro.app

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.Settings
import android.util.Log
import androidx.core.app.NotificationManagerCompat
import androidx.fragment.app.FragmentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import dagger.hilt.android.AndroidEntryPoint
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.OtpType
import lat.contro.app.BuildConfig
import lat.contro.app.data.local.ControlaTDatabase
import lat.contro.app.data.local.SecurePreferences
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.ui.auth.BiometricLockScreen
import lat.contro.app.ui.auth.LoginScreen
import lat.contro.app.ui.auth.OnboardingScreen
import lat.contro.app.ui.auth.RegisterScreen
import lat.contro.app.ui.auth.WelcomeScreen
import lat.contro.app.ui.navigation.MainScreen
import lat.contro.app.ui.splash.SplashScreen
import lat.contro.app.ui.theme.ControlaTTheme
import lat.contro.app.ui.transaction.TransactionFormScreen

import androidx.glance.appwidget.updateAll
import androidx.lifecycle.lifecycleScope
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.launch

import lat.contro.app.domain.model.TransactionType
import javax.inject.Inject

@AndroidEntryPoint
class MainActivity : FragmentActivity() {

    @Inject
    lateinit var profileRepository: ProfileRepository

    @Inject
    lateinit var accountRepository: AccountRepository

    @Inject
    lateinit var syncManager: lat.contro.app.data.sync.SyncManager

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        lifecycleScope.launch { processDeepLinkAuth(intent) }
    }

    /**
     * Extrae el código PKCE, token_hash, o tokens de sesión del intent y los aplica:
     * - App Links (https://contro.lat/auth/callback): intercambia el code PKCE
     * - controlat://auth/callback: verifica token_hash (flujo implícito)
     * - controlat://auth/session: importa sesión desde tokens web (botón "Abrir ControlaT")
     */
    private suspend fun processDeepLinkAuth(intent: Intent?) {
        val data: Uri = intent?.data ?: return
        val scheme = data.scheme ?: return
        val host = data.host ?: return
        val path = data.path ?: return

        // Caso 1: App Links de confirmación de email
        val isAuthCallback = (scheme == "https" && host in setOf("contro.lat", "controla-t.vercel.app") && path.startsWith("/auth/callback")) ||
                             (scheme == "controlat" && host == "auth" && path.startsWith("/callback"))

        if (isAuthCallback) {
            val code = data.getQueryParameter("code")
            val tokenHash = data.getQueryParameter("token_hash")
            val type = data.getQueryParameter("type")

            try {
                if (!code.isNullOrBlank()) {
                    if (BuildConfig.DEBUG) {
                        Log.d("ControlaT", "Email confirmation App Link (PKCE). Exchanging code for session...")
                    }
                    SupabaseClient.client.auth.exchangeCodeForSession(code)
                    if (BuildConfig.DEBUG) {
                        Log.d("ControlaT", "PKCE code exchanged successfully via App Link")
                    }
                } else if (!tokenHash.isNullOrBlank() && type == "email") {
                    if (BuildConfig.DEBUG) {
                        Log.d("ControlaT", "Email confirmation (token_hash). Verifying OTP...")
                    }
                    SupabaseClient.client.auth.verifyEmailOtp(
                        type = OtpType.Email.EMAIL,
                        tokenHash = tokenHash
                    )
                    if (BuildConfig.DEBUG) {
                        Log.d("ControlaT", "Email OTP verified successfully")
                    }
                }
            } catch (e: Exception) {
                if (BuildConfig.DEBUG) {
                    Log.e("ControlaT", "Error handling email confirmation: ${e.message}")
                }
            }
            return
        }

        // Caso 2: Importar sesión desde tokens web (controlat://auth/session?access_token=...&refresh_token=...)
        // Generado por WelcomePage cuando el usuario toca "Abrir ControlaT" desde el navegador
        if (scheme == "controlat" && host == "auth" && path.startsWith("/session")) {
            val accessToken = data.getQueryParameter("access_token")
            val refreshToken = data.getQueryParameter("refresh_token")

            if (!accessToken.isNullOrBlank() && !refreshToken.isNullOrBlank()) {
                try {
                    if (BuildConfig.DEBUG) {
                        Log.d("ControlaT", "Importing web session into native app...")
                    }
                    SupabaseClient.client.auth.importSession(
                        io.github.jan.supabase.auth.user.UserSession(
                            accessToken = accessToken,
                            tokenType = "bearer",
                            expiresIn = 3600,
                            expiresAt = kotlinx.datetime.Instant.fromEpochSeconds(
                                System.currentTimeMillis() / 1000 + 3600
                            ),
                            refreshToken = refreshToken
                        )
                    )
                    if (BuildConfig.DEBUG) {
                        Log.d("ControlaT", "Web session imported successfully")
                    }
                } catch (e: Exception) {
                    if (BuildConfig.DEBUG) {
                        Log.e("ControlaT", "Error importing web session: ${e.message}")
                    }
                }
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        setContent {
            var isAppLocked by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf(false) }
            // Detectar si la app fue abierta desde un App Link o deep link de autenticación
            val isEmailDeepLink = intent?.data?.let { uri ->
                val scheme = uri.scheme ?: ""
                val host = uri.host ?: ""
                val path = uri.path ?: ""
                // Confirmación de email (App Link o custom scheme)
                (scheme == "https" && host in setOf("contro.lat", "controla-t.vercel.app") && path.startsWith("/auth/callback")) ||
                (scheme == "controlat" && host == "auth" && path.startsWith("/callback")) ||
                // Importación de sesión desde web (botón "Abrir ControlaT")
                (scheme == "controlat" && host == "auth" && path.startsWith("/session"))
            } ?: false

            // Solicitar permiso de notificaciones en Android 13+ para alertas en segundo plano
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.TIRAMISU) {
                val postNotificationLauncher = androidx.activity.compose.rememberLauncherForActivityResult(
                    contract = androidx.activity.result.contract.ActivityResultContracts.RequestPermission()
                ) { /* no-op */ }

                androidx.compose.runtime.LaunchedEffect(Unit) {
                    if (androidx.core.content.ContextCompat.checkSelfPermission(
                            this@MainActivity,
                            android.Manifest.permission.POST_NOTIFICATIONS
                        ) != android.content.pm.PackageManager.PERMISSION_GRANTED
                    ) {
                        postNotificationLauncher.launch(android.Manifest.permission.POST_NOTIFICATIONS)
                    }
                }
            }

            var isHandlingDeepLink by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf(isEmailDeepLink) }
            var currentShortcutAction by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf(intent.action) }


            androidx.compose.runtime.DisposableEffect(Unit) {
                val listener = androidx.core.util.Consumer<android.content.Intent> { newIntent ->
                    currentShortcutAction = newIntent.action
                }
                addOnNewIntentListener(listener)
                onDispose { removeOnNewIntentListener(listener) }
            }

            androidx.compose.runtime.DisposableEffect(Unit) {
                val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
                    val prefs = SecurePreferences.getPrefs(this@MainActivity, "app_prefs")
                    if (event == androidx.lifecycle.Lifecycle.Event.ON_STOP) {
                        prefs.edit().putLong("last_background_time", System.currentTimeMillis()).apply()

                        // Sincronizar datos con Widgets nativos al salir de la app.
                        // Usamos lifecycleScope para que la coroutine esté vinculada
                        // al ciclo de vida de la Activity y no cause memory leaks.
                        lifecycleScope.launch {
                            try {
                                lat.contro.app.ui.widget.DashboardWidget().updateAll(this@MainActivity)
                                lat.contro.app.ui.widget.BudgetWidget().updateAll(this@MainActivity)
                                lat.contro.app.ui.widget.AiAdviceWidget().updateAll(this@MainActivity)
                                lat.contro.app.ui.widget.DebtRadarWidget().updateAll(this@MainActivity)
                            } catch (e: Exception) {
                                e.printStackTrace()
                            }
                        }
                    } else if (event == androidx.lifecycle.Lifecycle.Event.ON_START) {
                        val isBiometricEnabled = prefs.getBoolean("biometric_enabled", false)
                        if (isBiometricEnabled) {
                            window.setFlags(
                                android.view.WindowManager.LayoutParams.FLAG_SECURE,
                                android.view.WindowManager.LayoutParams.FLAG_SECURE
                            )
                        } else {
                            window.clearFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
                        }

                        val lastBg = prefs.getLong("last_background_time", 0L)
                        if (isBiometricEnabled && lastBg > 0 && (System.currentTimeMillis() - lastBg) > 180_000) {
                            val session = try { SupabaseClient.client.auth.currentSessionOrNull() } catch (e: Exception) { null }
                            if (session != null) {
                                isAppLocked = true
                            }
                        }

                        // ⚡ Sincronización automática de Grado Bancario al volver a primer plano
                        lifecycleScope.launch(kotlinx.coroutines.Dispatchers.IO) {
                            try {
                                syncManager.syncAll()
                                syncManager.startRealtimeListener(lifecycleScope)
                            } catch (e: Exception) {
                                e.printStackTrace()
                            }
                        }
                    }
                }
                lifecycle.addObserver(observer)
                onDispose { lifecycle.removeObserver(observer) }
            }

            ControlaTTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    val navController = rememberNavController()
                    val coroutineScope = rememberCoroutineScope()
                    var isInitialAuthCompleted by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf(false) }

                    // Auxiliar para redirigir según si ya completó onboarding o tiene cuentas
                    val navigateAfterAuth: (String) -> Unit = { userId ->
                        try {
                            SecurePreferences.getPrefs(this@MainActivity, "contro_prefs").edit().putString("current_user_id", userId).apply()
                            SecurePreferences.getPrefs(this@MainActivity, "app_prefs").edit().putString("current_user_id", userId).apply()
                        } catch (_: Exception) {}
                        coroutineScope.launch {
                            val profile = profileRepository.getProfile(userId)
                            val hasAccounts = accountRepository.hasAccounts(userId)
                            val hasSeenOnboarding = profile?.hasSeenOnboarding ?: false
                            val shouldSkipOnboarding = hasSeenOnboarding || hasAccounts

                            if (shouldSkipOnboarding) {
                                if (hasAccounts && !hasSeenOnboarding) {
                                    profileRepository.updateOnboardingSeen(userId)
                                }
                                navController.navigate("main") {
                                    popUpTo(navController.currentDestination?.route ?: "welcome") { inclusive = true }
                                }
                                // Procesar atajos si llegamos por primera vez
                                if (currentShortcutAction != null) {
                                    when (currentShortcutAction) {
                                        "lat.contro.app.ADD_EXPENSE" -> {
                                            navController.navigate("transaction_form?type=expense")
                                        }
                                        "lat.contro.app.ADD_INCOME" -> {
                                            navController.navigate("transaction_form?type=income")
                                        }
                                        "lat.contro.app.OPEN_AI_CHAT" -> {
                                            navController.navigate("main?subRoute=chat_assistant")
                                        }
                                        "lat.contro.app.OPEN_BUDGETS" -> {
                                            navController.navigate("main?subRoute=budgets")
                                        }
                                        "lat.contro.app.OPEN_DEBTS" -> {
                                            navController.navigate("main?subRoute=debts")
                                        }
                                    }
                                    currentShortcutAction = null
                                }
                                isInitialAuthCompleted = true
                            } else {
                                navController.navigate("onboarding") {
                                    popUpTo(navController.currentDestination?.route ?: "welcome") { inclusive = true }
                                }
                                isInitialAuthCompleted = true
                            }
                        }
                    }

                    // Manejador reactivo para atajos cuando la app YA estaba abierta
                    LaunchedEffect(currentShortcutAction, isAppLocked, isInitialAuthCompleted) {
                        if (isInitialAuthCompleted && !isAppLocked && currentShortcutAction != null) {
                            when (currentShortcutAction) {
                                "lat.contro.app.ADD_EXPENSE" -> {
                                    navController.navigate("transaction_form?type=expense")
                                }
                                "lat.contro.app.ADD_INCOME" -> {
                                    navController.navigate("transaction_form?type=income")
                                }
                                "lat.contro.app.OPEN_AI_CHAT" -> {
                                    navController.navigate("main?subRoute=chat_assistant")
                                }
                                "lat.contro.app.OPEN_BUDGETS" -> {
                                    navController.navigate("main?subRoute=budgets")
                                }
                                "lat.contro.app.OPEN_DEBTS" -> {
                                    navController.navigate("main?subRoute=debts")
                                }
                            }
                            currentShortcutAction = null
                        }
                    }



                    val snackbarHostState = androidx.compose.runtime.remember { SnackbarHostState() }

                    // Chequeo de deep links de confirmación de email
                    LaunchedEffect(Unit) {
                        if (isEmailDeepLink) {
                            processDeepLinkAuth(intent)
                        }
                    }

                    // ── SnackbarHost global para confirmaciones ─────────
                    androidx.compose.foundation.layout.Box(modifier = Modifier.fillMaxSize()) {
                        if (isAppLocked) {
                            BiometricLockScreen(
                            onUnlockSuccess = {
                                isAppLocked = false
                                SecurePreferences.getPrefs(this@MainActivity, "app_prefs")
                                    .edit().putLong("last_background_time", 0L).apply()
                            }
                        )
                    } else if (isHandlingDeepLink) {
                        // Pantalla de carga mientras se procesa la confirmación del email
                        androidx.compose.foundation.layout.Box(
                            modifier = Modifier.fillMaxSize(),
                            contentAlignment = androidx.compose.ui.Alignment.Center
                        ) {
                            androidx.compose.foundation.layout.Column(
                                horizontalAlignment = androidx.compose.ui.Alignment.CenterHorizontally,
                                verticalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(16.dp)
                            ) {
                                androidx.compose.material3.CircularProgressIndicator(
                                    color = MaterialTheme.colorScheme.primary
                                )
                                androidx.compose.material3.Text(
                                    "Confirmando tu cuenta...",
                                    style = MaterialTheme.typography.bodyLarge,
                                    color = MaterialTheme.colorScheme.onBackground
                                )
                            }
                        }
                    } else {
                        NavHost(navController = navController, startDestination = "splash") {
                            composable("splash") {
                                SplashScreen(
                                    onSplashFinished = {
                                        val session = try {
                                            SupabaseClient.client.auth.currentSessionOrNull()
                                        } catch (e: Exception) {
                                            null
                                        }
                                        val userId = session?.user?.id
                                        if (userId != null) {
                                            isHandlingDeepLink = false
                                            navigateAfterAuth(userId)
                                        } else {
                                            isHandlingDeepLink = false
                                            navController.navigate("welcome") {
                                                popUpTo("splash") { inclusive = true }
                                            }
                                        }
                                    }
                                )
                            }
                            composable("welcome") {
                                WelcomeScreen(
                                    onNavigateToLogin = { navController.navigate("login") },
                                    onNavigateToRegister = { navController.navigate("register") }
                                )
                            }
                            composable("login") {
                                LoginScreen(
                                    onNavigateBack = { navController.popBackStack() },
                                    onNavigateToRegister = { navController.navigate("register") },
                                    onLoginSuccess = {
                                        val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                                        if (userId != null) {
                                            navigateAfterAuth(userId)
                                        }
                                    }
                                )
                            }
                            composable("register") {
                                RegisterScreen(
                                    onNavigateBack = { navController.popBackStack() },
                                    onRegisterSuccess = {
                                        val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                                        if (userId != null) {
                                            navigateAfterAuth(userId)
                                        }
                                    }
                                )
                            }
                            composable("onboarding") {
                                OnboardingScreen(
                                    onFinishOnboarding = {
                                        navController.navigate("main") {
                                            popUpTo("onboarding") { inclusive = true }
                                        }
                                    }
                                )
                            }
                            composable(
                                route = "main?subRoute={subRoute}",
                                arguments = listOf(
                                    androidx.navigation.navArgument("subRoute") {
                                        type = androidx.navigation.NavType.StringType
                                        nullable = true
                                        defaultValue = null
                                    }
                                )
                            ) { backStackEntry ->
                                val subRoute = backStackEntry.arguments?.getString("subRoute")
                                MainScreen(
                                    initialSubRoute = subRoute,
                                    onNavigateToNewTransaction = { date, eventId, destinationAccountId ->
                                        val params = mutableListOf<String>()
                                        if (date != null) params.add("date=$date")
                                        if (eventId != null) params.add("eventId=$eventId")
                                        if (destinationAccountId != null) params.add("destinationAccountId=$destinationAccountId")

                                        val route = if (params.isNotEmpty()) {
                                            "transaction_form?${params.joinToString("&")}"
                                        } else {
                                            "transaction_form"
                                        }
                                        navController.navigate(route)
                                    },
                                    onNavigateToNewTransactionWithParams = { queryParams ->
                                        navController.navigate("transaction_form?$queryParams")
                                    },
                                    onEditTransaction = { transactionId ->
                                        navController.navigate("transaction_form?transactionId=$transactionId")
                                    },
                                    onNavigateToOnboarding = {
                                        navController.navigate("onboarding")
                                    },
                                    onLogout = {
                                        try {
                                            SecurePreferences.getPrefs(this@MainActivity, "contro_prefs").edit().remove("current_user_id").apply()
                                            SecurePreferences.getPrefs(this@MainActivity, "app_prefs").edit().remove("current_user_id").apply()
                                        } catch (_: Exception) {}
                                        lifecycleScope.launch(kotlinx.coroutines.Dispatchers.IO) {
                                            try {
                                                ControlaTDatabase.getDatabase(this@MainActivity).clearAllTables()
                                            } catch (e: Exception) {
                                                e.printStackTrace()
                                            }
                                        }
                                        navController.navigate("welcome") {
                                            popUpTo("main") { inclusive = true }
                                        }
                                    }
                                )
                            }
                            composable(
                                route = "transaction_form?date={date}&eventId={eventId}&destinationAccountId={destinationAccountId}&transactionId={transactionId}&type={type}&amount={amount}&currency={currency}&description={description}&categoryName={categoryName}&sourceApp={sourceApp}&pendingId={pendingId}",
                                arguments = listOf(
                                    androidx.navigation.navArgument("date") {
                                        type = androidx.navigation.NavType.StringType
                                        nullable = true
                                        defaultValue = null
                                    },
                                    androidx.navigation.navArgument("eventId") {
                                        type = androidx.navigation.NavType.StringType
                                        nullable = true
                                        defaultValue = null
                                    },
                                    androidx.navigation.navArgument("destinationAccountId") {
                                        type = androidx.navigation.NavType.StringType
                                        nullable = true
                                        defaultValue = null
                                    },
                                    androidx.navigation.navArgument("transactionId") {
                                        type = androidx.navigation.NavType.StringType
                                        nullable = true
                                        defaultValue = null
                                    },
                                    androidx.navigation.navArgument("type") {
                                        type = androidx.navigation.NavType.StringType
                                        nullable = true
                                        defaultValue = null
                                    },
                                    androidx.navigation.navArgument("amount") {
                                        type = androidx.navigation.NavType.StringType
                                        nullable = true
                                        defaultValue = null
                                    },
                                    androidx.navigation.navArgument("currency") {
                                        type = androidx.navigation.NavType.StringType
                                        nullable = true
                                        defaultValue = null
                                    },
                                    androidx.navigation.navArgument("description") {
                                        type = androidx.navigation.NavType.StringType
                                        nullable = true
                                        defaultValue = null
                                    },
                                    androidx.navigation.navArgument("categoryName") {
                                        type = androidx.navigation.NavType.StringType
                                        nullable = true
                                        defaultValue = null
                                    },
                                    androidx.navigation.navArgument("sourceApp") {
                                        type = androidx.navigation.NavType.StringType
                                        nullable = true
                                        defaultValue = null
                                    },
                                    androidx.navigation.navArgument("pendingId") {
                                        type = androidx.navigation.NavType.StringType
                                        nullable = true
                                        defaultValue = null
                                    }
                                )
                            ) {
                                TransactionFormScreen(
                                    onNavigateBack = { navController.popBackStack() }
                                )
                            }
                        }
                        }

                        // ── Snackbar host superpuesto ──────────────────────────────────────
                        SnackbarHost(
                            hostState = snackbarHostState,
                            modifier = Modifier
                                .align(androidx.compose.ui.Alignment.BottomCenter)
                                .padding(bottom = 16.dp)
                        )
                    } // fin Box global
                }
            }
        }
    }
}
