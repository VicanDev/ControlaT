package lat.contro.app.ui.subscriptions

import android.content.Intent
import android.provider.CalendarContract
import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.draw.scale
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.unit.DpOffset
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.Subscription
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.domain.model.AppCurrency
import lat.contro.app.ui.dashboard.PartnerState
import lat.contro.app.ui.stats.components.getEmojiForCategoryIcon
import lat.contro.app.ui.stats.components.parseHexColor
import lat.contro.app.ui.theme.*
import lat.contro.app.ui.auth.*
import java.text.NumberFormat
import java.time.LocalDate
import java.util.Locale

private val monthNamesShort = listOf(
    "Ene", "Feb", "Mar", "Abr", "May", "Jun",
    "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"
)

private fun formatLocalDateString(dateStr: String?): String {
    if (dateStr.isNullOrBlank()) return "Sin fecha"
    return try {
        val date = LocalDate.parse(dateStr)
        "${date.dayOfMonth} ${monthNamesShort[date.monthValue - 1]} ${date.year}"
    } catch (e: Exception) {
        dateStr
    }
}

private fun parseHexColor(hexStr: String?): Color {
    if (hexStr.isNullOrBlank()) return Emerald500
    return try {
        val cleanHex = hexStr.replace("#", "")
        val longVal = cleanHex.toLong(16)
        if (cleanHex.length == 6) {
            Color(longVal or 0xFF000000)
        } else {
            Color(longVal)
        }
    } catch (e: Exception) {
        Emerald500
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SubscriptionsScreen(
    onNavigateBack: () -> Unit,
    viewModel: SubscriptionsViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    val isLoading by viewModel.isLoading.collectAsState()
    val subscriptions by viewModel.subscriptions.collectAsState()
    val expenseCategories by viewModel.expenseCategories.collectAsState()
    val accounts by viewModel.accounts.collectAsState()
    val monthlyCost by viewModel.activeSubscriptionsCost.collectAsState()
    val isFreeTier by viewModel.isFreeTier.collectAsState()
    val partnerState by viewModel.partnerState.collectAsState()
    val ownerFilter by viewModel.ownerFilter.collectAsState()
    val userBaseCurrency by viewModel.userBaseCurrency.collectAsState()

    var showCreateDialog by remember { mutableStateOf(false) }
    var editingSub by remember { mutableStateOf<Subscription?>(null) }
    var showDeleteConfirmDialog by remember { mutableStateOf<Subscription?>(null) }
    var showPaymentDialog by remember { mutableStateOf<Subscription?>(null) }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            TopAppBar(
                title = { Text("Suscripciones y Recurrentes", fontFamily = BrandMediumFont, fontSize = 20.sp, color = Color.White) },
                navigationIcon = {
                    IconButton(onClick = onNavigateBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Volver", tint = Color.White)
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Color.Transparent,
                    titleContentColor = Color.White
                )
            )
        },
        floatingActionButton = {
            FloatingActionButton(
                onClick = {
                    editingSub = null
                    showCreateDialog = true
                },
                containerColor = Emerald500,
                contentColor = Color.White,
                shape = RoundedCornerShape(16.dp)
            ) {
                Icon(Icons.Default.Add, contentDescription = "Nueva Suscripción")
            }
        }
    ) { paddingValues ->
        AuroraBackground {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(paddingValues)
            ) {
            if (isLoading) {
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth(), color = Emerald500)
            }

            // Cost summary card
            SubscriptionsSummaryCard(monthlyCost = monthlyCost, baseCurrency = userBaseCurrency)

            // Selector de Propietario (si hay pareja vinculada en cuenta mancomunada)
            if (partnerState.partnerId != null) {
                Spacer(modifier = Modifier.height(10.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    // TODOS
                    val isAll = ownerFilter == "all"
                    FilterChip(
                        selected = isAll,
                        onClick = { viewModel.setOwnerFilter("all") },
                        label = { Text("TODOS", fontSize = 11.sp, fontFamily = BrandMediumFont) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = Color(0xFF1E293B),
                            selectedLabelColor = Color.White,
                            containerColor = Slate900.copy(alpha = 0.5f),
                            labelColor = Color.White.copy(alpha = 0.6f)
                        ),
                        border = FilterChipDefaults.filterChipBorder(
                            enabled = true,
                            selected = isAll,
                            borderColor = Color.White.copy(alpha = 0.1f),
                            selectedBorderColor = Color.White.copy(alpha = 0.3f)
                        )
                    )
                    // MÍO (Azul)
                    val isMine = ownerFilter == "mine"
                    FilterChip(
                        selected = isMine,
                        onClick = { viewModel.setOwnerFilter("mine") },
                        label = { Text(partnerState.userName.uppercase(), fontSize = 11.sp, fontFamily = BrandMediumFont) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = Color(0xFF2563EB),
                            selectedLabelColor = Color.White,
                            containerColor = Color(0xFF1E3A8A).copy(alpha = 0.2f),
                            labelColor = Color(0xFF60A5FA)
                        ),
                        border = FilterChipDefaults.filterChipBorder(
                            enabled = true,
                            selected = isMine,
                            borderColor = Color(0xFF3B82F6).copy(alpha = 0.3f),
                            selectedBorderColor = Color(0xFF60A5FA)
                        )
                    )
                    // PAREJA (Morado)
                    val isPartner = ownerFilter == "partner"
                    FilterChip(
                        selected = isPartner,
                        onClick = { viewModel.setOwnerFilter("partner") },
                        label = { Text((partnerState.partnerName ?: "PAREJA").uppercase(), fontSize = 11.sp, fontFamily = BrandMediumFont) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = Color(0xFF9333EA),
                            selectedLabelColor = Color.White,
                            containerColor = Color(0xFF581C87).copy(alpha = 0.2f),
                            labelColor = Color(0xFFC084FC)
                        ),
                        border = FilterChipDefaults.filterChipBorder(
                            enabled = true,
                            selected = isPartner,
                            borderColor = Color(0xFFA855F7).copy(alpha = 0.3f),
                            selectedBorderColor = Color(0xFFC084FC)
                        )
                    )
                    // COMPARTIDO (Índigo)
                    val isJoint = ownerFilter == "joint"
                    FilterChip(
                        selected = isJoint,
                        onClick = { viewModel.setOwnerFilter("joint") },
                        label = { Text("COMPARTIDO", fontSize = 11.sp, fontFamily = BrandMediumFont) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = Color(0xFF4F46E5),
                            selectedLabelColor = Color.White,
                            containerColor = Color(0xFF312E81).copy(alpha = 0.2f),
                            labelColor = Color(0xFF818CF8)
                        ),
                        border = FilterChipDefaults.filterChipBorder(
                            enabled = true,
                            selected = isJoint,
                            borderColor = Color(0xFF6366F1).copy(alpha = 0.3f),
                            selectedBorderColor = Color(0xFF818CF8)
                        )
                    )
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            if (subscriptions.isEmpty()) {
                EmptySubscriptionsState(
                    onNewSubClick = {
                        editingSub = null
                        showCreateDialog = true
                    }
                )
            } else {
                LazyColumn(
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                    modifier = Modifier.fillMaxSize()
                ) {
                    items(subscriptions, key = { it.id }) { sub ->
                        SubscriptionListItemCard(
                            sub = sub,
                            isFreeTier = isFreeTier,
                            partnerState = partnerState,
                            onEditClick = {
                                editingSub = sub
                                showCreateDialog = true
                            },
                            onDeleteClick = {
                                showDeleteConfirmDialog = sub
                            },
                            onPayClick = {
                                showPaymentDialog = sub
                            },
                            onToggleActive = { active ->
                                viewModel.toggleSubscriptionActive(
                                    sub,
                                    active,
                                    onError = { errMsg ->
                                        Toast.makeText(context, "Error: $errMsg", Toast.LENGTH_SHORT).show()
                                    }
                                )
                            }
                        )
                    }
                }
            }
        } // close Column
        } // close AuroraBackground

        // Dialog for creation/edit
        if (showCreateDialog) {
            SubscriptionUpsertDialog(
                subscription = editingSub,
                categories = expenseCategories,
                accounts = accounts,
                partnerState = partnerState,
                baseCurrency = userBaseCurrency,
                onDismiss = { 
                    showCreateDialog = false 
                    editingSub = null
                },
                onConfirm = { desc, amount, day, month, freq, active, currency, catId, world ->
                    val isEditing = editingSub != null
                    viewModel.upsertSubscription(
                        id = editingSub?.id,
                        description = desc,
                        amount = amount,
                        billingDay = day,
                        billingMonth = month,
                        frequency = freq,
                        active = active,
                        currency = currency,
                        categoryId = catId,
                        world = world,
                        onSuccess = {
                            Toast.makeText(
                                context,
                                if (isEditing) "¡Suscripción actualizada exitosamente!" else "¡Suscripción agregada exitosamente!",
                                Toast.LENGTH_SHORT
                            ).show()
                        },
                        onError = { errMsg ->
                            Toast.makeText(
                                context,
                                "Error al guardar: $errMsg",
                                Toast.LENGTH_LONG
                            ).show()
                        }
                    )
                    showCreateDialog = false
                    editingSub = null
                }
            )
        }

        // Dialog for registering payment
        showPaymentDialog?.let { sub ->
            SubscriptionPaymentDialog(
                sub = sub,
                accounts = accounts,
                onDismiss = { showPaymentDialog = null },
                onConfirm = { accountId, amount ->
                    viewModel.paySubscription(sub, accountId, amount)
                    showPaymentDialog = null
                    Toast.makeText(context, "Pago registrado con éxito", Toast.LENGTH_SHORT).show()
                }
            )
        }

        // Delete confirmation dialog
        showDeleteConfirmDialog?.let { sub ->
            AlertDialog(
                onDismissRequest = { showDeleteConfirmDialog = null },
                containerColor = Color(0xFF1E293B),
                shape = RoundedCornerShape(20.dp),
                title = { 
                    Text(
                        "Eliminar Suscripción", 
                        fontFamily = BrandTitleFont, 
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    ) 
                },
                text = { 
                    Text(
                        "¿Estás seguro de que quieres eliminar la suscripción a '${sub.description}'?", 
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = 0.8f),
                        fontSize = 14.sp
                    ) 
                },
                confirmButton = {
                    Button(
                        onClick = {
                            val subId = sub.id
                            viewModel.deleteSubscription(
                                subId,
                                onSuccess = {
                                    Toast.makeText(context, "Suscripción eliminada", Toast.LENGTH_SHORT).show()
                                },
                                onError = { errMsg ->
                                    Toast.makeText(context, "Error al eliminar: $errMsg", Toast.LENGTH_LONG).show()
                                }
                            )
                            showDeleteConfirmDialog = null
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444)),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Text("Eliminar", fontFamily = BrandMediumFont, color = Color.White, fontWeight = FontWeight.Bold)
                    }
                },
                dismissButton = {
                    TextButton(onClick = { showDeleteConfirmDialog = null }) {
                        Text("Cancelar", fontFamily = BrandMediumFont, color = Color.White.copy(alpha = 0.7f))
                    }
                }
            )
        }
    }
}

@Composable
fun SubscriptionsSummaryCard(monthlyCost: Double, baseCurrency: String = "PEN") {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 8.dp),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
        border = BorderStroke(1.2.dp, Emerald500.copy(alpha = 0.4f))
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column {
                Text(
                    text = "Gasto Mensual Proyectado",
                    fontSize = 11.sp,
                    fontFamily = BrandMediumFont,
                    color = Emerald500
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = formatCurrencyExplicit(monthlyCost, baseCurrency),
                    fontSize = 24.sp,
                    fontFamily = BrandTitleFont,
                    color = Color.White
                )
            }

            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(CircleShape)
                    .background(Emerald500.copy(alpha = 0.15f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    Icons.Default.CalendarMonth,
                    contentDescription = null,
                    tint = Emerald500,
                    modifier = Modifier.size(24.dp)
                )
            }
        }
    }
}

@Composable
fun SubscriptionListItemCard(
    sub: Subscription,
    isFreeTier: Boolean,
    partnerState: PartnerState,
    onEditClick: () -> Unit,
    onDeleteClick: () -> Unit,
    onPayClick: () -> Unit,
    onToggleActive: (Boolean) -> Unit
) {
    val category = sub.category
    val catColor = parseHexColor(category?.color)
    val opacity = if (sub.active) 1.0f else 0.55f
    val context = LocalContext.current

    val isCreator = partnerState.userId.isNotBlank() && sub.userId == partnerState.userId
    val isPartnerSub = partnerState.partnerId != null && sub.userId != partnerState.userId
    val isJoint = sub.world.equals("joint", ignoreCase = true)
    val canManage = isCreator

    var isExpanded by remember { mutableStateOf(false) }

    val myFirstName = partnerState.userName.split(" ").firstOrNull()?.uppercase() ?: "TÚ"
    val partnerFirstName = (partnerState.partnerName ?: "PAREJA").split(" ").firstOrNull()?.uppercase() ?: "PAREJA"
    val ownerFirstName = if (isCreator) myFirstName else partnerFirstName

    val badgeText = when {
        isJoint -> "👥 COMPARTIDO"
        isPartnerSub -> "👤 $partnerFirstName"
        else -> "👤 $myFirstName"
    }

    val (badgeBg, badgeTextColor, badgeBorderColor) = when {
        isJoint -> Triple(
            Color(0xFF4F46E5).copy(alpha = 0.15f),
            Color(0xFF818CF8),
            Color(0xFF4F46E5).copy(alpha = 0.35f)
        )
        isPartnerSub -> Triple(
            Color(0xFF9333EA).copy(alpha = 0.15f),
            Color(0xFFC084FC),
            Color(0xFF9333EA).copy(alpha = 0.35f)
        )
        else -> Triple(
            Color(0xFF2563EB).copy(alpha = 0.15f),
            Color(0xFF60A5FA),
            Color(0xFF2563EB).copy(alpha = 0.35f)
        )
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .clickable { isExpanded = !isExpanded },
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp),
        border = BorderStroke(1.2.dp, if (isExpanded) Emerald500.copy(alpha = 0.75f) else Color.White.copy(alpha = 0.15f))
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            // Header Row: Category Icon + Description + Frequency | Owner Tag + Arrow
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f, fill = false)
                ) {
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(CircleShape)
                            .background(catColor.copy(alpha = if (sub.active) 0.25f else 0.1f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = getEmojiForCategoryIcon(category?.icon),
                            fontSize = 18.sp
                        )
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    Column {
                        Text(
                            text = sub.description,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 15.sp,
                            color = Color.White.copy(alpha = opacity)
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Text(
                                text = if (sub.frequency == "yearly") "Anual (Mes ${sub.billingMonth})" else "Mensual",
                                fontSize = 11.sp,
                                fontFamily = BrandNormalFont,
                                color = Color.White.copy(alpha = opacity * 0.6f)
                            )
                            if (!sub.active) {
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(4.dp))
                                        .background(Color(0xFFEF4444).copy(alpha = 0.2f))
                                        .padding(horizontal = 5.dp, vertical = 1.dp)
                                ) {
                                    Text(
                                        text = "Pausada",
                                        fontSize = 9.sp,
                                        fontFamily = BrandMediumFont,
                                        color = Color(0xFFF87171)
                                    )
                                }
                            }
                        }
                    }
                }

                // Esquina superior derecha: Etiqueta del propietario + Candado (si no es mío) + Flecha
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    if (partnerState.partnerId != null) {
                        Surface(
                            color = badgeBg,
                            shape = RoundedCornerShape(6.dp),
                            border = BorderStroke(1.dp, badgeBorderColor)
                        ) {
                            Text(
                                text = badgeText,
                                fontSize = 9.sp,
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.Bold,
                                color = badgeTextColor,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }

                    if (!canManage) {
                        Surface(
                            color = Color(0xFF581C87).copy(alpha = 0.25f),
                            shape = RoundedCornerShape(6.dp),
                            border = BorderStroke(1.dp, Color(0xFFA855F7).copy(alpha = 0.35f))
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(horizontal = 5.dp, vertical = 2.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Lock,
                                    contentDescription = "Solo lectura",
                                    tint = Color(0xFFC084FC),
                                    modifier = Modifier.size(11.dp)
                                )
                            }
                        }
                    }

                    // Flecha desplegable
                    IconButton(
                        onClick = { isExpanded = !isExpanded },
                        modifier = Modifier.size(28.dp)
                    ) {
                        Icon(
                            imageVector = if (isExpanded) Icons.Default.KeyboardArrowUp else Icons.Default.KeyboardArrowDown,
                            contentDescription = if (isExpanded) "Colapsar opciones" else "Expandir opciones",
                            tint = Color.White.copy(alpha = 0.75f),
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
            }

            // Body: Cost, Billing Day and Next Payment Date
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Bottom
            ) {
                Column {
                    Text(
                        text = "Importe",
                        fontSize = 10.sp,
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = opacity * 0.6f)
                    )
                    Text(
                        text = formatCurrencyExplicit(sub.amount, sub.currency),
                        fontSize = 18.sp,
                        fontFamily = BrandTitleFont,
                        color = if (sub.active) Emerald500 else Color.White.copy(alpha = opacity * 0.6f)
                    )
                }

                Column(horizontalAlignment = Alignment.End) {
                    Text(
                        text = "Próximo cobro: ${formatLocalDateString(sub.nextPaymentDate)}",
                        fontSize = 11.sp,
                        color = Color.White.copy(alpha = opacity),
                        fontFamily = BrandMediumFont
                    )
                    Text(
                        text = "Día de cobro: ${sub.billingDay}",
                        fontSize = 10.sp,
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = opacity * 0.6f)
                    )
                }
            }

            // Panel desplegable con las opciones
            AnimatedVisibility(
                visible = isExpanded,
                enter = androidx.compose.animation.expandVertically() + androidx.compose.animation.fadeIn(),
                exit = androidx.compose.animation.shrinkVertically() + androidx.compose.animation.fadeOut()
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 4.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    // Línea divisoria sutil
                    HorizontalDivider(
                        color = Color.White.copy(alpha = 0.08f),
                        thickness = 1.dp
                    )

                    if (!canManage) {
                        // Aviso de solo lectura
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(8.dp))
                                .background(Color(0xFF581C87).copy(alpha = 0.25f))
                                .border(1.dp, Color(0xFFA855F7).copy(alpha = 0.3f), RoundedCornerShape(8.dp))
                                .padding(horizontal = 10.dp, vertical = 6.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.Center,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(
                                    Icons.Default.Lock,
                                    contentDescription = null,
                                    tint = Color(0xFFC084FC),
                                    modifier = Modifier.size(13.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = "Registrado por ${partnerState.partnerName ?: "tu pareja"} (Solo lectura)",
                                    fontSize = 11.sp,
                                    fontFamily = BrandMediumFont,
                                    color = Color(0xFFE9D5FF)
                                )
                            }
                        }

                        // Opción de registrar pago y agendar en Google Calendar para lectura
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            if (sub.active) {
                                SubscriptionActionChip(
                                    icon = Icons.Default.Payments,
                                    label = "Registrar Pago",
                                    containerColor = Emerald500.copy(alpha = 0.15f),
                                    contentColor = Emerald500,
                                    borderColor = Emerald500.copy(alpha = 0.4f),
                                    onClick = onPayClick
                                )
                            }
                            SubscriptionActionChip(
                                icon = Icons.Default.DateRange,
                                label = "Agendar en Calendar",
                                containerColor = Color(0xFFD97706).copy(alpha = 0.15f),
                                contentColor = Color(0xFFFBBF24),
                                borderColor = Color(0xFFF59E0B).copy(alpha = 0.4f),
                                onClick = {
                                    lat.contro.app.util.CalendarIntentHelper.openCalendarForSubscription(context, sub)
                                }
                            )
                        }
                    } else {
                        // Botones de acción organizados
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            // 1. REGISTRAR PAGO (Si está activa)
                            if (sub.active) {
                                SubscriptionActionChip(
                                    icon = Icons.Default.Payments,
                                    label = "Registrar Pago",
                                    containerColor = Emerald500.copy(alpha = 0.15f),
                                    contentColor = Emerald500,
                                    borderColor = Emerald500.copy(alpha = 0.4f),
                                    onClick = onPayClick
                                )
                            }

                            // 2. EDITAR
                            SubscriptionActionChip(
                                icon = Icons.Default.Edit,
                                label = "Editar",
                                containerColor = Color(0xFF2563EB).copy(alpha = 0.15f),
                                contentColor = Color(0xFF60A5FA),
                                borderColor = Color(0xFF3B82F6).copy(alpha = 0.4f),
                                onClick = onEditClick
                            )

                            // 3. PAUSAR / ACTIVAR
                            SubscriptionActionChip(
                                icon = if (sub.active) Icons.Default.PauseCircle else Icons.Default.PlayCircle,
                                label = if (sub.active) "Pausar" else "Activar",
                                containerColor = (if (sub.active) Color(0xFF64748B) else Emerald500).copy(alpha = 0.15f),
                                contentColor = if (sub.active) Color(0xFF94A3B8) else Emerald500,
                                borderColor = (if (sub.active) Color(0xFF64748B) else Emerald500).copy(alpha = 0.4f),
                                onClick = { onToggleActive(!sub.active) }
                            )

                            // 4. AGENDAR CALENDARIO
                            SubscriptionActionChip(
                                icon = Icons.Default.DateRange,
                                label = "Agendar",
                                containerColor = Color(0xFFD97706).copy(alpha = 0.15f),
                                contentColor = Color(0xFFFBBF24),
                                borderColor = Color(0xFFF59E0B).copy(alpha = 0.4f),
                                onClick = {
                                    lat.contro.app.util.CalendarIntentHelper.openCalendarForSubscription(context, sub)
                                }
                            )

                            // 5. ELIMINAR
                            SubscriptionActionChip(
                                icon = Icons.Default.Delete,
                                label = "Eliminar",
                                containerColor = Color(0xFFDC2626).copy(alpha = 0.15f),
                                contentColor = Color(0xFFF87171),
                                borderColor = Color(0xFFEF4444).copy(alpha = 0.4f),
                                onClick = onDeleteClick
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SubscriptionActionChip(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    containerColor: Color,
    contentColor: Color,
    borderColor: Color,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(10.dp),
        color = containerColor,
        border = BorderStroke(1.dp, borderColor)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = contentColor,
                modifier = Modifier.size(15.dp)
            )
            Text(
                text = label,
                fontSize = 11.sp,
                fontFamily = BrandMediumFont,
                fontWeight = FontWeight.Bold,
                color = contentColor
            )
        }
    }
}

@Composable
fun EmptySubscriptionsState(onNewSubClick: () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Icon(
                imageVector = Icons.Default.CalendarMonth,
                contentDescription = null,
                modifier = Modifier.size(72.dp),
                tint = Color.White.copy(alpha = 0.2f)
            )

            Spacer(modifier = Modifier.height(16.dp))

            Text(
                text = "Sin suscripciones registradas",
                fontSize = 18.sp,
                fontFamily = BrandMediumFont,
                color = Color.White
            )

            Spacer(modifier = Modifier.height(8.dp))

            Text(
                text = "Registra tus pagos recurrentes (Netflix, Spotify, alquiler, seguros) para controlar tus egresos automáticos.",
                fontSize = 13.sp,
                color = Color.White.copy(alpha = 0.6f),
                fontFamily = BrandNormalFont,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(horizontal = 24.dp)
            )

            Spacer(modifier = Modifier.height(24.dp))

            Button(
                onClick = onNewSubClick,
                colors = ButtonDefaults.buttonColors(containerColor = Emerald500, contentColor = Color.White),
                shape = RoundedCornerShape(12.dp)
            ) {
                Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text("Agregar Suscripción", fontFamily = BrandMediumFont)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SubscriptionUpsertDialog(
    subscription: Subscription?,
    categories: List<Category>,
    accounts: List<Account>,
    partnerState: PartnerState,
    baseCurrency: String = "PEN",
    onDismiss: () -> Unit,
    onConfirm: (
        description: String,
        amount: Double,
        billingDay: Int,
        billingMonth: Int?,
        frequency: String,
        active: Boolean,
        currency: String,
        categoryId: String?,
        world: String
    ) -> Unit
) {
    val isEdit = subscription != null
    var description by remember { mutableStateOf(subscription?.description ?: "") }
    var amount by remember { mutableStateOf(subscription?.amount?.toString() ?: "") }
    var billingDay by remember { mutableStateOf(subscription?.billingDay?.toString() ?: "5") }
    var billingMonth by remember { mutableStateOf(subscription?.billingMonth?.toString() ?: "1") }
    var frequency by remember { mutableStateOf(subscription?.frequency ?: "monthly") }
    var active by remember { mutableStateOf(subscription?.active ?: true) }
    val userCurrencies = remember(accounts, subscription?.currency, baseCurrency) {
        val list = accounts.mapNotNull { it.currency }
            .filter { it.isNotBlank() }
            .map { it.uppercase() }
            .distinct()
            .toMutableList()
        if (baseCurrency.isNotBlank() && !list.contains(baseCurrency.uppercase())) {
            list.add(0, baseCurrency.uppercase())
        }
        subscription?.currency?.let {
            if (it.isNotBlank() && !list.contains(it.uppercase())) {
                list.add(it.uppercase())
            }
        }
        if (list.isEmpty()) list.add("PEN")
        list
    }
    val currenciesToShow = remember(userCurrencies) {
        userCurrencies.map { AppCurrencies.findByCode(it) }
    }

    var currency by remember { mutableStateOf(subscription?.currency ?: baseCurrency.ifBlank { userCurrencies.firstOrNull() ?: "PEN" }) }
    var world by remember { mutableStateOf(subscription?.world ?: "personal") }
    var selectedCategory by remember(subscription, categories) {
        mutableStateOf(
            categories.find { it.id == subscription?.categoryId }
                ?: subscription?.category
                ?: categories.firstOrNull()
        )
    }

    var expandedCategory by remember { mutableStateOf(false) }
    var expandedFrequency by remember { mutableStateOf(false) }
    var expandedMonth by remember { mutableStateOf(false) }
    var expandedCurrency by remember { mutableStateOf(false) }

    val frequencies = listOf("monthly", "yearly")
    val months = listOf(
        1 to "Enero",
        2 to "Febrero",
        3 to "Marzo",
        4 to "Abril",
        5 to "Mayo",
        6 to "Junio",
        7 to "Julio",
        8 to "Agosto",
        9 to "Septiembre",
        10 to "Octubre",
        11 to "Noviembre",
        12 to "Diciembre"
    )

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Color(0xFF1E293B),
        shape = RoundedCornerShape(24.dp),
        title = {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(CircleShape)
                        .background(Emerald500.copy(alpha = 0.2f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.Autorenew,
                        contentDescription = null,
                        tint = Emerald500,
                        modifier = Modifier.size(20.dp)
                    )
                }
                Text(
                    text = if (isEdit) "Editar Suscripción" else "Nueva Suscripción",
                    fontFamily = BrandTitleFont,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(vertical = 4.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // Selector de Ámbito (Personal vs Compartido) si tiene pareja
                if (partnerState.partnerId != null) {
                    Column {
                        Text(
                            text = "ÁMBITO DE LA SUSCRIPCIÓN",
                            fontSize = 11.sp,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.6f),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            val isPersonalSelected = world != "joint"
                            val myFirstName = partnerState.userName.split(" ").firstOrNull()?.replaceFirstChar { it.uppercase() } ?: "Ti"
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(
                                        if (isPersonalSelected) Color(0xFF2563EB).copy(alpha = 0.35f)
                                        else Slate950.copy(alpha = 0.4f)
                                    )
                                    .border(
                                        1.dp,
                                        if (isPersonalSelected) Color(0xFF60A5FA)
                                        else Color.White.copy(alpha = 0.1f),
                                        RoundedCornerShape(12.dp)
                                    )
                                    .clickable { world = "personal" }
                                    .padding(vertical = 10.dp, horizontal = 6.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = "👤 Para $myFirstName",
                                    fontSize = 12.sp,
                                    fontFamily = BrandMediumFont,
                                    fontWeight = FontWeight.Bold,
                                    color = if (isPersonalSelected) Color.White else Color.White.copy(alpha = 0.6f),
                                    textAlign = TextAlign.Center
                                )
                            }

                            // Para Ambos (Índigo)
                            val isJointSelected = world == "joint"
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(
                                        if (isJointSelected) Color(0xFF6366F1).copy(alpha = 0.35f)
                                        else Slate950.copy(alpha = 0.4f)
                                    )
                                    .border(
                                        1.dp,
                                        if (isJointSelected) Color(0xFF818CF8)
                                        else Color.White.copy(alpha = 0.1f),
                                        RoundedCornerShape(12.dp)
                                    )
                                    .clickable { world = "joint" }
                                    .padding(vertical = 10.dp, horizontal = 6.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = "👥 Para Ambos",
                                    fontSize = 12.sp,
                                    fontFamily = BrandMediumFont,
                                    fontWeight = FontWeight.Bold,
                                    color = if (isJointSelected) Color.White else Color.White.copy(alpha = 0.6f),
                                    textAlign = TextAlign.Center
                                )
                            }
                        }
                    }
                }

                // Name Input
                Column {
                    Text(
                        "NOMBRE O SERVICIO", 
                        fontSize = 11.sp, 
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = description,
                        onValueChange = { description = it },
                        placeholder = { Text("Ej. Netflix, Spotify, Gimnasio, Renta", color = Color.White.copy(alpha = 0.35f)) },
                        shape = RoundedCornerShape(14.dp),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = Slate950.copy(alpha = 0.35f),
                            unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                            focusedBorderColor = Emerald500,
                            unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            focusedPlaceholderColor = Color.White.copy(alpha = 0.35f),
                            unfocusedPlaceholderColor = Color.White.copy(alpha = 0.35f),
                            cursorColor = Emerald500
                        )
                    )
                }

                // Amount and Currency Input
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Column(modifier = Modifier.weight(1.4f)) {
                        Text(
                            "MONTO", 
                            fontSize = 11.sp, 
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.6f),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        OutlinedTextField(
                            value = amount,
                            onValueChange = { amount = it },
                            placeholder = { Text("0.00", color = Color.White.copy(alpha = 0.35f)) },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            shape = RoundedCornerShape(14.dp),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = Slate950.copy(alpha = 0.35f),
                                unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                                focusedBorderColor = Emerald500,
                                unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White,
                                focusedPlaceholderColor = Color.White.copy(alpha = 0.35f),
                                unfocusedPlaceholderColor = Color.White.copy(alpha = 0.35f),
                                cursorColor = Emerald500
                            )
                        )
                    }

                    Column(modifier = Modifier.weight(1.1f)) {
                        Text(
                            "MONEDA", 
                            fontSize = 11.sp, 
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.6f),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        val currentCurrObj = remember(currency) { AppCurrencies.findByCode(currency) }
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(56.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(Slate950.copy(alpha = 0.35f))
                                .border(
                                    1.dp,
                                    if (expandedCurrency) Emerald500 else Color.White.copy(alpha = 0.15f),
                                    RoundedCornerShape(14.dp)
                                )
                                .clickable { expandedCurrency = true }
                                .padding(horizontal = 12.dp),
                            contentAlignment = Alignment.CenterStart
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Text(currentCurrObj.flag, fontSize = 16.sp)
                                    Text(
                                        currentCurrObj.code, 
                                        color = Color.White, 
                                        fontWeight = FontWeight.Bold, 
                                        fontSize = 13.sp
                                    )
                                }
                                Icon(Icons.Default.ArrowDropDown, contentDescription = null, tint = Emerald500)
                            }

                            DropdownMenu(
                                expanded = expandedCurrency,
                                onDismissRequest = { expandedCurrency = false },
                                offset = DpOffset(x = (-90).dp, y = 4.dp),
                                modifier = Modifier
                                    .widthIn(min = 180.dp, max = 230.dp)
                                    .heightIn(max = 280.dp)
                                    .background(Color(0xFF0F172A))
                                    .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(12.dp))
                            ) {
                                currenciesToShow.forEach { curr ->
                                    val isSelected = currency.equals(curr.code, ignoreCase = true)
                                    DropdownMenuItem(
                                        text = {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Row(
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                                ) {
                                                    Text(curr.flag, fontSize = 16.sp)
                                                    Column {
                                                        Text(
                                                            "${curr.code} — ${curr.name}",
                                                            color = if (isSelected) Emerald500 else Color.White,
                                                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                                                            fontSize = 13.sp
                                                        )
                                                        Text(
                                                            "Símbolo: ${curr.symbol}",
                                                            color = Color.White.copy(alpha = 0.5f),
                                                            fontSize = 11.sp
                                                        )
                                                    }
                                                }
                                                if (isSelected) {
                                                    Icon(
                                                        Icons.Default.Check,
                                                        contentDescription = null,
                                                        tint = Emerald500,
                                                        modifier = Modifier.size(16.dp)
                                                    )
                                                }
                                            }
                                        },
                                        onClick = {
                                            currency = curr.code
                                            expandedCurrency = false
                                        }
                                    )
                                }
                                Spacer(modifier = Modifier.height(16.dp))
                            }
                        }
                    }
                }

                // Billing Day and Frequency
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            "DÍA DE COBRO", 
                            fontSize = 11.sp, 
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.6f),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        OutlinedTextField(
                            value = billingDay,
                            onValueChange = { billingDay = it },
                            placeholder = { Text("1-31", color = Color.White.copy(alpha = 0.35f)) },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            shape = RoundedCornerShape(14.dp),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = Slate950.copy(alpha = 0.35f),
                                unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                                focusedBorderColor = Emerald500,
                                unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White,
                                focusedPlaceholderColor = Color.White.copy(alpha = 0.35f),
                                unfocusedPlaceholderColor = Color.White.copy(alpha = 0.35f),
                                cursorColor = Emerald500
                            )
                        )
                    }

                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            "FRECUENCIA", 
                            fontSize = 11.sp, 
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.6f),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(56.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(Slate950.copy(alpha = 0.35f))
                                .border(
                                    1.dp,
                                    if (expandedFrequency) Emerald500 else Color.White.copy(alpha = 0.15f),
                                    RoundedCornerShape(14.dp)
                                )
                                .clickable { expandedFrequency = true }
                                .padding(horizontal = 14.dp),
                            contentAlignment = Alignment.CenterStart
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    if (frequency == "monthly") "Mensual" else "Anual", 
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White,
                                    fontSize = 13.sp
                                )
                                Icon(Icons.Default.ArrowDropDown, contentDescription = null, tint = Emerald500)
                            }

                            DropdownMenu(
                                expanded = expandedFrequency,
                                onDismissRequest = { expandedFrequency = false },
                                offset = DpOffset(x = (-30).dp, y = 4.dp),
                                modifier = Modifier
                                    .widthIn(min = 140.dp, max = 180.dp)
                                    .background(Color(0xFF0F172A))
                                    .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(12.dp))
                            ) {
                                frequencies.forEach { freq ->
                                    val isSelected = frequency == freq
                                    DropdownMenuItem(
                                        text = { 
                                            Text(
                                                if (freq == "monthly") "Mensual" else "Anual",
                                                color = if (isSelected) Emerald500 else Color.White,
                                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                                                fontSize = 13.sp,
                                                fontFamily = BrandMediumFont
                                            ) 
                                        },
                                        onClick = {
                                            frequency = freq
                                            expandedFrequency = false
                                        }
                                    )
                                }
                            }
                        }
                    }
                }

                // Billing Month (visible only if frequency is Yearly) - Selector Desplegable de Meses
                AnimatedVisibility(visible = frequency == "yearly") {
                    Column {
                        Text(
                            "MES DE COBRO", 
                            fontSize = 11.sp, 
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.6f),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        val currentMonthInt = billingMonth.toIntOrNull() ?: 1
                        val currentMonthName = months.find { it.first == currentMonthInt }?.second ?: "Enero"

                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(56.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(Slate950.copy(alpha = 0.35f))
                                .border(
                                    1.dp,
                                    if (expandedMonth) Emerald500 else Color.White.copy(alpha = 0.15f),
                                    RoundedCornerShape(14.dp)
                                )
                                .clickable { expandedMonth = true }
                                .padding(horizontal = 14.dp),
                            contentAlignment = Alignment.CenterStart
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Text("🗓️", fontSize = 16.sp)
                                    Text(
                                        "$currentMonthInt. $currentMonthName",
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White,
                                        fontSize = 13.sp,
                                        fontFamily = BrandMediumFont
                                    )
                                }
                                Icon(Icons.Default.ArrowDropDown, contentDescription = null, tint = Emerald500)
                            }

                            DropdownMenu(
                                expanded = expandedMonth,
                                onDismissRequest = { expandedMonth = false },
                                offset = DpOffset(x = (-90).dp, y = 4.dp),
                                modifier = Modifier
                                    .widthIn(min = 200.dp, max = 240.dp)
                                    .heightIn(max = 280.dp)
                                    .background(Color(0xFF0F172A))
                                    .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(12.dp))
                            ) {
                                months.forEach { (num, name) ->
                                    val isSelected = currentMonthInt == num
                                    DropdownMenuItem(
                                        text = {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(
                                                    "$num. $name",
                                                    color = if (isSelected) Emerald500 else Color.White,
                                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                                                    fontSize = 13.sp,
                                                    fontFamily = BrandMediumFont
                                                )
                                                if (isSelected) {
                                                    Icon(
                                                        Icons.Default.Check,
                                                        contentDescription = null,
                                                        tint = Emerald500,
                                                        modifier = Modifier.size(16.dp)
                                                    )
                                                }
                                            }
                                        },
                                        onClick = {
                                            billingMonth = num.toString()
                                            expandedMonth = false
                                        }
                                    )
                                }
                                Spacer(modifier = Modifier.height(16.dp))
                            }
                        }
                    }
                }

                // Category selector
                Column {
                    Text(
                        "CATEGORÍA", 
                        fontSize = 11.sp, 
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(Slate950.copy(alpha = 0.35f))
                            .border(
                                1.dp,
                                if (expandedCategory) Emerald500 else Color.White.copy(alpha = 0.15f),
                                RoundedCornerShape(14.dp)
                            )
                            .clickable { expandedCategory = true }
                            .padding(horizontal = 14.dp, vertical = 12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                selectedCategory?.let { cat ->
                                    val catColor = parseHexColor(cat.color)
                                    Box(
                                        modifier = Modifier
                                            .size(28.dp)
                                            .clip(CircleShape)
                                            .background(catColor.copy(alpha = 0.25f)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(getEmojiForCategoryIcon(cat.icon), fontSize = 14.sp)
                                    }
                                    Text(
                                        cat.name,
                                        color = Color.White,
                                        fontFamily = BrandMediumFont,
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                } ?: Text(
                                    "Seleccionar categoría", 
                                    color = Color.White.copy(alpha = 0.45f),
                                    fontSize = 14.sp
                                )
                            }
                            Icon(Icons.Default.ArrowDropDown, contentDescription = null, tint = Emerald500)
                        }

                        DropdownMenu(
                            expanded = expandedCategory,
                            onDismissRequest = { expandedCategory = false },
                            offset = DpOffset(x = 0.dp, y = 4.dp),
                            modifier = Modifier
                                .widthIn(min = 260.dp, max = 340.dp)
                                .heightIn(max = 280.dp)
                                .background(Color(0xFF0F172A))
                                .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(14.dp))
                        ) {
                            if (categories.isEmpty()) {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(16.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        "No hay categorías disponibles",
                                        color = Color.White.copy(alpha = 0.5f),
                                        fontSize = 12.sp,
                                        fontFamily = BrandMediumFont
                                    )
                                }
                            } else {
                                categories.forEach { cat ->
                                    DropdownMenuItem(
                                        text = {
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                                            ) {
                                                Box(
                                                    modifier = Modifier
                                                        .size(28.dp)
                                                        .clip(CircleShape)
                                                        .background(parseHexColor(cat.color).copy(alpha = 0.25f)),
                                                    contentAlignment = Alignment.Center
                                                ) {
                                                    Text(getEmojiForCategoryIcon(cat.icon), fontSize = 13.sp)
                                                }
                                                Text(
                                                    cat.name,
                                                    color = Color.White,
                                                    fontSize = 13.sp,
                                                    fontFamily = BrandMediumFont
                                                )
                                            }
                                        },
                                        onClick = {
                                            selectedCategory = cat
                                            expandedCategory = false
                                        }
                                    )
                                }
                                // Espaciador dinámico para que la última categoría NUNCA quede cortada en el scroll
                                Spacer(modifier = Modifier.height(24.dp))
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val finalAmt = amount.toDoubleOrNull()
                    val finalDay = billingDay.toIntOrNull()
                    val catId = selectedCategory?.id
                    val descriptionVal = description.trim()

                    if (descriptionVal.isNotEmpty() && finalAmt != null && finalAmt > 0 && finalDay != null && finalDay in 1..31 && catId != null) {
                        val finalMonth = if (frequency == "yearly") billingMonth.toIntOrNull() else null
                        onConfirm(descriptionVal, finalAmt, finalDay, finalMonth, frequency, active, currency, catId, world)
                    }
                },
                enabled = description.trim().isNotEmpty() &&
                        amount.toDoubleOrNull() != null && (amount.toDoubleOrNull() ?: 0.0) > 0.0 &&
                        billingDay.toIntOrNull() != null && (billingDay.toIntOrNull() ?: 0) in 1..31 &&
                        selectedCategory != null,
                colors = ButtonDefaults.buttonColors(
                    containerColor = Emerald500,
                    disabledContainerColor = Emerald500.copy(alpha = 0.3f),
                    disabledContentColor = Color.White.copy(alpha = 0.5f)
                ),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text(
                    if (isEdit) "Guardar Cambios" else "Crear Suscripción", 
                    fontFamily = BrandMediumFont,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar", fontFamily = BrandMediumFont, color = Color.White.copy(alpha = 0.7f))
            }
        }
    )
}

@Composable
fun SubscriptionPaymentDialog(
    sub: Subscription,
    accounts: List<Account>,
    onDismiss: () -> Unit,
    onConfirm: (accountId: String, amount: Double) -> Unit
) {
    var selectedAccount by remember { mutableStateOf(accounts.firstOrNull()) }
    var amount by remember { mutableStateOf(sub.amount.toString()) }
    var expandedAccount by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Color(0xFF1E293B),
        shape = RoundedCornerShape(24.dp),
        title = { 
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(CircleShape)
                        .background(Emerald500.copy(alpha = 0.2f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.Payments,
                        contentDescription = null,
                        tint = Emerald500,
                        modifier = Modifier.size(20.dp)
                    )
                }
                Text(
                    "Registrar Pago", 
                    fontFamily = BrandTitleFont, 
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
            }
        },
        text = {
            Column(
                modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Text(
                    text = "Registrarás el pago de '${sub.description}' como una transacción de egreso.",
                    fontSize = 13.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.7f)
                )

                // Amount field
                Column {
                    Text(
                        "IMPORTE A PAGAR", 
                        fontSize = 11.sp, 
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = amount,
                        onValueChange = { amount = it },
                        placeholder = { Text("0.00", color = Color.White.copy(alpha = 0.35f)) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        shape = RoundedCornerShape(14.dp),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = Slate950.copy(alpha = 0.35f),
                            unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                            focusedBorderColor = Emerald500,
                            unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            focusedPlaceholderColor = Color.White.copy(alpha = 0.35f),
                            unfocusedPlaceholderColor = Color.White.copy(alpha = 0.35f),
                            cursorColor = Emerald500
                        )
                    )
                }

                // Account selector
                Column {
                    Text(
                        "CUENTA DE CARGO", 
                        fontSize = 11.sp, 
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(Slate950.copy(alpha = 0.35f))
                            .border(
                                1.dp,
                                if (expandedAccount) Emerald500 else Color.White.copy(alpha = 0.15f),
                                RoundedCornerShape(14.dp)
                            )
                            .clickable { expandedAccount = true }
                            .padding(horizontal = 14.dp, vertical = 14.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                selectedAccount?.name ?: "Seleccionar cuenta",
                                color = if (selectedAccount != null) Color.White else Color.White.copy(alpha = 0.45f),
                                fontSize = 14.sp
                            )
                            Icon(Icons.Default.ArrowDropDown, contentDescription = null, tint = Emerald500)
                        }

                        DropdownMenu(
                            expanded = expandedAccount,
                            onDismissRequest = { expandedAccount = false },
                            modifier = Modifier
                                .widthIn(min = 260.dp, max = 320.dp)
                                .background(Color(0xFF0F172A))
                                .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(12.dp))
                        ) {
                            accounts.forEach { acc ->
                                DropdownMenuItem(
                                    text = { 
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(acc.name, color = Color.White, fontWeight = FontWeight.Medium)
                                            Text(
                                                formatCurrencyExplicit(acc.balance ?: 0.0, acc.currency ?: "PEN"),
                                                color = Emerald500,
                                                fontSize = 12.sp
                                            )
                                        }
                                    },
                                    onClick = {
                                        selectedAccount = acc
                                        expandedAccount = false
                                    }
                                )
                            }
                        }
                    }
                }

                val amtVal = amount.toDoubleOrNull() ?: 0.0
                val balanceCheck = if (selectedAccount != null && amtVal > 0.0) {
                    lat.contro.app.util.BalanceValidator.validateSufficientBalance(
                        account = selectedAccount,
                        amount = amtVal,
                        transactionCurrency = sub.currency
                    )
                } else null

                if (balanceCheck != null && !balanceCheck.isValid) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFFEF4444).copy(alpha = 0.15f))
                            .border(1.dp, Color(0xFFEF4444).copy(alpha = 0.4f), RoundedCornerShape(12.dp))
                            .padding(12.dp)
                    ) {
                        Text(
                            text = balanceCheck.errorMessage ?: "Saldo insuficiente en la cuenta seleccionada",
                            color = Color(0xFFFCA5A5),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium,
                            lineHeight = 16.sp
                        )
                    }
                }
            }
        },
        confirmButton = {
            val accId = selectedAccount?.id
            val amtVal = amount.toDoubleOrNull() ?: 0.0
            val balanceCheck = if (selectedAccount != null && amtVal > 0.0) {
                lat.contro.app.util.BalanceValidator.validateSufficientBalance(
                    account = selectedAccount,
                    amount = amtVal,
                    transactionCurrency = sub.currency
                )
            } else null
            val isBalanceValid = balanceCheck == null || balanceCheck.isValid

            Button(
                onClick = {
                    if (accId != null && amtVal > 0.0 && isBalanceValid) {
                        onConfirm(accId, amtVal)
                    }
                },
                enabled = selectedAccount != null && amtVal > 0.0 && isBalanceValid,
                colors = ButtonDefaults.buttonColors(
                    containerColor = Emerald500,
                    disabledContainerColor = Emerald500.copy(alpha = 0.3f),
                    disabledContentColor = Color.White.copy(alpha = 0.5f)
                ),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text("Confirmar Pago", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold, color = Color.White)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar", fontFamily = BrandMediumFont, color = Color.White.copy(alpha = 0.7f))
            }
        }
    )
}

private fun formatCurrencyExplicit(amount: Double, code: String): String {
    return lat.contro.app.domain.model.AppCurrencies.format(amount, code)
}
