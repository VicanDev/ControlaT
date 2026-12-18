package lat.contro.app.ui.profile

import android.widget.Toast
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.providers.builtin.Email
import kotlinx.coroutines.launch
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import lat.contro.app.data.local.SecurePreferences
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.ui.auth.AuroraBackground
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.auth.BrandTitleFont
import lat.contro.app.domain.model.getEffectivePlanTier
import lat.contro.app.domain.model.AppCurrencies
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import lat.contro.app.ui.theme.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AccountSettingsScreen(
    onNavigateBack: () -> Unit,
    onNavigateToJointAccounts: () -> Unit,
    onLogout: () -> Unit,
    viewModel: ProfileViewModel = hiltViewModel()
) {
    val scope = rememberCoroutineScope()
    val context = androidx.compose.ui.platform.LocalContext.current
    val prefs = remember { SecurePreferences.getPrefs(context, "app_prefs") }
    var isBiometricEnabled by remember { mutableStateOf(prefs.getBoolean("biometric_enabled", false)) }
    
    val userProfile by viewModel.userProfile.collectAsState()
    val partnerInfo by viewModel.partnerInfo.collectAsState()
    val isFreeTier by viewModel.isFreeTier.collectAsState()
    val deleteState by viewModel.deleteState.collectAsState()
    val userEmail = userProfile?.email ?: SupabaseClient.client.auth.currentSessionOrNull()?.user?.email ?: "usuario@controlat.com"

    var showDeleteDialog by remember { mutableStateOf(false) }
    var showEditProfileDialog by remember { mutableStateOf(false) }
    var showEmailInfoDialog by remember { mutableStateOf(false) }
    var showCurrencyDialog by remember { mutableStateOf(false) }
    var editNameInput by remember(userProfile?.fullName) { mutableStateOf(userProfile?.fullName ?: "") }
    var showChangePasswordDialog by remember { mutableStateOf(false) }
    var currentPasswordInput by remember { mutableStateOf("") }
    var newPasswordInput by remember { mutableStateOf("") }
    var confirmPasswordInput by remember { mutableStateOf("") }
    var showCurrentPassword by remember { mutableStateOf(false) }
    var showNewPassword by remember { mutableStateOf(false) }
    var showConfirmPassword by remember { mutableStateOf(false) }
    var isSavingPassword by remember { mutableStateOf(false) }

    val authMethods by viewModel.authMethods.collectAsState()
    val currentSession = remember { SupabaseClient.client.auth.currentSessionOrNull() }
    val authUser = currentSession?.user
    val identities = authUser?.identities ?: emptyList()
    val hasGoogleProvider = authMethods?.hasGoogle ?: remember(identities, authUser) {
        identities.any { it.provider.equals("google", ignoreCase = true) } ||
        authUser?.appMetadata?.get("provider")?.toString()?.contains("google", ignoreCase = true) == true
    }
    val hasPassword = authMethods?.hasPassword ?: remember(identities, authUser) {
        authUser?.userMetadata?.get("has_password")?.toString()?.toBooleanStrictOrNull() == true ||
        identities.any { it.provider.equals("email", ignoreCase = true) } ||
        authUser?.appMetadata?.get("providers")?.toString()?.contains("email", ignoreCase = true) == true
    }
    val isDualAccess = authMethods?.isDualAccess ?: (hasGoogleProvider && hasPassword)

    val credentialsTitle = when {
        isDualAccess -> "Doble Acceso Activo 🔑✨"
        hasGoogleProvider -> "Doble Oportunidad de Acceso 🔑"
        else -> "Acceso con Contraseña 🔒"
    }

    val credentialsSubtitle = when {
        isDualAccess -> "Google + Contraseña activa (Toca para cambiar clave)"
        hasGoogleProvider -> "Crea una contraseña de respaldo para tu cuenta"
        else -> "Ingresas con correo y clave. Toca para actualizar"
    }

    val credentialsIconColor = when {
        isDualAccess -> Emerald500
        else -> Color(0xFF6366F1)
    }

    LaunchedEffect(Unit) {
        viewModel.loadProfile()
    }

    LaunchedEffect(deleteState) {
        if (deleteState is DeleteState.Success) {
            onLogout()
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Mi Cuenta y Seguridad", fontWeight = FontWeight.Bold) },
                navigationIcon = {
                    IconButton(onClick = onNavigateBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Volver",
                            tint = Color.White
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Slate950,
                    titleContentColor = Color.White
                )
            )
        }
    ) { paddingValues ->
        AuroraBackground {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(paddingValues)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp, vertical = 20.dp),
                verticalArrangement = Arrangement.spacedBy(20.dp)
            ) {
                // SECCIÓN 1: Identidad & Preferencias
                ProfileSectionCard(title = "Datos Personales & Preferencias") {
                    ProfileMenuItem(
                        icon = Icons.Default.Person,
                        title = userProfile?.fullName ?: "Tu Nombre",
                        subtitle = "Toca para editar tu nombre ✏️",
                        iconColor = Emerald500,
                        avatarUrl = userProfile?.avatarUrl,
                        onClick = { showEditProfileDialog = true }
                    )
                    ProfileDivider()
                    ProfileMenuItem(
                        icon = Icons.Default.Email,
                        title = "Correo Electrónico",
                        subtitle = userEmail,
                        iconColor = Color(0xFF38BDF8),
                        trailingIcon = Icons.Default.Lock,
                        onClick = { showEmailInfoDialog = true }
                    )
                    ProfileDivider()
                    val currentCurrency = remember(userProfile?.currency) {
                        AppCurrencies.findByCode(userProfile?.currency ?: "PEN")
                    }
                    ProfileMenuItem(
                        icon = Icons.Default.MonetizationOn,
                        title = "Moneda Principal",
                        subtitle = "${currentCurrency.flag} ${currentCurrency.name} (${currentCurrency.code})",
                        iconColor = Color(0xFFFBBF24),
                        onClick = { showCurrencyDialog = true }
                    )
                }

                // SECCIÓN 2: Seguridad y Acceso
                ProfileSectionCard(title = "Seguridad y Claves") {
                    ProfileMenuItem(
                        icon = Icons.Default.Key,
                        title = credentialsTitle,
                        subtitle = credentialsSubtitle,
                        iconColor = credentialsIconColor,
                        onClick = { showChangePasswordDialog = true }
                    )
                    ProfileDivider()
                    
                    // Bloqueo Biométrico Switch
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(CircleShape)
                                    .background(Emerald500.copy(alpha = 0.15f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Fingerprint,
                                    contentDescription = null,
                                    tint = Emerald500,
                                    modifier = Modifier.size(22.dp)
                                )
                            }
                            Column {
                                Text(
                                    text = "Bloqueo Biométrico",
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 15.sp,
                                    color = Color.White
                                )
                                Text(
                                    text = "Exigir huella/rostro al abrir la app",
                                    fontSize = 11.sp,
                                    color = Color.White.copy(alpha = 0.6f)
                                )
                            }
                        }

                        Switch(
                            checked = isBiometricEnabled,
                            onCheckedChange = { enabled ->
                                if (enabled) {
                                    val biometricManager = BiometricManager.from(context)
                                    val canAuth = biometricManager.canAuthenticate(
                                        BiometricManager.Authenticators.BIOMETRIC_STRONG or BiometricManager.Authenticators.DEVICE_CREDENTIAL
                                    )
                                    if (canAuth == BiometricManager.BIOMETRIC_SUCCESS) {
                                        val activity = context as? FragmentActivity
                                        if (activity != null) {
                                            val executor = ContextCompat.getMainExecutor(activity)
                                            val prompt = BiometricPrompt(activity, executor,
                                                object : BiometricPrompt.AuthenticationCallback() {
                                                    override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                                                        super.onAuthenticationSucceeded(result)
                                                        prefs.edit().putBoolean("biometric_enabled", true).apply()
                                                        isBiometricEnabled = true
                                                        activity.window.setFlags(
                                                            android.view.WindowManager.LayoutParams.FLAG_SECURE,
                                                            android.view.WindowManager.LayoutParams.FLAG_SECURE
                                                        )
                                                        Toast.makeText(context, "Bloqueo biométrico activado 🔒", Toast.LENGTH_SHORT).show()
                                                    }
                                                    override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                                                        Toast.makeText(context, "No se pudo activar: $errString", Toast.LENGTH_SHORT).show()
                                                    }
                                                }
                                            )
                                            val promptInfo = BiometricPrompt.PromptInfo.Builder()
                                                .setTitle("Activar Bloqueo Biométrico")
                                                .setSubtitle("Confirma tu identidad para proteger ControlaT")
                                                .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG or BiometricManager.Authenticators.DEVICE_CREDENTIAL)
                                                .build()
                                            prompt.authenticate(promptInfo)
                                        }
                                    } else {
                                        Toast.makeText(context, "Tu dispositivo no cuenta con huella/rostro configurado en Ajustes del teléfono", Toast.LENGTH_LONG).show()
                                    }
                                } else {
                                    prefs.edit().putBoolean("biometric_enabled", false).apply()
                                    isBiometricEnabled = false
                                    (context as? FragmentActivity)?.window?.clearFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
                                    Toast.makeText(context, "Bloqueo biométrico desactivado", Toast.LENGTH_SHORT).show()
                                }
                            },
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = Color.White,
                                checkedTrackColor = Emerald500
                            )
                        )
                    }
                }


                // SECCIÓN 4: Familia & Pareja (Visible para todos los usuarios)
                ProfileSectionCard(title = "Cuentas Compartidas") {
                    ProfileMenuItem(
                        icon = Icons.Default.People,
                        title = "Cuentas Compartidas / Pareja",
                        subtitle = if (partnerInfo != null) "Vinculado con ${partnerInfo?.name ?: "Pareja"}" else "Invitaciones, miembros y vinculación",
                        iconColor = Color(0xFFF97316),
                        onClick = onNavigateToJointAccounts
                    )
                }

                // SECCIÓN 4: Peligro / Eliminación
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(20.dp),
                    colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.4f)),
                    border = BorderStroke(1.dp, Color(0xFFEF4444).copy(alpha = 0.2f))
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "Zona de Cuenta",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFFEF4444)
                        )
                        Text(
                            text = "Si decides eliminar tu cuenta, todos tus registros financieros se borrarán irreversiblemente.",
                            fontSize = 11.sp,
                            color = Color.White.copy(alpha = 0.6f),
                            textAlign = androidx.compose.ui.text.style.TextAlign.Center
                        )
                        Button(
                            onClick = { showDeleteDialog = true },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Color(0xFFEF4444).copy(alpha = 0.15f),
                                contentColor = Color(0xFFEF4444)
                            ),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Icon(Icons.Default.DeleteForever, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Eliminar Cuenta Definitivamente", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        }
                    }
                }

                Spacer(modifier = Modifier.height(40.dp))
            }

            // DIALOGS
            if (showChangePasswordDialog) {
                val dialogTitle = if (hasPassword) "Actualizar Contraseña 🔒" else "Crear Contraseña de Acceso 🔑"
                val dialogDescription = if (hasPassword) {
                    "Por tu seguridad, confirma tu contraseña actual antes de establecer una nueva para tu cuenta ($userEmail)."
                } else {
                    "Crea una contraseña para tu cuenta ($userEmail). Podrás iniciar sesión tanto con Google como con tu correo y esta contraseña (Doble Acceso)."
                }

                val resetPasswordState = {
                    showChangePasswordDialog = false
                    currentPasswordInput = ""
                    newPasswordInput = ""
                    confirmPasswordInput = ""
                    showCurrentPassword = false
                    showNewPassword = false
                    showConfirmPassword = false
                }

                AlertDialog(
                    onDismissRequest = { if (!isSavingPassword) resetPasswordState() },
                    title = {
                        Text(
                            dialogTitle,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                    },
                    text = {
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Text(
                                dialogDescription,
                                fontSize = 12.sp,
                                color = Color.White.copy(alpha = 0.7f),
                                lineHeight = 16.sp
                            )

                            if (hasPassword) {
                                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Text("Contraseña Actual", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(alpha = 0.8f))
                                    OutlinedTextField(
                                        value = currentPasswordInput,
                                        onValueChange = { currentPasswordInput = it },
                                        placeholder = { Text("Ingresa tu clave actual", color = Color.Gray, fontSize = 13.sp) },
                                        singleLine = true,
                                        visualTransformation = if (showCurrentPassword) VisualTransformation.None else PasswordVisualTransformation(),
                                        trailingIcon = {
                                            IconButton(onClick = { showCurrentPassword = !showCurrentPassword }) {
                                                Icon(
                                                    imageVector = if (showCurrentPassword) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                                    contentDescription = null,
                                                    tint = Color.Gray,
                                                    modifier = Modifier.size(20.dp)
                                                )
                                            }
                                        },
                                        shape = RoundedCornerShape(14.dp),
                                        colors = OutlinedTextFieldDefaults.colors(
                                            focusedBorderColor = Emerald500,
                                            unfocusedBorderColor = Color.White.copy(alpha = 0.2f),
                                            focusedTextColor = Color.White,
                                            unfocusedTextColor = Color.White
                                        ),
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.End
                                    ) {
                                        Text(
                                            "¿Olvidaste tu contraseña?",
                                            color = Emerald500,
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            modifier = Modifier
                                                .clickable {
                                                    scope.launch {
                                                        try {
                                                            SupabaseClient.client.auth.resetPasswordForEmail(
                                                                email = userEmail,
                                                                redirectUrl = "https://controla-t.vercel.app/update-password"
                                                            )
                                                            Toast.makeText(context, "Se envió el enlace de recuperación a $userEmail", Toast.LENGTH_LONG).show()
                                                            resetPasswordState()
                                                        } catch (e: Exception) {
                                                            Toast.makeText(context, "Error al enviar enlace: ${e.message}", Toast.LENGTH_SHORT).show()
                                                        }
                                                    }
                                                }
                                                .padding(vertical = 2.dp)
                                        )
                                    }
                                }
                            }

                            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(
                                    if (hasPassword) "Nueva Contraseña" else "Crea tu Contraseña",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White.copy(alpha = 0.8f)
                                )
                                OutlinedTextField(
                                    value = newPasswordInput,
                                    onValueChange = { newPasswordInput = it },
                                    placeholder = { Text("Mínimo 6 caracteres", color = Color.Gray, fontSize = 13.sp) },
                                    singleLine = true,
                                    visualTransformation = if (showNewPassword) VisualTransformation.None else PasswordVisualTransformation(),
                                    trailingIcon = {
                                        IconButton(onClick = { showNewPassword = !showNewPassword }) {
                                            Icon(
                                                imageVector = if (showNewPassword) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                                contentDescription = null,
                                                tint = Color.Gray,
                                                modifier = Modifier.size(20.dp)
                                            )
                                        }
                                    },
                                    shape = RoundedCornerShape(14.dp),
                                    colors = OutlinedTextFieldDefaults.colors(
                                        focusedBorderColor = Emerald500,
                                        unfocusedBorderColor = Color.White.copy(alpha = 0.2f),
                                        focusedTextColor = Color.White,
                                        unfocusedTextColor = Color.White
                                    ),
                                    modifier = Modifier.fillMaxWidth()
                                )
                            }

                            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text("Confirmar Contraseña", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(alpha = 0.8f))
                                OutlinedTextField(
                                    value = confirmPasswordInput,
                                    onValueChange = { confirmPasswordInput = it },
                                    placeholder = { Text("Repite la contraseña", color = Color.Gray, fontSize = 13.sp) },
                                    singleLine = true,
                                    visualTransformation = if (showConfirmPassword) VisualTransformation.None else PasswordVisualTransformation(),
                                    trailingIcon = {
                                        IconButton(onClick = { showConfirmPassword = !showConfirmPassword }) {
                                            Icon(
                                                imageVector = if (showConfirmPassword) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                                contentDescription = null,
                                                tint = Color.Gray,
                                                modifier = Modifier.size(20.dp)
                                            )
                                        }
                                    },
                                    shape = RoundedCornerShape(14.dp),
                                    colors = OutlinedTextFieldDefaults.colors(
                                        focusedBorderColor = Emerald500,
                                        unfocusedBorderColor = Color.White.copy(alpha = 0.2f),
                                        focusedTextColor = Color.White,
                                        unfocusedTextColor = Color.White
                                    ),
                                    modifier = Modifier.fillMaxWidth()
                                )
                            }
                        }
                    },
                    confirmButton = {
                        Button(
                            enabled = !isSavingPassword && newPasswordInput.length >= 6 && confirmPasswordInput.isNotBlank() && (!hasPassword || currentPasswordInput.isNotBlank()),
                            onClick = {
                                if (hasPassword && currentPasswordInput.isBlank()) {
                                    Toast.makeText(context, "Ingresa tu contraseña actual", Toast.LENGTH_SHORT).show()
                                    return@Button
                                }
                                if (newPasswordInput.length < 6) {
                                    Toast.makeText(context, "La contraseña debe tener al menos 6 caracteres", Toast.LENGTH_SHORT).show()
                                    return@Button
                                }
                                if (newPasswordInput != confirmPasswordInput) {
                                    Toast.makeText(context, "Las contraseñas no coinciden", Toast.LENGTH_SHORT).show()
                                    return@Button
                                }
                                if (hasPassword && newPasswordInput == currentPasswordInput) {
                                    Toast.makeText(context, "La nueva contraseña no puede ser idéntica a la actual", Toast.LENGTH_SHORT).show()
                                    return@Button
                                }

                                isSavingPassword = true
                                scope.launch {
                                    try {
                                        if (hasPassword) {
                                            // Verificar credenciales actuales
                                            SupabaseClient.client.auth.signInWith(Email) {
                                                this.email = userEmail.trim()
                                                this.password = currentPasswordInput
                                            }
                                        }

                                        // Actualizar contraseña en Supabase y registrar flag
                                        SupabaseClient.client.auth.updateUser {
                                            password = newPasswordInput
                                            data = buildJsonObject {
                                                put("has_password", true)
                                            }
                                        }

                                        viewModel.checkAuthMethods()

                                        Toast.makeText(
                                            context,
                                            if (hasPassword) "¡Contraseña actualizada con éxito! 🔒" else "¡Contraseña creada con éxito! Ahora tienes Doble Acceso 🔑✨",
                                            Toast.LENGTH_LONG
                                        ).show()

                                        resetPasswordState()
                                    } catch (e: Exception) {
                                        val errorMsg = e.message ?: ""
                                        val friendlyMsg = if (errorMsg.contains("invalid", ignoreCase = true) || errorMsg.contains("credential", ignoreCase = true) || errorMsg.contains("grant", ignoreCase = true)) {
                                            "La contraseña actual es incorrecta"
                                        } else {
                                            errorMsg.ifBlank { "Error al actualizar la contraseña" }
                                        }
                                        Toast.makeText(context, friendlyMsg, Toast.LENGTH_LONG).show()
                                    } finally {
                                        isSavingPassword = false
                                    }
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = Emerald500, contentColor = Color.Black)
                        ) {
                            if (isSavingPassword) {
                                CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Color.Black, strokeWidth = 2.dp)
                            } else {
                                Text(if (hasPassword) "Actualizar Contraseña" else "Crear Contraseña", fontWeight = FontWeight.Bold)
                            }
                        }
                    },
                    dismissButton = {
                        TextButton(
                            onClick = { if (!isSavingPassword) resetPasswordState() },
                            enabled = !isSavingPassword
                        ) {
                            Text("Cancelar", color = Color.White.copy(alpha = 0.7f))
                        }
                    },
                    containerColor = Color(0xFF1E293B)
                )
            }

            if (showEditProfileDialog) {
                var isSaving by remember { mutableStateOf(false) }
                AlertDialog(
                    onDismissRequest = { showEditProfileDialog = false },
                    title = {
                        Text(
                            "Editar Datos de Mi Cuenta",
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                    },
                    text = {
                        Column(
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Text(
                                "Correo electrónico registrado (no editable):",
                                fontSize = 12.sp,
                                color = Color.White.copy(alpha = 0.6f)
                            )
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color(0xFF0F172A))
                                    .padding(12.dp)
                            ) {
                                Text(userEmail, color = Color.White.copy(alpha = 0.8f), fontSize = 14.sp)
                            }

                            Spacer(modifier = Modifier.height(4.dp))

                            Text(
                                "Nombre Completo:",
                                fontSize = 12.sp,
                                color = Color.White.copy(alpha = 0.9f),
                                fontWeight = FontWeight.Bold
                            )
                            OutlinedTextField(
                                value = editNameInput,
                                onValueChange = { editNameInput = it },
                                placeholder = { Text("Escribe tu nombre y apellido", color = Color.Gray) },
                                singleLine = true,
                                shape = RoundedCornerShape(14.dp),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedBorderColor = Emerald500,
                                    unfocusedBorderColor = Color.White.copy(alpha = 0.2f),
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White
                                ),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    },
                    confirmButton = {
                        Button(
                            onClick = {
                                if (editNameInput.isBlank()) {
                                    Toast.makeText(context, "Ingresa tu nombre", Toast.LENGTH_SHORT).show()
                                    return@Button
                                }
                                isSaving = true
                                viewModel.updateFullName(editNameInput) { success, errorMsg ->
                                    isSaving = false
                                    if (success) {
                                        Toast.makeText(context, "¡Nombre actualizado correctamente! 🎉", Toast.LENGTH_SHORT).show()
                                        showEditProfileDialog = false
                                    } else {
                                        Toast.makeText(context, "❌ Error: ${errorMsg ?: "No se pudo actualizar el nombre"}", Toast.LENGTH_LONG).show()
                                    }
                                }
                            },
                            enabled = !isSaving,
                            colors = ButtonDefaults.buttonColors(containerColor = Emerald500, contentColor = Color.Black)
                        ) {
                            if (isSaving) {
                                CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Color.Black, strokeWidth = 2.dp)
                            } else {
                                Text("Guardar Cambios", fontWeight = FontWeight.Bold)
                            }
                        }
                    },
                    dismissButton = {
                        TextButton(onClick = { showEditProfileDialog = false }) {
                            Text("Cancelar", color = Color.Gray)
                        }
                    },
                    containerColor = Color(0xFF1E293B)
                )
            }

            if (showEmailInfoDialog) {
                AlertDialog(
                    onDismissRequest = { showEmailInfoDialog = false },
                    icon = {
                        Icon(
                            Icons.Default.Email,
                            contentDescription = null,
                            tint = Color(0xFF38BDF8),
                            modifier = Modifier.size(32.dp)
                        )
                    },
                    title = {
                        Text(
                            "Correo Electrónico Vinculado",
                            fontWeight = FontWeight.Bold,
                            color = Color.White,
                            textAlign = androidx.compose.ui.text.style.TextAlign.Center
                        )
                    },
                    text = {
                        Column(
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color(0xFF0F172A))
                                    .border(1.dp, Color(0xFF38BDF8).copy(alpha = 0.3f), RoundedCornerShape(12.dp))
                                    .padding(14.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    userEmail,
                                    color = Color.White,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 15.sp,
                                    textAlign = androidx.compose.ui.text.style.TextAlign.Center
                                )
                            }
                            Text(
                                "Este correo es tu identificador único de seguridad en ControlaT y la llave de acceso a tu información financiera en la nube.",
                                fontSize = 13.sp,
                                color = Color.White.copy(alpha = 0.7f),
                                lineHeight = 18.sp
                            )
                            Text(
                                "🔒 Por políticas de protección patrimonial y seguridad, si requieres transferir tus datos a otro correo o actualizar tu cuenta, puedes coordinarlo con el equipo de soporte.",
                                fontSize = 12.sp,
                                color = Color.White.copy(alpha = 0.5f),
                                lineHeight = 16.sp
                            )
                        }
                    },
                    confirmButton = {
                        Button(
                            onClick = { showEmailInfoDialog = false },
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF38BDF8), contentColor = Color.Black),
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Text("Entendido", fontWeight = FontWeight.Bold)
                        }
                    },
                    containerColor = Color(0xFF1E293B)
                )
            }

            if (showCurrencyDialog) {
                var searchQuery by remember { mutableStateOf("") }
                var isUpdatingCurrency by remember { mutableStateOf(false) }
                val currentSelectedCode = userProfile?.currency ?: "PEN"
                val filteredCurrencies = remember(searchQuery) {
                    if (searchQuery.isBlank()) AppCurrencies.ALL
                    else AppCurrencies.ALL.filter {
                        it.name.contains(searchQuery, ignoreCase = true) ||
                        it.code.contains(searchQuery, ignoreCase = true) ||
                        it.symbol.contains(searchQuery, ignoreCase = true)
                    }
                }

                AlertDialog(
                    onDismissRequest = { if (!isUpdatingCurrency) showCurrencyDialog = false },
                    title = {
                        Text(
                            "Moneda Principal 🌎",
                            fontWeight = FontWeight.Bold,
                            color = Color.White,
                            fontSize = 18.sp
                        )
                    },
                    text = {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(max = 420.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Text(
                                "Selecciona la moneda base para tus presupuestos, balances y reportes financieros.",
                                fontSize = 12.sp,
                                color = Color.White.copy(alpha = 0.7f),
                                lineHeight = 16.sp
                            )
                            OutlinedTextField(
                                value = searchQuery,
                                onValueChange = { searchQuery = it },
                                placeholder = { Text("Buscar país o moneda...", color = Color.Gray, fontSize = 13.sp) },
                                leadingIcon = {
                                    Icon(Icons.Default.Search, contentDescription = null, tint = Color.Gray, modifier = Modifier.size(18.dp))
                                },
                                trailingIcon = {
                                    if (searchQuery.isNotBlank()) {
                                        IconButton(onClick = { searchQuery = "" }) {
                                            Icon(Icons.Default.Clear, contentDescription = null, tint = Color.Gray, modifier = Modifier.size(16.dp))
                                        }
                                    }
                                },
                                singleLine = true,
                                shape = RoundedCornerShape(12.dp),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedBorderColor = Emerald500,
                                    unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White
                                ),
                                modifier = Modifier.fillMaxWidth()
                            )

                            LazyColumn(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .weight(1f, fill = false),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                items(filteredCurrencies) { curr ->
                                    val isSelected = currentSelectedCode.equals(curr.code, ignoreCase = true)
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(if (isSelected) Emerald500.copy(alpha = 0.15f) else Color(0xFF0F172A))
                                            .border(
                                                width = 1.dp,
                                                color = if (isSelected) Emerald500 else Color.White.copy(alpha = 0.06f),
                                                shape = RoundedCornerShape(12.dp)
                                            )
                                            .clickable(enabled = !isUpdatingCurrency) {
                                                if (curr.code != currentSelectedCode) {
                                                    isUpdatingCurrency = true
                                                    viewModel.updateCurrency(curr.code) { success, errorMsg ->
                                                        isUpdatingCurrency = false
                                                        if (success) {
                                                            Toast.makeText(context, "Moneda principal: ${curr.flag} ${curr.name}", Toast.LENGTH_SHORT).show()
                                                            showCurrencyDialog = false
                                                        } else {
                                                            Toast.makeText(context, "Error: ${errorMsg ?: "No se pudo actualizar"}", Toast.LENGTH_SHORT).show()
                                                        }
                                                    }
                                                } else {
                                                    showCurrencyDialog = false
                                                }
                                            }
                                            .padding(horizontal = 14.dp, vertical = 10.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                                            modifier = Modifier.weight(1f)
                                        ) {
                                            Text(curr.flag, fontSize = 22.sp)
                                            Column {
                                                Text(
                                                    curr.name,
                                                    color = Color.White,
                                                    fontSize = 13.sp,
                                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                                                )
                                                Text(
                                                    "Símbolo: ${curr.symbol}",
                                                    color = Color.White.copy(alpha = 0.5f),
                                                    fontSize = 11.sp
                                                )
                                            }
                                        }
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .clip(RoundedCornerShape(6.dp))
                                                    .background(Color.White.copy(alpha = 0.08f))
                                                    .padding(horizontal = 6.dp, vertical = 2.dp)
                                            ) {
                                                Text(
                                                    curr.code,
                                                    color = if (isSelected) Emerald500 else Color.White.copy(alpha = 0.7f),
                                                    fontSize = 11.sp,
                                                    fontWeight = FontWeight.Bold
                                                )
                                            }
                                            if (isSelected) {
                                                Icon(
                                                    imageVector = Icons.Default.CheckCircle,
                                                    contentDescription = "Seleccionada",
                                                    tint = Emerald500,
                                                    modifier = Modifier.size(18.dp)
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    },
                    confirmButton = {
                        TextButton(
                            onClick = { showCurrencyDialog = false },
                            enabled = !isUpdatingCurrency
                        ) {
                            Text("Cerrar", color = Color.White.copy(alpha = 0.7f))
                        }
                    },
                    containerColor = Color(0xFF1E293B)
                )
            }

            if (showDeleteDialog) {
                val isDeleting = deleteState is DeleteState.Loading
                val deleteError = (deleteState as? DeleteState.Error)?.message

                AlertDialog(
                    onDismissRequest = {
                        if (!isDeleting) {
                            showDeleteDialog = false
                            viewModel.resetDeleteState()
                        }
                    },
                    title = { Text("¿Eliminar Cuenta?", fontFamily = BrandTitleFont, color = Color.White) },
                    text = {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(
                                "Esta acción es irreversible. Se borrarán TODOS tus datos (cuentas, transacciones, metas, deudas) y tu acceso quedará cancelado de forma permanente.",
                                fontFamily = BrandNormalFont,
                                color = Color.White.copy(alpha = 0.8f)
                            )
                            if (deleteError != null) {
                                Text(
                                    text = "⚠️ Error: $deleteError",
                                    color = MaterialTheme.colorScheme.error,
                                    fontFamily = BrandNormalFont,
                                    fontSize = 12.sp
                                )
                            }
                        }
                    },
                    confirmButton = {
                        Button(
                            onClick = { viewModel.deleteMyAccount() },
                            enabled = !isDeleting,
                            colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error)
                        ) {
                            if (isDeleting) {
                                CircularProgressIndicator(
                                    color = Color.White,
                                    modifier = Modifier.size(18.dp),
                                    strokeWidth = 2.dp
                                )
                            } else {
                                Text("Sí, Eliminar Todo", fontFamily = BrandMediumFont)
                            }
                        }
                    },
                    dismissButton = {
                        TextButton(
                            onClick = {
                                if (!isDeleting) {
                                    showDeleteDialog = false
                                    viewModel.resetDeleteState()
                                }
                            }
                        ) {
                            Text("Cancelar", color = MaterialTheme.colorScheme.onSurfaceVariant, fontFamily = BrandMediumFont)
                        }
                    },
                    containerColor = Slate900
                )
            }


        }
    }
}
