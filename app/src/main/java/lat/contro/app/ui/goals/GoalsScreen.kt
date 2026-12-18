package lat.contro.app.ui.goals

import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.Goal
import lat.contro.app.domain.model.GoalLog
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.domain.model.AppCurrency
import lat.contro.app.ui.dashboard.PartnerState
import lat.contro.app.ui.theme.*
import lat.contro.app.ui.auth.*
import java.text.NumberFormat
import java.time.LocalDate
import java.util.Calendar
import java.util.Locale

private val monthNamesShort = listOf(
    "Ene", "Feb", "Mar", "Abr", "May", "Jun",
    "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"
)

private fun formatLocalDateString(dateStr: String?): String {
    if (dateStr.isNullOrBlank()) return "Sin fecha"
    return try {
        val date = LocalDate.parse(dateStr.split("T")[0])
        "${date.dayOfMonth} ${monthNamesShort[date.monthValue - 1]} ${date.year}"
    } catch (e: Exception) {
        dateStr
    }
}

private fun showAndroidDatePicker(context: android.content.Context, initialDate: String?, onDateSelected: (String) -> Unit) {
    val calendar = Calendar.getInstance()
    if (!initialDate.isNullOrBlank()) {
        try {
            val parsed = LocalDate.parse(initialDate.split("T")[0])
            calendar.set(parsed.year, parsed.monthValue - 1, parsed.dayOfMonth)
        } catch (e: Exception) {
            // Keep default
        }
    }
    android.app.DatePickerDialog(
        context,
        { _, year, month, dayOfMonth ->
            val formatted = String.format(Locale.getDefault(), "%04d-%02d-%02d", year, month + 1, dayOfMonth)
            onDateSelected(formatted)
        },
        calendar.get(Calendar.YEAR),
        calendar.get(Calendar.MONTH),
        calendar.get(Calendar.DAY_OF_MONTH)
    ).show()
}

private fun formatCurrencyExplicit(amount: Double, code: String): String {
    return lat.contro.app.domain.model.AppCurrencies.format(amount, code)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GoalsScreen(
    onNavigateBack: () -> Unit,
    viewModel: GoalsViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    val isLoading by viewModel.isLoading.collectAsState()
    val goals by viewModel.goals.collectAsState()
    val accounts by viewModel.accounts.collectAsState()
    val totalSaved by viewModel.totalSaved.collectAsState()
    val totalTarget by viewModel.totalTarget.collectAsState()
    val userCurrencies by viewModel.userCurrencies.collectAsState()
    val userBaseCurrency by viewModel.userBaseCurrency.collectAsState()
    val isFreeTier by viewModel.isFreeTier.collectAsState()

    val partnerState by viewModel.partnerState.collectAsState()
    val ownerFilter by viewModel.ownerFilter.collectAsState()

    var showCreateDialog by remember { mutableStateOf(false) }
    var showLimitDialog by remember { mutableStateOf(false) }
    var editingGoal by remember { mutableStateOf<Goal?>(null) }
    var selectedGoalForDetails by remember { mutableStateOf<Goal?>(null) }
    var showDeleteConfirmDialog by remember { mutableStateOf<Goal?>(null) }
    var showAddFundsDialog by remember { mutableStateOf<Goal?>(null) }
    var showWithdrawFundsDialog by remember { mutableStateOf<Goal?>(null) }
    var showPartnerAutoSaveDialog by remember { mutableStateOf<Goal?>(null) }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            TopAppBar(
                title = { Text("Metas de Ahorro", fontFamily = BrandMediumFont, fontSize = 20.sp, color = Color.White) },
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
                    if (isFreeTier && goals.size >= 3) {
                        showLimitDialog = true
                    } else {
                        editingGoal = null
                        showCreateDialog = true
                    }
                },
                containerColor = Emerald500,
                contentColor = Color.White,
                shape = RoundedCornerShape(16.dp)
            ) {
                Icon(Icons.Default.Add, contentDescription = "Nueva Meta")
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

            // Summary Card
            GoalsSummaryCard(totalSaved = totalSaved, totalTarget = totalTarget, baseCurrency = userBaseCurrency)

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

            if (goals.isEmpty()) {
                EmptyGoalsState(onNewGoalClick = {
                    if (isFreeTier && goals.size >= 3) {
                        showLimitDialog = true
                    } else {
                        editingGoal = null
                        showCreateDialog = true
                    }
                })
            } else {
                LazyColumn(
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                    modifier = Modifier.fillMaxSize()
                ) {
                    items(goals, key = { it.id }) { goal ->
                        GoalListItemCard(
                            goal = goal,
                            partnerState = partnerState,
                            onClick = {
                                viewModel.loadLogsForGoal(goal.id)
                                selectedGoalForDetails = goal
                            },
                            onAddFunds = { showAddFundsDialog = goal },
                            onWithdrawFunds = { showWithdrawFundsDialog = goal },
                            onEdit = {
                                editingGoal = goal
                                showCreateDialog = true
                            },
                            onDelete = { showDeleteConfirmDialog = goal },
                            onToggleWorld = { newWorld ->
                                viewModel.toggleGoalWorld(goal, newWorld)
                            },
                            onConfigurePartnerAutoSave = {
                                showPartnerAutoSaveDialog = goal
                            }
                        )
                    }
                }
            }
        } // close Column

        // Dialog for creation/edit
        if (showCreateDialog) {
            GoalUpsertDialog(
                goal = editingGoal,
                userCurrencies = userCurrencies,
                accounts = accounts,
                partnerState = partnerState,
                onDismiss = { showCreateDialog = false },
                onConfirm = { name, targetVal, deadline, emoji, currency, world, isAutoSave, autoSaveAmount, autoSaveFrequency, autoSaveDay, autoSaveAccountId ->
                    viewModel.upsertGoal(
                        id = editingGoal?.id,
                        name = name,
                        targetAmount = targetVal,
                        deadline = deadline,
                        emoji = emoji,
                        currency = currency,
                        world = world,
                        isAutoSave = isAutoSave,
                        autoSaveAmount = autoSaveAmount,
                        autoSaveFrequency = autoSaveFrequency,
                        autoSaveDay = autoSaveDay,
                        autoSaveAccountId = autoSaveAccountId
                    )
                    showCreateDialog = false
                    Toast.makeText(
                        context,
                        if (editingGoal == null) "Meta de ahorro creada \uD83D\uDE80" else "Meta de ahorro actualizada",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            )
        }

        // Dialog for partner auto-save
        showPartnerAutoSaveDialog?.let { goal ->
            PartnerAutoSaveDialog(
                goal = goal,
                accounts = accounts,
                partnerState = partnerState,
                onDismiss = { showPartnerAutoSaveDialog = null },
                onConfirm = { isAutoSave, amount, day, frequency, accountId ->
                    viewModel.updatePartnerAutoSave(
                        goal = goal,
                        isAutoSave = isAutoSave,
                        amount = amount,
                        day = day,
                        frequency = frequency,
                        accountId = accountId
                    )
                    showPartnerAutoSaveDialog = null
                    Toast.makeText(context, "Configuración de Auto-Ahorro guardada", Toast.LENGTH_SHORT).show()
                }
            )
        }

        // Dialog for details
        selectedGoalForDetails?.let { goal ->
            val logs by viewModel.selectedGoalLogs.collectAsState()
            val isMine = partnerState.userId.isBlank() || goal.userId == partnerState.userId
            val isPartner = partnerState.partnerId != null && !isMine
            GoalDetailsDialog(
                goal = goal,
                logs = logs,
                partnerState = partnerState,
                isReadOnly = isPartner,
                onDismiss = { selectedGoalForDetails = null },
                onEdit = {
                    selectedGoalForDetails = null
                    editingGoal = goal
                    showCreateDialog = true
                },
                onDelete = {
                    selectedGoalForDetails = null
                    showDeleteConfirmDialog = goal
                },
                onSync = {
                    viewModel.syncGoalBalance(goal.id)
                    Toast.makeText(context, "Sincronizando saldo...", Toast.LENGTH_SHORT).show()
                }
            )
        }

        // Delete confirm dialog
        showDeleteConfirmDialog?.let { goal ->
            AlertDialog(
                onDismissRequest = { showDeleteConfirmDialog = null },
                containerColor = Color(0xFF1E293B),
                shape = RoundedCornerShape(20.dp),
                title = { 
                    Text(
                        "Eliminar Meta", 
                        fontFamily = BrandTitleFont, 
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp,
                        color = Color.White
                    ) 
                },
                text = { 
                    Text(
                        "¿Estás seguro de que quieres eliminar la meta '${goal.name}' y todo su historial de aportes?", 
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = 0.8f),
                        fontSize = 14.sp
                    ) 
                },
                confirmButton = {
                    Button(
                        onClick = {
                            viewModel.deleteGoal(goal.id)
                            showDeleteConfirmDialog = null
                            Toast.makeText(context, "Meta eliminada", Toast.LENGTH_SHORT).show()
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444)),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Text("Eliminar", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold, color = Color.White)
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
                        "Límite de Metas (3/3)",
                        fontFamily = BrandTitleFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp,
                        color = Color.White
                    )
                },
                text = {
                    Text(
                        "En el Plan Básico puedes gestionar hasta 3 metas de ahorro activas simultáneamente.",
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
                        Text("Entendido", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold, color = Color.White)
                    }
                }
            )
        }

        // Add funds dialog
        showAddFundsDialog?.let { goal ->
            GoalAddFundsDialog(
                goal = goal,
                accounts = accounts,
                onDismiss = { showAddFundsDialog = null },
                onConfirm = { accountId, accountName, goalAmt, sourceAmt, currency, rate ->
                    viewModel.addMoneyToGoal(
                        goal = goal,
                        accountId = accountId,
                        accountName = accountName,
                        amountInGoalCurrency = goalAmt,
                        amountInSourceCurrency = sourceAmt,
                        sourceCurrency = currency,
                        exchangeRate = rate
                    )
                    showAddFundsDialog = null
                    Toast.makeText(context, "¡Aporte registrado!", Toast.LENGTH_SHORT).show()
                }
            )
        }

        // Withdraw funds dialog
        showWithdrawFundsDialog?.let { goal ->
            GoalWithdrawDialog(
                goal = goal,
                accounts = accounts,
                onDismiss = { showWithdrawFundsDialog = null },
                onConfirm = { accountId, accountName, goalAmt, destAmt, currency, rate ->
                    viewModel.withdrawFromGoal(
                        goal = goal,
                        accountId = accountId,
                        accountName = accountName,
                        amountInGoalCurrency = goalAmt,
                        amountInDestinationCurrency = destAmt,
                        destCurrency = currency,
                        exchangeRate = rate
                    )
                    showWithdrawFundsDialog = null
                    Toast.makeText(context, "¡Retiro registrado!", Toast.LENGTH_SHORT).show()
                }
            )
        }
        } // close AuroraBackground
    }
}

@Composable
fun GoalsSummaryCard(totalSaved: Double, totalTarget: Double, baseCurrency: String = "PEN") {
    val progress = if (totalTarget > 0.0) (totalSaved / totalTarget) else 0.0
    val progressPct = (progress * 100.0).coerceIn(0.0, 100.0)

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 8.dp),
        shape = RoundedCornerShape(24.dp),
        colors = CardDefaults.cardColors(containerColor = Color.Transparent)
    ) {
        Box(
            modifier = Modifier
                .background(Slate900.copy(alpha = 0.6f))
                .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(24.dp))
                .padding(20.dp)
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = "Ahorro Acumulado Total",
                            fontSize = 12.sp,
                            fontFamily = BrandMediumFont,
                            color = Color.White.copy(alpha = 0.7f)
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = formatCurrencyExplicit(totalSaved, baseCurrency),
                            fontSize = 28.sp,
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
                            Icons.Default.Star,
                            contentDescription = null,
                            tint = Emerald500,
                            modifier = Modifier.size(24.dp)
                        )
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Meta Global: ${formatCurrencyExplicit(totalTarget, baseCurrency)}",
                        fontSize = 12.sp,
                        color = Color.White.copy(alpha = 0.8f),
                        fontFamily = BrandMediumFont
                    )
                    Text(
                        text = "${String.format(Locale.getDefault(), "%.0f", progressPct)}%",
                        fontSize = 14.sp,
                        color = Emerald500,
                        fontFamily = BrandTitleFont
                    )
                }

                Spacer(modifier = Modifier.height(8.dp))

                // Custom premium progress bar
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                        .clip(RoundedCornerShape(4.dp))
                        .background(Color.White.copy(alpha = 0.1f))
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxHeight()
                            .fillMaxWidth(progress.toFloat().coerceIn(0f, 1f))
                            .clip(RoundedCornerShape(4.dp))
                            .background(Emerald500)
                    )
                }
            }
        }
    }
}

@Composable
fun GoalListItemCard(
    goal: Goal,
    partnerState: PartnerState,
    onClick: () -> Unit,
    onAddFunds: () -> Unit,
    onWithdrawFunds: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
    onToggleWorld: (String) -> Unit,
    onConfigurePartnerAutoSave: () -> Unit = {}
) {
    val progress = if (goal.targetAmount > 0.0) (goal.currentAmount / goal.targetAmount) else 0.0
    val progressPct = (progress * 100.0).coerceIn(0.0, 100.0)
    val isCompleted = goal.currentAmount >= goal.targetAmount

    val isJointMode = partnerState.partnerId != null
    val isMine = partnerState.userId.isBlank() || goal.userId == partnerState.userId
    val isJointGoal = goal.world.equals("joint", ignoreCase = true)
    val isReadOnly = isJointMode && !isMine

    var showMenu by remember { mutableStateOf(false) }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() },
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp),
        border = androidx.compose.foundation.BorderStroke(1.2.dp, Color.White.copy(alpha = 0.15f))
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp)
        ) {
            // Header Row: Emoji, Name, Badges, 3-dots Menu / ReadOnly Icon
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(CircleShape)
                            .background(
                                if (isJointGoal) Color(0xFF4F46E5).copy(alpha = 0.2f)
                                else if (isReadOnly) Color(0xFF9333EA).copy(alpha = 0.2f)
                                else Emerald500.copy(alpha = 0.15f)
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(goal.emoji ?: "🎯", fontSize = 22.sp)
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    Column {
                        Text(
                            text = goal.name,
                            fontFamily = BrandMediumFont,
                            fontSize = 16.sp,
                            color = Color.White
                        )
                        Spacer(modifier = Modifier.height(3.dp))
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            // Badge de Propietario / Ámbito
                            if (isJointMode) {
                                if (isMine) {
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(6.dp))
                                            .background(Color(0xFF1E3A8A).copy(alpha = 0.4f))
                                            .border(0.8.dp, Color(0xFF3B82F6).copy(alpha = 0.4f), RoundedCornerShape(6.dp))
                                            .padding(horizontal = 6.dp, vertical = 2.dp)
                                    ) {
                                        Text(
                                            "👤 ${partnerState.userName.uppercase()}",
                                            fontSize = 9.sp,
                                            fontFamily = BrandMediumFont,
                                            color = Color(0xFF60A5FA)
                                        )
                                    }
                                } else {
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(6.dp))
                                            .background(Color(0xFF581C87).copy(alpha = 0.4f))
                                            .border(0.8.dp, Color(0xFFA855F7).copy(alpha = 0.4f), RoundedCornerShape(6.dp))
                                            .padding(horizontal = 6.dp, vertical = 2.dp)
                                    ) {
                                        Text(
                                            "👤 ${(partnerState.partnerName ?: "PAREJA").uppercase()}",
                                            fontSize = 9.sp,
                                            fontFamily = BrandMediumFont,
                                            color = Color(0xFFC084FC)
                                        )
                                    }
                                }
                            }

                            if (isReadOnly) {
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(6.dp))
                                        .background(Slate900)
                                        .border(0.8.dp, Color.White.copy(alpha = 0.1f), RoundedCornerShape(6.dp))
                                        .padding(horizontal = 5.dp, vertical = 2.dp)
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(Icons.Default.Lock, contentDescription = null, tint = Color.White.copy(alpha = 0.5f), modifier = Modifier.size(9.dp))
                                        Spacer(modifier = Modifier.width(3.dp))
                                        Text(
                                            "Solo lectura",
                                            fontSize = 9.sp,
                                            fontFamily = BrandMediumFont,
                                            color = Color.White.copy(alpha = 0.6f)
                                        )
                                    }
                                }
                            }

                            Text(
                                text = "• ${formatLocalDateString(goal.deadline)}",
                                fontSize = 11.sp,
                                fontFamily = BrandNormalFont,
                                color = Color.White.copy(alpha = 0.5f)
                            )
                        }
                    }
                }

                // Top Right Action / Menu
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (isCompleted) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(Emerald500.copy(alpha = 0.15f))
                                .padding(horizontal = 8.dp, vertical = 4.dp)
                        ) {
                            Text(
                                "¡Meta Lograda!",
                                color = Emerald500,
                                fontSize = 10.sp,
                                fontFamily = BrandMediumFont
                            )
                        }
                    }

                    if (isReadOnly) {
                        // Solo lectura - candado discreto
                        IconButton(onClick = onClick) {
                            Icon(
                                Icons.Default.Lock,
                                contentDescription = "Solo lectura",
                                tint = Color.White.copy(alpha = 0.4f),
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    } else {
                        // Dueño o meta compartida: menú con opciones
                        Box {
                            IconButton(onClick = { showMenu = true }) {
                                Icon(
                                    Icons.Default.MoreVert,
                                    contentDescription = "Opciones",
                                    tint = Color.White.copy(alpha = 0.6f),
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                            DropdownMenu(
                                expanded = showMenu,
                                onDismissRequest = { showMenu = false }
                            ) {
                                DropdownMenuItem(
                                    text = { Text("Editar") },
                                    leadingIcon = { Icon(Icons.Default.Edit, contentDescription = null) },
                                    onClick = {
                                        showMenu = false
                                        onEdit()
                                    }
                                )
                                if (isJointMode && isMine) {
                                    if (!isJointGoal) {
                                        DropdownMenuItem(
                                            text = { Text("Hacer COMPARTIDO", color = Color(0xFF6366F1)) },
                                            leadingIcon = { Icon(Icons.Default.Share, contentDescription = null, tint = Color(0xFF6366F1)) },
                                            onClick = {
                                                showMenu = false
                                                onToggleWorld("joint")
                                            }
                                        )
                                    } else {
                                        DropdownMenuItem(
                                            text = { Text("Hacer PERSONAL", color = Color(0xFF3B82F6)) },
                                            leadingIcon = { Icon(Icons.Default.Person, contentDescription = null, tint = Color(0xFF3B82F6)) },
                                            onClick = {
                                                showMenu = false
                                                onToggleWorld("personal")
                                            }
                                        )
                                    }
                                }
                                DropdownMenuItem(
                                    text = { Text("Eliminar", color = MaterialTheme.colorScheme.error) },
                                    leadingIcon = { Icon(Icons.Default.Delete, contentDescription = null, tint = MaterialTheme.colorScheme.error) },
                                    onClick = {
                                        showMenu = false
                                        onDelete()
                                    }
                                )
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            // Amounts row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = "Ahorrado: ${formatCurrencyExplicit(goal.currentAmount, goal.currency)}",
                    fontSize = 13.sp,
                    fontFamily = BrandMediumFont,
                    color = if (isCompleted) Emerald500 else Color.White
                )
                Text(
                    text = "Objetivo: ${formatCurrencyExplicit(goal.targetAmount, goal.currency)} (${String.format(Locale.getDefault(), "%.0f", progressPct)}%)",
                    fontSize = 12.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.6f)
                )
            }

            Spacer(modifier = Modifier.height(8.dp))

            // Progress bar
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(6.dp)
                    .clip(RoundedCornerShape(3.dp))
                    .background(Color.White.copy(alpha = 0.1f))
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxHeight()
                        .fillMaxWidth(progress.toFloat().coerceIn(0f, 1f))
                        .clip(RoundedCornerShape(3.dp))
                        .background(
                            if (isCompleted) Emerald500
                            else if (isJointGoal) Color(0xFF6366F1)
                            else Emerald500
                        )
                )
            }

            // Auto-Save Badges (Multi-Ahorro)
            if (goal.isAutoSave || (isJointGoal && goal.partnerIsAutoSave)) {
                Spacer(modifier = Modifier.height(10.dp))
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    if (goal.isAutoSave && goal.autoSaveAmount != null) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(8.dp))
                                .background(Color(0xFF064E3B).copy(alpha = 0.35f))
                                .border(0.8.dp, Emerald500.copy(alpha = 0.35f), RoundedCornerShape(8.dp))
                                .padding(horizontal = 8.dp, vertical = 5.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                                ) {
                                    Icon(Icons.Default.Bolt, contentDescription = null, tint = Emerald500, modifier = Modifier.size(13.dp))
                                    Text(
                                        text = if (isJointGoal) "Auto Creador (${if (isMine) partnerState.userName else (partnerState.partnerName ?: "Pareja")}):" else "Débito Automático:",
                                        fontSize = 11.sp,
                                        fontFamily = BrandMediumFont,
                                        color = Emerald500
                                    )
                                }
                                Text(
                                    text = "${formatCurrencyExplicit(goal.autoSaveAmount ?: 0.0, goal.currency)} • Día ${goal.autoSaveDay ?: 1}",
                                    fontSize = 11.sp,
                                    fontFamily = BrandTitleFont,
                                    color = Color.White
                                )
                            }
                        }
                    }

                    if (isJointGoal && goal.partnerIsAutoSave && goal.partnerAutoSaveAmount != null) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(8.dp))
                                .background(Color(0xFF581C87).copy(alpha = 0.35f))
                                .border(0.8.dp, Color(0xFFA855F7).copy(alpha = 0.35f), RoundedCornerShape(8.dp))
                                .padding(horizontal = 8.dp, vertical = 5.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                                ) {
                                    Icon(Icons.Default.Bolt, contentDescription = null, tint = Color(0xFFC084FC), modifier = Modifier.size(13.dp))
                                    Text(
                                        text = "Auto Pareja (${if (isMine) (partnerState.partnerName ?: "Pareja") else partnerState.userName}):",
                                        fontSize = 11.sp,
                                        fontFamily = BrandMediumFont,
                                        color = Color(0xFFC084FC)
                                    )
                                }
                                Text(
                                    text = "${formatCurrencyExplicit(goal.partnerAutoSaveAmount ?: 0.0, goal.currency)} • Día ${goal.partnerAutoSaveDay ?: 1}",
                                    fontSize = 11.sp,
                                    fontFamily = BrandTitleFont,
                                    color = Color.White
                                )
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            // Action buttons
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                if (isReadOnly) {
                    if (isJointGoal) {
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(42.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(Color(0xFF581C87).copy(alpha = 0.2f))
                                .border(0.8.dp, Color(0xFFA855F7).copy(alpha = 0.35f), RoundedCornerShape(12.dp)),
                            contentAlignment = Alignment.Center
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(
                                    Icons.Default.Lock,
                                    contentDescription = null,
                                    tint = Color(0xFFC084FC),
                                    modifier = Modifier.size(14.dp)
                                )
                                Text(
                                    "Solo lectura (Meta de ${partnerState.partnerName ?: "Pareja"})",
                                    fontSize = 11.sp,
                                    fontFamily = BrandMediumFont,
                                    fontWeight = FontWeight.SemiBold,
                                    color = Color(0xFFC084FC)
                                )
                            }
                        }

                        OutlinedButton(
                            onClick = onConfigurePartnerAutoSave,
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.outlinedButtonColors(
                                contentColor = Color(0xFFC084FC)
                            ),
                            border = androidx.compose.foundation.BorderStroke(
                                1.dp,
                                Color(0xFFA855F7).copy(alpha = 0.4f)
                            ),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 0.dp),
                            modifier = Modifier.height(42.dp)
                        ) {
                            Icon(Icons.Default.Bolt, contentDescription = null, modifier = Modifier.size(14.dp), tint = Color(0xFFC084FC))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                if (goal.partnerIsAutoSave) "Mi Auto" else "+ Auto",
                                fontSize = 11.sp,
                                fontFamily = BrandMediumFont,
                                color = Color(0xFFC084FC)
                            )
                        }
                    } else {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(42.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(Color(0xFF581C87).copy(alpha = 0.2f))
                                .border(0.8.dp, Color(0xFFA855F7).copy(alpha = 0.35f), RoundedCornerShape(12.dp)),
                            contentAlignment = Alignment.Center
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(
                                    Icons.Default.Lock,
                                    contentDescription = null,
                                    tint = Color(0xFFC084FC),
                                    modifier = Modifier.size(14.dp)
                                )
                                Text(
                                    "Solo lectura (Meta de ${partnerState.partnerName ?: "Pareja"})",
                                    fontSize = 12.sp,
                                    fontFamily = BrandMediumFont,
                                    fontWeight = FontWeight.SemiBold,
                                    color = Color(0xFFC084FC)
                                )
                            }
                        }
                    }
                } else {
                    // Standard Creator / Personal Goal -> "Disponer" + "Ahorrar"
                    OutlinedButton(
                        onClick = onWithdrawFunds,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(12.dp),
                        enabled = goal.currentAmount > 0.0,
                        colors = ButtonDefaults.outlinedButtonColors(
                            contentColor = Color.White,
                            disabledContentColor = Color.White.copy(alpha = 0.2f)
                        ),
                        border = androidx.compose.foundation.BorderStroke(
                            1.dp,
                            if (goal.currentAmount > 0.0) Color.White.copy(alpha = 0.2f)
                            else Color.White.copy(alpha = 0.05f)
                        )
                    ) {
                        Icon(Icons.Default.Remove, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Disponer", fontSize = 12.sp, fontFamily = BrandMediumFont)
                    }

                    // Add money (Ahorrar)
                    Button(
                        onClick = onAddFunds,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (isJointGoal) Color(0xFF4F46E5) else Emerald500
                        )
                    ) {
                        Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp), tint = Color.White)
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Ahorrar", fontSize = 12.sp, color = Color.White, fontFamily = BrandMediumFont)
                    }
                }
            }
        }
    }
}

@Composable
fun EmptyGoalsState(onNewGoalClick: () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Icon(
                imageVector = Icons.Default.Star,
                contentDescription = null,
                modifier = Modifier.size(72.dp),
                tint = Color.White.copy(alpha = 0.2f)
            )

            Spacer(modifier = Modifier.height(16.dp))

            Text(
                text = "Sin metas de ahorro",
                fontSize = 18.sp,
                fontFamily = BrandMediumFont,
                color = Color.White
            )

            Spacer(modifier = Modifier.height(8.dp))

            Text(
                text = "Define tus sueños financieros (comprar un auto, viajar, fondo de emergencia) y separa dinero para cumplirlos.",
                fontSize = 13.sp,
                color = Color.White.copy(alpha = 0.6f),
                textAlign = TextAlign.Center,
                fontFamily = BrandNormalFont,
                modifier = Modifier.padding(horizontal = 24.dp)
            )

            Spacer(modifier = Modifier.height(24.dp))

            Button(
                onClick = onNewGoalClick,
                colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                shape = RoundedCornerShape(12.dp)
            ) {
                Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp), tint = Color.White)
                Spacer(modifier = Modifier.width(8.dp))
                Text("Crear Meta", fontFamily = BrandMediumFont, color = Color.White)
            }
        }
    }
}

@Composable
fun GoalEmojiPickerDialog(
    currentEmoji: String,
    onEmojiSelected: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val emojis = listOf(
        // Metas Populares & Finanzas
        "🎯", "💰", "🛡️", "🪙", "💵", "📈", "🏦", "💳",
        // Bienes, Vehículos & Tecnología
        "🏠", "🏡", "🚗", "🏍️", "💻", "📱", "🛋️", "🚲",
        // Viajes, Ocio & Sueños
        "✈️", "🏖️", "🌴", "🏕️", "🌍", "🚀", "💎", "⭐",
        // Familia, Educación & Celebraciones
        "💍", "🎓", "👶", "📚", "🐶", "🎁", "🎂", "🥂",
        // Salud, Estilo & Bienestar
        "🏥", "🏋️", "🧘", "👗", "🎸", "⛵", "🏔️", "✨"
    )

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Color(0xFF1E293B),
        shape = RoundedCornerShape(24.dp),
        title = {
            Text(
                text = "🎯 Elegir Ícono de la Meta",
                fontFamily = BrandTitleFont,
                fontSize = 18.sp,
                fontWeight = FontWeight.Bold,
                color = Color.White
            )
        },
        text = {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 340.dp)
            ) {
                LazyVerticalGrid(
                    columns = GridCells.Fixed(4),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    contentPadding = PaddingValues(vertical = 4.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    items(emojis) { itemEmoji ->
                        val isSelected = itemEmoji == currentEmoji
                        Box(
                            modifier = Modifier
                                .size(54.dp)
                                .clip(RoundedCornerShape(16.dp))
                                .background(if (isSelected) Emerald500.copy(alpha = 0.25f) else Slate950.copy(alpha = 0.45f))
                                .border(
                                    1.5.dp,
                                    if (isSelected) Emerald500 else Color.White.copy(alpha = 0.1f),
                                    RoundedCornerShape(16.dp)
                                )
                                .clickable { onEmojiSelected(itemEmoji) },
                            contentAlignment = Alignment.Center
                        ) {
                            Text(text = itemEmoji, fontSize = 24.sp)
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text(
                    "Cerrar",
                    fontFamily = BrandMediumFont,
                    fontWeight = FontWeight.Bold,
                    color = Color.White.copy(alpha = 0.6f)
                )
            }
        }
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GoalUpsertDialog(
    goal: Goal?,
    userCurrencies: List<String>,
    accounts: List<Account>,
    partnerState: PartnerState,
    onDismiss: () -> Unit,
    onConfirm: (
        name: String,
        targetAmount: Double,
        deadline: String?,
        emoji: String?,
        currency: String,
        world: String,
        isAutoSave: Boolean,
        autoSaveAmount: Double?,
        autoSaveFrequency: String?,
        autoSaveDay: Int?,
        autoSaveAccountId: String?
    ) -> Unit
) {
    val context = LocalContext.current
    val isEdit = goal != null
    var name by remember { mutableStateOf(goal?.name ?: "") }
    var targetStr by remember { mutableStateOf(goal?.targetAmount?.toString() ?: "") }
    var deadline by remember { mutableStateOf(goal?.deadline?.split("T")?.get(0) ?: "") }
    var emoji by remember { mutableStateOf(goal?.emoji ?: "🎯") }
    var showEmojiPicker by remember { mutableStateOf(false) }
    
    val currenciesToShow = remember(userCurrencies, goal?.currency) {
        val list = userCurrencies.map { it.uppercase() }.toMutableList()
        goal?.currency?.let {
            if (it.isNotBlank() && !list.contains(it.uppercase())) {
                list.add(it.uppercase())
            }
        }
        if (list.isEmpty()) list.add("PEN")
        list.distinct().map { AppCurrencies.findByCode(it) }
    }

    var currency by remember { mutableStateOf(goal?.currency ?: userCurrencies.firstOrNull() ?: "PEN") }
    var world by remember { mutableStateOf(goal?.world ?: "personal") }
    var expandedCurrency by remember { mutableStateOf(false) }

    // Auto-Save Fields
    var isAutoSave by remember { mutableStateOf(goal?.isAutoSave ?: false) }
    var autoSaveAmountStr by remember { mutableStateOf(goal?.autoSaveAmount?.toString() ?: "") }
    var autoSaveDayStr by remember { mutableStateOf(goal?.autoSaveDay?.toString() ?: "1") }
    var selectedAutoSaveAccountId by remember { mutableStateOf(goal?.autoSaveAccountId ?: accounts.firstOrNull()?.id) }
    var expandedAutoSaveAccount by remember { mutableStateOf(false) }

    val isJointMode = partnerState.partnerId != null

    if (showEmojiPicker) {
        GoalEmojiPickerDialog(
            currentEmoji = emoji,
            onEmojiSelected = { selected ->
                emoji = selected
                showEmojiPicker = false
            },
            onDismiss = { showEmojiPicker = false }
        )
    }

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
                        imageVector = Icons.Default.Flag,
                        contentDescription = null,
                        tint = Emerald500,
                        modifier = Modifier.size(20.dp)
                    )
                }
                Text(
                    text = if (isEdit) "Editar Meta de Ahorro" else "Nueva Meta de Ahorro",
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
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                // Name
                Column {
                    Text(
                        "NOMBRE DE LA META",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        placeholder = { Text("Ej. Viaje, Computadora, Emergencia", color = Color.White.copy(alpha = 0.35f)) },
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

                // Selector de Ámbito (Personal vs Compartido) si está en cuenta mancomunada
                if (isJointMode) {
                    Column {
                        Text(
                            "¿DE QUIÉN ES ESTA META?",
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
                            // Opción Personal (Para Mí)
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
                                    .padding(vertical = 12.dp, horizontal = 6.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = "👤 Para $myFirstName\n(Personal)",
                                    fontSize = 12.sp,
                                    fontFamily = BrandMediumFont,
                                    fontWeight = FontWeight.Bold,
                                    color = if (isPersonalSelected) Color.White else Color.White.copy(alpha = 0.6f),
                                    textAlign = TextAlign.Center,
                                    lineHeight = 16.sp
                                )
                            }

                            // Opción Compartida (Para Ambos)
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
                                    .padding(vertical = 12.dp, horizontal = 6.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = "👥 Para Ambos\n(Compartido)",
                                    fontSize = 12.sp,
                                    fontFamily = BrandMediumFont,
                                    fontWeight = FontWeight.Bold,
                                    color = if (isJointSelected) Color.White else Color.White.copy(alpha = 0.6f),
                                    textAlign = TextAlign.Center,
                                    lineHeight = 16.sp
                                )
                            }
                        }
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = if (world == "personal") "Aparecerá con la etiqueta '${partnerState.userName}' (tu pareja la verá en solo lectura)."
                            else "Aparecerá con la etiqueta 'COMPARTIDO' como un sueño mutuo.",
                            fontSize = 11.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.55f)
                        )
                    }
                }

                // Emoji Selection & Target Amount
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Column(modifier = Modifier.weight(0.9f)) {
                        Text(
                            "ÍCONO / EMOJI",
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
                                .height(56.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(Slate950.copy(alpha = 0.35f))
                                .border(
                                    1.dp,
                                    if (showEmojiPicker) Emerald500 else Color.White.copy(alpha = 0.15f),
                                    RoundedCornerShape(14.dp)
                                )
                                .clickable { showEmojiPicker = true }
                                .padding(horizontal = 4.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.Center
                            ) {
                                Text(
                                    text = if (emoji.isBlank()) "🎯" else emoji,
                                    fontSize = 22.sp
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Icon(
                                    imageVector = Icons.Default.ArrowDropDown,
                                    contentDescription = "Cambiar ícono",
                                    tint = Emerald500,
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                        }
                    }

                    Column(modifier = Modifier.weight(2.1f)) {
                        Text(
                            "MONTO OBJETIVO",
                            fontSize = 11.sp,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.6f),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        OutlinedTextField(
                            value = targetStr,
                            onValueChange = { targetStr = it },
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
                }

                // Currency selector
                Column {
                    Text(
                        "MONEDA",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    val currentCurrObj = remember(currency) { AppCurrencies.findByCode(currency) }
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(Slate950.copy(alpha = 0.35f))
                            .border(
                                1.dp,
                                if (expandedCurrency) Emerald500 else Color.White.copy(alpha = 0.15f),
                                RoundedCornerShape(14.dp)
                            )
                            .clickable { expandedCurrency = true }
                            .padding(horizontal = 14.dp, vertical = 14.dp)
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
                                Text(currentCurrObj.flag, fontSize = 16.sp)
                                Text(
                                    "${currentCurrObj.code} — ${currentCurrObj.name}",
                                    color = Color.White,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.sp,
                                    fontFamily = BrandMediumFont
                                )
                            }
                            Icon(
                                Icons.Default.ArrowDropDown,
                                contentDescription = null,
                                tint = Emerald500
                            )
                        }

                        DropdownMenu(
                            expanded = expandedCurrency,
                            onDismissRequest = { expandedCurrency = false },
                            modifier = Modifier
                                .widthIn(min = 260.dp, max = 320.dp)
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

                // Deadline (Interactive Calendar DatePicker)
                Column {
                    Text(
                        "FECHA LÍMITE (OPCIONAL)",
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
                            .height(56.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(Slate950.copy(alpha = 0.35f))
                            .border(1.dp, Color.White.copy(alpha = 0.15f), RoundedCornerShape(14.dp))
                            .clickable {
                                showAndroidDatePicker(context, deadline) { deadline = it }
                            }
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
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Icon(Icons.Default.CalendarToday, contentDescription = null, tint = Emerald500, modifier = Modifier.size(18.dp))
                                Text(
                                    text = if (deadline.isNotBlank()) formatLocalDateString(deadline) else "Seleccionar fecha en calendario (Opcional)",
                                    color = if (deadline.isNotBlank()) Color.White else Color.White.copy(alpha = 0.35f),
                                    fontSize = 13.sp,
                                    fontFamily = BrandMediumFont
                                )
                            }
                            if (deadline.isNotBlank()) {
                                IconButton(onClick = { deadline = "" }, modifier = Modifier.size(24.dp)) {
                                    Icon(Icons.Default.Close, contentDescription = "Quitar fecha", tint = Color.White.copy(alpha = 0.5f), modifier = Modifier.size(16.dp))
                                }
                            }
                        }
                    }
                }

                // Auto-Save Configuration Section
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(
                            if (isAutoSave) Color(0xFF064E3B).copy(alpha = 0.3f)
                            else Slate950.copy(alpha = 0.25f)
                        )
                        .border(
                            1.dp,
                            if (isAutoSave) Emerald500.copy(alpha = 0.5f)
                            else Color.White.copy(alpha = 0.1f),
                            RoundedCornerShape(14.dp)
                        )
                        .padding(14.dp)
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(32.dp)
                                        .clip(CircleShape)
                                        .background(Emerald500.copy(alpha = 0.2f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        Icons.Default.Bolt,
                                        contentDescription = null,
                                        tint = Emerald500,
                                        modifier = Modifier.size(18.dp)
                                    )
                                }
                                Column {
                                    Text(
                                        "Débito Automático Programado",
                                        fontSize = 13.sp,
                                        fontFamily = BrandMediumFont,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White
                                    )
                                    Text(
                                        "Ahorro automático cada mes",
                                        fontSize = 11.sp,
                                        fontFamily = BrandNormalFont,
                                        color = Color.White.copy(alpha = 0.6f)
                                    )
                                }
                            }

                            Switch(
                                checked = isAutoSave,
                                onCheckedChange = { isAutoSave = it },
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = Color.White,
                                    checkedTrackColor = Emerald500,
                                    uncheckedThumbColor = Color.White.copy(alpha = 0.6f),
                                    uncheckedTrackColor = Color.White.copy(alpha = 0.1f)
                                )
                            )
                        }

                        if (isAutoSave) {
                            // Monto y Día
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Column(modifier = Modifier.weight(1.5f)) {
                                    Text(
                                        "MONTO POR DÉBITO",
                                        fontSize = 10.sp,
                                        fontFamily = BrandMediumFont,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White.copy(alpha = 0.6f)
                                    )
                                    Spacer(modifier = Modifier.height(4.dp))
                                    OutlinedTextField(
                                        value = autoSaveAmountStr,
                                        onValueChange = { autoSaveAmountStr = it },
                                        placeholder = { Text("0.00", color = Color.White.copy(alpha = 0.35f)) },
                                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                        shape = RoundedCornerShape(12.dp),
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth(),
                                        colors = OutlinedTextFieldDefaults.colors(
                                            focusedContainerColor = Slate950.copy(alpha = 0.35f),
                                            unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                                            focusedBorderColor = Emerald500,
                                            unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                                            focusedTextColor = Color.White,
                                            unfocusedTextColor = Color.White,
                                            cursorColor = Emerald500
                                        )
                                    )
                                }

                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        "DÍA (1 - 31)",
                                        fontSize = 10.sp,
                                        fontFamily = BrandMediumFont,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White.copy(alpha = 0.6f)
                                    )
                                    Spacer(modifier = Modifier.height(4.dp))
                                    OutlinedTextField(
                                        value = autoSaveDayStr,
                                        onValueChange = { autoSaveDayStr = it },
                                        placeholder = { Text("1", color = Color.White.copy(alpha = 0.35f)) },
                                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                        shape = RoundedCornerShape(12.dp),
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth(),
                                        colors = OutlinedTextFieldDefaults.colors(
                                            focusedContainerColor = Slate950.copy(alpha = 0.35f),
                                            unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                                            focusedBorderColor = Emerald500,
                                            unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                                            focusedTextColor = Color.White,
                                            unfocusedTextColor = Color.White,
                                            cursorColor = Emerald500
                                        )
                                    )
                                }
                            }

                            // Cuenta de cargo
                            Column {
                                Text(
                                    "CUENTA DE CARGO / ORIGEN",
                                    fontSize = 10.sp,
                                    fontFamily = BrandMediumFont,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White.copy(alpha = 0.6f)
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                val chosenAccount = accounts.find { it.id == selectedAutoSaveAccountId } ?: accounts.firstOrNull()
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(Slate950.copy(alpha = 0.35f))
                                        .border(1.dp, if (expandedAutoSaveAccount) Emerald500 else Color.White.copy(alpha = 0.15f), RoundedCornerShape(12.dp))
                                        .clickable { expandedAutoSaveAccount = true }
                                        .padding(horizontal = 12.dp, vertical = 12.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            text = chosenAccount?.let { "${it.name} (${formatCurrencyExplicit(it.balance ?: 0.0, it.currency ?: "PEN")})" } ?: "Seleccionar cuenta",
                                            color = if (chosenAccount != null) Color.White else Color.White.copy(alpha = 0.35f),
                                            fontSize = 12.sp,
                                            fontFamily = BrandMediumFont
                                        )
                                        Icon(
                                            Icons.Default.ArrowDropDown,
                                            contentDescription = null,
                                            tint = Emerald500
                                        )
                                    }

                                    DropdownMenu(
                                        expanded = expandedAutoSaveAccount,
                                        onDismissRequest = { expandedAutoSaveAccount = false },
                                        modifier = Modifier
                                            .widthIn(min = 260.dp, max = 320.dp)
                                            .background(Color(0xFF0F172A))
                                            .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(12.dp))
                                    ) {
                                        accounts.forEach { acc ->
                                            val isSelected = acc.id == selectedAutoSaveAccountId
                                            DropdownMenuItem(
                                                text = {
                                                    Row(
                                                        modifier = Modifier.fillMaxWidth(),
                                                        horizontalArrangement = Arrangement.SpaceBetween,
                                                        verticalAlignment = Alignment.CenterVertically
                                                    ) {
                                                        Text(acc.name, color = if (isSelected) Emerald500 else Color.White, fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium, fontSize = 13.sp)
                                                        Text(
                                                            formatCurrencyExplicit(acc.balance ?: 0.0, acc.currency ?: "PEN"),
                                                            color = Emerald500,
                                                            fontSize = 12.sp,
                                                            fontWeight = FontWeight.Bold
                                                        )
                                                    }
                                                },
                                                onClick = {
                                                    selectedAutoSaveAccountId = acc.id
                                                    expandedAutoSaveAccount = false
                                                }
                                            )
                                        }
                                    }
                                }
                            }

                            Text(
                                "💡 El débito se ejecutará en la fecha programada siempre que la cuenta de origen tenga saldo suficiente disponible.",
                                fontSize = 10.sp,
                                fontFamily = BrandNormalFont,
                                color = Color.White.copy(alpha = 0.5f)
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {
            val autoSaveAmt = autoSaveAmountStr.toDoubleOrNull()
            val autoSaveDay = autoSaveDayStr.toIntOrNull()?.coerceIn(1, 31) ?: 1
            val isAutoSaveValid = !isAutoSave || (autoSaveAmt != null && autoSaveAmt > 0.0 && selectedAutoSaveAccountId != null)

            Button(
                onClick = {
                    val targetVal = targetStr.toDoubleOrNull()
                    val finalDeadline = deadline.trim().ifEmpty { null }
                    if (name.trim().isNotEmpty() && targetVal != null && targetVal > 0 && isAutoSaveValid) {
                        onConfirm(
                            name.trim(),
                            targetVal,
                            finalDeadline,
                            emoji.trim(),
                            currency,
                            world,
                            isAutoSave,
                            if (isAutoSave) autoSaveAmt else null,
                            if (isAutoSave) "monthly" else null,
                            if (isAutoSave) autoSaveDay else null,
                            if (isAutoSave) selectedAutoSaveAccountId else null
                        )
                    }
                },
                enabled = name.trim().isNotEmpty() && targetStr.toDoubleOrNull() != null && (targetStr.toDoubleOrNull() ?: 0.0) > 0.0 && isAutoSaveValid,
                colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text(if (isEdit) "Guardar Cambios" else "Crear Meta", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold, color = Color.White)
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
fun PartnerAutoSaveDialog(
    goal: Goal,
    accounts: List<Account>,
    partnerState: PartnerState,
    onDismiss: () -> Unit,
    onConfirm: (
        isAutoSave: Boolean,
        amount: Double?,
        day: Int?,
        frequency: String?,
        accountId: String?
    ) -> Unit
) {
    var isAutoSave by remember { mutableStateOf(goal.partnerIsAutoSave ?: false) }
    var autoSaveAmountStr by remember { mutableStateOf(goal.partnerAutoSaveAmount?.toString() ?: "") }
    var autoSaveDayStr by remember { mutableStateOf(goal.partnerAutoSaveDay?.toString() ?: "1") }
    var selectedAccountId by remember { mutableStateOf(goal.partnerAutoSaveAccountId ?: accounts.firstOrNull()?.id) }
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
                        .background(Color(0xFF9333EA).copy(alpha = 0.2f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        Icons.Default.Bolt,
                        contentDescription = null,
                        tint = Color(0xFFC084FC),
                        modifier = Modifier.size(20.dp)
                    )
                }
                Column {
                    Text(
                        "Mi Auto-Ahorro Compartido",
                        fontFamily = BrandTitleFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 17.sp,
                        color = Color.White
                    )
                    Text(
                        "Meta: ${goal.name}",
                        fontSize = 11.sp,
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = 0.6f)
                    )
                }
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
                Text(
                    "Configura tu aporte automático personal para esta meta compartida. Se debitará de tu cuenta seleccionada cada mes.",
                    fontSize = 12.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.7f)
                )

                // Switch
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(
                            if (isAutoSave) Color(0xFF581C87).copy(alpha = 0.3f)
                            else Slate950.copy(alpha = 0.25f)
                        )
                        .border(
                            1.dp,
                            if (isAutoSave) Color(0xFFA855F7).copy(alpha = 0.5f)
                            else Color.White.copy(alpha = 0.1f),
                            RoundedCornerShape(12.dp)
                        )
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        "Activar mi Débito Automático",
                        fontSize = 13.sp,
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.SemiBold,
                        color = Color.White
                    )
                    Switch(
                        checked = isAutoSave,
                        onCheckedChange = { isAutoSave = it },
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = Color.White,
                            checkedTrackColor = Color(0xFFA855F7),
                            uncheckedThumbColor = Color.White.copy(alpha = 0.6f),
                            uncheckedTrackColor = Color.White.copy(alpha = 0.1f)
                        )
                    )
                }

                if (isAutoSave) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Column(modifier = Modifier.weight(1.5f)) {
                            Text(
                                "MI MONTO MENSUAL",
                                fontSize = 10.sp,
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.Bold,
                                color = Color.White.copy(alpha = 0.6f)
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            OutlinedTextField(
                                value = autoSaveAmountStr,
                                onValueChange = { autoSaveAmountStr = it },
                                placeholder = { Text("0.00", color = Color.White.copy(alpha = 0.35f)) },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                shape = RoundedCornerShape(12.dp),
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedContainerColor = Slate950.copy(alpha = 0.35f),
                                    unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                                    focusedBorderColor = Color(0xFFA855F7),
                                    unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White,
                                    cursorColor = Color(0xFFA855F7)
                                )
                            )
                        }

                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                "DÍA (1 - 31)",
                                fontSize = 10.sp,
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.Bold,
                                color = Color.White.copy(alpha = 0.6f)
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            OutlinedTextField(
                                value = autoSaveDayStr,
                                onValueChange = { autoSaveDayStr = it },
                                placeholder = { Text("1", color = Color.White.copy(alpha = 0.35f)) },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                shape = RoundedCornerShape(12.dp),
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedContainerColor = Slate950.copy(alpha = 0.35f),
                                    unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                                    focusedBorderColor = Color(0xFFA855F7),
                                    unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White,
                                    cursorColor = Color(0xFFA855F7)
                                )
                            )
                        }
                    }

                    Column {
                        Text(
                            "MI CUENTA DE CARGO",
                            fontSize = 10.sp,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.6f)
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        val chosenAccount = accounts.find { it.id == selectedAccountId } ?: accounts.firstOrNull()
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(Slate950.copy(alpha = 0.35f))
                                .border(1.dp, if (expandedAccount) Color(0xFFA855F7) else Color.White.copy(alpha = 0.15f), RoundedCornerShape(12.dp))
                                .clickable { expandedAccount = true }
                                .padding(horizontal = 12.dp, vertical = 12.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = chosenAccount?.let { "${it.name} (${formatCurrencyExplicit(it.balance ?: 0.0, it.currency ?: "PEN")})" } ?: "Seleccionar cuenta",
                                    color = if (chosenAccount != null) Color.White else Color.White.copy(alpha = 0.35f),
                                    fontSize = 12.sp,
                                    fontFamily = BrandMediumFont
                                )
                                Icon(
                                    Icons.Default.ArrowDropDown,
                                    contentDescription = null,
                                    tint = Color(0xFFA855F7)
                                )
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
                                    val isSelected = acc.id == selectedAccountId
                                    DropdownMenuItem(
                                        text = {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(acc.name, color = if (isSelected) Color(0xFFA855F7) else Color.White, fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium, fontSize = 13.sp)
                                                Text(
                                                    formatCurrencyExplicit(acc.balance ?: 0.0, acc.currency ?: "PEN"),
                                                    color = Emerald500,
                                                    fontSize = 12.sp,
                                                    fontWeight = FontWeight.Bold
                                                )
                                            }
                                        },
                                        onClick = {
                                            selectedAccountId = acc.id
                                            expandedAccount = false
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
            val amountVal = autoSaveAmountStr.toDoubleOrNull()
            val dayVal = autoSaveDayStr.toIntOrNull()?.coerceIn(1, 31) ?: 1
            val isValid = !isAutoSave || (amountVal != null && amountVal > 0.0 && selectedAccountId != null)

            Button(
                onClick = {
                    if (isValid) {
                        onConfirm(
                            isAutoSave,
                            if (isAutoSave) amountVal else null,
                            if (isAutoSave) dayVal else null,
                            if (isAutoSave) "monthly" else null,
                            if (isAutoSave) selectedAccountId else null
                        )
                    }
                },
                enabled = isValid,
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF9333EA)),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text("Guardar Configuración", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold, color = Color.White)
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
fun GoalDetailsDialog(
    goal: Goal,
    logs: List<GoalLog>,
    partnerState: PartnerState,
    isReadOnly: Boolean,
    onDismiss: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
    onSync: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Color(0xFF1E293B),
        shape = RoundedCornerShape(24.dp),
        title = {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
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
                        Text(goal.emoji ?: "🎯", fontSize = 18.sp)
                    }
                    Text(
                        text = goal.name,
                        fontFamily = BrandTitleFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp,
                        color = Color.White
                    )
                }
                Row {
                    IconButton(onClick = onSync) {
                        Icon(Icons.Default.Refresh, contentDescription = "Sincronizar", tint = Emerald500)
                    }
                    if (!isReadOnly) {
                        IconButton(onClick = onEdit) {
                            Icon(Icons.Default.Edit, contentDescription = "Editar", tint = Color(0xFF60A5FA))
                        }
                        IconButton(onClick = onDelete) {
                            Icon(Icons.Default.Delete, contentDescription = "Eliminar", tint = Color(0xFFEF4444))
                        }
                    }
                }
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 400.dp)
            ) {
                if (isReadOnly) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(Color(0xFF581C87).copy(alpha = 0.2f))
                            .border(0.8.dp, Color(0xFFA855F7).copy(alpha = 0.4f), RoundedCornerShape(10.dp))
                            .padding(horizontal = 12.dp, vertical = 8.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Lock, contentDescription = null, tint = Color(0xFFC084FC), modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                "Meta personal de ${partnerState.partnerName ?: "tu pareja"} (Solo lectura)",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFFC084FC)
                            )
                        }
                    }
                    Spacer(modifier = Modifier.height(12.dp))
                }

                // Info block
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(Slate950.copy(alpha = 0.35f))
                        .border(1.dp, Color.White.copy(alpha = 0.1f), RoundedCornerShape(14.dp))
                        .padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Text("Guardado", fontSize = 10.sp, color = Color.White.copy(alpha = 0.5f), fontFamily = BrandMediumFont)
                        Text(formatCurrencyExplicit(goal.currentAmount, goal.currency), fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Emerald500)
                    }
                    Column {
                        Text("Objetivo", fontSize = 10.sp, color = Color.White.copy(alpha = 0.5f), fontFamily = BrandMediumFont)
                        Text(formatCurrencyExplicit(goal.targetAmount, goal.currency), fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    }
                    Column {
                        Text("Fecha Límite", fontSize = 10.sp, color = Color.White.copy(alpha = 0.5f), fontFamily = BrandMediumFont)
                        Text(formatLocalDateString(goal.deadline), fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(alpha = 0.9f))
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                Text("Historial de Aportes", fontWeight = FontWeight.Bold, fontFamily = BrandTitleFont, fontSize = 14.sp, color = Color.White)
                Spacer(modifier = Modifier.height(8.dp))

                if (logs.isEmpty()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f),
                        contentAlignment = Alignment.Center
                    ) {
                        Text("No se han registrado aportes aún.", color = Color.White.copy(alpha = 0.45f), fontSize = 12.sp, fontFamily = BrandNormalFont)
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(logs) { log ->
                            GoalLogItemRow(log = log, goalCurrency = goal.currency)
                        }
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = onDismiss,
                colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text("Cerrar", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold, color = Color.White)
            }
        }
    )
}

@Composable
fun GoalLogItemRow(log: GoalLog, goalCurrency: String) {
    val isWithdrawal = log.amountGoalCurrency < 0.0
    val formattedAmt = formatCurrencyExplicit(Math.abs(log.amountGoalCurrency), goalCurrency)

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(Slate950.copy(alpha = 0.3f))
            .border(1.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(12.dp))
            .padding(10.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
            Box(
                modifier = Modifier
                    .size(26.dp)
                    .clip(CircleShape)
                    .background(
                        if (isWithdrawal) Color(0xFFEF4444).copy(alpha = 0.2f)
                        else Emerald500.copy(alpha = 0.2f)
                    ),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = if (isWithdrawal) Icons.Default.Remove else Icons.Default.Add,
                    contentDescription = null,
                    tint = if (isWithdrawal) Color(0xFFEF4444) else Emerald500,
                    modifier = Modifier.size(14.dp)
                )
            }
            Spacer(modifier = Modifier.width(8.dp))
            Column {
                val displayDesc = if (log.description.startsWith("Descuento de cuenta: ")) {
                    "Aporte de cuenta"
                } else if (log.description.startsWith("Retiro hacia cuenta: ")) {
                    "Retiro a cuenta"
                } else {
                    log.description
                }
                Text(
                    text = displayDesc,
                    fontWeight = FontWeight.Bold,
                    fontSize = 12.sp,
                    fontFamily = BrandMediumFont,
                    color = Color.White
                )
                Text(
                    text = formatLocalDateString(log.createdAt),
                    fontSize = 10.sp,
                    color = Color.White.copy(alpha = 0.5f)
                )
            }
        }

        Text(
            text = (if (isWithdrawal) "-" else "+") + formattedAmt,
            fontWeight = FontWeight.Bold,
            fontSize = 13.sp,
            fontFamily = BrandMediumFont,
            color = if (isWithdrawal) Color(0xFFEF4444) else Emerald500
        )
    }
}

@Composable
fun GoalAddFundsDialog(
    goal: Goal,
    accounts: List<Account>,
    onDismiss: () -> Unit,
    onConfirm: (
        accountId: String,
        accountName: String,
        amountGoalCurrency: Double,
        amountSourceCurrency: Double,
        sourceCurrency: String,
        exchangeRate: Double
    ) -> Unit
) {
    var amountStr by remember { mutableStateOf("") }
    var selectedAccount by remember { mutableStateOf(accounts.firstOrNull()) }
    var exchangeRateStr by remember { mutableStateOf("1.0") }
    var expandedAccount by remember { mutableStateOf(false) }

    val needsExchangeRate = selectedAccount != null && selectedAccount?.currency?.uppercase() != goal.currency.uppercase()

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
                    Icon(Icons.Default.Savings, contentDescription = null, tint = Emerald500, modifier = Modifier.size(20.dp))
                }
                Text("Registrar Ahorro", fontFamily = BrandTitleFont, fontWeight = FontWeight.Bold, fontSize = 18.sp, color = Color.White)
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(vertical = 4.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Text(
                    text = "Ingresa el monto que deseas separar hacia tu meta '${goal.name}'.",
                    fontSize = 13.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.7f)
                )

                // Goal Currency Input
                Column {
                    Text(
                        "MONTO A AHORRAR (${goal.currency})",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = amountStr,
                        onValueChange = { amountStr = it },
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

                // Account Selection
                Column {
                    Text(
                        "CUENTA DE ORIGEN",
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
                                text = selectedAccount?.let { "${it.name} (${formatCurrencyExplicit(it.balance ?: 0.0, it.currency ?: "PEN")})" } ?: "Seleccionar cuenta",
                                color = if (selectedAccount != null) Color.White else Color.White.copy(alpha = 0.35f),
                                fontSize = 13.sp,
                                fontFamily = BrandMediumFont
                            )
                            Icon(
                                Icons.Default.ArrowDropDown,
                                contentDescription = null,
                                tint = Emerald500
                            )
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
                                val isSelected = acc.id == selectedAccount?.id
                                DropdownMenuItem(
                                    text = {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(acc.name, color = if (isSelected) Emerald500 else Color.White, fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium)
                                            Text(
                                                formatCurrencyExplicit(acc.balance ?: 0.0, acc.currency ?: "PEN"),
                                                color = Emerald500,
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.Bold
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

                // Exchange Rate (only if currencies differ)
                if (needsExchangeRate) {
                    Column {
                        Text(
                            text = "TIPO DE CAMBIO (${goal.currency} → ${selectedAccount?.currency})",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandMediumFont,
                            color = Color(0xFF818CF8),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        OutlinedTextField(
                            value = exchangeRateStr,
                            onValueChange = { exchangeRateStr = it },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            shape = RoundedCornerShape(14.dp),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = Slate950.copy(alpha = 0.35f),
                                unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                                focusedBorderColor = Color(0xFF818CF8),
                                unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White,
                                cursorColor = Color(0xFF818CF8)
                            )
                        )
                    }
                }

                val amountVal = amountStr.toDoubleOrNull()
                val rateVal = exchangeRateStr.toDoubleOrNull() ?: 1.0
                val acc = selectedAccount
                val finalSourceAmt = if (amountVal != null) amountVal * rateVal else 0.0
                val maxAvailable = acc?.balance ?: 0.0

                if (amountVal != null && amountVal > 0.0 && acc != null && finalSourceAmt > maxAvailable) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFFEF4444).copy(alpha = 0.15f))
                            .border(1.dp, Color(0xFFEF4444).copy(alpha = 0.4f), RoundedCornerShape(12.dp))
                            .padding(12.dp)
                    ) {
                        Text(
                            text = "⚠️ Saldo insuficiente en \"${acc.name}\". Disponible: ${acc.currency ?: "PEN"} ${String.format(java.util.Locale.US, "%.2f", maxAvailable)} (Requerido: ${acc.currency ?: "PEN"} ${String.format(java.util.Locale.US, "%.2f", finalSourceAmt)}).",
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
            val amountVal = amountStr.toDoubleOrNull()
            val rateVal = exchangeRateStr.toDoubleOrNull() ?: 1.0
            val acc = selectedAccount
            val finalSourceAmt = if (amountVal != null) amountVal * rateVal else 0.0
            val maxAvailable = acc?.balance ?: 0.0

            Button(
                onClick = {
                    if (amountVal != null && acc != null && rateVal > 0.0) {
                        onConfirm(acc.id, acc.name, amountVal, finalSourceAmt, acc.currency ?: "PEN", rateVal)
                    }
                },
                enabled = amountVal != null && amountVal > 0.0 && acc != null && rateVal > 0.0 && finalSourceAmt <= maxAvailable,
                colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text("Confirmar Ahorro", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold, color = Color.White)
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
fun GoalWithdrawDialog(
    goal: Goal,
    accounts: List<Account>,
    onDismiss: () -> Unit,
    onConfirm: (
        accountId: String,
        accountName: String,
        amountGoalCurrency: Double,
        amountDestinationCurrency: Double,
        destCurrency: String,
        exchangeRate: Double
    ) -> Unit
) {
    var amountStr by remember { mutableStateOf("") }
    var selectedAccount by remember { mutableStateOf(accounts.firstOrNull()) }
    var exchangeRateStr by remember { mutableStateOf("1.0") }
    var expandedAccount by remember { mutableStateOf(false) }

    val needsExchangeRate = selectedAccount != null && selectedAccount?.currency?.uppercase() != goal.currency.uppercase()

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
                        .background(Color(0xFFEF4444).copy(alpha = 0.2f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Default.AccountBalanceWallet, contentDescription = null, tint = Color(0xFFEF4444), modifier = Modifier.size(20.dp))
                }
                Text("Disponer de Ahorro", fontFamily = BrandTitleFont, fontWeight = FontWeight.Bold, fontSize = 18.sp, color = Color.White)
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(vertical = 4.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Text(
                    text = "Este dinero saldrá de la meta '${goal.name}' y regresará a tu cuenta bancaria como un ingreso.",
                    fontSize = 13.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.7f)
                )

                // Goal Currency Input
                Column {
                    Text(
                        "MONTO A RETIRAR (${goal.currency}) - MAX: ${formatCurrencyExplicit(goal.currentAmount, goal.currency)}",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = amountStr,
                        onValueChange = { amountStr = it },
                        placeholder = { Text("0.00", color = Color.White.copy(alpha = 0.35f)) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        shape = RoundedCornerShape(14.dp),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = Slate950.copy(alpha = 0.35f),
                            unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                            focusedBorderColor = Color(0xFFEF4444),
                            unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            focusedPlaceholderColor = Color.White.copy(alpha = 0.35f),
                            unfocusedPlaceholderColor = Color.White.copy(alpha = 0.35f),
                            cursorColor = Color(0xFFEF4444)
                        )
                    )
                }

                // Account Selection
                Column {
                    Text(
                        "CUENTA DE DESTINO",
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
                                text = selectedAccount?.let { "${it.name} (${formatCurrencyExplicit(it.balance ?: 0.0, it.currency ?: "PEN")})" } ?: "Seleccionar cuenta",
                                color = if (selectedAccount != null) Color.White else Color.White.copy(alpha = 0.35f),
                                fontSize = 13.sp,
                                fontFamily = BrandMediumFont
                            )
                            Icon(
                                Icons.Default.ArrowDropDown,
                                contentDescription = null,
                                tint = Emerald500
                            )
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
                                val isSelected = acc.id == selectedAccount?.id
                                DropdownMenuItem(
                                    text = {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(acc.name, color = if (isSelected) Emerald500 else Color.White, fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium)
                                            Text(
                                                formatCurrencyExplicit(acc.balance ?: 0.0, acc.currency ?: "PEN"),
                                                color = Emerald500,
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.Bold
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

                // Exchange Rate (only if currencies differ)
                if (needsExchangeRate) {
                    Column {
                        Text(
                            text = "TIPO DE CAMBIO (${goal.currency} → ${selectedAccount?.currency})",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandMediumFont,
                            color = Color(0xFF818CF8),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        OutlinedTextField(
                            value = exchangeRateStr,
                            onValueChange = { exchangeRateStr = it },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            shape = RoundedCornerShape(14.dp),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = Slate950.copy(alpha = 0.35f),
                                unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                                focusedBorderColor = Color(0xFF818CF8),
                                unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White,
                                cursorColor = Color(0xFF818CF8)
                            )
                        )
                    }
                }
            }
        },
        confirmButton = {
            val amountVal = amountStr.toDoubleOrNull()
            val rateVal = exchangeRateStr.toDoubleOrNull() ?: 1.0
            val acc = selectedAccount
            val finalDestAmt = if (amountVal != null) amountVal * rateVal else 0.0

            Button(
                onClick = {
                    if (amountVal != null && acc != null && rateVal > 0.0) {
                        onConfirm(acc.id, acc.name, amountVal, finalDestAmt, acc.currency ?: "PEN", rateVal)
                    }
                },
                enabled = amountVal != null && amountVal > 0.0 && amountVal <= goal.currentAmount && acc != null && rateVal > 0.0,
                colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text("Confirmar Retiro", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold, color = Color.White)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar", fontFamily = BrandMediumFont, color = Color.White.copy(alpha = 0.7f))
            }
        }
    )
}
