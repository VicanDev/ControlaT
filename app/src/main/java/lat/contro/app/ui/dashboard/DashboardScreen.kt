package lat.contro.app.ui.dashboard

import android.app.Activity
import android.content.Context
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.animation.*
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import lat.contro.app.domain.model.Account
import lat.contro.app.ui.components.RatingPromptDialog
import lat.contro.app.util.InAppReviewManager
import androidx.compose.material.icons.filled.CheckCircle
import lat.contro.app.domain.model.Announcement
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CardGiftcard
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.automirrored.filled.TrendingUp
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.filled.People
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.data.local.SecurePreferences
import lat.contro.app.data.local.entity.AgentInsightEntity
import lat.contro.app.domain.agents.AgentSeverity
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import lat.contro.app.domain.model.WorldType
import lat.contro.app.ui.auth.AuroraBackground
import lat.contro.app.ui.auth.BrandTitleFont
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.theme.Emerald500
import lat.contro.app.ui.theme.Emerald700
import lat.contro.app.ui.theme.Slate900
import lat.contro.app.ui.theme.Slate950
import lat.contro.app.ui.theme.Slate50
import lat.contro.app.ui.transaction.TransactionDetailDialog
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import java.text.NumberFormat
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DashboardScreen(
    onNavigateToNewTransaction: () -> Unit,
    onNavigateToHistory: () -> Unit,
    onNavigateToReferrals: () -> Unit,
    onNavigateToRoute: (String) -> Unit = {},
    onEditTransaction: (String) -> Unit = {},
    viewModel: DashboardViewModel = hiltViewModel()
) {
    val balance by viewModel.totalBalance.collectAsState()
    val patrimonyList by viewModel.patrimonyList.collectAsState()
    val transactions by viewModel.transactions.collectAsState()
    val partnerState by viewModel.partnerState.collectAsState()
    val agentInsights by viewModel.agentInsights.collectAsState()
    val unreadCount by viewModel.unreadInsightsCount.collectAsState()
    val accounts by viewModel.accounts.collectAsState()
    val categories by viewModel.categories.collectAsState()
    val userCurrency by viewModel.userCurrency.collectAsState()
    val isExpertMode by viewModel.isExpertMode.collectAsState()
    val isControlaTodo by viewModel.isControlaTodo.collectAsState()
    val isFreeTier by viewModel.isFreeTier.collectAsState()
    val activeAnnouncement by viewModel.activeAnnouncement.collectAsState()

    var selectedTransactionDetails by remember { mutableStateOf<Transaction?>(null) }
    var showDeleteConfirmDialog by remember { mutableStateOf<Transaction?>(null) }
    var selectedInsightDetails by remember { mutableStateOf<AgentInsightEntity?>(null) }
    var showRatingPromptDialog by remember { mutableStateOf(false) }

    val context = LocalContext.current

    LaunchedEffect(transactions.size) {
        if (transactions.isNotEmpty() && InAppReviewManager.shouldShowReviewPrompt(context)) {
            showRatingPromptDialog = true
        }
    }
    val sharedPrefs = remember(partnerState) {
        SecurePreferences.getPrefs(context, "contro_prefs")
    }
    var showWelcomeDialog by remember(partnerState) {
        mutableStateOf(
            partnerState.partnerId != null &&
            !sharedPrefs.getBoolean("welcome_joint_${partnerState.userId}_${partnerState.partnerId}", false)
        )
    }

    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                viewModel.fetchInitialData()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
        }
    }

    LaunchedEffect(partnerState.partnerId) {
        if (partnerState.partnerId == null) {
            val allPrefs = sharedPrefs.all
            val editor = sharedPrefs.edit()
            allPrefs.keys.forEach { key ->
                if (key.startsWith("welcome_joint_${partnerState.userId}_")) {
                    editor.remove(key)
                }
            }
            editor.apply()
        }
    }

    if (showWelcomeDialog) {
        JointWelcomeDialog(
            partnerName = partnerState.partnerName ?: "Pareja",
            userName = partnerState.userName,
            onDismiss = {
                sharedPrefs.edit().putBoolean("welcome_joint_${partnerState.userId}_${partnerState.partnerId}", true).apply()
                showWelcomeDialog = false
            }
        )
    }

    AuroraBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
        ) {
            val isLoading by viewModel.isLoading.collectAsState()

            if (isLoading) {
                LinearProgressIndicator(
                    modifier = Modifier.fillMaxWidth(),
                    color = Emerald500,
                    trackColor = Color.Transparent
                )
            }

            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(bottom = 100.dp)
            ) {
                // 0. Banner de Anuncio Global / Difusión (si está activo)
                activeAnnouncement?.let { ann ->
                    item {
                        AnnouncementBanner(
                            announcement = ann,
                            onDismiss = { viewModel.dismissAnnouncement() }
                        )
                    }
                }

                // 1. Cabecera con Nombre y Switch Modo Práctico vs Experto
                item {
                    DashboardHeader(
                        partnerState = partnerState,
                        isExpertMode = isExpertMode,
                        isFreeTier = isFreeTier,
                        onToggleExpertMode = { viewModel.toggleExpertMode(it) }
                    )
                }

                // 2. Carrusel de Patrimonio por Moneda (Multi-divisa Segregado con Paridad Web)
                item {
                    PatrimonyCarousel(
                        patrimonyList = patrimonyList,
                        accounts = accounts,
                        onNavigateToAccounts = { onNavigateToRoute("accounts") }
                    )
                }



                // 3. Accesos Rápidos
                item {
                    QuickActionsRow(
                        onNewTransaction = onNavigateToNewTransaction,
                        onHistoryClick = onNavigateToHistory,
                        onReferralsClick = onNavigateToReferrals,
                        onSyncClick = { viewModel.fetchInitialData() }
                    )
                }

                // 4. Carrusel de Recomendaciones (Modo Experto)
                if (isExpertMode && !isFreeTier && agentInsights.isNotEmpty()) {
                    item {
                        AgentInsightsSection(
                            insights = agentInsights,
                            unreadCount = unreadCount,
                            onDismiss = { insightId -> viewModel.dismissInsight(insightId) },
                            onInsightRead = { insightId -> viewModel.markInsightRead(insightId) },
                            onInsightClick = { insight -> selectedInsightDetails = insight }
                        )
                    }
                }

                // 5. Banner de Premios / Referidos (Modo Experto, solo para Básico y Pro)
                if (isExpertMode && !isControlaTodo) {
                    item {
                        ReferralPromoBanner(onClick = onNavigateToReferrals)
                    }
                }

                // 6. Título de Actividad Reciente
                item {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 24.dp, vertical = 16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Actividad Reciente",
                            style = MaterialTheme.typography.titleMedium.copy(
                                fontWeight = FontWeight.Bold,
                                fontFamily = BrandMediumFont
                            ),
                            color = Color.White
                        )
                        TextButton(onClick = onNavigateToHistory) {
                            Text("Ver todo", color = Emerald500, fontWeight = FontWeight.Bold, fontFamily = BrandMediumFont)
                        }
                    }
                }

                // 7. Listado de Transacciones
                if (transactions.isEmpty()) {
                    item {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 40.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                "No hay transacciones aún",
                                color = Color.White.copy(alpha = 0.5f),
                                fontFamily = BrandNormalFont
                            )
                        }
                    }
                } else {
                    val recentTransactions = transactions.take(8)
                    items(recentTransactions, key = { it.id }) { tx ->
                        TransactionItem(
                            transaction = tx,
                            partnerState = partnerState,
                            onClick = { selectedTransactionDetails = tx }
                        )
                    }
                }

                if (!isExpertMode && !isFreeTier) {
                    item {
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 24.dp, vertical = 12.dp)
                                .clickable { viewModel.toggleExpertMode(true) },
                            shape = RoundedCornerShape(20.dp),
                            colors = CardDefaults.cardColors(containerColor = Color(0xFF8B5CF6).copy(alpha = 0.12f)),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF8B5CF6).copy(alpha = 0.3f))
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(16.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(40.dp)
                                        .clip(CircleShape)
                                        .background(Color(0xFF8B5CF6).copy(alpha = 0.2f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text("⚡", fontSize = 18.sp)
                                }
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        "¿Manejando deudas o impuestos?",
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = BrandMediumFont,
                                        color = Color.White
                                    )
                                    Text(
                                        "Toca aquí para activar el Modo Experto",
                                        fontSize = 12.sp,
                                        fontFamily = BrandNormalFont,
                                        color = Color.White.copy(alpha = 0.6f)
                                    )
                                }
                                Icon(
                                    imageVector = Icons.Default.ChevronRight,
                                    contentDescription = null,
                                    tint = Color(0xFFC084FC)
                                )
                            }
                        }
                    }
                }

                item {
                    Spacer(modifier = Modifier.height(100.dp))
                }
            }
        }
    }

    if (selectedTransactionDetails != null) {
        val tx = selectedTransactionDetails!!
        val account = accounts.firstOrNull { it.id == tx.accountId }
        val category = categories.firstOrNull { it.id == tx.categoryId }
        TransactionDetailDialog(
            transaction = tx,
            account = account,
            category = category,
            partnerState = partnerState,
            onDismiss = { selectedTransactionDetails = null },
            onDeleteClick = {
                showDeleteConfirmDialog = tx
                selectedTransactionDetails = null
            },
            onEditClick = {
                onEditTransaction(tx.id)
                selectedTransactionDetails = null
            }
        )
    }

    if (showDeleteConfirmDialog != null) {
        val tx = showDeleteConfirmDialog!!
        AlertDialog(
            onDismissRequest = { showDeleteConfirmDialog = null },
            title = {
                Text(
                    text = "¿Eliminar movimiento?",
                    fontWeight = FontWeight.Bold,
                    fontFamily = BrandTitleFont,
                    color = Color.White
                )
            },
            text = {
                Text(
                    text = "Esta acción borrará definitivamente el registro de \"${tx.description}\" por ${tx.currency} ${"%,.2f".format(tx.amount)} y revertirá su impacto en el saldo de tu cuenta local.",
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.7f)
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.deleteTransaction(tx)
                        showDeleteConfirmDialog = null
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.error,
                        contentColor = Color.White
                    ),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text("Eliminar", fontWeight = FontWeight.Bold, fontFamily = BrandMediumFont)
                }
            },
            dismissButton = {
                TextButton(onClick = { showDeleteConfirmDialog = null }) {
                    Text("Cancelar", fontFamily = BrandMediumFont, color = Color.White.copy(alpha = 0.6f))
                }
            },
            shape = RoundedCornerShape(24.dp),
            containerColor = Slate900
        )
    }

    if (selectedInsightDetails != null) {
        AgentInsightDetailDialog(
            insight = selectedInsightDetails!!,
            onDismiss = { selectedInsightDetails = null },
            onDismissInsight = {
                viewModel.dismissInsight(selectedInsightDetails!!.id)
            },
            onNavigate = { route ->
                onNavigateToRoute(route)
            }
        )
    }

    if (showRatingPromptDialog) {
        val activity = context as? Activity
        RatingPromptDialog(
            onRatePositive = {
                showRatingPromptDialog = false
                activity?.let { act ->
                    InAppReviewManager.launchGooglePlayReview(act)
                } ?: run {
                    InAppReviewManager.openPlayStoreDirectly(context)
                }
            },
            onContactSupport = {
                showRatingPromptDialog = false
                InAppReviewManager.openSupportFeedback(context)
            },
            onDismiss = {
                showRatingPromptDialog = false
                InAppReviewManager.markPromptDismissed(context)
            }
        )
    }
}

@Composable
fun DashboardHeader(
    partnerState: PartnerState,
    isExpertMode: Boolean,
    isFreeTier: Boolean = false,
    onToggleExpertMode: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 24.dp, vertical = 20.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = "Hola, ${partnerState.userName} 👋",
                fontSize = 24.sp,
                fontFamily = BrandTitleFont,
                color = Color.White
            )
            Spacer(modifier = Modifier.height(4.dp))
            if (partnerState.partnerId != null) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(6.dp)
                            .clip(CircleShape)
                            .background(Color(0xFF8B5CF6))
                    )
                    Text(
                        text = "En pareja con ${partnerState.partnerName}",
                        fontSize = 13.sp,
                        fontFamily = BrandMediumFont,
                        color = Color(0xFFC084FC)
                    )
                }
            } else if (!isFreeTier) {
                Text(
                    text = if (isExpertMode) "Modo Experto ⚡" else "Modo Práctico 🟢",
                    fontSize = 13.sp,
                    fontFamily = BrandMediumFont,
                    color = if (isExpertMode) Color(0xFFC084FC) else Emerald500
                )
            }
        }

        // Pill Switch Modo Práctico vs Experto (Solo para usuarios con Plan Pro / Controlatodo)
        if (!isFreeTier) {
            Surface(
                onClick = { onToggleExpertMode(!isExpertMode) },
                shape = RoundedCornerShape(16.dp),
                color = if (isExpertMode) Color(0xFF8B5CF6).copy(alpha = 0.15f) else Emerald500.copy(alpha = 0.15f),
                border = androidx.compose.foundation.BorderStroke(
                    1.dp,
                    if (isExpertMode) Color(0xFF8B5CF6).copy(alpha = 0.4f) else Emerald500.copy(alpha = 0.4f)
                )
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = if (isExpertMode) "⚡ Experto" else "🟢 Práctico",
                        fontSize = 12.sp,
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = if (isExpertMode) Color(0xFFE9D5FF) else Color(0xFFA7F3D0)
                    )
                }
            }
        }
    }
}

fun formatCurrencyExplicit(amount: Double, currency: String): String {
    val curUpper = currency.uppercase().trim()
    val locale = when (curUpper) {
        "PEN" -> Locale("es", "PE")
        "USD" -> Locale("en", "US")
        "EUR" -> Locale("de", "DE")
        "ARS" -> Locale("es", "AR")
        "COP" -> Locale("es", "CO")
        "MXN" -> Locale("es", "MX")
        "CLP" -> Locale("es", "CL")
        "UYU" -> Locale("es", "UY")
        "PYG" -> Locale("es", "PY")
        "BOB" -> Locale("es", "BO")
        else -> Locale.getDefault()
    }
    return try {
        val formatter = NumberFormat.getCurrencyInstance(locale)
        formatter.currency = java.util.Currency.getInstance(curUpper)
        formatter.format(amount)
    } catch (e: Exception) {
        val symbol = when (curUpper) {
            "PEN" -> "S/"
            "USD" -> "$"
            "EUR" -> "€"
            "BOB" -> "Bs."
            "COP" -> "COP"
            "MXN" -> "MXN"
            "ARS" -> "ARS"
            "CLP" -> "CLP"
            "UYU" -> "\$U"
            "PYG" -> "₲"
            else -> curUpper
        }
        "$symbol ${"%,.2f".format(amount)}"
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun PatrimonyCarousel(
    patrimonyList: List<CurrencyPatrimony>,
    accounts: List<Account>,
    onNavigateToAccounts: () -> Unit
) {
    val items = patrimonyList
    val pageCount = items.size + 1 // + 1 para la tarjeta de Nueva Cuenta
    val pagerState = rememberPagerState(pageCount = { pageCount })

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 8.dp)
    ) {
        HorizontalPager(
            state = pagerState,
            modifier = Modifier.fillMaxWidth(),
            contentPadding = PaddingValues(horizontal = 24.dp),
            pageSpacing = 16.dp
        ) { page ->
            if (page < items.size) {
                val item = items[page]
                PatrimonyCard(
                    patrimony = item,
                    onClick = onNavigateToAccounts
                )
            } else {
                NewAccountCard(
                    onClick = onNavigateToAccounts
                )
            }
        }

        // Indicador de Paginación (Dots)
        if (pageCount > 1) {
            Spacer(modifier = Modifier.height(12.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                repeat(pageCount) { iteration ->
                    val isSelected = pagerState.currentPage == iteration
                    Box(
                        modifier = Modifier
                            .padding(horizontal = 3.dp)
                            .height(6.dp)
                            .width(if (isSelected) 24.dp else 6.dp)
                            .clip(RoundedCornerShape(3.dp))
                            .background(
                                if (isSelected) Emerald500 else Color.White.copy(alpha = 0.2f)
                            )
                    )
                }
            }
        }
    }
}

@Composable
fun PatrimonyCard(
    patrimony: CurrencyPatrimony,
    onClick: () -> Unit
) {
    val formattedNetWorth = remember(patrimony.netWorth, patrimony.currency) {
        formatCurrencyExplicit(patrimony.netWorth, patrimony.currency)
    }
    val formattedAssets = remember(patrimony.assets, patrimony.receivables, patrimony.currency) {
        formatCurrencyExplicit(patrimony.assets + patrimony.receivables, patrimony.currency)
    }
    val formattedLiabilities = remember(patrimony.liabilities, patrimony.currency) {
        formatCurrencyExplicit(patrimony.liabilities, patrimony.currency)
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .height(180.dp)
            .clickable { onClick() },
        shape = RoundedCornerShape(24.dp),
        colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.85f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 12.dp)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .border(
                    width = 1.2.dp,
                    brush = Brush.linearGradient(
                        colors = listOf(
                            Color(0xFF10B981).copy(alpha = 0.35f),
                            Color(0xFF6366F1).copy(alpha = 0.35f)
                        )
                    ),
                    shape = RoundedCornerShape(24.dp)
                )
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val w = size.width
                val h = size.height

                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(Color(0xFF10B981).copy(alpha = 0.12f), Color.Transparent),
                        radius = w * 0.5f
                    ),
                    center = Offset(w * 0.85f, h * 0.2f),
                    radius = w * 0.5f
                )

                val path1 = Path().apply {
                    moveTo(0f, h * 0.85f)
                    cubicTo(w * 0.3f, h * 0.65f, w * 0.6f, h * 0.95f, w, h * 0.55f)
                }
                drawPath(
                    path = path1,
                    brush = Brush.linearGradient(
                        colors = listOf(Color(0xFF10B981).copy(alpha = 0.4f), Color(0xFF6366F1).copy(alpha = 0.4f))
                    ),
                    style = Stroke(width = 3.dp.toPx(), cap = StrokeCap.Round)
                )

                val path2 = Path().apply {
                    moveTo(0f, h * 0.95f)
                    cubicTo(w * 0.25f, h * 0.8f, w * 0.65f, h * 0.9f, w, h * 0.68f)
                }
                drawPath(
                    path = path2,
                    brush = Brush.linearGradient(
                        colors = listOf(Color(0xFF10B981).copy(alpha = 0.2f), Color(0xFF6366F1).copy(alpha = 0.2f))
                    ),
                    style = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round)
                )
            }

            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(22.dp),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                // Header: Título + Badge de moneda
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "PATRIMONIO EN ${patrimony.currency.uppercase()}",
                        color = Color.White.copy(alpha = 0.7f),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = BrandMediumFont,
                        letterSpacing = 1.sp
                    )
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(Color.White.copy(alpha = 0.1f))
                            .border(0.8.dp, Color.White.copy(alpha = 0.15f), RoundedCornerShape(8.dp))
                            .padding(horizontal = 8.dp, vertical = 3.dp)
                    ) {
                        Text(
                            text = patrimony.currency.uppercase(),
                            color = Color.White,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandMediumFont
                        )
                    }
                }

                // Monto Principal (Patrimonio Neto)
                Text(
                    text = formattedNetWorth,
                    color = Color.White,
                    fontSize = 34.sp,
                    fontFamily = BrandTitleFont,
                    letterSpacing = (-1).sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )

                // Footer: Desglose de Activos y Deudas (Paridad Web)
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = "ACTIVOS - PASIVOS",
                        color = Color.White.copy(alpha = 0.45f),
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = BrandMediumFont,
                        letterSpacing = 0.8.sp
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(16.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        // Activos
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(7.dp)
                                    .clip(CircleShape)
                                    .background(Color(0xFF34D399))
                            )
                            Text(
                                text = "Activos: $formattedAssets",
                                color = Color.White.copy(alpha = 0.85f),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Medium,
                                fontFamily = BrandMediumFont
                            )
                        }

                        // Deudas
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(7.dp)
                                    .clip(CircleShape)
                                    .background(Color(0xFFF87171))
                            )
                            Text(
                                text = "Deudas: $formattedLiabilities",
                                color = Color.White.copy(alpha = 0.85f),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Medium,
                                fontFamily = BrandMediumFont
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun NewAccountCard(
    onClick: () -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .height(180.dp)
            .clickable { onClick() },
        shape = RoundedCornerShape(24.dp),
        colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.6f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .border(
                    width = 1.5.dp,
                    color = Color.White.copy(alpha = 0.15f),
                    shape = RoundedCornerShape(24.dp)
                )
                .padding(20.dp),
            contentAlignment = Alignment.Center
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                Box(
                    modifier = Modifier
                        .size(52.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(Emerald500.copy(alpha = 0.12f))
                        .border(1.dp, Emerald500.copy(alpha = 0.3f), RoundedCornerShape(16.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.Add,
                        contentDescription = "Nueva Cuenta",
                        tint = Emerald500,
                        modifier = Modifier.size(28.dp)
                    )
                }
                Spacer(modifier = Modifier.height(12.dp))
                Text(
                    text = "NUEVA CUENTA",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = BrandMediumFont,
                    color = Color.White.copy(alpha = 0.9f),
                    letterSpacing = 1.sp
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = "Configurar banco o divisa",
                    fontSize = 11.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.5f)
                )
            }
        }
    }
}

@Composable
fun QuickActionsRow(
    onNewTransaction: () -> Unit,
    onHistoryClick: () -> Unit,
    onReferralsClick: () -> Unit,
    onSyncClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 24.dp, vertical = 16.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        val actions = listOf(
            Triple("Añadir", Icons.Default.Add, onNewTransaction),
            Triple("Actividad", Icons.AutoMirrored.Filled.TrendingUp, onHistoryClick),
            Triple("Premios", Icons.Default.CardGiftcard, onReferralsClick),
            Triple("Actualizar", Icons.Default.Sync, onSyncClick)
        )

        actions.forEach { (label, icon, action) ->
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier
                    .weight(1f)
                    .clickable { action() }
                    .padding(vertical = 4.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(52.dp)
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.05f))
                        .border(1.dp, Color.White.copy(alpha = 0.1f), CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = label,
                        tint = Emerald500,
                        modifier = Modifier.size(24.dp)
                    )
                }
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = label,
                    fontSize = 12.sp,
                    fontFamily = BrandMediumFont,
                    color = Color.White.copy(alpha = 0.8f),
                    textAlign = TextAlign.Center
                )
            }
        }
    }
}

@Composable
fun AgentInsightsSection(
    insights: List<AgentInsightEntity>,
    unreadCount: Int,
    onDismiss: (String) -> Unit,
    onInsightRead: (String) -> Unit,
    onInsightClick: (AgentInsightEntity) -> Unit
) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "🧠 Alertas del Asistente",
                style = MaterialTheme.typography.titleMedium.copy(
                    fontWeight = FontWeight.Bold,
                    fontFamily = BrandMediumFont
                ),
                color = Color.White,
                modifier = Modifier.weight(1f)
            )
            if (unreadCount > 0) {
                Badge(containerColor = Color(0xFFEF4444)) {
                    Text(
                        text = "$unreadCount", 
                        color = Color.White, 
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont
                    )
                }
            }
        }

        LazyRow(
            contentPadding = PaddingValues(horizontal = 24.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            items(insights, key = { it.id }) { insight ->
                AgentInsightCard(
                    insight = insight,
                    onDismiss = { onDismiss(insight.id) },
                    onRead = { 
                        onInsightRead(insight.id)
                        onInsightClick(insight)
                    }
                )
            }
        }
        Spacer(modifier = Modifier.height(8.dp))
    }
}

@Composable
fun AgentInsightCard(
    insight: AgentInsightEntity,
    onDismiss: () -> Unit,
    onRead: () -> Unit
) {
    val severity = insight.severity
    val glowColor: Color
    val cardIcon: androidx.compose.ui.graphics.vector.ImageVector

    when (severity) {
        AgentSeverity.CRITICAL -> {
            glowColor = Color(0xFFEF4444)
            cardIcon = Icons.Default.ErrorOutline
        }
        AgentSeverity.WARNING -> {
            glowColor = Color(0xFFFBBF24)
            cardIcon = Icons.Default.Warning
        }
        AgentSeverity.SUCCESS -> {
            glowColor = Color(0xFF10B981)
            cardIcon = Icons.AutoMirrored.Filled.TrendingUp
        }
        AgentSeverity.INFO -> {
            glowColor = Color(0xFF6366F1)
            cardIcon = Icons.Default.Info
        }
    }

    Card(
        modifier = Modifier
            .width(280.dp)
            .clickable { onRead() },
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.85f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 8.dp)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .border(
                    width = 1.dp,
                    color = glowColor.copy(alpha = 0.25f),
                    shape = RoundedCornerShape(20.dp)
                )
                .padding(16.dp)
        ) {
            Column {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clip(CircleShape)
                            .background(glowColor.copy(alpha = 0.1f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = cardIcon,
                            contentDescription = null,
                            tint = glowColor,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                    Spacer(modifier = Modifier.width(10.dp))
                    Text(
                        text = insight.agentName,
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandMediumFont
                        ),
                        color = glowColor,
                        modifier = Modifier.weight(1f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier
                            .size(24.dp)
                            .clip(CircleShape)
                            .background(Color.White.copy(alpha = 0.05f))
                    ) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Descartar",
                            tint = Color.White.copy(alpha = 0.5f),
                            modifier = Modifier.size(12.dp)
                        )
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))

                Text(
                    text = insight.title,
                    style = MaterialTheme.typography.bodyMedium.copy(
                        fontWeight = FontWeight.Bold,
                        fontFamily = BrandMediumFont
                    ),
                    color = Color.White,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )

                Spacer(modifier = Modifier.height(6.dp))

                Text(
                    text = insight.description,
                    style = MaterialTheme.typography.bodySmall.copy(
                        fontFamily = BrandNormalFont
                    ),
                    color = Color.White.copy(alpha = 0.6f),
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis
                )

                if (!insight.metric.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(12.dp))
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(glowColor.copy(alpha = 0.15f))
                            .border(0.8.dp, glowColor.copy(alpha = 0.3f), RoundedCornerShape(8.dp))
                            .padding(horizontal = 10.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = insight.metric,
                            style = MaterialTheme.typography.labelMedium.copy(
                                fontWeight = FontWeight.Bold,
                                fontFamily = BrandMediumFont,
                                color = glowColor
                            )
                        )
                    }
                }

                if (!insight.isRead) {
                    Spacer(modifier = Modifier.height(6.dp))
                    Box(
                        modifier = Modifier
                            .size(6.dp)
                            .clip(CircleShape)
                            .background(glowColor)
                            .align(Alignment.End)
                    )
                }
            }
        }
    }
}

@Composable
fun TransactionItem(transaction: Transaction, partnerState: PartnerState, onClick: () -> Unit) {
    val isIncome = transaction.type == TransactionType.INCOME
    val accentColor = if (isIncome) Color(0xFF10B981) else Color(0xFFEF4444)
    val formattedAmount = lat.contro.app.domain.model.AppCurrencies.format(transaction.amount, transaction.currency)

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 24.dp, vertical = 6.dp)
            .clip(RoundedCornerShape(18.dp))
            .background(Color(0xFF0F172A).copy(alpha = 0.82f))
            .border(
                width = 1.2.dp,
                color = Color.White.copy(alpha = 0.15f),
                shape = RoundedCornerShape(18.dp)
            )
            .clickable(onClick = onClick)
            .padding(16.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(46.dp)
                .clip(CircleShape)
                .background(accentColor.copy(alpha = 0.1f)),
            contentAlignment = Alignment.Center
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(accentColor.copy(alpha = 0.2f), Color.Transparent),
                        center = center,
                        radius = size.width * 0.5f
                    )
                )
            }
            Text(
                text = if (isIncome) "+" else "−",
                color = accentColor,
                fontSize = 20.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = BrandTitleFont
            )
        }

        Spacer(modifier = Modifier.width(16.dp))

        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = transaction.description,
                style = MaterialTheme.typography.bodyLarge.copy(
                    fontWeight = FontWeight.SemiBold,
                    fontFamily = BrandMediumFont
                ),
                color = Color.White,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(modifier = Modifier.height(2.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                val timeStr = lat.contro.app.utils.DateTimeUtils.formatTimeLocal(transaction.createdAt)
                if (timeStr.isNotBlank()) {
                    Text(
                        text = timeStr,
                        style = MaterialTheme.typography.bodySmall.copy(
                            fontFamily = BrandNormalFont,
                            fontWeight = FontWeight.SemiBold
                        ),
                        color = Color.White.copy(alpha = 0.5f)
                    )
                    Text(
                        text = "•",
                        style = MaterialTheme.typography.bodySmall,
                        color = Color.White.copy(alpha = 0.3f)
                    )
                }
                Text(
                    text = transaction.date,
                    style = MaterialTheme.typography.bodyMedium.copy(
                        fontFamily = BrandNormalFont
                    ),
                    color = Color.White.copy(alpha = 0.4f)
                )
            }
        }

        Text(
            text = "${if (isIncome) "+" else "−"}$formattedAmount",
            style = MaterialTheme.typography.titleMedium.copy(
                fontWeight = FontWeight.Bold,
                fontFamily = BrandMediumFont
            ),
            color = accentColor
        )
    }
}

@Composable
fun ReferralPromoBanner(onClick: () -> Unit) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 24.dp, vertical = 8.dp)
            .clickable { onClick() },
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.5f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 4.dp)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .border(
                    width = 1.dp,
                    brush = Brush.linearGradient(
                        colors = listOf(
                            Color(0xFFFBBF24).copy(alpha = 0.25f),
                            Color(0xFF10B981).copy(alpha = 0.25f)
                        )
                    ),
                    shape = RoundedCornerShape(20.dp)
                )
                .padding(18.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .background(
                            Brush.linearGradient(
                                colors = listOf(Color(0xFFFBBF24).copy(alpha = 0.15f), Color(0xFF10B981).copy(alpha = 0.15f))
                            )
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.CardGiftcard,
                        contentDescription = null,
                        tint = Color(0xFFFBBF24),
                        modifier = Modifier.size(22.dp)
                    )
                }

                Spacer(modifier = Modifier.width(16.dp))

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Regala 1 mes gratis de Pro 🎁",
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        fontFamily = BrandMediumFont,
                        color = Color.White
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "¡Invita amigos y gana meses gratis para ti también!",
                        fontSize = 12.sp,
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = 0.5f)
                    )
                }

                Icon(
                    imageVector = Icons.Default.ChevronRight,
                    contentDescription = null,
                    tint = Color(0xFFFBBF24),
                    modifier = Modifier.size(20.dp)
                )
            }
        }
    }
}

@Composable
fun JointWelcomeDialog(
    partnerName: String,
    userName: String,
    onDismiss: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        icon = {
            Box(
                modifier = Modifier
                    .size(72.dp)
                    .clip(CircleShape)
                    .background(Color(0xFF8B5CF6).copy(alpha = 0.15f))
                    .border(1.dp, Color(0xFFC084FC).copy(alpha = 0.3f), CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Filled.People,
                    contentDescription = "Cuenta Compartida",
                    tint = Color(0xFFC084FC),
                    modifier = Modifier.size(40.dp)
                )
            }
        },
        title = {
            Text(
                text = "¡Bienvenidos a su Cuenta Compartida!",
                fontWeight = FontWeight.Bold,
                fontSize = 20.sp,
                fontFamily = BrandTitleFont,
                color = Color.White,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth()
            )
        },
        text = {
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "¡Felicidades, $userName y $partnerName!",
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 15.sp,
                    fontFamily = BrandMediumFont,
                    color = Color(0xFFC084FC),
                    textAlign = TextAlign.Center
                )

                Text(
                    text = "Ahora están vinculados como una cuenta mancomunada. A partir de hoy:\n\n" +
                           "• Su balance y transacciones se consolidan en una sola vista.\n" +
                           "• Pueden crear cuentas y tarjetas mancomunadas que verán al instante.\n" +
                           "• Tienen la flexibilidad de mantener cuentas personales identificadas por su propio nombre.",
                    fontSize = 13.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.7f),
                    lineHeight = 18.sp
                )
            }
        },
        confirmButton = {
            Button(
                onClick = onDismiss,
                colors = ButtonDefaults.buttonColors(
                    containerColor = Emerald500,
                    contentColor = Color.White
                ),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp)
            ) {
                Text("¡Empezar!", fontWeight = FontWeight.Bold, fontFamily = BrandMediumFont)
            }
        },
        shape = RoundedCornerShape(24.dp),
        containerColor = Slate900
    )
}

@Composable
fun AgentInsightDetailDialog(
    insight: AgentInsightEntity,
    onDismiss: () -> Unit,
    onDismissInsight: () -> Unit,
    onNavigate: (String) -> Unit
) {
    val severity = insight.severity
    val glowColor: Color
    val cardIcon: androidx.compose.ui.graphics.vector.ImageVector
    val severityLabel: String

    when (severity) {
        AgentSeverity.CRITICAL -> {
            glowColor = Color(0xFFEF4444)
            cardIcon = Icons.Default.ErrorOutline
            severityLabel = "Crítico"
        }
        AgentSeverity.WARNING -> {
            glowColor = Color(0xFFFBBF24)
            cardIcon = Icons.Default.Warning
            severityLabel = "Advertencia"
        }
        AgentSeverity.SUCCESS -> {
            glowColor = Color(0xFF10B981)
            cardIcon = Icons.AutoMirrored.Filled.TrendingUp
            severityLabel = "Éxito"
        }
        AgentSeverity.INFO -> {
            glowColor = Color(0xFF6366F1)
            cardIcon = Icons.Default.Info
            severityLabel = "Información"
        }
    }

    val agentNameLower = insight.agentName.lowercase()
    val agentId = insight.agentId.lowercase()
    val (actionRoute, actionText) = when {
        agentNameLower.contains("presupuesto") || agentNameLower.contains("budget") || agentId == "predictive-rebalancing" -> {
            Pair("budgets", "Ir a Presupuestos")
        }
        agentNameLower.contains("deuda") || agentNameLower.contains("debt") || agentId == "runway-guardian" -> {
            Pair("debts", "Ver Mis Deudas")
        }
        agentNameLower.contains("fiscal") || agentNameLower.contains("tax") || agentNameLower.contains("tribut") -> {
            Pair("tax_center", "Ver Centro Tributario")
        }
        agentNameLower.contains("ahorro") || agentNameLower.contains("meta") || agentNameLower.contains("goal") || agentNameLower.contains("savings") || agentId == "smart-goal-adjuster" -> {
            Pair("goals", "Ver Mis Metas")
        }
        agentNameLower.contains("cuenta") || agentNameLower.contains("tarjeta") || agentNameLower.contains("account") || agentNameLower.contains("wallet") || agentId == "cashflow-guardian" || agentId == "data-sentinel" -> {
            Pair("accounts", "Ver Mis Cuentas")
        }
        agentNameLower.contains("suscrip") || agentNameLower.contains("recurrente") || agentNameLower.contains("subscri") || agentId == "subscription-concierge" || agentId == "subscription-bundler" -> {
            Pair("subscriptions", "Ver Suscripciones")
        }
        agentNameLower.contains("fuga") || agentNameLower.contains("leak") || agentNameLower.contains("desviac") || agentId == "leak-auditor" || agentId == "category-drift-detector" -> {
            Pair("transaction_history", "Ver Mis Movimientos")
        }
        !insight.navigationRoute.isNullOrBlank() -> {
            val safeRoute = if (insight.navigationRoute == "transactions") "transaction_history" else insight.navigationRoute
            val label = when (safeRoute) {
                "budgets" -> "Ir a Presupuestos"
                "debts" -> "Ver Mis Deudas"
                "tax_center" -> "Ver Centro Tributario"
                "goals" -> "Ver Mis Metas"
                "accounts" -> "Ver Mis Cuentas"
                "subscriptions" -> "Ver Suscripciones"
                "transaction_history" -> "Ver Mis Movimientos"
                else -> "Ir a la Sección"
            }
            Pair(safeRoute, label)
        }
        else -> {
            Pair("chat_assistant", "Consultar al Asistente")
        }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Box(
                    modifier = Modifier
                        .size(64.dp)
                        .clip(CircleShape)
                        .background(glowColor.copy(alpha = 0.12f)),
                    contentAlignment = Alignment.Center
                ) {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        drawCircle(
                            brush = Brush.radialGradient(
                                colors = listOf(glowColor.copy(alpha = 0.2f), Color.Transparent),
                                center = center,
                                radius = size.width * 0.5f
                            )
                        )
                    }
                    Icon(
                        imageVector = cardIcon,
                        contentDescription = null,
                        tint = glowColor,
                        modifier = Modifier.size(32.dp)
                    )
                }
                Spacer(modifier = Modifier.height(14.dp))

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = insight.agentName.uppercase(),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = BrandMediumFont,
                        color = Color.White.copy(alpha = 0.5f),
                        letterSpacing = 0.8.sp
                    )
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .background(glowColor.copy(alpha = 0.15f))
                            .border(0.5.dp, glowColor.copy(alpha = 0.3f), RoundedCornerShape(6.dp))
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    ) {
                        Text(
                            text = severityLabel.uppercase(),
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandMediumFont,
                            color = glowColor,
                            letterSpacing = 0.5.sp
                        )
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))

                Text(
                    text = insight.title,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = BrandTitleFont,
                    color = Color.White,
                    textAlign = TextAlign.Center
                )
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                HorizontalDivider(color = Color.White.copy(alpha = 0.08f))

                Text(
                    text = insight.description,
                    fontSize = 14.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.8f),
                    lineHeight = 20.sp
                )

                if (!insight.metric.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(4.dp))
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(glowColor.copy(alpha = 0.08f))
                            .border(1.dp, glowColor.copy(alpha = 0.2f), RoundedCornerShape(12.dp))
                            .padding(16.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(
                                text = "MÉTRICA CLAVE",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = BrandMediumFont,
                                color = glowColor.copy(alpha = 0.8f),
                                letterSpacing = 1.sp
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = insight.metric,
                                fontSize = 20.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = BrandTitleFont,
                                color = glowColor
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Button(
                    onClick = {
                        onDismiss()
                        onNavigate(actionRoute)
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = glowColor,
                        contentColor = if (glowColor == Color(0xFFFBBF24)) Color.Black else Color.White
                    ),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center
                    ) {
                        Text(
                            text = actionText,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Icon(
                            imageVector = Icons.Default.ChevronRight,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }

                Button(
                    onClick = onDismiss,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color.White.copy(alpha = 0.08f),
                        contentColor = Color.White
                    ),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Cerrar", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold)
                }

                TextButton(
                    onClick = {
                        onDismissInsight()
                        onDismiss()
                    },
                    colors = ButtonDefaults.textButtonColors(contentColor = Color.White.copy(alpha = 0.4f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Descartar",
                            modifier = Modifier.size(14.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Archivar alerta", fontFamily = BrandMediumFont, fontSize = 13.sp)
                    }
                }
            }
        },
        dismissButton = null,
        shape = RoundedCornerShape(24.dp),
        containerColor = Slate900.copy(alpha = 0.95f),
        modifier = Modifier.border(1.dp, glowColor.copy(alpha = 0.15f), RoundedCornerShape(24.dp))
    )
}

@Composable
fun AnnouncementBanner(
    announcement: Announcement,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier
) {
    val isWarning = announcement.type.lowercase() == "warning"
    val isSuccess = announcement.type.lowercase() == "success"

    val containerGradient = when {
        isWarning -> Brush.linearGradient(
            colors = listOf(Color(0xFFD97706), Color(0xFFB45309))
        )
        isSuccess -> Brush.linearGradient(
            colors = listOf(Color(0xFF059669), Color(0xFF047857))
        )
        else -> Brush.linearGradient(
            colors = listOf(Color(0xFF2563EB), Color(0xFF1D4ED8))
        )
    }

    val iconVector = when {
        isWarning -> Icons.Default.Warning
        isSuccess -> Icons.Default.CheckCircle
        else -> Icons.Default.Info
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 6.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(containerGradient)
            .padding(horizontal = 16.dp, vertical = 12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                modifier = Modifier.weight(1f),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.2f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = iconVector,
                        contentDescription = null,
                        tint = Color.White,
                        modifier = Modifier.size(20.dp)
                    )
                }

                Spacer(modifier = Modifier.width(12.dp))

                Column {
                    Text(
                        text = "ANUNCIO",
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 10.sp,
                        letterSpacing = 1.sp,
                        color = Color.White.copy(alpha = 0.9f)
                    )
                    Text(
                        text = announcement.message,
                        fontFamily = BrandNormalFont,
                        fontWeight = FontWeight.Medium,
                        fontSize = 13.sp,
                        color = Color.White
                    )
                }
            }

            IconButton(
                onClick = onDismiss,
                modifier = Modifier.size(32.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.Close,
                    contentDescription = "Cerrar anuncio",
                    tint = Color.White,
                    modifier = Modifier.size(18.dp)
                )
            }
        }
    }
}


