package lat.contro.app.ui.debts

import android.content.Context
import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.TrendingDown
import androidx.compose.material.icons.automirrored.filled.TrendingUp
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.material3.TabRowDefaults.tabIndicatorOffset
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.unit.DpOffset
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.AccountType
import lat.contro.app.domain.model.Debt
import lat.contro.app.domain.model.DebtStatus
import lat.contro.app.domain.model.DebtType
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.domain.model.AppCurrency
import lat.contro.app.ui.theme.*
import lat.contro.app.ui.auth.*
import java.text.NumberFormat
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Calendar
import java.util.Locale

import lat.contro.app.domain.model.WorldType
import androidx.compose.foundation.horizontalScroll
import lat.contro.app.data.remote.SupabaseClient
import io.github.jan.supabase.auth.auth

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DebtsScreen(
    onNavigateBack: () -> Unit,
    viewModel: DebtsViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    val isLoading by viewModel.isLoading.collectAsState()
    val accounts by viewModel.accounts.collectAsState()
    val userCurrencies by viewModel.userCurrencies.collectAsState()

    val pendingDebts by viewModel.pendingDebts.collectAsState()
    val pendingPayables by viewModel.pendingPayables.collectAsState()
    val pendingReceivables by viewModel.pendingReceivables.collectAsState()
    val completedDebts by viewModel.completedDebts.collectAsState()
    val allDebts by viewModel.allDebts.collectAsState()
    val filteredDebts by viewModel.filteredDebts.collectAsState()
    val receivablesByCurrency by viewModel.receivablesByCurrency.collectAsState()
    val payablesByCurrency by viewModel.payablesByCurrency.collectAsState()
    val userBaseCurrency by viewModel.userBaseCurrency.collectAsState()
    val isFreeTier by viewModel.isFreeTier.collectAsState()

    val partnerState by viewModel.partnerState.collectAsState()
    val selectedOwner by viewModel.selectedOwner.collectAsState()

    var selectedTab by remember { mutableIntStateOf(0) } // 0 = Pendientes, 1 = Completadas
    
    // Estados de modales
    var showUpsertDialog by remember { mutableStateOf(false) }
    var editingDebt by remember { mutableStateOf<Debt?>(null) }
    var showPaymentDialog by remember { mutableStateOf<Debt?>(null) }
    var showDeleteConfirmDialog by remember { mutableStateOf<Debt?>(null) }
    var showHistoryDialog by remember { mutableStateOf<Debt?>(null) }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            TopAppBar(
                title = { Text("Deudas y Préstamos", fontFamily = BrandMediumFont, fontSize = 20.sp, color = Color.White) },
                navigationIcon = {
                    IconButton(onClick = onNavigateBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Volver", tint = Color.White)
                    }
                },
                actions = {
                    if (!isFreeTier) {
                        IconButton(onClick = {
                            val recSummary = formatSegregated(receivablesByCurrency, userBaseCurrency)
                            val paySummary = formatSegregated(payablesByCurrency, userBaseCurrency)
                            val uri = lat.contro.app.util.ExportHelper.generateDebtsPdf(
                                context = context,
                                debts = filteredDebts,
                                receivablesSummary = recSummary,
                                payablesSummary = paySummary,
                                fileName = "reporte_deudas_${System.currentTimeMillis()}"
                            )
                            if (uri != null) {
                                lat.contro.app.util.ExportHelper.shareFile(context, uri, mimeType = "application/pdf")
                            } else {
                                Toast.makeText(context, "Error al generar el PDF", Toast.LENGTH_SHORT).show()
                            }
                        }) {
                            Icon(
                                imageVector = Icons.Default.Download,
                                contentDescription = "Exportar a PDF",
                                tint = Color.White
                            )
                        }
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
                    editingDebt = null
                    showUpsertDialog = true
                },
                containerColor = Emerald500,
                contentColor = Color.White,
                shape = RoundedCornerShape(16.dp)
            ) {
                Icon(Icons.Default.Add, contentDescription = "Nueva Deuda")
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

            // 1. Resumen: Me Deben vs Debo Pagar (Segregado por Moneda, sin Balance Neto confuso)
            SummaryHeader(
                receivablesByCurrency = receivablesByCurrency,
                payablesByCurrency = payablesByCurrency,
                baseCurrency = userBaseCurrency
            )

            // 1b. Selector de Propietario (solo si hay pareja vinculada en cuenta mancomunada)
            if (partnerState.partnerId != null) {
                Spacer(modifier = Modifier.height(12.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 20.dp)
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    // TODOS
                    val isAll = selectedOwner == DebtOwnerFilter.ALL
                    FilterChip(
                        selected = isAll,
                        onClick = { viewModel.selectOwner(DebtOwnerFilter.ALL) },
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
                    val isMine = selectedOwner == DebtOwnerFilter.MINE
                    FilterChip(
                        selected = isMine,
                        onClick = { viewModel.selectOwner(DebtOwnerFilter.MINE) },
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
                    val isPartner = selectedOwner == DebtOwnerFilter.PARTNER
                    FilterChip(
                        selected = isPartner,
                        onClick = { viewModel.selectOwner(DebtOwnerFilter.PARTNER) },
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
                }
                Spacer(modifier = Modifier.height(12.dp))
            } else {
                Spacer(modifier = Modifier.height(16.dp))
            }

            // 2. Selector de Pestañas
            TabRow(
                selectedTabIndex = selectedTab,
                containerColor = Color.Transparent,
                contentColor = Emerald500,
                indicator = { tabPositions ->
                    TabRowDefaults.SecondaryIndicator(
                        Modifier.tabIndicatorOffset(tabPositions[selectedTab]),
                        color = Emerald500
                    )
                }
            ) {
                Tab(
                    selected = selectedTab == 0,
                    onClick = { selectedTab = 0 },
                    text = {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(
                                text = "Pendientes (${pendingDebts.size})",
                                fontFamily = BrandMediumFont,
                                color = if (selectedTab == 0) Emerald500 else Color.White
                            )
                            // Sub-conteo segregado: muestra "X debo · Y cobrar" solo cuando
                            // hay al menos una deuda, espejando la vista de dos columnas de la web.
                            if (pendingDebts.isNotEmpty()) {
                                Text(
                                    text = "${pendingPayables.size} debo · ${pendingReceivables.size} cobrar",
                                    fontSize = 9.sp,
                                    fontFamily = BrandNormalFont,
                                    color = if (selectedTab == 0)
                                        Emerald500.copy(alpha = 0.7f)
                                    else
                                        Color.White.copy(alpha = 0.4f)
                                )
                            }
                        }
                    }
                )
                Tab(
                    selected = selectedTab == 1,
                    onClick = { selectedTab = 1 },
                    text = { Text("Completadas (${completedDebts.size})", fontFamily = BrandMediumFont, color = if (selectedTab == 1) Emerald500 else Color.White) }
                )
            }

            // 3. Lista de Deudas
            val activeList = if (selectedTab == 0) pendingDebts else completedDebts
            if (activeList.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .weight(1f),
                    contentAlignment = Alignment.Center
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Icon(
                            imageVector = Icons.Default.Handshake,
                            contentDescription = null,
                            modifier = Modifier.size(64.dp),
                            tint = Color.White.copy(alpha = 0.2f)
                        )
                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = if (selectedTab == 0) "No tienes deudas pendientes" else "No tienes deudas completadas",
                            color = Color.White.copy(alpha = 0.8f),
                            fontFamily = BrandMediumFont
                        )
                    }
                }
            } else {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .weight(1f),
                    contentPadding = PaddingValues(20.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    items(activeList, key = { it.id }) { debt ->
                        DebtItemCard(
                            debt = debt,
                            partnerState = partnerState,
                            onPaymentClick = { showPaymentDialog = debt },
                            onEditClick = {
                                editingDebt = debt
                                showUpsertDialog = true
                            },
                            onDeleteClick = { showDeleteConfirmDialog = debt },
                            onHistoryClick = { showHistoryDialog = debt }
                        )
                    }
                }
            }
        } // close Column
        } // close AuroraBackground
    }

    // Cuentas elegibles: SOLO propias + mancomunadas (Excluyendo Tarjetas de Crédito)
    val eligibleAccounts = remember(accounts, partnerState.userId) {
        val uid = partnerState.userId.ifBlank {
            try { SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: "" } catch (e: Exception) { "" }
        }
        val userAccounts = if (uid.isNotBlank()) {
            accounts.filter { it.userId == uid || it.isShared == true }
        } else {
            accounts
        }
        userAccounts.filter { it.type != AccountType.CREDIT }
    }

    // Modal para Crear / Editar Deuda
    if (showUpsertDialog) {
        DebtUpsertDialog(
            debtToEdit = editingDebt,
            accounts = eligibleAccounts,
            userCurrencies = userCurrencies,
            allDebts = allDebts,
            partnerState = partnerState,
            onDismiss = {
                showUpsertDialog = false
                editingDebt = null
            },
            onConfirm = { person, amount, currency, type, dueDate, notes, accountId, autoTx ->
                if (editingDebt == null) {
                    viewModel.addDebt(person, amount, currency, type, dueDate, notes, accountId, autoTx)
                    val successMessage = if (type == DebtType.RECEIVABLE) {
                        "¡Préstamo registrado exitosamente!"
                    } else {
                        "¡Deuda registrada exitosamente!"
                    }
                    Toast.makeText(context, successMessage, Toast.LENGTH_SHORT).show()
                } else {
                    viewModel.updateDebt(
                        debtId = editingDebt!!.id,
                        person = person,
                        amount = amount,
                        currency = currency,
                        type = type,
                        dueDate = dueDate,
                        notes = notes,
                        accountId = accountId
                    )
                    val successMessage = if (type == DebtType.RECEIVABLE) {
                        "¡Préstamo actualizado exitosamente!"
                    } else {
                        "¡Deuda actualizada exitosamente!"
                    }
                    Toast.makeText(context, successMessage, Toast.LENGTH_SHORT).show()
                }
                showUpsertDialog = false
                editingDebt = null
            }
        )
    }

    // Modal para Registrar Abono
    if (showPaymentDialog != null) {
        val debt = showPaymentDialog!!
        RecordPaymentDialog(
            debt = debt,
            accounts = eligibleAccounts,
            onDismiss = { showPaymentDialog = null },
            onConfirm = { amount, accountId, notes ->
                viewModel.recordPayment(debt.id, amount, accountId, notes)
                Toast.makeText(context, "¡Abono registrado exitosamente!", Toast.LENGTH_SHORT).show()
                showPaymentDialog = null
            }
        )
    }

    // Diálogo de Confirmación para borrar deuda
    if (showDeleteConfirmDialog != null) {
        val debt = showDeleteConfirmDialog!!
        var deleteTransactions by remember { mutableStateOf(false) }

        val debtDateStr = debt.createdAt ?: debt.startDate
        val debtAgeInDays = remember(debtDateStr) {
            try {
                if (debtDateStr.isNullOrBlank()) 0L
                else {
                    val dateOnly = if (debtDateStr.length >= 10) debtDateStr.substring(0, 10) else debtDateStr
                    val parsed = LocalDate.parse(dateOnly)
                    ChronoUnit.DAYS.between(parsed, LocalDate.now())
                }
            } catch (e: Exception) {
                0L
            }
        }
        val isOlderThan45Days = debtAgeInDays >= 45

        AlertDialog(
            onDismissRequest = { showDeleteConfirmDialog = null },
            containerColor = Color(0xFF1E293B),
            shape = RoundedCornerShape(20.dp),
            title = { 
                Text(
                    "¿Eliminar registro?", 
                    fontWeight = FontWeight.Bold,
                    fontFamily = BrandTitleFont,
                    fontSize = 18.sp,
                    color = Color.White
                ) 
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        "Esta acción borrará definitivamente el registro de ${debt.person} por ${debt.currency ?: "PEN"} ${"%,.2f".format(debt.totalAmount)}.",
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = 0.8f),
                        fontSize = 14.sp
                    )

                    if (isOlderThan45Days) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = Color(0xFF3B82F6).copy(alpha = 0.12f),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF3B82F6).copy(alpha = 0.3f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(10.dp),
                                verticalAlignment = Alignment.Top,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Info,
                                    contentDescription = null,
                                    tint = Color(0xFF60A5FA),
                                    modifier = Modifier.size(18.dp)
                                )
                                Text(
                                    text = "Nota: Este registro tiene más de 45 días ($debtAgeInDays días). Su movimiento contable es histórico e inmutable, por lo que no se alterarán saldos pasados.",
                                    fontSize = 11.sp,
                                    fontFamily = BrandNormalFont,
                                    color = Color(0xFF93C5FD),
                                    lineHeight = 16.sp
                                )
                            }
                        }
                    } else if (debt.linkedTransactionId != null) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(Slate950.copy(alpha = 0.3f))
                                .clickable { deleteTransactions = !deleteTransactions }
                                .padding(8.dp)
                        ) {
                            Checkbox(
                                checked = deleteTransactions,
                                onCheckedChange = { deleteTransactions = it },
                                colors = CheckboxDefaults.colors(
                                    checkedColor = Emerald500,
                                    checkmarkColor = Color.White,
                                    uncheckedColor = Color.White.copy(alpha = 0.4f)
                                )
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                "Eliminar transacciones vinculadas en cuentas (restaurar saldo)", 
                                fontSize = 12.sp,
                                fontFamily = BrandMediumFont,
                                color = Color.White.copy(alpha = 0.85f)
                            )
                        }
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.deleteDebt(debt, if (isOlderThan45Days) false else deleteTransactions)
                        Toast.makeText(context, "Registro eliminado exitosamente", Toast.LENGTH_SHORT).show()
                        showDeleteConfirmDialog = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444)),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text("Eliminar", color = Color.White, fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showDeleteConfirmDialog = null }) {
                    Text("Cancelar", fontFamily = BrandMediumFont, color = Color.White.copy(alpha = 0.7f))
                }
            }
        )
    }

    // Modal para Historial de Abonos (Disponible para ambos en modo consulta)
    if (showHistoryDialog != null) {
        val debt = showHistoryDialog!!
        DebtPaymentHistoryDialog(
            debt = debt,
            viewModel = viewModel,
            onDismiss = { showHistoryDialog = null }
        )
    }
}

fun formatSegregated(totals: Map<String, Double>, baseCurrency: String): String {
    val entries = totals.filter { it.value > 0.0 }
    if (entries.isEmpty()) return AppCurrencies.format(0.0, baseCurrency)
    if (entries.size == 1) {
        val entry = entries.entries.first()
        return AppCurrencies.format(entry.value, entry.key)
    }
    val baseAmount = totals[baseCurrency] ?: 0.0
    return AppCurrencies.format(baseAmount, baseCurrency)
}

@Composable
fun SummaryHeader(
    receivablesByCurrency: Map<String, Double>,
    payablesByCurrency: Map<String, Double>,
    baseCurrency: String
) {
    val otherRecCount = receivablesByCurrency.filter { it.key != baseCurrency && it.value > 0.0 }.size
    val otherPayCount = payablesByCurrency.filter { it.key != baseCurrency && it.value > 0.0 }.size

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Tarjeta 1: ME DEBEN (Cobros / Préstamos a favor)
        Card(
            modifier = Modifier.weight(1f),
            shape = RoundedCornerShape(20.dp),
            colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
            border = androidx.compose.foundation.BorderStroke(1.2.dp, Emerald500.copy(alpha = 0.4f))
        ) {
            Column(
                modifier = Modifier.padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(24.dp)
                            .clip(CircleShape)
                            .background(Emerald500.copy(alpha = 0.15f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.TrendingUp,
                            contentDescription = null,
                            tint = Emerald500,
                            modifier = Modifier.size(14.dp)
                        )
                    }
                    Text(
                        text = "ME DEBEN",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Emerald500
                    )
                }

                Text(
                    text = formatSegregated(receivablesByCurrency, baseCurrency),
                    fontSize = 15.sp,
                    fontFamily = BrandTitleFont,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )

                Text(
                    text = if (otherRecCount > 0) "Préstamos (+ $otherRecCount en otra divisa)" else "Préstamos por cobrar",
                    fontSize = 10.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.5f)
                )
            }
        }

        // Tarjeta 2: DEBO PAGAR (Deudas / Compromisos pendientes)
        Card(
            modifier = Modifier.weight(1f),
            shape = RoundedCornerShape(20.dp),
            colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
            border = androidx.compose.foundation.BorderStroke(1.2.dp, Color(0xFFEF4444).copy(alpha = 0.4f))
        ) {
            Column(
                modifier = Modifier.padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(24.dp)
                            .clip(CircleShape)
                            .background(Color(0xFFEF4444).copy(alpha = 0.15f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.TrendingDown,
                            contentDescription = null,
                            tint = Color(0xFFEF4444),
                            modifier = Modifier.size(14.dp)
                        )
                    }
                    Text(
                        text = "DEBO PAGAR",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFFEF4444)
                    )
                }

                Text(
                    text = formatSegregated(payablesByCurrency, baseCurrency),
                    fontSize = 15.sp,
                    fontFamily = BrandTitleFont,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )

                Text(
                    text = if (otherPayCount > 0) "Deudas (+ $otherPayCount en otra divisa)" else "Compromisos activos",
                    fontSize = 10.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.5f)
                )
            }
        }
    }
}

@Composable
fun DebtItemCard(
    debt: Debt,
    partnerState: DebtPartnerState,
    onPaymentClick: () -> Unit,
    onEditClick: () -> Unit,
    onDeleteClick: () -> Unit,
    onHistoryClick: () -> Unit
) {
    val isPayable = debt.type == DebtType.PAYABLE
    val remaining = (debt.totalAmount - debt.paidAmount).coerceAtLeast(0.0)
    val progress = if (debt.totalAmount > 0) (debt.paidAmount / debt.totalAmount).toFloat().coerceIn(0f, 1f) else 0f

    val isMine = debt.userId == partnerState.userId || partnerState.userId.isBlank()
    val isPartner = partnerState.partnerId != null && debt.userId == partnerState.partnerId

    var isExpanded by remember { mutableStateOf(false) }

    val cardBorderColor = if (isExpanded) {
        Emerald500.copy(alpha = 0.75f)
    } else {
        Color.White.copy(alpha = 0.15f)
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .clickable { isExpanded = !isExpanded },
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp),
        border = androidx.compose.foundation.BorderStroke(1.2.dp, cardBorderColor)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // Fila Superior: Icono + Persona + Subtítulo | Propietario + Flecha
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
                            .background(
                                if (isPayable) Color(0xFFEF4444).copy(alpha = 0.15f)
                                else Emerald500.copy(alpha = 0.15f)
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = if (isPayable) Icons.AutoMirrored.Filled.TrendingDown else Icons.AutoMirrored.Filled.TrendingUp,
                            contentDescription = null,
                            tint = if (isPayable) Color(0xFFEF4444) else Emerald500,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    Column {
                        Text(
                            text = debt.person,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 15.sp,
                            color = Color.White
                        )
                        if (!debt.description.isNullOrBlank()) {
                            Text(
                                text = debt.description,
                                fontSize = 11.sp,
                                fontFamily = BrandNormalFont,
                                color = Color.White.copy(alpha = 0.6f),
                                maxLines = 1
                            )
                        }
                    }
                }

                // Esquina Superior Derecha: Etiqueta del propietario + Flecha desplegable
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    // Badge de identidad / Propietario
                    if (partnerState.partnerId != null) {
                        val label = when {
                            isMine -> partnerState.userName.uppercase()
                            isPartner -> (partnerState.partnerName ?: "PAREJA").uppercase()
                            else -> null
                        }

                        if (label != null) {
                            val (bgColor, textColor) = if (isMine) {
                                Pair(Color(0xFF1E3A8A).copy(alpha = 0.45f), Color(0xFF60A5FA)) // Azul
                            } else {
                                Pair(Color(0xFF581C87).copy(alpha = 0.45f), Color(0xFFC084FC)) // Morado
                            }

                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(bgColor)
                                    .border(1.dp, textColor.copy(alpha = 0.3f), RoundedCornerShape(6.dp))
                                    .padding(horizontal = 7.dp, vertical = 2.dp)
                            ) {
                                Text(
                                    text = label,
                                    fontSize = 9.sp,
                                    fontFamily = BrandMediumFont,
                                    fontWeight = FontWeight.Bold,
                                    color = textColor
                                )
                            }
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

            // Barra de progreso y Montos (Amortizado y Total)
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "Amortizado: ${AppCurrencies.format(debt.paidAmount, debt.currency ?: "PEN")}",
                        fontSize = 11.sp,
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = 0.7f)
                    )
                    Text(
                        text = "Total: ${AppCurrencies.format(debt.totalAmount, debt.currency ?: "PEN")}",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        color = Color.White
                    )
                }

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
                            .fillMaxWidth(progress)
                            .clip(RoundedCornerShape(3.dp))
                            .background(
                                androidx.compose.ui.graphics.Brush.horizontalGradient(
                                    colors = if (isPayable) listOf(Color(0xFFEF4444).copy(alpha = 0.7f), Color(0xFFEF4444))
                                             else listOf(Emerald500.copy(alpha = 0.7f), Emerald500)
                                )
                            )
                    )
                }
            }

            // Eje de vencimiento y restante (Vence en / Vencido hace / Faltan)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                val dueText = if (debt.status == DebtStatus.PAID) {
                    "Completado"
                } else if (debt.dueDate != null) {
                    try {
                        val dueLocalDate = LocalDate.parse(debt.dueDate)
                        val daysBetween = ChronoUnit.DAYS.between(LocalDate.now(), dueLocalDate)
                        if (daysBetween < 0) {
                            "Vencido hace ${Math.abs(daysBetween)} días"
                        } else if (daysBetween == 0L) {
                            "Vence hoy"
                        } else {
                            "Vence en $daysBetween días"
                        }
                    } catch (e: Exception) {
                        "Vence: ${debt.dueDate}"
                    }
                } else {
                    "Sin fecha límite"
                }

                val dueColor = if (debt.status == DebtStatus.PAID) {
                    Emerald500
                } else if (dueText.startsWith("Vencido")) {
                    Color(0xFFEF4444)
                } else {
                    Color.White.copy(alpha = 0.6f)
                }

                Text(
                    text = dueText,
                    fontSize = 12.sp,
                    fontFamily = BrandMediumFont,
                    color = dueColor
                )

                if (debt.status != DebtStatus.PAID) {
                    Text(
                        text = if (isMine) "Faltan: ${AppCurrencies.format(remaining, debt.currency ?: "PEN")}" else "Resta: ${AppCurrencies.format(remaining, debt.currency ?: "PEN")}",
                        fontSize = 12.sp,
                        fontFamily = BrandMediumFont,
                        color = if (isPayable) Color(0xFFEF4444) else Emerald500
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

                    // Si es deuda ajena (pareja), aviso sutil
                    if (!isMine) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(8.dp))
                                .background(Color(0xFF581C87).copy(alpha = 0.25f))
                                .border(1.dp, Color(0xFFA855F7).copy(alpha = 0.3f), RoundedCornerShape(8.dp))
                                .padding(horizontal = 8.dp, vertical = 4.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.Center,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(Icons.Default.Lock, contentDescription = null, tint = Color(0xFFC084FC), modifier = Modifier.size(12.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Registrado por ${partnerState.partnerName ?: "tu pareja"} (Solo lectura)", fontSize = 10.sp, fontFamily = BrandMediumFont, color = Color(0xFFE9D5FF))
                            }
                        }
                    }

                    // Botones de acción organizados
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        val context = LocalContext.current

                        // 1. ABONAR (Solo si es propio y está pendiente)
                        if (isMine && debt.status != DebtStatus.PAID) {
                            DebtActionChip(
                                icon = Icons.Default.Paid,
                                label = "Abonar",
                                containerColor = Emerald500.copy(alpha = 0.15f),
                                contentColor = Emerald500,
                                borderColor = Emerald500.copy(alpha = 0.4f),
                                onClick = onPaymentClick
                            )
                        }

                        // 2. EDITAR (Solo si es propio)
                        if (isMine) {
                            DebtActionChip(
                                icon = Icons.Default.Edit,
                                label = "Editar",
                                containerColor = Color(0xFF2563EB).copy(alpha = 0.15f),
                                contentColor = Color(0xFF60A5FA),
                                borderColor = Color(0xFF3B82F6).copy(alpha = 0.4f),
                                onClick = onEditClick
                            )
                        }

                        // 3. HISTORIAL (Disponible para ambos)
                        DebtActionChip(
                            icon = Icons.Default.History,
                            label = "Historial",
                            containerColor = Color(0xFF7C3AED).copy(alpha = 0.15f),
                            contentColor = Color(0xFFC084FC),
                            borderColor = Color(0xFF8B5CF6).copy(alpha = 0.4f),
                            onClick = onHistoryClick
                        )

                        // 4. AGENDAR CALENDARIO (Si tiene fecha límite)
                        if (!debt.dueDate.isNullOrBlank()) {
                            DebtActionChip(
                                icon = Icons.Default.DateRange,
                                label = "Agendar",
                                containerColor = Color(0xFFD97706).copy(alpha = 0.15f),
                                contentColor = Color(0xFFFBBF24),
                                borderColor = Color(0xFFF59E0B).copy(alpha = 0.4f),
                                onClick = {
                                    lat.contro.app.util.CalendarIntentHelper.openCalendarForDebt(context, debt)
                                }
                            )
                        }

                        // 5. ELIMINAR (Solo si es propio)
                        if (isMine) {
                            DebtActionChip(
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
private fun DebtActionChip(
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
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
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
fun DebtUpsertDialog(
    debtToEdit: Debt? = null,
    accounts: List<Account>,
    userCurrencies: List<String>,
    allDebts: List<Debt> = emptyList(),
    partnerState: DebtPartnerState = DebtPartnerState(),
    onDismiss: () -> Unit,
    onConfirm: (person: String, amount: Double, currency: String, type: DebtType, dueDate: String?, notes: String?, accountId: String?, autoTx: Boolean) -> Unit
) {
    val context = LocalContext.current
    var person by remember { mutableStateOf(debtToEdit?.person ?: "") }
    var amount by remember {
        mutableStateOf(
            debtToEdit?.let {
                if (it.totalAmount % 1.0 == 0.0) it.totalAmount.toLong().toString()
                else it.totalAmount.toString()
            } ?: ""
        )
    }
    var type by remember { mutableStateOf(debtToEdit?.type ?: DebtType.RECEIVABLE) }
    var dueDate by remember { mutableStateOf(debtToEdit?.dueDate ?: "") }
    var notes by remember { mutableStateOf(debtToEdit?.description ?: "") }
    var selectedAccountId by remember { mutableStateOf<String?>(debtToEdit?.accountId) }
    var autoTx by remember { mutableStateOf(debtToEdit == null) }
    var currency by remember {
        mutableStateOf(
            debtToEdit?.currency ?: userCurrencies.ifEmpty { listOf("PEN") }.first()
        )
    }

    var accountDropdownExpanded by remember { mutableStateOf(false) }
    var expandedCurrency by remember { mutableStateOf(false) }

    val isEditing = debtToEdit != null
    val paidAmount = debtToEdit?.paidAmount ?: 0.0
    val hasPayments = isEditing && paidAmount > 0.0
    val remainingAmount = Math.max(0.0, (debtToEdit?.totalAmount ?: 0.0) - paidAmount)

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
                        .background(if (type == DebtType.RECEIVABLE) Emerald500.copy(alpha = 0.2f) else Color(0xFFEF4444).copy(alpha = 0.2f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = if (isEditing) Icons.Default.Edit else Icons.Default.Handshake,
                        contentDescription = null,
                        tint = if (type == DebtType.RECEIVABLE) Emerald500 else Color(0xFFEF4444),
                        modifier = Modifier.size(20.dp)
                    )
                }
                Text(
                    text = if (isEditing) "Editar Deuda / Préstamo" else "Nueva Deuda / Préstamo", 
                    fontWeight = FontWeight.Bold,
                    fontFamily = BrandTitleFont,
                    fontSize = 18.sp,
                    color = Color.White
                )
            }
        },
        text = {
            val view = LocalView.current
            val focusManager = LocalFocusManager.current
            val keyboardController = LocalSoftwareKeyboardController.current

            val hideKeyboard = {
                keyboardController?.hide()
                focusManager.clearFocus(force = true)
                try {
                    val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? android.view.inputmethod.InputMethodManager
                    imm?.hideSoftInputFromWindow(view.windowToken, 0)
                    (context as? android.app.Activity)?.currentFocus?.let {
                        imm?.hideSoftInputFromWindow(it.windowToken, 0)
                    }
                    view.findFocus()?.let {
                        imm?.hideSoftInputFromWindow(it.windowToken, 0)
                    }
                } catch (_: Exception) {}
            }

            val scrollState = rememberScrollState()
            LaunchedEffect(accountDropdownExpanded) {
                if (accountDropdownExpanded) {
                    kotlinx.coroutines.delay(100)
                    scrollState.animateScrollTo(scrollState.maxValue)
                    kotlinx.coroutines.delay(100)
                    scrollState.animateScrollTo(scrollState.maxValue)
                }
            }

            Column(
                modifier = Modifier
                    .verticalScroll(scrollState)
                    .fillMaxWidth()
                    .clickable(
                        interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                        indication = null
                    ) { hideKeyboard() }
                    .padding(vertical = 4.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // Selector de Tipo (Me Deben vs Debo Pagar)
                val isJointAccount = partnerState.partnerId != null
                val receivableTitle = if (isJointAccount) "📥 Nos Deben" else "📥 Me Deben"
                val payableTitle = if (isJointAccount) "📤 Debemos" else "📤 Debo Pagar"

                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        val isReceivable = type == DebtType.RECEIVABLE
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(12.dp))
                                .background(
                                    when {
                                        isReceivable -> Emerald500.copy(alpha = 0.35f)
                                        isEditing -> Slate950.copy(alpha = 0.2f)
                                        else -> Slate950.copy(alpha = 0.4f)
                                    }
                                )
                                .border(
                                    1.dp,
                                    when {
                                        isReceivable -> Emerald500
                                        isEditing -> Color.White.copy(alpha = 0.05f)
                                        else -> Color.White.copy(alpha = 0.1f)
                                    },
                                    RoundedCornerShape(12.dp)
                                )
                                .clickable(enabled = !isEditing) { 
                                    hideKeyboard()
                                    type = DebtType.RECEIVABLE 
                                }
                                .padding(vertical = 10.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Text(
                                    text = receivableTitle,
                                    fontSize = 12.sp,
                                    fontFamily = BrandMediumFont,
                                    fontWeight = FontWeight.Bold,
                                    color = when {
                                        isReceivable -> Color.White
                                        isEditing -> Color.White.copy(alpha = 0.25f)
                                        else -> Color.White.copy(alpha = 0.6f)
                                    }
                                )
                                if (isEditing && isReceivable) {
                                    Icon(
                                        imageVector = Icons.Default.Lock,
                                        contentDescription = null,
                                        tint = Emerald500,
                                        modifier = Modifier.size(13.dp)
                                    )
                                }
                            }
                        }

                        val isPayable = type == DebtType.PAYABLE
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(12.dp))
                                .background(
                                    when {
                                        isPayable -> Color(0xFFEF4444).copy(alpha = 0.35f)
                                        isEditing -> Slate950.copy(alpha = 0.2f)
                                        else -> Slate950.copy(alpha = 0.4f)
                                    }
                                )
                                .border(
                                    1.dp,
                                    when {
                                        isPayable -> Color(0xFFEF4444)
                                        isEditing -> Color.White.copy(alpha = 0.05f)
                                        else -> Color.White.copy(alpha = 0.1f)
                                    },
                                    RoundedCornerShape(12.dp)
                                )
                                .clickable(enabled = !isEditing) { 
                                    hideKeyboard()
                                    type = DebtType.PAYABLE 
                                }
                                .padding(vertical = 10.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Text(
                                    text = payableTitle,
                                    fontSize = 12.sp,
                                    fontFamily = BrandMediumFont,
                                    fontWeight = FontWeight.Bold,
                                    color = when {
                                        isPayable -> Color.White
                                        isEditing -> Color.White.copy(alpha = 0.25f)
                                        else -> Color.White.copy(alpha = 0.6f)
                                    }
                                )
                                if (isEditing && isPayable) {
                                    Icon(
                                        imageVector = Icons.Default.Lock,
                                        contentDescription = null,
                                        tint = Color(0xFFEF4444),
                                        modifier = Modifier.size(13.dp)
                                    )
                                }
                            }
                        }
                    }

                    if (isEditing) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                            modifier = Modifier.padding(horizontal = 4.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Lock,
                                contentDescription = null,
                                tint = Color.White.copy(alpha = 0.4f),
                                modifier = Modifier.size(12.dp)
                            )
                            Text(
                                text = "El tipo (${if (type == DebtType.RECEIVABLE) "Préstamo a favor" else "Deuda por pagar"}) no se puede alterar al editar.",
                                color = Color.White.copy(alpha = 0.45f),
                                fontSize = 10.5.sp,
                                fontFamily = BrandNormalFont
                            )
                        }
                    }
                }

                // Persona / Contacto
                Column {
                    Text(
                        "CONTACTO / PERSONA",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = person,
                        onValueChange = { person = it },
                        placeholder = { Text("Ej. Juan Pérez, Banco, etc.", color = Color.White.copy(alpha = 0.35f)) },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .onKeyEvent {
                                if (it.nativeKeyEvent.keyCode == android.view.KeyEvent.KEYCODE_ENTER || 
                                    it.nativeKeyEvent.keyCode == android.view.KeyEvent.KEYCODE_NUMPAD_ENTER) {
                                    if (it.nativeKeyEvent.action == android.view.KeyEvent.ACTION_UP) {
                                        hideKeyboard()
                                    }
                                    true
                                } else false
                            },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Text,
                            imeAction = ImeAction.Done
                        ),
                        keyboardActions = KeyboardActions(
                            onDone = { hideKeyboard() },
                            onNext = { hideKeyboard() },
                            onGo = { hideKeyboard() },
                            onSend = { hideKeyboard() },
                            onSearch = { hideKeyboard() },
                            onPrevious = { hideKeyboard() }
                        ),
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

                    // Smart ML Suggestions Card (Trust Score & Predicciones)
                    val smartSuggestion = remember(person, allDebts) {
                        if (person.trim().length >= 2 && !isEditing) {
                            lat.contro.app.utils.DebtMLUtils.getSmartSuggestions(person, allDebts)
                        } else null
                    }

                    if (smartSuggestion != null) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Surface(
                            shape = RoundedCornerShape(16.dp),
                            color = Color(0xFF0F172A).copy(alpha = 0.95f),
                            border = BorderStroke(1.dp, Color(0xFF3B82F6).copy(alpha = 0.4f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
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
                                        Icon(
                                            imageVector = Icons.Default.AutoAwesome,
                                            contentDescription = null,
                                            tint = Color(0xFF60A5FA),
                                            modifier = Modifier.size(16.dp)
                                        )
                                        Text(
                                            text = "Análisis de ${person.trim()}",
                                            fontFamily = BrandMediumFont,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 12.sp,
                                            color = Color.White
                                        )
                                    }

                                    TextButton(
                                        onClick = {
                                            smartSuggestion.suggestedAmount?.let {
                                                amount = if (it % 1.0 == 0.0) it.toLong().toString() else "%.2f".format(Locale.US, it)
                                            }
                                            smartSuggestion.suggestedDueDate?.let {
                                                dueDate = it
                                            }
                                        },
                                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                                        modifier = Modifier.height(28.dp)
                                    ) {
                                        Text(
                                            "Aplicar todo",
                                            color = Color(0xFF60A5FA),
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Bold,
                                            fontFamily = BrandMediumFont
                                        )
                                    }
                                }

                                // Trust Score Progress
                                val score = smartSuggestion.trustScore
                                val trustColor = when {
                                    score >= 75 -> Emerald500
                                    score >= 50 -> Color(0xFFF59E0B)
                                    else -> Color(0xFFEF4444)
                                }
                                val trustLabel = lat.contro.app.utils.DebtMLUtils.getTrustLabel(score)

                                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Text(
                                            "Trust Score: $score/100 ($trustLabel)",
                                            fontSize = 11.sp,
                                            fontFamily = BrandNormalFont,
                                            color = trustColor,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                    }
                                    LinearProgressIndicator(
                                        progress = { score / 100f },
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height(6.dp)
                                            .clip(CircleShape),
                                        color = trustColor,
                                        trackColor = Color.White.copy(alpha = 0.1f)
                                    )
                                }

                                // Suggested Amount
                                smartSuggestion.amountReasoning?.let { reason ->
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Text("💰", fontSize = 11.sp)
                                        Text(
                                            text = reason,
                                            fontSize = 11.sp,
                                            fontFamily = BrandNormalFont,
                                            color = Color.White.copy(alpha = 0.8f)
                                        )
                                    }
                                }

                                // Suggested Date
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Text("📅", fontSize = 11.sp)
                                    Text(
                                        text = smartSuggestion.dateReasoning,
                                        fontSize = 11.sp,
                                        fontFamily = BrandNormalFont,
                                        color = Color.White.copy(alpha = 0.8f)
                                    )
                                }
                            }
                        }
                    }
                }

                // Monto y Moneda
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Column(modifier = Modifier.weight(1.4f)) {
                        Text(
                            "MONTO TOTAL",
                            fontSize = 11.sp,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.6f),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        OutlinedTextField(
                            value = amount,
                            onValueChange = { if (!hasPayments) amount = it },
                            readOnly = hasPayments,
                            placeholder = { Text("0.00", color = Color.White.copy(alpha = 0.35f)) },
                            keyboardOptions = KeyboardOptions(
                                keyboardType = KeyboardType.Decimal,
                                imeAction = ImeAction.Done
                            ),
                            keyboardActions = KeyboardActions(
                                onDone = { hideKeyboard() },
                                onNext = { hideKeyboard() },
                                onGo = { hideKeyboard() },
                                onSend = { hideKeyboard() },
                                onSearch = { hideKeyboard() },
                                onPrevious = { hideKeyboard() }
                            ),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .onKeyEvent {
                                    if (it.nativeKeyEvent.keyCode == android.view.KeyEvent.KEYCODE_ENTER || 
                                        it.nativeKeyEvent.keyCode == android.view.KeyEvent.KEYCODE_NUMPAD_ENTER) {
                                        if (it.nativeKeyEvent.action == android.view.KeyEvent.ACTION_UP) {
                                            hideKeyboard()
                                        }
                                        true
                                    } else false
                                },
                            singleLine = true,
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = if (hasPayments) Slate950.copy(alpha = 0.5f) else Slate950.copy(alpha = 0.35f),
                                unfocusedContainerColor = if (hasPayments) Slate950.copy(alpha = 0.4f) else Slate950.copy(alpha = 0.2f),
                                focusedBorderColor = if (hasPayments) Color.White.copy(alpha = 0.2f) else Emerald500,
                                unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                                focusedTextColor = if (hasPayments) Color.White.copy(alpha = 0.7f) else Color.White,
                                unfocusedTextColor = if (hasPayments) Color.White.copy(alpha = 0.7f) else Color.White,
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
                        val currenciesToShow = remember(userCurrencies) {
                            val list = userCurrencies.map { it.uppercase() }.distinct().toMutableList()
                            if (list.isEmpty()) list.add("PEN")
                            list.map { AppCurrencies.findByCode(it) }
                        }
                        val currentCurrObj = remember(currency) { AppCurrencies.findByCode(currency) }
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(56.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(if (isEditing) Slate950.copy(alpha = 0.5f) else Slate950.copy(alpha = 0.35f))
                                .border(
                                    1.dp,
                                    if (expandedCurrency && !isEditing) Emerald500 else Color.White.copy(alpha = 0.15f),
                                    RoundedCornerShape(14.dp)
                                )
                                .clickable(enabled = !isEditing) { 
                                    hideKeyboard()
                                    expandedCurrency = true 
                                }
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
                                        color = if (isEditing) Color.White.copy(alpha = 0.7f) else Color.White,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 13.sp
                                    )
                                }
                                if (isEditing) {
                                    Icon(Icons.Default.Lock, contentDescription = null, tint = Color.White.copy(alpha = 0.4f), modifier = Modifier.size(16.dp))
                                } else {
                                    Icon(Icons.Default.ArrowDropDown, contentDescription = null, tint = Emerald500)
                                }
                            }

                            if (!isEditing) {
                                DropdownMenu(
                                    expanded = expandedCurrency,
                                    onDismissRequest = { expandedCurrency = false },
                                    offset = DpOffset(x = (-90).dp, y = 4.dp),
                                    modifier = Modifier
                                        .widthIn(min = 180.dp, max = 220.dp)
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

                if (hasPayments) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFFF59E0B).copy(alpha = 0.15f))
                            .border(1.dp, Color(0xFFF59E0B).copy(alpha = 0.35f), RoundedCornerShape(12.dp))
                            .padding(10.dp)
                    ) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            Icon(Icons.Default.Lock, contentDescription = null, tint = Color(0xFFF59E0B), modifier = Modifier.size(16.dp))
                            Text(
                                text = "Monto y moneda bloqueados: Esta deuda ya registra $currency ${"%,.2f".format(paidAmount)} en abonos (restan $currency ${"%,.2f".format(remainingAmount)}). Para nuevos pagos o devoluciones, usa 'Abonar'.",
                                color = Color(0xFFFDE68A),
                                fontSize = 11.sp,
                                lineHeight = 15.sp,
                                fontFamily = BrandNormalFont
                            )
                        }
                    }
                } else if (isEditing) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFF3B82F6).copy(alpha = 0.15f))
                            .border(1.dp, Color(0xFF3B82F6).copy(alpha = 0.35f), RoundedCornerShape(12.dp))
                            .padding(10.dp)
                    ) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Default.Lock, contentDescription = null, tint = Color(0xFF60A5FA), modifier = Modifier.size(16.dp))
                            Text(
                                text = "Moneda fijada en $currency. Puedes corregir el monto total ya que aún no registra abonos.",
                                color = Color(0xFFBFDBFE),
                                fontSize = 11.sp,
                                fontFamily = BrandNormalFont
                            )
                        }
                    }
                }

                // Fecha límite (Opcional)
                Column {
                    Text(
                        "FECHA LÍMITE (OPCIONAL)",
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
                            .border(1.dp, Color.White.copy(alpha = 0.15f), RoundedCornerShape(14.dp))
                            .clickable {
                                hideKeyboard()
                                showAndroidDatePicker(context) { dueDate = it }
                            }
                            .padding(horizontal = 14.dp, vertical = 14.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = if (dueDate.isNotBlank()) dueDate else "Seleccionar fecha (Opcional)",
                                color = if (dueDate.isNotBlank()) Color.White else Color.White.copy(alpha = 0.35f),
                                fontSize = 14.sp
                            )
                            Icon(Icons.Default.CalendarToday, contentDescription = null, tint = Emerald500, modifier = Modifier.size(18.dp))
                        }
                    }
                }

                // Notas / Propósito
                Column {
                    Text(
                        "NOTAS / MOTIVO (OPCIONAL)",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = notes,
                        onValueChange = { notes = it },
                        placeholder = { Text("Ej. Préstamo para estudios, cena, etc.", color = Color.White.copy(alpha = 0.35f)) },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .onKeyEvent {
                                if (it.nativeKeyEvent.keyCode == android.view.KeyEvent.KEYCODE_ENTER || 
                                    it.nativeKeyEvent.keyCode == android.view.KeyEvent.KEYCODE_NUMPAD_ENTER) {
                                    if (it.nativeKeyEvent.action == android.view.KeyEvent.ACTION_UP) {
                                        hideKeyboard()
                                    }
                                    true
                                } else false
                            },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Text,
                            imeAction = ImeAction.Done
                        ),
                        keyboardActions = KeyboardActions(
                            onDone = { hideKeyboard() },
                            onNext = { hideKeyboard() },
                            onGo = { hideKeyboard() },
                            onSend = { hideKeyboard() },
                            onSearch = { hideKeyboard() },
                            onPrevious = { hideKeyboard() }
                        ),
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

                // Cuenta asociada (Opcional)
                Column {
                    Text(
                        "VINCULAR A CUENTA (OPCIONAL)", 
                        fontSize = 11.sp, 
                        fontWeight = FontWeight.Bold,
                        fontFamily = BrandMediumFont,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    val selectedAccount = accounts.find { it.id == selectedAccountId }
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(Slate950.copy(alpha = 0.35f))
                            .border(
                                1.dp,
                                if (accountDropdownExpanded) Emerald500 else Color.White.copy(alpha = 0.15f),
                                RoundedCornerShape(14.dp)
                            )
                            .clickable {
                                hideKeyboard()
                                accountDropdownExpanded = true
                            }
                            .padding(horizontal = 14.dp, vertical = 14.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = selectedAccount?.let { "${it.name} (${it.currency ?: "PEN"} ${String.format(Locale.US, "%.2f", it.balance ?: 0.0)})" } ?: "Ninguna cuenta seleccionada",
                                color = if (selectedAccount != null) Color.White else Color.White.copy(alpha = 0.45f),
                                fontSize = 14.sp
                            )
                            Icon(
                                Icons.Default.ArrowDropDown, 
                                contentDescription = null, 
                                tint = Emerald500
                            )
                        }

                        DropdownMenu(
                            expanded = accountDropdownExpanded,
                            onDismissRequest = { accountDropdownExpanded = false },
                            modifier = Modifier
                                .widthIn(min = 260.dp, max = 320.dp)
                                .background(Color(0xFF0F172A))
                                .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(12.dp))
                        ) {
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        "Ninguna cuenta",
                                        color = if (selectedAccountId == null) Emerald500 else Color.White.copy(alpha = 0.7f),
                                        fontSize = 13.sp,
                                        fontWeight = if (selectedAccountId == null) FontWeight.Bold else FontWeight.Normal
                                    )
                                },
                                onClick = {
                                    selectedAccountId = null
                                    accountDropdownExpanded = false
                                }
                            )
                            accounts.forEach { account ->
                                val isSelected = account.id == selectedAccountId
                                DropdownMenuItem(
                                    text = {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(
                                                account.name,
                                                color = if (isSelected) Emerald500 else Color.White,
                                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                                fontSize = 13.sp
                                            )
                                            Text(
                                                "${account.currency ?: "PEN"} ${String.format(Locale.US, "%.2f", account.balance ?: 0.0)}",
                                                color = if (isSelected) Emerald500 else Color.White.copy(alpha = 0.6f),
                                                fontSize = 12.sp
                                            )
                                        }
                                    },
                                    onClick = {
                                        selectedAccountId = account.id
                                        accountDropdownExpanded = false
                                    }
                                )
                            }
                        }
                    }
                }

                // Checkbox de transacción automática (solo en creación)
                if (!isEditing && selectedAccountId != null) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(Slate950.copy(alpha = 0.3f))
                            .clickable { autoTx = !autoTx }
                            .padding(8.dp)
                    ) {
                        Checkbox(
                            checked = autoTx,
                            onCheckedChange = { autoTx = it },
                            colors = CheckboxDefaults.colors(
                                checkedColor = Emerald500,
                                checkmarkColor = Color.White,
                                uncheckedColor = Color.White.copy(alpha = 0.4f)
                            )
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (type == DebtType.RECEIVABLE) "Registrar egreso de fondos automático" else "Registrar ingreso de fondos automático",
                            fontSize = 12.sp,
                            fontFamily = BrandMediumFont,
                            color = Color.White.copy(alpha = 0.85f)
                        )
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val amountVal = amount.toDoubleOrNull() ?: 0.0
                    if (person.isNotBlank() && amountVal > 0.0) {
                        onConfirm(
                            person,
                            amountVal,
                            currency,
                            type,
                            dueDate.ifBlank { null },
                            notes.ifBlank { null },
                            selectedAccountId,
                            autoTx && selectedAccountId != null
                        )
                    }
                },
                enabled = person.isNotBlank() && (amount.toDoubleOrNull() ?: 0.0) > 0.0,
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (type == DebtType.RECEIVABLE) Emerald500 else Color(0xFFEF4444),
                    disabledContainerColor = (if (type == DebtType.RECEIVABLE) Emerald500 else Color(0xFFEF4444)).copy(alpha = 0.3f),
                    disabledContentColor = Color.White.copy(alpha = 0.5f)
                ),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text(
                    text = if (isEditing) "Guardar Cambios" else "Guardar Registro", 
                    fontWeight = FontWeight.Bold,
                    fontFamily = BrandMediumFont,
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
fun RecordPaymentDialog(
    debt: Debt,
    accounts: List<Account>,
    onDismiss: () -> Unit,
    onConfirm: (amount: Double, accountId: String?, notes: String?) -> Unit
) {
    var amount by remember { mutableStateOf("") }
    var selectedAccountId by remember { mutableStateOf<String?>(null) }
    var notes by remember { mutableStateOf("") }

    var accountDropdownExpanded by remember { mutableStateOf(false) }

    val remaining = debt.totalAmount - debt.paidAmount
    val debtCurr = debt.currency ?: "PEN"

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
                    "Registrar Abono / Pago", 
                    fontWeight = FontWeight.Bold,
                    fontFamily = BrandTitleFont,
                    fontSize = 18.sp,
                    color = Color.White
                )
            }
        },
        text = {
            val view = LocalView.current
            val focusManager = LocalFocusManager.current
            val keyboardController = LocalSoftwareKeyboardController.current
            val context = LocalContext.current

            val hideKeyboard = {
                keyboardController?.hide()
                focusManager.clearFocus(force = true)
                try {
                    val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? android.view.inputmethod.InputMethodManager
                    imm?.hideSoftInputFromWindow(view.windowToken, 0)
                    (context as? android.app.Activity)?.currentFocus?.let {
                        imm?.hideSoftInputFromWindow(it.windowToken, 0)
                    }
                    view.findFocus()?.let {
                        imm?.hideSoftInputFromWindow(it.windowToken, 0)
                    }
                } catch (_: Exception) {}
            }

            val scrollState = rememberScrollState()
            LaunchedEffect(accountDropdownExpanded) {
                if (accountDropdownExpanded) {
                    kotlinx.coroutines.delay(100)
                    scrollState.animateScrollTo(scrollState.maxValue)
                    kotlinx.coroutines.delay(100)
                    scrollState.animateScrollTo(scrollState.maxValue)
                }
            }

            Column(
                modifier = Modifier
                    .verticalScroll(scrollState)
                    .fillMaxWidth()
                    .clickable(
                        interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                        indication = null
                    ) { hideKeyboard() }
                    .padding(vertical = 4.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Text(
                    text = "Amortizar deuda de ${debt.person}. Faltan $debtCurr ${"%,.2f".format(remaining)}.",
                    fontSize = 13.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.7f)
                )

                // Monto del abono
                Column {
                    Text(
                        "MONTO A ABONAR",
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
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Decimal,
                            imeAction = ImeAction.Done
                        ),
                        keyboardActions = KeyboardActions(
                            onDone = { hideKeyboard() },
                            onNext = { hideKeyboard() },
                            onGo = { hideKeyboard() },
                            onSend = { hideKeyboard() },
                            onSearch = { hideKeyboard() },
                            onPrevious = { hideKeyboard() }
                        ),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .onKeyEvent {
                                if (it.nativeKeyEvent.keyCode == android.view.KeyEvent.KEYCODE_ENTER || 
                                    it.nativeKeyEvent.keyCode == android.view.KeyEvent.KEYCODE_NUMPAD_ENTER) {
                                    if (it.nativeKeyEvent.action == android.view.KeyEvent.ACTION_UP) {
                                        hideKeyboard()
                                    }
                                    true
                                } else false
                            },
                        singleLine = true,
                        leadingIcon = { 
                            Text(
                                AppCurrencies.findByCode(debtCurr).symbol, 
                                fontWeight = FontWeight.Bold,
                                color = Emerald500,
                                modifier = Modifier.padding(start = 12.dp, end = 4.dp)
                            ) 
                        },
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

                // Cuenta (Obligatorio si se desea descontar saldo de una cuenta real)
                Column {
                    Text(
                        "CUENTA DE COBRO/PAGO (OPCIONAL)", 
                        fontSize = 11.sp, 
                        fontWeight = FontWeight.Bold,
                        fontFamily = BrandMediumFont,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    val selectedAccount = accounts.find { it.id == selectedAccountId }
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(Slate950.copy(alpha = 0.35f))
                            .border(
                                1.dp,
                                if (accountDropdownExpanded) Emerald500 else Color.White.copy(alpha = 0.15f),
                                RoundedCornerShape(14.dp)
                            )
                            .clickable {
                                hideKeyboard()
                                accountDropdownExpanded = true
                            }
                            .padding(horizontal = 14.dp, vertical = 14.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = selectedAccount?.let { "${it.name} (${it.currency ?: "PEN"} ${String.format(Locale.US, "%.2f", it.balance ?: 0.0)})" } ?: "Ninguna (Solo registrar abono)",
                                color = if (selectedAccount != null) Color.White else Color.White.copy(alpha = 0.45f),
                                fontSize = 14.sp
                            )
                            Icon(
                                Icons.Default.ArrowDropDown, 
                                contentDescription = null, 
                                tint = Emerald500
                            )
                        }

                        DropdownMenu(
                            expanded = accountDropdownExpanded,
                            onDismissRequest = { accountDropdownExpanded = false },
                            modifier = Modifier
                                .widthIn(min = 260.dp, max = 320.dp)
                                .background(Color(0xFF0F172A))
                                .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(12.dp))
                        ) {
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        "Ninguna (Solo registrar abono)",
                                        color = if (selectedAccountId == null) Emerald500 else Color.White.copy(alpha = 0.7f),
                                        fontSize = 13.sp,
                                        fontWeight = if (selectedAccountId == null) FontWeight.Bold else FontWeight.Normal
                                    )
                                },
                                onClick = {
                                    selectedAccountId = null
                                    accountDropdownExpanded = false
                                }
                            )
                            accounts.forEach { account ->
                                val isSelected = account.id == selectedAccountId
                                DropdownMenuItem(
                                    text = {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(
                                                account.name,
                                                color = if (isSelected) Emerald500 else Color.White,
                                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                                fontSize = 13.sp
                                            )
                                            Text(
                                                "${account.currency ?: "PEN"} ${String.format(Locale.US, "%.2f", account.balance ?: 0.0)}",
                                                color = if (isSelected) Emerald500 else Color.White.copy(alpha = 0.6f),
                                                fontSize = 12.sp
                                            )
                                        }
                                    },
                                    onClick = {
                                        selectedAccountId = account.id
                                        accountDropdownExpanded = false
                                    }
                                )
                            }
                        }
                    }
                }

                // Notas del abono
                Column {
                    Text(
                        "NOTAS DE PAGO (OPCIONAL)",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = notes,
                        onValueChange = { notes = it },
                        placeholder = { Text("Ej. Pago parcial por transferencia", color = Color.White.copy(alpha = 0.35f)) },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .onKeyEvent {
                                if (it.nativeKeyEvent.keyCode == android.view.KeyEvent.KEYCODE_ENTER || 
                                    it.nativeKeyEvent.keyCode == android.view.KeyEvent.KEYCODE_NUMPAD_ENTER) {
                                    if (it.nativeKeyEvent.action == android.view.KeyEvent.ACTION_UP) {
                                        hideKeyboard()
                                    }
                                    true
                                } else false
                            },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Text,
                            imeAction = ImeAction.Done
                        ),
                        keyboardActions = KeyboardActions(
                            onDone = { hideKeyboard() },
                            onNext = { hideKeyboard() },
                            onGo = { hideKeyboard() },
                            onSend = { hideKeyboard() },
                            onSearch = { hideKeyboard() },
                            onPrevious = { hideKeyboard() }
                        ),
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

                val selectedAccount = accounts.find { it.id == selectedAccountId }
                val amountVal = amount.toDoubleOrNull() ?: 0.0
                val balanceCheck = if (debt.type == DebtType.PAYABLE && selectedAccount != null && amountVal > 0.0) {
                    lat.contro.app.util.BalanceValidator.validateSufficientBalance(
                        account = selectedAccount,
                        amount = amountVal,
                        transactionCurrency = debtCurr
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
            val selectedAccount = accounts.find { it.id == selectedAccountId }
            val amountVal = amount.toDoubleOrNull() ?: 0.0
            val balanceCheck = if (debt.type == DebtType.PAYABLE && selectedAccount != null && amountVal > 0.0) {
                lat.contro.app.util.BalanceValidator.validateSufficientBalance(
                    account = selectedAccount,
                    amount = amountVal,
                    transactionCurrency = debtCurr
                )
            } else null
            val isBalanceValid = balanceCheck == null || balanceCheck.isValid

            Button(
                onClick = {
                    if (amountVal > 0.0 && isBalanceValid) {
                        onConfirm(
                            amountVal,
                            selectedAccountId,
                            notes.ifBlank { null }
                        )
                    }
                },
                enabled = amountVal > 0.0 && isBalanceValid,
                colors = ButtonDefaults.buttonColors(
                    containerColor = Emerald500,
                    disabledContainerColor = Emerald500.copy(alpha = 0.3f),
                    disabledContentColor = Color.White.copy(alpha = 0.5f)
                ),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text("Confirmar Abono", fontWeight = FontWeight.Bold, fontFamily = BrandMediumFont, color = Color.White)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar", fontFamily = BrandMediumFont, color = Color.White.copy(alpha = 0.7f))
            }
        }
    )
}

// Función auxiliar para desplegar DatePicker nativo de Android
fun showAndroidDatePicker(context: Context, onDateSelected: (String) -> Unit) {
    val calendar = Calendar.getInstance()
    android.app.DatePickerDialog(
        context,
        { _, year, month, dayOfMonth ->
            val formattedDate = String.format("%04d-%02d-%02d", year, month + 1, dayOfMonth)
            onDateSelected(formattedDate)
        },
        calendar.get(Calendar.YEAR),
        calendar.get(Calendar.MONTH),
        calendar.get(Calendar.DAY_OF_MONTH)
    ).show()
}

@Composable
fun DebtPaymentHistoryDialog(
    debt: Debt,
    viewModel: DebtsViewModel,
    onDismiss: () -> Unit
) {
    val history by viewModel.getPaymentHistory(debt.id).collectAsState(initial = emptyList())
    val remaining = debt.totalAmount - debt.paidAmount
    val debtCurr = debt.currency ?: "PEN"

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
                        .background(Color(0xFFA855F7).copy(alpha = 0.2f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        Icons.Default.History,
                        contentDescription = null,
                        tint = Color(0xFFA855F7),
                        modifier = Modifier.size(20.dp)
                    )
                }
                Text(
                    "Historial de Abonos", 
                    fontWeight = FontWeight.Bold,
                    fontFamily = BrandTitleFont,
                    fontSize = 18.sp,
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
                // Resumen de la Deuda
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(Slate950.copy(alpha = 0.45f))
                        .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(14.dp))
                        .padding(14.dp)
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = debt.person,
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandMediumFont,
                            fontSize = 15.sp,
                            color = Color.White
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                "Total: $debtCurr ${"%,.2f".format(debt.totalAmount)}", 
                                fontSize = 12.sp,
                                color = Color.White.copy(alpha = 0.7f)
                            )
                            Text(
                                "Abonado: $debtCurr ${"%,.2f".format(debt.paidAmount)}", 
                                fontSize = 12.sp, 
                                color = Emerald500,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                        Text(
                            text = "Saldo pendiente: $debtCurr ${"%,.2f".format(remaining)}",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (debt.type == DebtType.PAYABLE) Color(0xFFEF4444) else Emerald500
                        )
                    }
                }

                Text(
                    text = "Abonos Registrados (${history.size})",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = BrandMediumFont,
                    color = Color.White.copy(alpha = 0.6f),
                    letterSpacing = 0.5.sp
                )

                if (history.isEmpty()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 16.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "Aún no se han registrado abonos.",
                            fontSize = 13.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.5f)
                        )
                    }
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        history.forEach { payment ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(Slate950.copy(alpha = 0.35f))
                                    .border(1.dp, Color.White.copy(alpha = 0.1f), RoundedCornerShape(10.dp))
                                    .padding(12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text(
                                        text = payment.paymentDate,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Medium,
                                        color = Color.White
                                    )
                                    if (!payment.notes.isNullOrBlank()) {
                                        Text(
                                            text = payment.notes,
                                            fontSize = 11.sp,
                                            color = Color.White.copy(alpha = 0.6f)
                                        )
                                    }
                                }
                                Text(
                                    text = "$debtCurr ${"%,.2f".format(payment.amount)}",
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.sp,
                                    color = Emerald500
                                )
                            }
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
