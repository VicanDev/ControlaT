package lat.contro.app.ui.auth

import androidx.compose.animation.*
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.ui.theme.*
import androidx.compose.ui.platform.LocalContext
import androidx.compose.foundation.BorderStroke
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.text.SpanStyle
import lat.contro.app.R
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.text.ClickableText
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Warning
import androidx.compose.ui.draw.clip
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.autofill.AutofillType

@OptIn(ExperimentalMaterial3Api::class, ExperimentalComposeUiApi::class)
@Composable
fun RegisterScreen(
    onNavigateBack: () -> Unit,
    onRegisterSuccess: () -> Unit,
    viewModel: AuthViewModel = hiltViewModel()
) {
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var passwordVisible by remember { mutableStateOf(false) }
    var fullName by remember { mutableStateOf("") }
    var localError by remember { mutableStateOf<String?>(null) }
    var acceptedTerms by remember { mutableStateOf(false) }
    var acceptedPrivacy by remember { mutableStateOf(false) }
    var isVerificationSent by remember { mutableStateOf(false) }
    var registeredEmail by remember { mutableStateOf("") }
    
    val uiState by viewModel.uiState.collectAsState()

    var visible by remember { mutableStateOf(false) }

    LaunchedEffect(uiState) {
        if (uiState is AuthUiState.Success) {
            onRegisterSuccess()
        } else if (uiState is AuthUiState.VerificationPending) {
            registeredEmail = (uiState as AuthUiState.VerificationPending).email
            isVerificationSent = true
        }
    }

    LaunchedEffect(Unit) {
        visible = true
    }

    AuroraBackground {
        if (isVerificationSent) {
            VerificationSentScreen(
                email = registeredEmail,
                onBackToLogin = onNavigateBack
            )
        } else {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .statusBarsPadding()
                    .navigationBarsPadding()
                    .verticalScroll(rememberScrollState())
                    .padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
            // Header Bar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onNavigateBack) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = "Atrás",
                        tint = Color.White
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            AnimatedVisibility(
                visible = visible,
                enter = fadeIn(animationSpec = tween(600)) + slideInVertically(
                    initialOffsetY = { 80 },
                    animationSpec = tween(600)
                ),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    ControlaTBrand(logoSize = 56, fontSizeVal = 34)
                    
                    Spacer(modifier = Modifier.height(8.dp))
                    
                    Text(
                        text = "Crea tu cuenta gratis hoy mismo",
                        style = MaterialTheme.typography.bodyLarge.copy(
                            color = Slate50.copy(alpha = 0.6f),
                            fontWeight = FontWeight.Medium,
                            fontFamily = BrandMediumFont
                        ),
                        modifier = Modifier.padding(bottom = 32.dp)
                    )

                    Card(
                        colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.85f)),
                        elevation = CardDefaults.cardElevation(defaultElevation = 12.dp),
                        shape = RoundedCornerShape(24.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(
                                width = 1.dp,
                                color = Color.White.copy(alpha = 0.16f),
                                shape = RoundedCornerShape(24.dp)
                            )
                    ) {
                        Column(
                            modifier = Modifier.padding(24.dp),
                            verticalArrangement = Arrangement.spacedBy(18.dp)
                        ) {
                            Column(modifier = Modifier.fillMaxWidth()) {
                                PremiumTextField(
                                    value = fullName,
                                    onValueChange = { if (it.length <= 25) { fullName = it; localError = null } },
                                    label = "Nombre Completo",
                                    autofillTypes = listOf(AutofillType.PersonFullName)
                                )
                                Text(
                                    text = "${fullName.length}/25",
                                    color = Color.White.copy(alpha = 0.5f),
                                    fontSize = 12.sp,
                                    fontFamily = BrandNormalFont,
                                    modifier = Modifier.align(Alignment.End).padding(top = 4.dp, end = 4.dp)
                                )
                            }

                            PremiumTextField(
                                value = email,
                                onValueChange = { email = it; localError = null },
                                label = "Email",
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                                autofillTypes = listOf(AutofillType.EmailAddress)
                            )

                            PremiumTextField(
                                value = password,
                                onValueChange = { password = it; localError = null },
                                label = "Contraseña",
                                visualTransformation = if (passwordVisible) androidx.compose.ui.text.input.VisualTransformation.None else PasswordVisualTransformation(),
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                                autofillTypes = listOf(AutofillType.NewPassword),
                                trailingIcon = {
                                    val image = if (passwordVisible)
                                        androidx.compose.material.icons.Icons.Filled.Visibility
                                    else
                                        androidx.compose.material.icons.Icons.Filled.VisibilityOff

                                    IconButton(onClick = { passwordVisible = !passwordVisible }) {
                                        Icon(
                                            imageVector = image,
                                            contentDescription = if (passwordVisible) "Ocultar contraseña" else "Mostrar contraseña",
                                            tint = Color.White.copy(alpha = 0.6f)
                                        )
                                    }
                                }
                            )

                            // Aceptación Obligatoria de Términos y Privacidad
                            val context = LocalContext.current
                            val termsAndConditionsText = remember {
                                buildAnnotatedString {
                                    append("He leído y acepto los ")
                                    pushStringAnnotation(tag = "terms", annotation = "https://controla-t.vercel.app/legal/terminos-condiciones")
                                    withStyle(style = SpanStyle(color = Color(0xFF10B981), fontWeight = FontWeight.Bold)) {
                                        append("Términos y Condiciones")
                                    }
                                    pop()
                                    append(" y el ")
                                    pushStringAnnotation(tag = "disclaimer", annotation = "https://controla-t.vercel.app/legal/descargo-responsabilidad")
                                    withStyle(style = SpanStyle(color = Color(0xFF10B981), fontWeight = FontWeight.Bold)) {
                                        append("Descargo de Responsabilidad")
                                    }
                                    pop()
                                    withStyle(style = SpanStyle(color = Color.Red)) {
                                        append(" *")
                                    }
                                }
                            }

                            val privacyPolicyText = remember {
                                buildAnnotatedString {
                                    append("He leído y acepto la ")
                                    pushStringAnnotation(tag = "privacy", annotation = "https://controla-t.vercel.app/legal/politica-privacidad")
                                    withStyle(style = SpanStyle(color = Color(0xFF10B981), fontWeight = FontWeight.Bold)) {
                                        append("Política de Privacidad")
                                    }
                                    pop()
                                    append(" y autorizo el tratamiento de mis datos personales según lo descrito")
                                    withStyle(style = SpanStyle(color = Color.Red)) {
                                        append(" *")
                                    }
                                }
                            }

                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(Slate900.copy(alpha = 0.5f), RoundedCornerShape(16.dp))
                                    .border(1.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(16.dp))
                                    .padding(14.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Text(
                                    text = "📋 Aceptación Obligatoria",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White.copy(alpha = 0.7f),
                                    fontFamily = BrandMediumFont
                                )

                                // Checkbox Términos
                                Row(
                                    verticalAlignment = Alignment.Top,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Checkbox(
                                        checked = acceptedTerms,
                                        onCheckedChange = { acceptedTerms = it },
                                        colors = CheckboxDefaults.colors(
                                            checkedColor = Color(0xFF10B981),
                                            uncheckedColor = Color.White.copy(alpha = 0.4f),
                                            checkmarkColor = Color.Black
                                        ),
                                        modifier = Modifier.size(24.dp).padding(top = 2.dp)
                                    )
                                    Spacer(modifier = Modifier.width(10.dp))
                                    ClickableText(
                                        text = termsAndConditionsText,
                                        style = MaterialTheme.typography.bodyMedium.copy(
                                            color = Color.White.copy(alpha = 0.8f),
                                            fontFamily = BrandNormalFont,
                                            fontSize = 11.sp
                                        ),
                                        onClick = { offset ->
                                            var linkClicked = false
                                            termsAndConditionsText.getStringAnnotations(tag = "terms", start = offset, end = offset)
                                                .firstOrNull()?.let {
                                                    linkClicked = true
                                                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(it.item))
                                                    context.startActivity(intent)
                                                }
                                            termsAndConditionsText.getStringAnnotations(tag = "disclaimer", start = offset, end = offset)
                                                .firstOrNull()?.let {
                                                    linkClicked = true
                                                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(it.item))
                                                    context.startActivity(intent)
                                                }
                                            if (!linkClicked) {
                                                acceptedTerms = !acceptedTerms
                                            }
                                        }
                                    )
                                }

                                // Checkbox Privacidad
                                Row(
                                    verticalAlignment = Alignment.Top,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Checkbox(
                                        checked = acceptedPrivacy,
                                        onCheckedChange = { acceptedPrivacy = it },
                                        colors = CheckboxDefaults.colors(
                                            checkedColor = Color(0xFF10B981),
                                            uncheckedColor = Color.White.copy(alpha = 0.4f),
                                            checkmarkColor = Color.Black
                                        ),
                                        modifier = Modifier.size(24.dp).padding(top = 2.dp)
                                    )
                                    Spacer(modifier = Modifier.width(10.dp))
                                    ClickableText(
                                        text = privacyPolicyText,
                                        style = MaterialTheme.typography.bodyMedium.copy(
                                            color = Color.White.copy(alpha = 0.8f),
                                            fontFamily = BrandNormalFont,
                                            fontSize = 11.sp
                                        ),
                                        onClick = { offset ->
                                            var linkClicked = false
                                            privacyPolicyText.getStringAnnotations(tag = "privacy", start = offset, end = offset)
                                                .firstOrNull()?.let {
                                                    linkClicked = true
                                                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(it.item))
                                                    context.startActivity(intent)
                                                }
                                            if (!linkClicked) {
                                                acceptedPrivacy = !acceptedPrivacy
                                            }
                                        }
                                    )
                                }
                            }

                            val activeError = localError ?: (uiState as? AuthUiState.Error)?.message
                            if (activeError != null) {
                                Text(
                                    text = activeError,
                                    color = MaterialTheme.colorScheme.error,
                                    style = MaterialTheme.typography.bodyMedium,
                                    fontFamily = BrandNormalFont,
                                    modifier = Modifier.fillMaxWidth(),
                                    textAlign = TextAlign.Center
                                )
                            }

                            ShimmerButton(
                                text = "Registrarme",
                                onClick = {
                                    when {
                                        fullName.isBlank() -> localError = "El nombre es obligatorio."
                                        email.isBlank() -> localError = "El email es obligatorio."
                                        password.isBlank() -> localError = "La contraseña es obligatoria."
                                        password.length < 6 -> localError = "La contraseña debe tener mínimo 6 caracteres."
                                        !acceptedTerms -> localError = "Debes aceptar los Términos y Condiciones."
                                        !acceptedPrivacy -> localError = "Debes aceptar la Política de Privacidad."
                                        else -> viewModel.register(email, password, fullName)
                                    }
                                },
                                isLoading = uiState is AuthUiState.Loading,
                                modifier = Modifier.fillMaxWidth()
                            )

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                HorizontalDivider(modifier = Modifier.weight(1f), color = Color.White.copy(alpha = 0.2f))
                                Text(" o ", color = Color.White.copy(alpha = 0.5f), fontFamily = BrandMediumFont, fontSize = 14.sp, modifier = Modifier.padding(horizontal = 16.dp))
                                HorizontalDivider(modifier = Modifier.weight(1f), color = Color.White.copy(alpha = 0.2f))
                            }

                            Button(
                                onClick = { viewModel.loginWithGoogle(context) },
                                modifier = Modifier.fillMaxWidth().height(54.dp),
                                shape = RoundedCornerShape(16.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = Color.White,
                                    contentColor = Color(0xFF1E293B)
                                ),
                                elevation = ButtonDefaults.buttonElevation(defaultElevation = 2.dp, pressedElevation = 4.dp)
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center) {
                                    Icon(
                                        painter = painterResource(id = R.drawable.ic_google),
                                        contentDescription = "Google Logo",
                                        modifier = Modifier.size(24.dp),
                                        tint = Color.Unspecified
                                    )
                                    Spacer(modifier = Modifier.width(16.dp))
                                    Text(
                                        text = "Continuar con Google",
                                        fontFamily = BrandMediumFont,
                                        fontSize = 16.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            TextButton(onClick = onNavigateBack) {
                Text(
                    text = buildAnnotatedString {
                        withStyle(style = SpanStyle(color = Color.White.copy(alpha = 0.6f), fontWeight = FontWeight.Normal)) {
                            append("¿Ya tienes cuenta? ")
                        }
                        withStyle(style = SpanStyle(color = Color(0xFF10B981), fontWeight = FontWeight.Bold)) {
                            append("Inicia Sesión")
                        }
                    },
                    fontFamily = BrandMediumFont,
                    fontSize = 15.sp
                )
            }
        }
    }
}
}

@Composable
fun VerificationSentScreen(
    email: String,
    onBackToLogin: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        // Icon
        Box(
            modifier = Modifier
                .size(72.dp)
                .clip(RoundedCornerShape(36.dp))
                .background(Emerald500.copy(alpha = 0.15f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = androidx.compose.material.icons.Icons.Filled.Email,
                contentDescription = "Mail Icon",
                tint = Emerald500,
                modifier = Modifier.size(36.dp)
            )
        }

        Spacer(modifier = Modifier.height(24.dp))

        // Title
        Text(
            text = "Revisa tu correo",
            style = MaterialTheme.typography.headlineMedium.copy(
                color = Color.White,
                fontWeight = FontWeight.Bold,
                fontFamily = BrandTitleFont
            ),
            textAlign = TextAlign.Center
        )

        Spacer(modifier = Modifier.height(12.dp))

        // Description
        Text(
            text = buildAnnotatedString {
                append("Hemos enviado un enlace de confirmación a ")
                withStyle(style = SpanStyle(fontWeight = FontWeight.Bold, color = Color.White)) {
                    append(email)
                }
                append(".\nPor favor, haz clic en el enlace para activar tu cuenta.")
            },
            style = MaterialTheme.typography.bodyLarge.copy(
                color = Slate50.copy(alpha = 0.7f),
                fontFamily = BrandNormalFont,
                lineHeight = 22.sp
            ),
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(horizontal = 12.dp)
        )

        Spacer(modifier = Modifier.height(32.dp))

        // Warning Box (Importante: Revisa tu carpeta de Spam)
        Card(
            colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.8f)),
            shape = RoundedCornerShape(20.dp),
            modifier = Modifier
                .fillMaxWidth()
                .border(
                    width = 1.dp,
                    color = Color(0xFFF59E0B).copy(alpha = 0.4f),
                    shape = RoundedCornerShape(20.dp)
                )
        ) {
            Row(
                modifier = Modifier.padding(20.dp),
                horizontalArrangement = Arrangement.spacedBy(16.dp),
                verticalAlignment = Alignment.Top
            ) {
                Icon(
                    imageVector = androidx.compose.material.icons.Icons.Filled.Warning,
                    contentDescription = "Warning Icon",
                    tint = Color(0xFFF59E0B),
                    modifier = Modifier.size(24.dp)
                )
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        text = "Importante: Revisa tu carpeta de Spam",
                        style = MaterialTheme.typography.bodyMedium.copy(
                            color = Color(0xFFFBBF24),
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandMediumFont
                        )
                    )
                    Text(
                        text = "Es muy probable que el correo de activación llegue a tu bandeja de Correo no deseado (Spam) o Promociones. Si no lo ves en tu bandeja principal, por favor búscalo ahí.",
                        style = MaterialTheme.typography.bodySmall.copy(
                            color = Slate50.copy(alpha = 0.7f),
                            fontFamily = BrandNormalFont,
                            lineHeight = 16.sp
                        )
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(48.dp))

        // Button
        Button(
            onClick = onBackToLogin,
            modifier = Modifier.fillMaxWidth().height(54.dp),
            shape = RoundedCornerShape(16.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = Color.White,
                contentColor = Color(0xFF1E293B)
            ),
            elevation = ButtonDefaults.buttonElevation(defaultElevation = 2.dp, pressedElevation = 4.dp)
        ) {
            Text(
                text = "Volver al inicio de sesión",
                fontFamily = BrandMediumFont,
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold
            )
        }
    }
}
