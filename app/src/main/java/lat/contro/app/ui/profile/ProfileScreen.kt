package lat.contro.app.ui.profile

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.*
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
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
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Paint
import androidx.compose.ui.graphics.PaintingStyle
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.layout.ContentScale
import androidx.hilt.navigation.compose.hiltViewModel
import coil.compose.AsyncImage
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.launch
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.getEffectivePlanTier
import lat.contro.app.domain.model.getPlanBadgeText
import lat.contro.app.domain.model.isPremiumActive
import lat.contro.app.ui.auth.AuroraBackground
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.auth.BrandTitleFont
import lat.contro.app.ui.theme.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProfileScreen(
    onLogout: () -> Unit,
    onNavigateToAccountSettings: () -> Unit,
    onNavigateToDebts: () -> Unit,
    onNavigateToBudgets: () -> Unit,
    onNavigateToSubscriptions: () -> Unit,
    onNavigateToGoals: () -> Unit,
    onNavigateToCalendar: () -> Unit,
    onNavigateToShopping: () -> Unit,
    onNavigateToAchievements: () -> Unit,
    onNavigateToEvents: () -> Unit,
    onNavigateToReminders: () -> Unit,
    onNavigateToTaxCenter: () -> Unit,
    onNavigateToReferrals: () -> Unit,
    onNavigateToJointAccounts: () -> Unit,
    onNavigateToWhatsAppLink: () -> Unit = {},
    onNavigateToChatAssistant: () -> Unit,
    onNavigateToHelpCenter: () -> Unit,
    onNavigateToAdminDashboard: () -> Unit,
    onNavigateToAbout: () -> Unit,
    viewModel: ProfileViewModel = hiltViewModel()
) {
    val scope = rememberCoroutineScope()
    val context = androidx.compose.ui.platform.LocalContext.current
    val userProfile by viewModel.userProfile.collectAsState()
    val isExpertMode by viewModel.isExpertMode.collectAsState()
    val isFreeTier by viewModel.isFreeTier.collectAsState()
    val partnerInfo by viewModel.partnerInfo.collectAsState()
    val userEmail = userProfile?.email ?: SupabaseClient.client.auth.currentSessionOrNull()?.user?.email ?: "usuario@controlat.com"
    var showSheetSyncDialog by remember { mutableStateOf(false) }
    val googleSheetsStatus by viewModel.googleSheetsStatus.collectAsState()

    LaunchedEffect(Unit) {
        viewModel.loadProfile()
        viewModel.loadGoogleSheetsStatus()
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Menú", fontWeight = FontWeight.Bold, fontFamily = BrandTitleFont) },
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
                    .padding(horizontal = 20.dp, vertical = 16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                // ── 1. CABECERA RESUMEN DEL USUARIO ──
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(24.dp),
                    colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.6f)),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.08f))
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onNavigateToAccountSettings() }
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(54.dp)
                                    .clip(CircleShape)
                                    .background(Emerald500.copy(alpha = 0.15f))
                                    .border(1.dp, Emerald500.copy(alpha = 0.3f), CircleShape),
                                contentAlignment = Alignment.Center
                            ) {
                                if (!userProfile?.avatarUrl.isNullOrBlank()) {
                                    AsyncImage(
                                        model = userProfile!!.avatarUrl,
                                        contentDescription = "Foto de perfil",
                                        modifier = Modifier.fillMaxSize(),
                                        contentScale = ContentScale.Crop
                                    )
                                } else {
                                    Icon(
                                        imageVector = Icons.Default.Person,
                                        contentDescription = null,
                                        tint = Emerald500,
                                        modifier = Modifier.size(28.dp)
                                    )
                                }
                            }

                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(5.dp)
                            ) {
                                Text(
                                    text = userProfile?.fullName?.ifBlank { "Mi Cuenta ControlaT" } ?: "Mi Cuenta ControlaT",
                                    fontFamily = BrandTitleFont,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 18.sp,
                                    color = Color.White,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )

                                val planType = userProfile?.planType ?: "Free"
                                val isInherited = userProfile?.isPremium != true && partnerInfo?.isPremium == true
                                val planText = remember(planType, isInherited, userProfile, partnerInfo) {
                                    userProfile?.getPlanBadgeText(isInherited) ?: "Básico ⚪"
                                }
                                val planColor = if (isFreeTier) Color.White.copy(alpha = 0.8f) else Color(0xFFD4AF37)
                                val planBgColor = if (isFreeTier) Color.White.copy(alpha = 0.1f) else Color(0xFFD4AF37).copy(alpha = 0.15f)

                                Box(
                                    modifier = Modifier
                                        .animatedBorder(isAnimated = isFreeTier, shapeRadius = 8.dp)
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(planBgColor)
                                        .padding(horizontal = 8.dp, vertical = 3.dp)
                                ) {
                                    Text(
                                        text = planText,
                                        fontSize = 11.sp,
                                        color = planColor,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }

                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
                                contentDescription = "Ver detalles de cuenta",
                                tint = Color.White.copy(alpha = 0.4f),
                                modifier = Modifier.size(22.dp)
                            )
                        }

                        if (!isFreeTier) {
                            // Selector Rápido de Modo (Práctico / Experto)
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(44.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color(0xFF0F172A))
                                    .padding(3.dp),
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .fillMaxHeight()
                                        .clip(RoundedCornerShape(9.dp))
                                        .background(if (!isExpertMode) Emerald500 else Color.Transparent)
                                        .clickable { viewModel.toggleExpertMode(false) },
                                    contentAlignment = Alignment.Center
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Text("🟢", fontSize = 12.sp)
                                        Text(
                                            "Práctico",
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 12.sp,
                                            color = if (!isExpertMode) Color.Black else Color.White.copy(alpha = 0.7f)
                                        )
                                    }
                                }

                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .fillMaxHeight()
                                        .clip(RoundedCornerShape(9.dp))
                                        .background(if (isExpertMode) Color(0xFF8B5CF6) else Color.Transparent)
                                        .clickable { viewModel.toggleExpertMode(true) },
                                    contentAlignment = Alignment.Center
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Text("⚡", fontSize = 12.sp)
                                        Text(
                                            "Experto Pro",
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 12.sp,
                                            color = if (isExpertMode) Color.White else Color.White.copy(alpha = 0.7f)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // ── 2. SECCIÓN: HERRAMIENTAS FINANCIERAS (GRID 2 COLUMNAS) ──
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (!isFreeTier && isExpertMode) "Herramientas Financieras (Experto ⚡)" else "Herramientas Financieras",
                            fontFamily = BrandMediumFont,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.7f)
                        )
                        if (!isFreeTier && !isExpertMode) {
                            Text(
                                text = "Modo Diario",
                                fontSize = 11.sp,
                                color = Emerald500
                            )
                        }
                    }

                    // Fila 1: Presupuestos & Deudas
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        ToolGridCard(
                            title = "Presupuestos",
                            subtitle = "Límites inteligentes de gasto",
                            icon = Icons.Default.Wallet,
                            accentColor = Emerald500,
                            onClick = onNavigateToBudgets,
                            modifier = Modifier.weight(1f)
                        )
                        ToolGridCard(
                            title = "Deudas y Cobros",
                            subtitle = "Cuentas por pagar y cobrar",
                            icon = Icons.Default.Payments,
                            accentColor = Color(0xFFF97316),
                            onClick = onNavigateToDebts,
                            modifier = Modifier.weight(1f)
                        )
                    }

                    // Fila 2: Metas de Ahorro & Calendario
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        ToolGridCard(
                            title = "Metas de Ahorro",
                            subtitle = "Objetivos y alcancías",
                            icon = Icons.Default.TrendingUp,
                            accentColor = Color(0xFF38BDF8),
                            onClick = onNavigateToGoals,
                            modifier = Modifier.weight(1f)
                        )
                        ToolGridCard(
                            title = "Calendario",
                            subtitle = "Agenda de vencimientos",
                            icon = Icons.Default.DateRange,
                            accentColor = Color(0xFFEAB308),
                            onClick = onNavigateToCalendar,
                            modifier = Modifier.weight(1f)
                        )
                    }

                    // Filas Avanzadas (Solo en MODO EXPERTO y para usuarios con Plan Pro / Activo)
                    if (isExpertMode && !isFreeTier) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            ToolGridCard(
                                title = "Suscripciones",
                                subtitle = "Egresos periódicos y fijos",
                                icon = Icons.Default.CalendarMonth,
                                accentColor = Color(0xFFA855F7),
                                onClick = onNavigateToSubscriptions,
                                modifier = Modifier.weight(1f)
                            )
                            ToolGridCard(
                                title = "Comprobantes e Impuestos",
                                subtitle = "Facturas, boletas y reportes",
                                icon = Icons.Default.Receipt,
                                accentColor = Color(0xFF6366F1),
                                onClick = onNavigateToTaxCenter,
                                modifier = Modifier.weight(1f)
                            )
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            ToolGridCard(
                                title = "Lista de Compras",
                                subtitle = "Presupuesto para compras",
                                icon = Icons.Default.ShoppingCart,
                                accentColor = Color(0xFF14B8A6),
                                onClick = onNavigateToShopping,
                                modifier = Modifier.weight(1f)
                            )
                            ToolGridCard(
                                title = "Eventos y Viajes",
                                subtitle = "Gastos de proyectos",
                                icon = Icons.Default.Event,
                                accentColor = Color(0xFFEC4899),
                                onClick = onNavigateToEvents,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }

                // ── 3. SECCIÓN 1: CUENTA Y PREFERENCIAS ──
                val isControlaTodo = userProfile?.getEffectivePlanTier() == "controlatodo"
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = "Cuenta y Preferencias",
                        fontFamily = BrandMediumFont,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.7f),
                        modifier = Modifier.padding(start = 4.dp)
                    )

                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(22.dp),
                        colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.5f)),
                        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.06f))
                    ) {
                        Column {
                            // 👤 Mi Cuenta y Seguridad (Abre subpantalla dedicada)
                            ProfileMenuItem(
                                icon = Icons.Default.ManageAccounts,
                                title = "Mi Cuenta y Seguridad",
                                subtitle = "Datos personales, clave, biometría y cuentas compartidas",
                                iconColor = Emerald500,
                                onClick = onNavigateToAccountSettings
                            )
                            ProfileDivider()

                            // 💬 WhatsApp (Integración) - Solo para ControlaTodo
                            if (isControlaTodo) {
                                ProfileMenuItem(
                                    icon = Icons.Default.Chat,
                                    title = "Asistente de WhatsApp",
                                    subtitle = "Registra gastos rápidamente vía WhatsApp",
                                    iconColor = Color(0xFF25D366),
                                    onClick = onNavigateToWhatsAppLink
                                )
                                ProfileDivider()
                            }

                            // 📊 Google Sheets en Tiempo Real (Plan Pro & ControlaTodo)
                            ProfileMenuItem(
                                icon = Icons.Filled.TableChart,
                                title = "Google Sheets en Tiempo Real",
                                subtitle = "Sincroniza tus finanzas automáticamente",
                                iconColor = Emerald500,
                                onClick = {
                                    viewModel.loadGoogleSheetsStatus()
                                    showSheetSyncDialog = true
                                }
                            )
                            ProfileDivider()

                            // 🔔 Recordatorios y Alertas
                            ProfileMenuItem(
                                icon = Icons.Default.Notifications,
                                title = "Recordatorios y Alertas",
                                subtitle = "Alarmas locales y notificaciones diarias",
                                iconColor = Color(0xFFF97316),
                                onClick = onNavigateToReminders
                            )
                            ProfileDivider()

                            // 🏆 Logros y Niveles
                            ProfileMenuItem(
                                icon = Icons.Default.Star,
                                title = "Logros y Niveles",
                                subtitle = "XP, recompensas y medallas financieras",
                                iconColor = Color(0xFFD4AF37),
                                onClick = onNavigateToAchievements
                            )

                            // 🛡️ Panel de Administración (Solo Admins)
                            if (userProfile?.isAdmin == true) {
                                ProfileDivider()
                                ProfileMenuItem(
                                    icon = Icons.Default.AdminPanelSettings,
                                    title = "Panel de Administración",
                                    subtitle = "Métricas globales y gestión de usuarios",
                                    iconColor = Emerald500,
                                    onClick = onNavigateToAdminDashboard
                                )
                            }
                        }
                    }
                }

                // ── 4. SECCIÓN 2: SOPORTE Y ACCESOS RÁPIDOS ──
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = "Soporte y Accesos",
                        fontFamily = BrandMediumFont,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.7f),
                        modifier = Modifier.padding(start = 4.dp)
                    )

                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(22.dp),
                        colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.5f)),
                        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.06f))
                    ) {
                        Column {
                            // ❓ Centro de Ayuda
                            ProfileMenuItem(
                                icon = Icons.Default.HelpOutline,
                                title = "Centro de Ayuda y FAQ",
                                subtitle = "Tutoriales, guías y resolución de dudas",
                                iconColor = Color.White.copy(alpha = 0.8f),
                                onClick = onNavigateToHelpCenter
                            )
                            ProfileDivider()

                            // 💻 Acceso Web
                            ProfileMenuItem(
                                icon = Icons.Default.Laptop,
                                title = "Acceso Web / Computadora",
                                subtitle = "Usa ControlaT en tu navegador en controla-t.vercel.app",
                                iconColor = Color.White.copy(alpha = 0.8f),
                                onClick = {
                                    try {
                                        val intent = Intent(
                                            Intent.ACTION_VIEW,
                                            Uri.parse("https://controla-t.vercel.app")
                                        )
                                        context.startActivity(intent)
                                    } catch (e: Exception) {
                                        e.printStackTrace()
                                    }
                                }
                            )
                            ProfileDivider()

                            // ⭐ Calificar en Google Play
                            ProfileMenuItem(
                                icon = Icons.Default.Star,
                                title = "Calificar en Google Play",
                                subtitle = "¿Te gusta ControlaT? Déjanos tu reseña de 5 estrellas",
                                iconColor = Color(0xFFFBBF24),
                                onClick = {
                                    lat.contro.app.util.InAppReviewManager.openPlayStoreDirectly(context)
                                }
                            )
                            ProfileDivider()

                            // ℹ️ Acerca de ControlaT
                            ProfileMenuItem(
                                icon = Icons.Default.Info,
                                title = "Acerca de ControlaT",
                                subtitle = "Versión 1.5.0 • Licencias y autoría",
                                iconColor = Color.White.copy(alpha = 0.6f),
                                onClick = onNavigateToAbout
                            )
                            ProfileDivider()

                            // 🚪 Cerrar Sesión
                            ProfileMenuItem(
                                icon = Icons.Default.Logout,
                                title = "Cerrar Sesión",
                                subtitle = "Salir de tu cuenta de forma segura",
                                iconColor = MaterialTheme.colorScheme.error,
                                onClick = {
                                    scope.launch {
                                        try {
                                            SupabaseClient.client.auth.signOut()
                                        } catch (e: Exception) {
                                            e.printStackTrace()
                                        }
                                        onLogout()
                                    }
                                }
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(100.dp))
            }
        }

        if (showSheetSyncDialog) {
            GoogleSheetsSyncModalDialog(
                status = googleSheetsStatus,
                onDismiss = { showSheetSyncDialog = false },
                onSyncNow = { onResult ->
                    viewModel.syncGoogleSheetsNow(onResult)
                },
                onDisconnect = { onResult ->
                    viewModel.disconnectGoogleSheets(onResult)
                }
            )
        }
    }
}

// ── COMPOSABLES DE SOPORTE PARA EL HUB ──

@Composable
fun ToolGridCard(
    title: String,
    subtitle: String,
    icon: ImageVector,
    accentColor: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    badge: String? = null
) {
    Card(
        modifier = modifier
            .clip(RoundedCornerShape(18.dp))
            .clickable(onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.55f)),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.07f))
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(accentColor.copy(alpha = 0.15f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = accentColor,
                        modifier = Modifier.size(20.dp)
                    )
                }

                if (badge != null) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .background(accentColor.copy(alpha = 0.2f))
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    ) {
                        Text(
                            text = badge,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold,
                            color = accentColor
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(2.dp))

            Text(
                text = title,
                fontFamily = BrandMediumFont,
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold,
                color = Color.White,
                maxLines = 1
            )

            Text(
                text = subtitle,
                fontFamily = BrandNormalFont,
                fontSize = 11.sp,
                color = Color.White.copy(alpha = 0.55f),
                lineHeight = 14.sp,
                maxLines = 2
            )
        }
    }
}

@Composable
fun ProfileSectionCard(
    title: String,
    content: @Composable ColumnScope.() -> Unit
) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = title,
            fontFamily = BrandMediumFont,
            fontSize = 13.sp,
            color = Color.White.copy(alpha = 0.6f),
            modifier = Modifier.padding(start = 8.dp, bottom = 6.dp)
        )
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp))
                .background(Slate900.copy(alpha = 0.5f))
                .border(BorderStroke(1.dp, Color.White.copy(alpha = 0.06f)), RoundedCornerShape(20.dp))
                .padding(vertical = 4.dp),
            content = content
        )
    }
}

@Composable
fun ProfileDivider() {
    HorizontalDivider(
        color = Color.White.copy(alpha = 0.05f),
        modifier = Modifier.padding(horizontal = 16.dp)
    )
}

@Composable
fun ProfileMenuItem(
    icon: ImageVector,
    title: String,
    subtitle: String,
    iconColor: Color,
    modifier: Modifier = Modifier,
    avatarUrl: String? = null,
    trailingIcon: ImageVector? = Icons.AutoMirrored.Filled.KeyboardArrowRight,
    onClick: () -> Unit
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(38.dp)
                .clip(CircleShape)
                .background(iconColor.copy(alpha = 0.12f)),
            contentAlignment = Alignment.Center
        ) {
            if (!avatarUrl.isNullOrBlank()) {
                AsyncImage(
                    model = avatarUrl,
                    contentDescription = null,
                    modifier = Modifier.fillMaxSize(),
                    contentScale = ContentScale.Crop
                )
            } else {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = iconColor,
                    modifier = Modifier.size(20.dp)
                )
            }
        }

        Spacer(modifier = Modifier.width(14.dp))

        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                fontFamily = BrandMediumFont,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
                color = Color.White
            )
            Text(
                text = subtitle,
                fontFamily = BrandNormalFont,
                fontSize = 11.sp,
                color = Color.White.copy(alpha = 0.55f)
            )
        }

        if (trailingIcon != null) {
            Icon(
                imageVector = trailingIcon,
                contentDescription = null,
                tint = Color.White.copy(alpha = 0.25f),
                modifier = Modifier.size(18.dp)
            )
        }
    }
}

fun Modifier.animatedBorder(
    isAnimated: Boolean,
    strokeWidth: Dp = 2.dp,
    shapeRadius: Dp = 12.dp
): Modifier = composed {
    if (!isAnimated) return@composed this

    val infiniteTransition = rememberInfiniteTransition(label = "borderTransition")
    val angle by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(2500, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "borderAngle"
    )

    this.drawWithContent {
        drawContent()
        val strokeWidthPx = strokeWidth.toPx()
        val width = size.width
        val height = size.height
        val radius = shapeRadius.toPx()

        drawIntoCanvas { canvas ->
            val paint = Paint().apply {
                style = PaintingStyle.Stroke
                this.strokeWidth = strokeWidthPx
                isAntiAlias = true
            }
            
            val frameworkPaint = paint.asFrameworkPaint()
            val shader = android.graphics.SweepGradient(
                width / 2f,
                height / 2f,
                intArrayOf(
                    android.graphics.Color.parseColor("#00FF87"),
                    android.graphics.Color.parseColor("#60EFFF"),
                    android.graphics.Color.parseColor("#FF0076"),
                    android.graphics.Color.parseColor("#00FF87")
                ),
                null
            )
            val matrix = android.graphics.Matrix()
            matrix.setRotate(angle, width / 2f, height / 2f)
            shader.setLocalMatrix(matrix)
            frameworkPaint.shader = shader

            canvas.drawRoundRect(
                left = strokeWidthPx / 2f,
                top = strokeWidthPx / 2f,
                right = width - strokeWidthPx / 2f,
                bottom = height - strokeWidthPx / 2f,
                radiusX = radius,
                radiusY = radius,
                paint = paint
            )
        }
    }
}

@Composable
fun GoogleSheetsSyncModalDialog(
    status: GoogleSheetsStatus,
    onDismiss: () -> Unit,
    onSyncNow: ((Boolean) -> Unit) -> Unit,
    onDisconnect: ((Boolean) -> Unit) -> Unit
) {
    val context = androidx.compose.ui.platform.LocalContext.current
    var isSyncing by remember { mutableStateOf(false) }
    var isDisconnecting by remember { mutableStateOf(false) }
    var showDisconnectConfirm by remember { mutableStateOf(false) }

    val modules = remember {
        listOf(
            "Dashboard Ejecutivo",
            "Movimientos",
            "Presupuestos",
            "Suscripciones",
            "Deudas y Cobros",
            "Metas de Ahorro",
            "Cuentas y Saldos"
        )
    }

    if (showDisconnectConfirm) {
        AlertDialog(
            onDismissRequest = { showDisconnectConfirm = false },
            containerColor = Color(0xFF0F172A),
            titleContentColor = Color.White,
            textContentColor = Color(0xFFCBD5E1),
            shape = RoundedCornerShape(20.dp),
            title = {
                Text(
                    text = "¿Desconectar Google Sheets?",
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp,
                    fontFamily = BrandTitleFont
                )
            },
            text = {
                Text(
                    text = "Tu hoja existente en Google Drive no se borrará, pero dejará de actualizarse en tiempo real.",
                    fontSize = 13.sp,
                    lineHeight = 18.sp
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showDisconnectConfirm = false
                        isDisconnecting = true
                        onDisconnect { success ->
                            isDisconnecting = false
                            if (success) {
                                android.widget.Toast.makeText(context, "Cuenta de Google Sheets desconectada", android.widget.Toast.LENGTH_SHORT).show()
                            } else {
                                android.widget.Toast.makeText(context, "Error al desconectar", android.widget.Toast.LENGTH_SHORT).show()
                            }
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFE11D48)),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Text("Desconectar", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showDisconnectConfirm = false }) {
                    Text("Cancelar", color = Color.White.copy(alpha = 0.7f))
                }
            }
        )
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Color(0xFF0F172A),
        titleContentColor = Color.White,
        textContentColor = Color(0xFFCBD5E1),
        shape = RoundedCornerShape(24.dp),
        icon = {
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(Emerald500.copy(alpha = 0.15f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Filled.TableChart,
                    contentDescription = null,
                    tint = Emerald500,
                    modifier = Modifier.size(26.dp)
                )
            }
        },
        title = {
            Text(
                text = "Google Sheets en Tiempo Real",
                fontWeight = FontWeight.Bold,
                fontSize = 17.sp,
                fontFamily = BrandTitleFont
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                if (status.isLoading) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 24.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator(
                            color = Emerald500,
                            modifier = Modifier.size(32.dp),
                            strokeWidth = 3.dp
                        )
                    }
                } else if (status.isConnected) {
                    // ── ESTADO: CONECTADO ──
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .clip(RoundedCornerShape(20.dp))
                            .background(Emerald500.copy(alpha = 0.15f))
                            .border(BorderStroke(1.dp, Emerald500.copy(alpha = 0.3f)), RoundedCornerShape(20.dp))
                            .padding(horizontal = 10.dp, vertical = 4.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.CheckCircle,
                            contentDescription = null,
                            tint = Emerald500,
                            modifier = Modifier.size(14.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "Conectado a Google Drive",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = Emerald500
                        )
                    }

                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = "Hoja Maestra Oficial de ControlaT",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                        Text(
                            text = "Vinculada a ${status.googleEmail ?: "tu cuenta de Google"}. Se actualiza sola cada vez que anotas un movimiento desde la app, la web o WhatsApp.",
                            fontSize = 11.sp,
                            color = Color(0xFF94A3B8),
                            lineHeight = 15.sp
                        )
                    }

                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = "MÓDULOS SINCRONIZADOS EN TIEMPO REAL:",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFF64748B),
                            letterSpacing = 0.5.sp
                        )
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            modules.chunked(2).forEach { rowModules ->
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    rowModules.forEach { mod ->
                                        Row(
                                            modifier = Modifier
                                                .weight(1f)
                                                .clip(RoundedCornerShape(8.dp))
                                                .background(Color(0xFF1E293B).copy(alpha = 0.7f))
                                                .border(BorderStroke(1.dp, Color(0xFF334155).copy(alpha = 0.5f)), RoundedCornerShape(8.dp))
                                                .padding(horizontal = 8.dp, vertical = 6.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .size(6.dp)
                                                    .clip(CircleShape)
                                                    .background(Emerald500)
                                            )
                                            Spacer(modifier = Modifier.width(6.dp))
                                            Text(
                                                text = mod,
                                                fontSize = 10.sp,
                                                color = Color(0xFFCBD5E1),
                                                fontWeight = FontWeight.Medium,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                    }
                                    if (rowModules.size == 1) {
                                        Spacer(modifier = Modifier.weight(1f))
                                    }
                                }
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(4.dp))

                    Button(
                        onClick = {
                            val url = status.spreadsheetUrl ?: "https://drive.google.com"
                            try {
                                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
                                context.startActivity(intent)
                            } catch (e: Exception) {
                                e.printStackTrace()
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(imageVector = Icons.AutoMirrored.Filled.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Abrir mi Hoja en Google Drive", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        TextButton(
                            onClick = {
                                isSyncing = true
                                onSyncNow { success ->
                                    isSyncing = false
                                    if (success) {
                                        android.widget.Toast.makeText(context, "Hoja de Google Sheets 100% actualizada ⚡", android.widget.Toast.LENGTH_SHORT).show()
                                    } else {
                                        android.widget.Toast.makeText(context, "Error al sincronizar hoja", android.widget.Toast.LENGTH_SHORT).show()
                                    }
                                }
                            },
                            enabled = !isSyncing
                        ) {
                            if (isSyncing) {
                                CircularProgressIndicator(modifier = Modifier.size(14.dp), strokeWidth = 2.dp, color = Emerald500)
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Sincronizando...", fontSize = 11.sp, color = Emerald500)
                            } else {
                                Icon(imageVector = Icons.Filled.Refresh, contentDescription = null, modifier = Modifier.size(14.dp), tint = Emerald500)
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Sincronizar ahora", fontSize = 11.sp, color = Emerald500)
                            }
                        }

                        TextButton(
                            onClick = { showDisconnectConfirm = true },
                            enabled = !isDisconnecting
                        ) {
                            Icon(imageVector = Icons.Filled.LinkOff, contentDescription = null, modifier = Modifier.size(14.dp), tint = Color(0xFFFB7185))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Desconectar", fontSize = 11.sp, color = Color(0xFFFB7185))
                        }
                    }
                } else {
                    // ── ESTADO: NO CONECTADO ──
                    Text(
                        text = "Conecta tu cuenta de Google con 1 solo clic. Crearemos automáticamente una hoja de cálculo oficial en tu Google Drive con diseño ejecutivo y tus 7 módulos financieros en vivo.",
                        fontSize = 12.sp,
                        color = Color(0xFF94A3B8),
                        lineHeight = 17.sp
                    )

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFF020617))
                            .border(BorderStroke(1.dp, Color(0xFF1E293B)), RoundedCornerShape(12.dp))
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(imageVector = Icons.Filled.Bolt, contentDescription = null, tint = Emerald500, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Tiempo real (Web, Android y WhatsApp)", fontSize = 11.sp, color = Color(0xFFCBD5E1))
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(imageVector = Icons.Filled.TableChart, contentDescription = null, tint = Emerald500, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("7 módulos y Dashboard ejecutivo", fontSize = 11.sp, color = Color(0xFFCBD5E1))
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(imageVector = Icons.Filled.Shield, contentDescription = null, tint = Emerald500, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("100% privado en tu propio Google Drive", fontSize = 11.sp, color = Color(0xFFCBD5E1))
                        }
                    }

                    Button(
                        onClick = {
                            try {
                                val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://controla-t.vercel.app/profile?tab=preferences"))
                                context.startActivity(intent)
                                android.widget.Toast.makeText(context, "Conecta tu Google Drive en la web y vuelve aquí ⚡", android.widget.Toast.LENGTH_LONG).show()
                            } catch (e: Exception) {
                                e.printStackTrace()
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = Color.White),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(imageVector = Icons.Filled.TableChart, contentDescription = null, tint = Color(0xFF0F172A), modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Conectar con Google Sheets (1 Clic)", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color(0xFF0F172A))
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Cerrar", color = Color.White.copy(alpha = 0.7f), fontWeight = FontWeight.Bold)
            }
        }
    )
}

