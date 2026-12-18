package lat.contro.app.ui.budgets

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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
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
import lat.contro.app.domain.model.Budget
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.data.repository.BudgetRepository
import lat.contro.app.ui.theme.*
import lat.contro.app.ui.auth.*
import lat.contro.app.ui.dashboard.PartnerState
import lat.contro.app.ui.stats.components.getEmojiForCategoryIcon
import lat.contro.app.ui.stats.components.parseHexColor
import java.text.NumberFormat
import java.time.LocalDate
import java.util.Locale

private val monthNames = listOf(
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
)

private fun formatMonthString(dateStr: String): String {
    return try {
        val date = LocalDate.parse(dateStr)
        val monthName = monthNames[date.monthValue - 1]
        "$monthName ${date.year}"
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
fun BudgetsScreen(
    onNavigateBack: () -> Unit,
    viewModel: BudgetsViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    val isLoading by viewModel.isLoading.collectAsState()
    val partnerState by viewModel.partnerState.collectAsState()
    val selectedMonth by viewModel.selectedMonth.collectAsState()
    val budgets by viewModel.budgets.collectAsState()
    val ownerFilter by viewModel.ownerFilter.collectAsState()
    val expenseCategories by viewModel.expenseCategories.collectAsState()
    val availableCurrencies by viewModel.availableCurrencies.collectAsState()
    val isFreeTier by viewModel.isFreeTier.collectAsState()

    var showCreateDialog by remember { mutableStateOf(false) }
    var showLimitDialog by remember { mutableStateOf(false) }
    var editingBudget by remember { mutableStateOf<Budget?>(null) }
    var showDeleteConfirmDialog by remember { mutableStateOf<Budget?>(null) }
    var searchQuery by remember { mutableStateOf("") }

    LaunchedEffect(Unit) {
        viewModel.fetchBudgets()
    }

    val filteredBudgets = remember(budgets, searchQuery) {
        if (searchQuery.isBlank()) budgets
        else budgets.filter { (it.category?.name ?: "").contains(searchQuery, ignoreCase = true) }
    }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            TopAppBar(
                title = { Text("Presupuestos Mensuales", fontFamily = BrandMediumFont, fontSize = 20.sp, color = Color.White) },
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
                    if (isFreeTier && budgets.size >= 3) {
                        showLimitDialog = true
                    } else {
                        editingBudget = null
                        showCreateDialog = true
                    }
                },
                containerColor = Emerald500,
                contentColor = Color.White,
                shape = RoundedCornerShape(16.dp)
            ) {
                Icon(Icons.Default.Add, contentDescription = "Nuevo Presupuesto")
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

            // 1. Selector de Mes
            MonthSelectorHeader(
                selectedMonth = selectedMonth,
                onPreviousMonth = { viewModel.changeMonth(-1) },
                onNextMonth = { viewModel.changeMonth(1) }
            )

            // 2. Selector de Propietario (si hay pareja vinculada en cuenta mancomunada)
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

            // 2c. Buscador por Categoría
            if (budgets.isNotEmpty()) {
                Spacer(modifier = Modifier.height(10.dp))
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = {
                        Text(
                            text = "Buscar por categoría...",
                            color = Color.White.copy(alpha = 0.4f),
                            fontSize = 13.sp,
                            fontFamily = BrandNormalFont
                        )
                    },
                    leadingIcon = {
                        Icon(
                            imageVector = Icons.Default.Search,
                            contentDescription = "Buscar",
                            tint = Color.White.copy(alpha = 0.5f),
                            modifier = Modifier.size(18.dp)
                        )
                    },
                    trailingIcon = {
                        if (searchQuery.isNotBlank()) {
                            IconButton(onClick = { searchQuery = "" }) {
                                Icon(
                                    imageVector = Icons.Default.Close,
                                    contentDescription = "Limpiar",
                                    tint = Color.White.copy(alpha = 0.5f),
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                        }
                    },
                    singleLine = true,
                    shape = RoundedCornerShape(16.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = Slate900.copy(alpha = 0.7f),
                        unfocusedContainerColor = Slate900.copy(alpha = 0.5f),
                        focusedBorderColor = Emerald500,
                        unfocusedBorderColor = Color.White.copy(alpha = 0.12f),
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        cursorColor = Emerald500
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                        .height(52.dp)
                )
            }

            Spacer(modifier = Modifier.height(8.dp))

            // 3. Lista de Presupuestos
            if (budgets.isEmpty()) {
                EmptyBudgetsState(
                    onNewBudgetClick = {
                        if (isFreeTier && budgets.size >= 3) {
                            showLimitDialog = true
                        } else {
                            editingBudget = null
                            showCreateDialog = true
                        }
                    }
                )
            } else if (filteredBudgets.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(32.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "No se encontraron presupuestos para '$searchQuery'",
                        color = Color.White.copy(alpha = 0.5f),
                        fontSize = 14.sp,
                        fontFamily = BrandNormalFont,
                        textAlign = TextAlign.Center
                    )
                }
            } else {
                LazyColumn(
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 120.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                    modifier = Modifier.fillMaxSize()
                ) {
                    items(filteredBudgets, key = { it.id }) { budget ->
                        BudgetListItemCard(
                            budget = budget,
                            partnerState = partnerState,
                            onEditClick = {
                                editingBudget = budget
                                showCreateDialog = true
                            },
                            onDeleteClick = {
                                showDeleteConfirmDialog = budget
                            }
                        )
                    }
                }
            }
        }

        // Diálogos de creación y edición
        if (showCreateDialog) {
            BudgetUpsertDialog(
                budget = editingBudget,
                categories = expenseCategories,
                availableCurrencies = availableCurrencies,
                partnerState = partnerState,
                onDismiss = { showCreateDialog = false },
                onConfirm = { categoryId, amount, currency, world ->
                    viewModel.upsertBudget(
                        categoryId = categoryId,
                        amount = amount,
                        currency = currency,
                        world = world,
                        budgetId = editingBudget?.id
                    )
                    showCreateDialog = false
                    Toast.makeText(
                        context,
                        if (editingBudget == null) "Presupuesto creado" else "Presupuesto actualizado",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            )
        }

        // Confirmar eliminación
        showDeleteConfirmDialog?.let { budget ->
            AlertDialog(
                onDismissRequest = { showDeleteConfirmDialog = null },
                containerColor = Color(0xFF1E293B),
                shape = RoundedCornerShape(20.dp),
                title = { 
                    Text(
                        "Eliminar Presupuesto", 
                        fontFamily = BrandTitleFont,
                        fontSize = 18.sp,
                        color = Color.White,
                        fontWeight = FontWeight.Bold
                    ) 
                },
                text = { 
                    Text(
                        "¿Estás seguro de que quieres eliminar el presupuesto para la categoría '${budget.category?.name ?: "Sin categoría"}'?", 
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = 0.8f),
                        fontSize = 14.sp
                    ) 
                },
                confirmButton = {
                    Button(
                        onClick = {
                            viewModel.deleteBudget(budget.id)
                            showDeleteConfirmDialog = null
                            Toast.makeText(context, "Presupuesto eliminado", Toast.LENGTH_SHORT).show()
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
        // Diálogo de Límite del Plan Básico (Silent Tiering)
        if (showLimitDialog) {
            AlertDialog(
                onDismissRequest = { showLimitDialog = false },
                containerColor = Color(0xFF1E293B),
                shape = RoundedCornerShape(20.dp),
                title = {
                    Text(
                        "Límite de Presupuestos (3/3)",
                        fontFamily = BrandTitleFont,
                        fontSize = 18.sp,
                        color = Color.White,
                        fontWeight = FontWeight.Bold
                    )
                },
                text = {
                    Text(
                        "En el Plan Básico puedes gestionar hasta 3 presupuestos de categorías activas simultáneamente por mes.",
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = 0.85f),
                        fontSize = 14.sp
                    )
                },
                confirmButton = {
                    Button(
                        onClick = { showLimitDialog = false },
                        colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Text("Entendido", fontFamily = BrandMediumFont, color = Color.White, fontWeight = FontWeight.Bold)
                    }
                }
            )
        }
        } // close AuroraBackground
    }
}

@Composable
fun MonthSelectorHeader(
    selectedMonth: String,
    onPreviousMonth: () -> Unit,
    onNextMonth: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 8.dp)
            .background(Slate900.copy(alpha = 0.75f), RoundedCornerShape(18.dp))
            .border(1.2.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(18.dp))
            .padding(8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        IconButton(onClick = onPreviousMonth) {
            Icon(Icons.Default.ChevronLeft, contentDescription = "Mes Anterior", tint = Emerald500)
        }

        Text(
            text = formatMonthString(selectedMonth).uppercase(),
            fontFamily = BrandMediumFont,
            fontSize = 16.sp,
            color = Color.White,
            textAlign = TextAlign.Center,
            modifier = Modifier.weight(1f)
        )

        IconButton(onClick = onNextMonth) {
            Icon(Icons.Default.ChevronRight, contentDescription = "Mes Siguiente", tint = Emerald500)
        }
    }
}

@Composable
fun BudgetListItemCard(
    budget: Budget,
    partnerState: PartnerState,
    onEditClick: () -> Unit,
    onDeleteClick: () -> Unit
) {
    val category = budget.category
    val catColor = parseHexColor(category?.color)
    val percentage = budget.percentage

    val isMine = budget.userId == partnerState.userId
    val isJoint = budget.world.equals("joint", ignoreCase = true)
    val canManage = isJoint || isMine

    var isExpanded by remember { mutableStateOf(false) }

    val progressColor = when {
        percentage >= 90.0 -> Color(0xFFE53935)
        percentage >= 80.0 -> Color(0xFFFFB300)
        else -> Emerald500
    }

    // Badge styling
    val badgeLabel = when {
        isJoint -> "👥 COMPARTIDO"
        isMine -> {
            val myFirstName = partnerState.userName.split(" ").firstOrNull()?.uppercase() ?: "TÚ"
            "👤 $myFirstName"
        }
        else -> {
            val partnerFirstName = (partnerState.partnerName ?: "PAREJA").split(" ").firstOrNull()?.uppercase() ?: "PAREJA"
            "👤 $partnerFirstName"
        }
    }

    val (badgeBgColor, badgeTextColor, badgeBorderColor) = when {
        isJoint -> Triple(
            Color(0xFF6366F1).copy(alpha = 0.15f),
            Color(0xFF818CF8),
            Color(0xFF6366F1).copy(alpha = 0.35f)
        )
        isMine -> Triple(
            Color(0xFF2563EB).copy(alpha = 0.15f),
            Color(0xFF60A5FA),
            Color(0xFF2563EB).copy(alpha = 0.35f)
        )
        else -> Triple(
            Color(0xFF9333EA).copy(alpha = 0.15f),
            Color(0xFFC084FC),
            Color(0xFF9333EA).copy(alpha = 0.35f)
        )
    }

    val cardBorderColor = if (isExpanded) {
        Emerald500.copy(alpha = 0.75f)
    } else {
        Color.White.copy(alpha = 0.15f)
    }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(Color(0xFF0F172A).copy(alpha = 0.82f))
            .border(1.2.dp, cardBorderColor, RoundedCornerShape(18.dp))
            .clickable { isExpanded = !isExpanded }
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            // Header: Icono + Categoría | Propietario + Flecha
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    modifier = Modifier.weight(1f, fill = false),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(CircleShape)
                            .background(catColor.copy(alpha = 0.15f)),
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
                            text = category?.name ?: "Sin categoría",
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 15.sp,
                            color = Color.White
                        )
                        Text(
                            text = "${percentage.toInt()}% consumido",
                            fontSize = 11.sp,
                            color = progressColor,
                            fontFamily = BrandMediumFont
                        )
                    }
                }

                // Esquina superior derecha: Etiqueta del propietario + Flecha
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    // Badge del propietario (si hay pareja o si es mancomunado/personal)
                    if (partnerState.partnerId != null || isJoint) {
                        Surface(
                            color = badgeBgColor,
                            shape = RoundedCornerShape(6.dp),
                            border = BorderStroke(1.dp, badgeBorderColor)
                        ) {
                            Text(
                                text = badgeLabel,
                                fontSize = 9.sp,
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.Bold,
                                color = badgeTextColor,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }

                    // Flecha desplegable hacia abajo / arriba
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

            // Datos de Progreso y Montos (Límite y Gastado)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = "Límite: ${formatCurrencyExplicit(budget.amount, budget.currency)}",
                    fontSize = 13.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.7f)
                )
                Text(
                    text = "Gastado: ${formatCurrencyExplicit(budget.spent, budget.currency)}",
                    fontSize = 13.sp,
                    fontFamily = BrandMediumFont,
                    color = progressColor
                )
            }

            // Barra de Progreso
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(6.dp)
                    .clip(CircleShape)
                    .background(Color.White.copy(alpha = 0.1f))
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth(fraction = (percentage / 100.0).toFloat().coerceIn(0f, 1f))
                        .fillMaxHeight()
                        .clip(CircleShape)
                        .background(progressColor)
                )
            }

            val remaining = budget.amount - budget.spent
            Text(
                text = if (remaining >= 0) "Restan: ${formatCurrencyExplicit(remaining, budget.currency)}" else "Excedido por: ${formatCurrencyExplicit(-remaining, budget.currency)}",
                fontSize = 11.sp,
                fontFamily = BrandNormalFont,
                color = if (remaining >= 0) Color.White.copy(alpha = 0.6f) else Color(0xFFEF4444),
                textAlign = TextAlign.End,
                modifier = Modifier.fillMaxWidth()
            )

            // Panel desplegable con las opciones / aviso solo lectura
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
                        // Aviso de solo lectura dentro de los detalles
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
                    } else {
                        // Botones de acción organizados
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            // 1. EDITAR
                            BudgetActionChip(
                                icon = Icons.Default.Edit,
                                label = "Editar",
                                containerColor = Color(0xFF2563EB).copy(alpha = 0.15f),
                                contentColor = Color(0xFF60A5FA),
                                borderColor = Color(0xFF3B82F6).copy(alpha = 0.4f),
                                onClick = onEditClick
                            )

                            // 2. ELIMINAR
                            BudgetActionChip(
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
private fun BudgetActionChip(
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
fun EmptyBudgetsState(onNewBudgetClick: () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Box(
                modifier = Modifier
                    .size(80.dp)
                    .clip(CircleShape)
                    .background(Slate900.copy(alpha = 0.5f))
                    .border(1.dp, Color.White.copy(alpha = 0.1f), CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Default.Savings,
                    contentDescription = null,
                    modifier = Modifier.size(40.dp),
                    tint = Emerald500.copy(alpha = 0.8f)
                )
            }

            Spacer(modifier = Modifier.height(20.dp))

            Text(
                text = "Sin presupuestos este mes",
                fontSize = 18.sp,
                fontFamily = BrandMediumFont,
                color = Color.White
            )

            Spacer(modifier = Modifier.height(8.dp))

            Text(
                text = "Define límites inteligentes por categoría para controlar tus gastos y ahorrar más.",
                fontSize = 13.sp,
                fontFamily = BrandNormalFont,
                color = Color.White.copy(alpha = 0.6f),
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(horizontal = 24.dp)
            )

            Spacer(modifier = Modifier.height(24.dp))

            Button(
                onClick = onNewBudgetClick,
                colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                shape = RoundedCornerShape(12.dp)
            ) {
                Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text("Crear Presupuesto", fontFamily = BrandMediumFont)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BudgetUpsertDialog(
    budget: Budget?,
    categories: List<Category>,
    availableCurrencies: List<String>,
    partnerState: PartnerState,
    onDismiss: () -> Unit,
    onConfirm: (categoryId: String, amount: Double, currency: String, world: String) -> Unit
) {
    val isEdit = budget != null
    var selectedCategory by remember { mutableStateOf(budget?.category ?: categories.firstOrNull()) }
    var amount by remember { mutableStateOf(budget?.amount?.let { it.toString() } ?: "") }
    var currency by remember(budget, availableCurrencies) { 
        mutableStateOf(budget?.currency ?: availableCurrencies.firstOrNull() ?: "PEN") 
    }
    var world by remember { mutableStateOf(budget?.world ?: "personal") }

    var expandedCategory by remember { mutableStateOf(false) }
    var expandedCurrency by remember { mutableStateOf(false) }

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
                        imageVector = Icons.Default.Savings,
                        contentDescription = null,
                        tint = Emerald500,
                        modifier = Modifier.size(20.dp)
                    )
                }
                Text(
                    text = if (isEdit) "Editar Presupuesto" else "Nuevo Presupuesto",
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
                    .padding(vertical = 4.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                // Selector de Ámbito (Personal vs Compartido) si tiene pareja activa
                if (partnerState.partnerId != null) {
                    Column {
                        Text(
                            text = "ÁMBITO DEL LÍMITE",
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
                            // Opción Personal
                            val isPersonalSelected = world == "personal"
                            val myFirstName = partnerState.userName.split(" ").firstOrNull() ?: "Mí"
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

                            // Opción Compartido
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

                // Category Selector Dropdown
                Column {
                    Text(
                        "CATEGORÍA", 
                        fontSize = 11.sp, 
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(6.dp))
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
                            modifier = Modifier
                                .widthIn(min = 240.dp, max = 290.dp)
                                .heightIn(max = 340.dp)
                                .background(Color(0xFF0F172A))
                                .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(12.dp))
                        ) {
                            categories.forEach { cat ->
                                DropMenuItem(cat = cat) {
                                    selectedCategory = cat
                                    expandedCategory = false
                                }
                            }
                            Spacer(modifier = Modifier.height(24.dp))
                        }
                    }
                }

                // Currency and Amount selector
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Column(modifier = Modifier.weight(1.4f)) {
                        Text(
                            "MONTO LÍMITE", 
                            fontSize = 11.sp, 
                            fontFamily = BrandMediumFont, 
                            fontWeight = FontWeight.Bold, 
                            color = Color.White.copy(alpha = 0.6f), 
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(6.dp))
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
                        Spacer(modifier = Modifier.height(6.dp))
                        val currenciesToShow = remember(availableCurrencies, budget?.currency) {
                            val list = availableCurrencies.map { it.uppercase() }.toMutableList()
                            budget?.currency?.let {
                                if (it.isNotBlank() && !list.contains(it.uppercase())) {
                                    list.add(it.uppercase())
                                }
                            }
                            if (list.isEmpty()) list.add("PEN")
                            list.distinct().map { AppCurrencies.findByCode(it) }
                        }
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
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val catId = selectedCategory?.id
                    val amtVal = amount.toDoubleOrNull()
                    if (catId != null && amtVal != null && amtVal > 0) {
                        onConfirm(catId, amtVal, currency, world)
                    }
                },
                enabled = selectedCategory != null && amount.toDoubleOrNull() != null && (amount.toDoubleOrNull() ?: 0.0) > 0.0,
                colors = ButtonDefaults.buttonColors(
                    containerColor = Emerald500,
                    disabledContainerColor = Emerald500.copy(alpha = 0.3f),
                    disabledContentColor = Color.White.copy(alpha = 0.5f)
                ),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text(
                    if (isEdit) "Guardar Cambios" else "Crear Presupuesto", 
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
private fun DropMenuItem(cat: Category, onClick: () -> Unit) {
    DropdownMenuItem(
        text = {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(26.dp)
                        .clip(CircleShape)
                        .background(parseHexColor(cat.color).copy(alpha = 0.25f)),
                    contentAlignment = Alignment.Center
                ) {
                    Text(getEmojiForCategoryIcon(cat.icon), fontSize = 12.sp)
                }
                Text(
                    cat.name, 
                    color = Color.White, 
                    fontSize = 13.sp, 
                    fontFamily = BrandMediumFont
                )
            }
        },
        onClick = onClick
    )
}

private fun formatCurrency(amount: Double): String {
    val format = NumberFormat.getCurrencyInstance(Locale("es", "PE"))
    // Custom replacement of PEN code with S/. symbol
    return format.format(amount).replace("PEN", "S/.").trim()
}

private fun formatCurrencyExplicit(amount: Double, code: String): String {
    return AppCurrencies.format(amount, code)
}
