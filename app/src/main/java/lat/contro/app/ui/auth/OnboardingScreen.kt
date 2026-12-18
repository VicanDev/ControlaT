package lat.contro.app.ui.auth

import androidx.compose.animation.*
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowForward
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.hilt.navigation.compose.hiltViewModel
import com.airbnb.lottie.compose.*
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.ui.theme.*

@OptIn(ExperimentalComposeUiApi::class, ExperimentalMaterial3Api::class)
@Composable
fun OnboardingScreen(
    onFinishOnboarding: () -> Unit,
    viewModel: OnboardingViewModel = hiltViewModel()
) {
    val currentStep by viewModel.currentStep.collectAsState()
    val selectedCurrency by viewModel.selectedCurrency.collectAsState()
    val userObjective by viewModel.userObjective.collectAsState()
    val firstExpenseAmount by viewModel.firstExpenseAmount.collectAsState()
    val firstExpenseDesc by viewModel.firstExpenseDesc.collectAsState()
    val hasExistingCurrency by viewModel.hasExistingCurrency.collectAsState()
    val uiState by viewModel.uiState.collectAsState()

    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current
    var showCurrencyDialog by remember { mutableStateOf(false) }

    val activeCurrency = remember(selectedCurrency) { AppCurrencies.findByCode(selectedCurrency) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                brush = Brush.verticalGradient(
                    colors = listOf(Slate950, Slate900)
                )
            )
    ) {
        // Top Step Progress Indicator (Steps 1 to 4)
        if (currentStep > 0) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(top = 16.dp, start = 24.dp, end = 24.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    for (i in 1..4) {
                        val active = currentStep >= i
                        val progressColor = if (active) Emerald500 else Color.White.copy(alpha = 0.1f)
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(5.dp)
                                .clip(CircleShape)
                                .background(progressColor)
                        )
                    }
                }
            }
        }

        // Main Card Container
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp),
            contentAlignment = Alignment.Center
        ) {
            Card(
                colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.95f)),
                elevation = CardDefaults.cardElevation(defaultElevation = 14.dp),
                shape = RoundedCornerShape(28.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .wrapContentHeight()
                    .border(1.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(28.dp))
            ) {
                AnimatedContent(
                    targetState = currentStep,
                    transitionSpec = {
                        if (targetState > initialState) {
                            (slideInHorizontally { width -> width } + fadeIn()).togetherWith(
                                slideOutHorizontally { width -> -width } + fadeOut())
                        } else {
                            (slideInHorizontally { width -> -width } + fadeIn()).togetherWith(
                                slideOutHorizontally { width -> width } + fadeOut())
                        }
                    },
                    label = "OnboardingStepTransition"
                ) { step ->
                    when (step) {
                        // ── PASO 0: BIENVENIDA Y 30 DÍAS ACTIVOS ─────────────
                        0 -> {
                            Column(
                                modifier = Modifier
                                    .padding(24.dp)
                                    .fillMaxWidth(),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(68.dp)
                                        .clip(CircleShape)
                                        .background(Emerald900.copy(alpha = 0.4f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text("🎉", fontSize = 34.sp)
                                }

                                Spacer(modifier = Modifier.height(16.dp))

                                Text(
                                    text = "¡Te damos la bienvenida!",
                                    fontSize = 22.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White
                                )

                                Spacer(modifier = Modifier.height(6.dp))

                                Text(
                                    text = "Hemos activado tus 14 días de prueba Pro gratuita.",
                                    fontSize = 13.sp,
                                    color = Slate50.copy(alpha = 0.7f),
                                    textAlign = TextAlign.Center
                                )

                                Spacer(modifier = Modifier.height(16.dp))

                                // Premium Badge Card
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(16.dp))
                                        .background(Emerald900.copy(alpha = 0.2f))
                                        .border(1.dp, Emerald700.copy(alpha = 0.3f), RoundedCornerShape(16.dp))
                                        .padding(14.dp)
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Text("🎁", fontSize = 24.sp)
                                        Spacer(modifier = Modifier.width(12.dp))
                                        Column {
                                            Text(
                                                text = "Prueba Premium Activa",
                                                fontWeight = FontWeight.Bold,
                                                fontSize = 14.sp,
                                                color = Emerald200
                                            )
                                            Text(
                                                text = "Acceso libre a IA, metas y presupuestos.",
                                                fontSize = 12.sp,
                                                color = Slate50.copy(alpha = 0.8f)
                                            )
                                        }
                                    }
                                }

                                Spacer(modifier = Modifier.height(16.dp))

                                // Feature items
                                Column(
                                    verticalArrangement = Arrangement.spacedBy(10.dp),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    WelcomeFeatureRow("📊", "Control Total de Gastos", "Registra tus egresos diarios en segundos.")
                                    WelcomeFeatureRow("👥", "Cuentas en Pareja", "Sincroniza y comparte gastos con 1 invitado.")
                                    WelcomeFeatureRow("🤖", "Asistente IA Financiera", "Consejos de ahorro y análisis automático.")
                                }

                                Spacer(modifier = Modifier.height(24.dp))

                                Button(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                        viewModel.nextStep()
                                    },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(52.dp),
                                    shape = RoundedCornerShape(14.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = Emerald500)
                                ) {
                                    Text(
                                        "Comenzar Configuración 🚀",
                                        color = Color.White,
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                        }

                        // ── PASO 1: OBJETIVO PERSONALIZADO ──────────────────
                        1 -> {
                            val objectives = listOf(
                                "Controlar mis gastos diarios" to "🎯",
                                "Organizar y pagar deudas" to "📉",
                                "Ahorrar para una meta" to "💰"
                            )

                            Column(
                                modifier = Modifier
                                    .padding(24.dp)
                                    .fillMaxWidth(),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(64.dp)
                                        .clip(CircleShape)
                                        .background(Emerald900.copy(alpha = 0.4f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text("🎯", fontSize = 32.sp)
                                }

                                Spacer(modifier = Modifier.height(16.dp))

                                Text(
                                    text = "¿Para qué usarás ControlaT?",
                                    fontSize = 21.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White,
                                    textAlign = TextAlign.Center
                                )

                                Spacer(modifier = Modifier.height(6.dp))

                                Text(
                                    text = "Esto nos ayuda a personalizar tu panel y alertas.",
                                    fontSize = 13.sp,
                                    color = Slate50.copy(alpha = 0.7f),
                                    textAlign = TextAlign.Center
                                )

                                Spacer(modifier = Modifier.height(20.dp))

                                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                    objectives.forEach { (title, icon) ->
                                        val isSelected = userObjective == title
                                        Box(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clip(RoundedCornerShape(16.dp))
                                                .background(if (isSelected) Emerald900.copy(alpha = 0.3f) else Slate900.copy(alpha = 0.5f))
                                                .border(
                                                    2.dp,
                                                    if (isSelected) Emerald500 else Color.White.copy(alpha = 0.05f),
                                                    RoundedCornerShape(16.dp)
                                                )
                                                .clickable {
                                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                                    viewModel.selectObjective(title)
                                                }
                                                .padding(16.dp)
                                        ) {
                                            Row(verticalAlignment = Alignment.CenterVertically) {
                                                Text(icon, fontSize = 22.sp)
                                                Spacer(modifier = Modifier.width(14.dp))
                                                Text(
                                                    text = title,
                                                    color = Color.White,
                                                    fontSize = 15.sp,
                                                    fontWeight = FontWeight.Medium
                                                )
                                                Spacer(modifier = Modifier.weight(1f))
                                                if (isSelected) {
                                                    Icon(
                                                        imageVector = Icons.Default.Check,
                                                        contentDescription = null,
                                                        tint = Emerald500,
                                                        modifier = Modifier.size(22.dp)
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }

                                Spacer(modifier = Modifier.height(28.dp))

                                Button(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                        viewModel.nextStep()
                                    },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(52.dp),
                                    shape = RoundedCornerShape(14.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                                    enabled = userObjective.isNotEmpty()
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.Center
                                    ) {
                                        Text("Continuar", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Icon(Icons.Default.ArrowForward, contentDescription = null, tint = Color.White)
                                    }
                                }

                                Spacer(modifier = Modifier.height(10.dp))

                                TextButton(
                                    onClick = { viewModel.prevStep() },
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text("Atrás", color = Slate50.copy(alpha = 0.5f), fontSize = 13.sp)
                                }
                            }
                        }

                        // ── PASO 2: PRIMER GASTO + MONEDA INTELIGENTE ────────
                        2 -> {
                            val quickCategories = listOf("☕ Café", "🍔 Almuerzo", "🚕 Transporte", "🛒 Compras")

                            Column(
                                modifier = Modifier
                                    .padding(24.dp)
                                    .fillMaxWidth(),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                // Currency Pill (Bloqueado si ya tiene moneda base)
                                Surface(
                                    onClick = {
                                        if (!hasExistingCurrency) {
                                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                            showCurrencyDialog = true
                                        }
                                    },
                                    enabled = !hasExistingCurrency,
                                    shape = RoundedCornerShape(20.dp),
                                    color = Slate950.copy(alpha = 0.7f),
                                    border = androidx.compose.foundation.BorderStroke(
                                        1.5.dp,
                                        if (hasExistingCurrency) Slate700 else Emerald500.copy(alpha = 0.6f)
                                    ),
                                    modifier = Modifier.wrapContentSize()
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 7.dp)
                                    ) {
                                        Text(
                                            text = "Moneda:",
                                            color = Slate50.copy(alpha = 0.7f),
                                            fontSize = 12.sp
                                        )
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(activeCurrency.flag, fontSize = 16.sp)
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(
                                            text = "${activeCurrency.code} (${activeCurrency.symbol})",
                                            color = Color.White,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                        Spacer(modifier = Modifier.width(8.dp))
                                        if (hasExistingCurrency) {
                                            Text(
                                                text = "🔒 Fijada",
                                                color = Slate400,
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                        } else {
                                            Text(
                                                text = "✏️ Cambiar",
                                                color = Emerald200,
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                    }
                                }

                                if (hasExistingCurrency) {
                                    Spacer(modifier = Modifier.height(6.dp))
                                    Text(
                                        text = "🔒 Moneda base fijada (${activeCurrency.code}). Puedes gestionar tus divisas en Ajustes.",
                                        color = Slate400,
                                        fontSize = 11.sp,
                                        textAlign = TextAlign.Center
                                    )
                                }

                                Spacer(modifier = Modifier.height(12.dp))

                                Text(
                                    text = "Tu primer registro en 5s ⚡",
                                    fontSize = 21.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White,
                                    textAlign = TextAlign.Center
                                )

                                Spacer(modifier = Modifier.height(4.dp))

                                Text(
                                    text = "Ingresa un gasto de hoy para ver tu análisis.",
                                    fontSize = 13.sp,
                                    color = Slate50.copy(alpha = 0.7f),
                                    textAlign = TextAlign.Center
                                )

                                Spacer(modifier = Modifier.height(20.dp))

                                // Large Amount Input
                                OutlinedTextField(
                                    value = firstExpenseAmount,
                                    onValueChange = { viewModel.setFirstExpenseAmount(it) },
                                    label = { Text("Monto gastado (${activeCurrency.symbol})", color = Slate50.copy(alpha = 0.5f)) },
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                    singleLine = true,
                                    colors = OutlinedTextFieldDefaults.colors(
                                        focusedBorderColor = Emerald500,
                                        unfocusedBorderColor = Color.White.copy(alpha = 0.12f),
                                        focusedTextColor = Color.White,
                                        unfocusedTextColor = Color.White
                                    ),
                                    modifier = Modifier.fillMaxWidth()
                                )

                                Spacer(modifier = Modifier.height(12.dp))

                                // Quick Category Chips
                                LazyRow(
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    items(quickCategories) { cat ->
                                        val isSelected = firstExpenseDesc == cat
                                        Box(
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(20.dp))
                                                .background(if (isSelected) Emerald500 else Slate900)
                                                .border(1.dp, if (isSelected) Emerald500 else Color.White.copy(alpha = 0.1f), RoundedCornerShape(20.dp))
                                                .clickable {
                                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                                    viewModel.setFirstExpenseDesc(cat)
                                                }
                                                .padding(horizontal = 12.dp, vertical = 7.dp)
                                        ) {
                                            Text(
                                                text = cat,
                                                fontSize = 12.sp,
                                                color = if (isSelected) Color.Black else Color.White,
                                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal
                                            )
                                        }
                                    }
                                }

                                Spacer(modifier = Modifier.height(24.dp))

                                Button(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                        viewModel.nextStep()
                                    },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(52.dp),
                                    shape = RoundedCornerShape(14.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                                    enabled = uiState !is OnboardingUiState.Loading
                                ) {
                                    if (uiState is OnboardingUiState.Loading) {
                                        CircularProgressIndicator(color = Color.White, modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                                    } else {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text("Registrar y Analizar", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                                            Spacer(modifier = Modifier.width(8.dp))
                                            Icon(Icons.Default.ArrowForward, contentDescription = null, tint = Color.White)
                                        }
                                    }
                                }

                                Spacer(modifier = Modifier.height(10.dp))

                                TextButton(
                                    onClick = { viewModel.nextStep() },
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text("Omitir por ahora", color = Slate50.copy(alpha = 0.5f), fontSize = 13.sp)
                                }
                            }
                        }

                        // ── PASO 3: ANÁLISIS INSTANTÁNEO ────────────────────
                        3 -> {
                            val insightText = when (userObjective) {
                                "Organizar y pagar deudas" -> "¡Gran primer paso! Hemos preparado tu panel de control para organizar tus egresos diarios y priorizar tus pagos sin estrés."
                                "Ahorrar para una meta" -> "¡Primer paso completado! Hemos activado tu radar de ahorro inteligente para ayudarte a alcanzar tu objetivo mes a mes."
                                else -> "¡Excelente inicio! Al registrar tus gastos al momento, evitas fugas invisibles de dinero y aseguras tu presupuesto diario."
                            }

                            Column(
                                modifier = Modifier
                                    .padding(24.dp)
                                    .fillMaxWidth(),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(68.dp)
                                        .clip(CircleShape)
                                        .background(Emerald500.copy(alpha = 0.2f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text("📊", fontSize = 34.sp)
                                }

                                Spacer(modifier = Modifier.height(16.dp))

                                Text(
                                    text = "¡Tu primer análisis está listo!",
                                    fontSize = 20.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White,
                                    textAlign = TextAlign.Center
                                )

                                Spacer(modifier = Modifier.height(14.dp))

                                // Dynamic Insight Card
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(18.dp))
                                        .background(Slate950.copy(alpha = 0.6f))
                                        .border(1.dp, Emerald500.copy(alpha = 0.3f), RoundedCornerShape(18.dp))
                                        .padding(16.dp)
                                ) {
                                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text("💡", fontSize = 18.sp)
                                            Spacer(modifier = Modifier.width(8.dp))
                                            Text("Diagnóstico Inteligente", color = Emerald200, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                        }
                                        Text(
                                            text = insightText,
                                            color = Slate50.copy(alpha = 0.85f),
                                            fontSize = 13.sp,
                                            lineHeight = 19.sp
                                        )
                                    }
                                }

                                Spacer(modifier = Modifier.height(14.dp))

                                // Metric Badges Row
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    MetricChip("✨ Estado", "Al Día", Modifier.weight(1f))
                                    MetricChip("🎁 Plan", "30 Días Pro", Modifier.weight(1f))
                                    MetricChip("💰 Moneda", activeCurrency.code, Modifier.weight(1f))
                                }

                                Spacer(modifier = Modifier.height(24.dp))

                                Button(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                        viewModel.nextStep()
                                    },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(52.dp),
                                    shape = RoundedCornerShape(14.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = Emerald500)
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.Center
                                    ) {
                                        Text("Continuar", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Icon(Icons.Default.ArrowForward, contentDescription = null, tint = Color.White)
                                    }
                                }
                            }
                        }

                        // ── PASO 4: BENEFICIO DE PAREJA / EQUIPO (OPCIONAL) ─
                        4 -> {
                            Column(
                                modifier = Modifier
                                    .padding(24.dp)
                                    .fillMaxWidth(),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(68.dp)
                                        .clip(CircleShape)
                                        .background(Emerald500),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text("👫", fontSize = 34.sp)
                                }

                                Spacer(modifier = Modifier.height(14.dp))

                                Surface(
                                    shape = RoundedCornerShape(20.dp),
                                    color = Emerald500.copy(alpha = 0.12f),
                                    border = BorderStroke(1.dp, Emerald500.copy(alpha = 0.3f))
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text("💎", fontSize = 12.sp)
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(
                                            "Disponible en ControlaTodo",
                                            color = Emerald400,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                    }
                                }

                                Spacer(modifier = Modifier.height(14.dp))

                                Text(
                                    text = "Finanzas en Pareja o Equipo",
                                    fontSize = 20.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White,
                                    textAlign = TextAlign.Center
                                )

                                Spacer(modifier = Modifier.height(8.dp))

                                Text(
                                    text = "Con ControlaT puedes gestionar tus finanzas personales y, cuando lo necesites, activar el beneficio 2x1 para compartir presupuestos y gastos familiares en tiempo real con una sola suscripción.",
                                    fontSize = 13.sp,
                                    color = Slate50.copy(alpha = 0.75f),
                                    textAlign = TextAlign.Center,
                                    lineHeight = 18.sp
                                )

                                Spacer(modifier = Modifier.height(16.dp))

                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(16.dp))
                                        .background(Emerald900.copy(alpha = 0.2f))
                                        .border(1.dp, Emerald700.copy(alpha = 0.3f), RoundedCornerShape(16.dp))
                                        .padding(14.dp)
                                ) {
                                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                        Text("✨ Solo paga uno (Beneficio 2x1)", color = Emerald200, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                        Text("🔄 Gastos familiares sincronizados al instante", color = Slate50.copy(alpha = 0.8f), fontSize = 12.sp)
                                        Text("🔒 Cuentas personales 100% privadas y protegidas", color = Slate50.copy(alpha = 0.8f), fontSize = 12.sp)
                                    }
                                }

                                Spacer(modifier = Modifier.height(24.dp))

                                Button(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                        viewModel.finishOnboarding(onFinishOnboarding)
                                    },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(50.dp),
                                    shape = RoundedCornerShape(14.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = Emerald500)
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.Center
                                    ) {
                                        Text(
                                            "Ir a mi panel principal",
                                            color = Slate950,
                                            fontSize = 15.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Icon(
                                            Icons.Default.ArrowForward,
                                            contentDescription = null,
                                            tint = Slate950,
                                            modifier = Modifier.size(16.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Currency Picker Modal
        if (showCurrencyDialog) {
            Dialog(onDismissRequest = { showCurrencyDialog = false }) {
                Card(
                    colors = CardDefaults.cardColors(containerColor = Slate900),
                    shape = RoundedCornerShape(24.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 500.dp)
                        .border(1.dp, Color.White.copy(alpha = 0.1f), RoundedCornerShape(24.dp))
                        .padding(16.dp)
                ) {
                    Column {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("Selecciona tu Moneda", fontWeight = FontWeight.Bold, color = Color.White, fontSize = 16.sp)
                            IconButton(onClick = { showCurrencyDialog = false }) {
                                Icon(Icons.Default.Close, contentDescription = "Cerrar", tint = Color.White)
                            }
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        LazyColumn(modifier = Modifier.weight(1f)) {
                            items(AppCurrencies.ALL) { curr ->
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(12.dp))
                                        .clickable {
                                            viewModel.selectCurrency(curr.code)
                                            showCurrencyDialog = false
                                        }
                                        .padding(vertical = 10.dp, horizontal = 12.dp)
                                ) {
                                    Text(curr.flag, fontSize = 22.sp)
                                    Spacer(modifier = Modifier.width(12.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(curr.name, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Medium)
                                        Text("${curr.code} (${curr.symbol})", color = Slate50.copy(alpha = 0.5f), fontSize = 12.sp)
                                    }
                                    if (curr.code == selectedCurrency) {
                                        Icon(Icons.Default.Check, contentDescription = null, tint = Emerald500)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun WelcomeFeatureRow(icon: String, title: String, description: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(icon, fontSize = 20.sp)
        Spacer(modifier = Modifier.width(12.dp))
        Column {
            Text(title, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            Text(description, color = Slate50.copy(alpha = 0.6f), fontSize = 11.sp)
        }
    }
}

@Composable
fun MetricChip(title: String, value: String, modifier: Modifier = Modifier) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(Slate950.copy(alpha = 0.4f))
            .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(12.dp))
            .padding(vertical = 8.dp, horizontal = 6.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(title, color = Slate50.copy(alpha = 0.5f), fontSize = 10.sp)
            Text(value, color = Emerald200, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
    }
}
