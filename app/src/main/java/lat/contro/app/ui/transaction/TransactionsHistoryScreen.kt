package lat.contro.app.ui.transaction

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.TrendingUp
import androidx.compose.material.icons.automirrored.filled.TrendingDown
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.ui.stats.CustomDateRangePickerDialog
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import lat.contro.app.ui.auth.AuroraBackground
import lat.contro.app.ui.auth.BrandTitleFont
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.theme.Emerald500
import lat.contro.app.ui.theme.Emerald700
import lat.contro.app.ui.theme.Slate900
import lat.contro.app.ui.theme.Slate950
import lat.contro.app.ui.theme.Slate50
import lat.contro.app.ui.dashboard.PartnerState
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.*
import java.util.concurrent.TimeUnit

@OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)
@Composable
fun TransactionsHistoryScreen(
    onNavigateBack: () -> Unit,
    onEditClick: (String) -> Unit = {},
    viewModel: TransactionsHistoryViewModel = hiltViewModel()
) {
    val searchQuery by viewModel.searchQuery.collectAsState()
    val selectedAccountId by viewModel.selectedAccountId.collectAsState()
    val selectedCategoryId by viewModel.selectedCategoryId.collectAsState()
    val selectedType by viewModel.selectedType.collectAsState()
    val selectedOwner by viewModel.selectedOwner.collectAsState()
    val isFreeTier by viewModel.isFreeTier.collectAsState()

    val accounts by viewModel.accounts.collectAsState()
    val categories by viewModel.categories.collectAsState()
    val groupedTransactions by viewModel.groupedTransactions.collectAsState()
    val partnerState by viewModel.partnerState.collectAsState()
    val filteredTransactions by viewModel.filteredTransactions.collectAsState()
    val context = androidx.compose.ui.platform.LocalContext.current

    var showDeleteConfirmDialog by remember { mutableStateOf<Transaction?>(null) }
    var selectedTransactionDetails by remember { mutableStateOf<Transaction?>(null) }
    val startDate by viewModel.startDate.collectAsState()
    val endDate by viewModel.endDate.collectAsState()

    var showFilterCategoryDialog by remember { mutableStateOf(false) }
    var showFilterAccountDialog by remember { mutableStateOf(false) }
    var showDatePicker by remember { mutableStateOf(false) }
    var showAuditRulesDialog by remember { mutableStateOf(false) }



    val anyFilterActive = selectedAccountId != null ||
            selectedCategoryId != null ||
            selectedType != null ||
            selectedOwner != OwnerFilter.ALL ||
            searchQuery.isNotBlank() ||
            startDate != null ||
            endDate != null

    if (showDatePicker) {
        CustomDateRangePickerDialog(
            onDismiss = { showDatePicker = false },
            onConfirm = { startMillis, endMillis ->
                showDatePicker = false
                if (startMillis != null && endMillis != null) {
                    val start = java.time.Instant.ofEpochMilli(startMillis).atZone(java.time.ZoneId.of("UTC")).toLocalDate()
                    val end = java.time.Instant.ofEpochMilli(endMillis).atZone(java.time.ZoneId.of("UTC")).toLocalDate()
                    viewModel.updateDateRange(start.toString(), end.toString())
                }
            }
        )
    }

    if (showAuditRulesDialog) {
        AuditRulesDialog(onDismiss = { showAuditRulesDialog = false })
    }



    AuroraBackground {
        Scaffold(
            containerColor = Color.Transparent,
            topBar = {
                TopAppBar(
                    title = {
                        Text(
                            text = "Historial de Movimientos",
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandTitleFont,
                            color = Color.White,
                            fontSize = 20.sp
                        )
                    },
                    navigationIcon = {
                        IconButton(onClick = onNavigateBack) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = "Volver",
                                tint = Color.White
                            )
                        }
                    },
                    actions = {
                        IconButton(onClick = { showAuditRulesDialog = true }) {
                            Icon(
                                imageVector = Icons.Filled.HelpOutline,
                                contentDescription = "Información del Historial",
                                tint = Color.White.copy(alpha = 0.85f)
                            )
                        }
                        if (!isFreeTier) {
                            IconButton(onClick = {
                                if (filteredTransactions.isNotEmpty()) {
                                    val uri = lat.contro.app.util.ExportHelper.generateTransactionsCsv(
                                        context = context,
                                        transactions = filteredTransactions,
                                        accounts = accounts,
                                        categories = categories,
                                        fileName = "historial_movimientos_${System.currentTimeMillis()}"
                                    )
                                    if (uri != null) {
                                        lat.contro.app.util.ExportHelper.shareFile(context, uri)
                                    } else {
                                        android.widget.Toast.makeText(context, "Error al generar el reporte", android.widget.Toast.LENGTH_SHORT).show()
                                    }
                                } else {
                                    android.widget.Toast.makeText(context, "No hay movimientos para exportar", android.widget.Toast.LENGTH_SHORT).show()
                                }
                            }) {
                                Icon(
                                    imageVector = Icons.Default.Download,
                                    contentDescription = "Exportar a Excel",
                                    tint = Color.White
                                )
                            }
                        }
                        if (anyFilterActive) {
                            IconButton(onClick = { viewModel.clearFilters() }) {
                                Icon(
                                    imageVector = Icons.Default.FilterListOff,
                                    contentDescription = "Limpiar Filtros",
                                    tint = MaterialTheme.colorScheme.error
                                )
                            }
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = Color.Transparent,
                        titleContentColor = Color.White,
                        navigationIconContentColor = Color.White
                    )
                )
            }
        ) { paddingValues ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(paddingValues)
            ) {
                // Barra de Búsqueda Premium
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { viewModel.updateSearchQuery(it) },
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 20.dp, vertical = 8.dp),
                    placeholder = {
                        Text(
                            text = "Buscar por descripción...",
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.4f)
                        )
                    },
                    shape = RoundedCornerShape(14.dp),
                    leadingIcon = {
                        Icon(
                            imageVector = Icons.Default.Search,
                            contentDescription = "Buscar",
                            tint = Color.White.copy(alpha = 0.5f)
                        )
                    },
                    trailingIcon = {
                        if (searchQuery.isNotEmpty()) {
                            IconButton(onClick = { viewModel.updateSearchQuery("") }) {
                                Icon(
                                    imageVector = Icons.Default.Clear,
                                    contentDescription = "Limpiar",
                                    tint = Color.White
                                )
                            }
                        }
                    },
                    singleLine = true,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Emerald500,
                        unfocusedBorderColor = Color.White.copy(alpha = 0.08f),
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        focusedContainerColor = Slate900.copy(alpha = 0.3f),
                        unfocusedContainerColor = Slate900.copy(alpha = 0.1f)
                    )
                )

                // Fila de Filtros Rápidos (Chips Rediseñados)
                LazyRow(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 20.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    contentPadding = PaddingValues(end = 20.dp)
                ) {
                    item {
                        val selected = selectedType == null
                        FilterChip(
                            selected = selected,
                            onClick = { viewModel.selectType(null) },
                            label = { Text("Todos", fontFamily = BrandMediumFont) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = Emerald500.copy(alpha = 0.15f),
                                selectedLabelColor = Emerald500,
                                containerColor = Slate900.copy(alpha = 0.4f),
                                labelColor = Color.White.copy(alpha = 0.5f)
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = true,
                                selected = selected,
                                borderColor = Color.White.copy(alpha = 0.08f),
                                selectedBorderColor = Emerald500
                            )
                        )
                    }
                    item {
                        val selected = selectedType == TransactionType.EXPENSE
                        FilterChip(
                            selected = selected,
                            onClick = { viewModel.selectType(TransactionType.EXPENSE) },
                            label = { Text("Gastos", fontFamily = BrandMediumFont) },
                            leadingIcon = {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.TrendingDown,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp),
                                    tint = if (selected) Emerald500 else MaterialTheme.colorScheme.error
                                )
                            },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = Emerald500.copy(alpha = 0.15f),
                                selectedLabelColor = Emerald500,
                                containerColor = Slate900.copy(alpha = 0.4f),
                                labelColor = Color.White.copy(alpha = 0.5f)
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = true,
                                selected = selected,
                                borderColor = Color.White.copy(alpha = 0.08f),
                                selectedBorderColor = Emerald500
                            )
                        )
                    }
                    item {
                        val selected = selectedType == TransactionType.INCOME
                        FilterChip(
                            selected = selected,
                            onClick = { viewModel.selectType(TransactionType.INCOME) },
                            label = { Text("Ingresos", fontFamily = BrandMediumFont) },
                            leadingIcon = {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.TrendingUp,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp),
                                    tint = Emerald500
                                )
                            },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = Emerald500.copy(alpha = 0.15f),
                                selectedLabelColor = Emerald500,
                                containerColor = Slate900.copy(alpha = 0.4f),
                                labelColor = Color.White.copy(alpha = 0.5f)
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = true,
                                selected = selected,
                                borderColor = Color.White.copy(alpha = 0.08f),
                                selectedBorderColor = Emerald500
                            )
                        )
                    }

                    if (partnerState.partnerId != null) {
                        item {
                            val selected = selectedOwner == OwnerFilter.ALL
                            FilterChip(
                                selected = selected,
                                onClick = { viewModel.selectOwner(OwnerFilter.ALL) },
                                label = { Text("Todos los usuarios", fontFamily = BrandMediumFont) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = Emerald500.copy(alpha = 0.15f),
                                    selectedLabelColor = Emerald500,
                                    containerColor = Slate900.copy(alpha = 0.4f),
                                    labelColor = Color.White.copy(alpha = 0.5f)
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = selected,
                                    borderColor = Color.White.copy(alpha = 0.08f),
                                    selectedBorderColor = Emerald500
                                )
                            )
                        }
                        item {
                            val selected = selectedOwner == OwnerFilter.MINE
                            FilterChip(
                                selected = selected,
                                onClick = { viewModel.selectOwner(OwnerFilter.MINE) },
                                label = { Text("Mis movimientos", fontFamily = BrandMediumFont) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = Emerald500.copy(alpha = 0.15f),
                                    selectedLabelColor = Emerald500,
                                    containerColor = Slate900.copy(alpha = 0.4f),
                                    labelColor = Color.White.copy(alpha = 0.5f)
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = selected,
                                    borderColor = Color.White.copy(alpha = 0.08f),
                                    selectedBorderColor = Emerald500
                                )
                            )
                        }
                        item {
                            val selected = selectedOwner == OwnerFilter.PARTNER
                            val partnerName = partnerState.partnerName ?: "Socio"
                            FilterChip(
                                selected = selected,
                                onClick = { viewModel.selectOwner(OwnerFilter.PARTNER) },
                                label = { Text("Solo $partnerName", fontFamily = BrandMediumFont) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = Emerald500.copy(alpha = 0.15f),
                                    selectedLabelColor = Emerald500,
                                    containerColor = Slate900.copy(alpha = 0.4f),
                                    labelColor = Color.White.copy(alpha = 0.5f)
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = selected,
                                    borderColor = Color.White.copy(alpha = 0.08f),
                                    selectedBorderColor = Emerald500
                                )
                            )
                        }
                    }

                    // Cuenta
                    item {
                        val selected = selectedAccountId != null
                        val accountName = accounts.firstOrNull { it.id == selectedAccountId }?.name ?: "Cuenta"
                        FilterChip(
                            selected = selected,
                            onClick = { showFilterAccountDialog = true },
                            label = { Text(accountName, fontFamily = BrandMediumFont) },
                            trailingIcon = { Icon(Icons.Default.ArrowDropDown, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = Emerald500.copy(alpha = 0.15f),
                                selectedLabelColor = Emerald500,
                                selectedTrailingIconColor = Emerald500,
                                containerColor = Slate900.copy(alpha = 0.4f),
                                labelColor = Color.White.copy(alpha = 0.5f),
                                iconColor = Color.White.copy(alpha = 0.4f)
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = true,
                                selected = selected,
                                borderColor = Color.White.copy(alpha = 0.08f),
                                selectedBorderColor = Emerald500
                            )
                        )
                    }

                    // Categoría
                    item {
                        val selected = selectedCategoryId != null
                        val categoryName = categories.firstOrNull { it.id == selectedCategoryId }?.name ?: "Categoría"
                        FilterChip(
                            selected = selected,
                            onClick = { showFilterCategoryDialog = true },
                            label = { Text(categoryName, fontFamily = BrandMediumFont) },
                            trailingIcon = { Icon(Icons.Default.ArrowDropDown, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = Emerald500.copy(alpha = 0.15f),
                                selectedLabelColor = Emerald500,
                                selectedTrailingIconColor = Emerald500,
                                containerColor = Slate900.copy(alpha = 0.4f),
                                labelColor = Color.White.copy(alpha = 0.5f),
                                iconColor = Color.White.copy(alpha = 0.4f)
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = true,
                                selected = selected,
                                borderColor = Color.White.copy(alpha = 0.08f),
                                selectedBorderColor = Emerald500
                            )
                        )
                    }
                }



                // Historial de Transacciones
                if (groupedTransactions.isEmpty()) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .weight(1f),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Icon(
                                imageVector = Icons.Default.Inbox,
                                contentDescription = null,
                                modifier = Modifier.size(64.dp),
                                tint = Color.White.copy(alpha = 0.2f)
                            )
                            Spacer(modifier = Modifier.height(12.dp))
                            Text(
                                text = "No se encontraron movimientos",
                                color = Color.White.copy(alpha = 0.5f),
                                fontSize = 16.sp,
                                fontFamily = BrandMediumFont
                            )
                        }
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier
                            .fillMaxSize()
                            .weight(1f),
                        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        groupedTransactions.forEach { (date, txList) ->
                            stickyHeader {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .background(Color.Transparent)
                                        .padding(vertical = 8.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(10.dp))
                                            .background(Color(0xFF0F172A).copy(alpha = 0.9f))
                                            .border(1.2.dp, Color.White.copy(alpha = 0.15f), RoundedCornerShape(10.dp))
                                            .padding(horizontal = 12.dp, vertical = 6.dp)
                                    ) {
                                        Text(
                                            text = formatDateHeader(date),
                                            fontWeight = FontWeight.Bold,
                                            fontFamily = BrandMediumFont,
                                            fontSize = 12.sp,
                                            color = Color.White.copy(alpha = 0.8f)
                                        )
                                    }
                                }
                            }

                            items(txList, key = { it.id }) { tx ->
                                val account = accounts.firstOrNull { it.id == tx.accountId }
                                val category = categories.firstOrNull { it.id == tx.categoryId }

                                HistoryTransactionItem(
                                    transaction = tx,
                                    account = account,
                                    category = category,
                                    partnerState = partnerState,
                                    onClick = { selectedTransactionDetails = tx }
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    // Diálogo de Confirmación para eliminar transacción
    if (showDeleteConfirmDialog != null) {
        val tx = showDeleteConfirmDialog!!
        var understoodImpact by remember { mutableStateOf(false) }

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
                Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    Text(
                        text = "Esta acción borrará definitivamente el registro de \"${tx.description}\" por ${tx.currency} ${"%,.2f".format(tx.amount)} y revertirá su impacto en el saldo de tu cuenta local.",
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = 0.7f)
                    )
                    
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .clickable { understoodImpact = !understoodImpact }
                            .padding(8.dp)
                    ) {
                        Checkbox(
                            checked = understoodImpact,
                            onCheckedChange = { understoodImpact = it },
                            colors = CheckboxDefaults.colors(
                                checkedColor = MaterialTheme.colorScheme.error,
                                uncheckedColor = Color.White.copy(alpha = 0.5f)
                            )
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "Entiendo que esto afectará mi saldo local",
                            fontFamily = BrandMediumFont,
                            color = if (understoodImpact) Color.White else Color.White.copy(alpha = 0.5f),
                            fontSize = 14.sp
                        )
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.deleteTransaction(tx)
                        showDeleteConfirmDialog = null
                    },
                    enabled = understoodImpact,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.error,
                        contentColor = Color.White,
                        disabledContainerColor = MaterialTheme.colorScheme.error.copy(alpha = 0.3f),
                        disabledContentColor = Color.White.copy(alpha = 0.5f)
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
                onEditClick(tx.id)
                selectedTransactionDetails = null
            }
        )
    }

    // Selector de Cuenta (Dialog)
    if (showFilterAccountDialog) {
        AlertDialog(
            onDismissRequest = { showFilterAccountDialog = false },
            title = {
                Text(
                    text = "Filtrar por Cuenta",
                    fontWeight = FontWeight.Bold,
                    fontFamily = BrandTitleFont,
                    color = Color.White
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextButton(
                        onClick = {
                            viewModel.selectAccount(null)
                            showFilterAccountDialog = false
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = "Todas las cuentas",
                            textAlign = TextAlign.Start,
                            fontFamily = BrandMediumFont,
                            color = Emerald500,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    accounts.forEach { account ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .clickable {
                                    viewModel.selectAccount(account.id)
                                    showFilterAccountDialog = false
                                }
                                .padding(vertical = 12.dp, horizontal = 8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(12.dp)
                                    .background(parseHexColor(account.color), RoundedCornerShape(6.dp))
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Text(
                                text = account.name,
                                fontWeight = FontWeight.Medium,
                                fontFamily = BrandMediumFont,
                                color = Color.White
                            )
                        }
                    }
                }
            },
            confirmButton = {},
            shape = RoundedCornerShape(24.dp),
            containerColor = Slate900
        )
    }

    // Selector de Categoría (Dialog)
    if (showFilterCategoryDialog) {
        AlertDialog(
            onDismissRequest = { showFilterCategoryDialog = false },
            title = {
                Text(
                    text = "Filtrar por Categoría",
                    fontWeight = FontWeight.Bold,
                    fontFamily = BrandTitleFont,
                    color = Color.White
                )
            },
            text = {
                Column(
                    modifier = Modifier
                        .verticalScroll(rememberScrollState())
                        .heightIn(max = 400.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    TextButton(
                        onClick = {
                            viewModel.selectCategory(null)
                            showFilterCategoryDialog = false
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = "Todas las categorías",
                            textAlign = TextAlign.Start,
                            fontFamily = BrandMediumFont,
                            color = Emerald500,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    categories.forEach { category ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .clickable {
                                    viewModel.selectCategory(category.id)
                                    showFilterCategoryDialog = false
                                }
                                .padding(vertical = 12.dp, horizontal = 8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = getCategoryIcon(category.icon),
                                contentDescription = category.name,
                                tint = parseHexColor(category.color),
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Text(
                                text = category.name,
                                fontWeight = FontWeight.Medium,
                                fontFamily = BrandMediumFont,
                                color = Color.White
                            )
                        }
                    }
                }
            },
            confirmButton = {},
            shape = RoundedCornerShape(24.dp),
            containerColor = Slate900
        )
    }
}

@Composable
fun HistoryTransactionItem(
    transaction: Transaction,
    account: Account?,
    category: Category?,
    partnerState: PartnerState,
    onClick: () -> Unit
) {
    val isIncome = transaction.type == TransactionType.INCOME
    val accentColor = if (isIncome) Color(0xFF10B981) else Color(0xFFEF4444)

    Row(
        modifier = Modifier
            .fillMaxWidth()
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
        // Icono de Categoría o Tipo con resplandor radial
        Box(
            modifier = Modifier
                .size(46.dp)
                .clip(CircleShape)
                .background(
                    if (category != null) parseHexColor(category.color).copy(alpha = 0.15f)
                    else accentColor.copy(alpha = 0.1f)
                ),
            contentAlignment = Alignment.Center
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val baseColor = if (category != null) parseHexColor(category.color) else Color(0xFFD4AF37)
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(baseColor.copy(alpha = 0.2f), Color.Transparent),
                        center = center,
                        radius = size.width * 0.5f
                    )
                )
            }
            Icon(
                imageVector = if (category != null) getCategoryIcon(category.icon)
                else Icons.Filled.QuestionMark,
                contentDescription = null,
                tint = if (category != null) parseHexColor(category.color)
                else Color(0xFFD4AF37),
                modifier = Modifier.size(20.dp)
            )
        }

        Spacer(modifier = Modifier.width(16.dp))

        Column(modifier = Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                Text(
                    text = transaction.description,
                    style = MaterialTheme.typography.bodyLarge.copy(
                        fontWeight = FontWeight.SemiBold,
                        fontFamily = BrandMediumFont
                    ),
                    color = Color.White,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false)
                )
                if (isTransactionLocked(transaction.date)) {
                    Spacer(modifier = Modifier.width(6.dp))
                    Icon(
                        imageVector = Icons.Filled.Lock,
                        contentDescription = "Sellado",
                        tint = Color(0xFFFFB300).copy(alpha = 0.8f),
                        modifier = Modifier.size(14.dp)
                    )
                }
            }
            Spacer(modifier = Modifier.height(4.dp))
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
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold
                        ),
                        color = Color.White.copy(alpha = 0.5f)
                    )
                    Text(
                        text = "•",
                        style = MaterialTheme.typography.bodySmall.copy(fontSize = 11.sp),
                        color = Color.White.copy(alpha = 0.3f)
                    )
                }

                // Nombre de Categoría
                if (category != null) {
                    Text(
                        text = category.name,
                        style = MaterialTheme.typography.bodySmall.copy(
                            fontFamily = BrandNormalFont,
                            fontSize = 12.sp
                        ),
                        color = Color.White.copy(alpha = 0.5f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }

        Text(
            text = "${if (isIncome) "+" else "−"}${transaction.currency} ${"%,.2f".format(transaction.amount)}",
            style = MaterialTheme.typography.titleMedium.copy(
                fontWeight = FontWeight.Bold,
                fontFamily = BrandMediumFont
            ),
            color = accentColor
        )
    }
}

fun formatDateHeader(dateString: String): String {
    return try {
        val parser = SimpleDateFormat("yyyy-MM-dd", Locale.getDefault())
        val date = parser.parse(dateString) ?: return dateString
        val today = parser.format(Date())
        val cal = Calendar.getInstance()
        cal.add(Calendar.DAY_OF_YEAR, -1)
        val yesterday = parser.format(cal.time)

        when (dateString) {
            today -> "Hoy"
            yesterday -> "Ayer"
            else -> {
                val outputFormat = SimpleDateFormat("EEEE, d 'de' MMMM", Locale("es", "PE"))
                outputFormat.format(date).replaceFirstChar { it.uppercase() }
            }
        }
    } catch (e: Exception) {
        dateString
    }
}

fun isTransactionLocked(dateString: String): Boolean {
    return try {
        val parser = SimpleDateFormat("yyyy-MM-dd", Locale.getDefault())
        val txDate = parser.parse(dateString) ?: return false
        val today = Date()
        val diffInMillies = Math.abs(today.time - txDate.time)
        val diffInDays = TimeUnit.DAYS.convert(diffInMillies, TimeUnit.MILLISECONDS)
        diffInDays > 45
    } catch (e: Exception) {
        false
    }
}

@Composable
fun TransactionDetailDialog(
    transaction: Transaction,
    account: Account?,
    category: Category?,
    partnerState: PartnerState,
    onDismiss: () -> Unit,
    onDeleteClick: () -> Unit,
    onEditClick: () -> Unit = {}
) {
    val isIncome = transaction.type == TransactionType.INCOME
    val accentColor = if (isIncome) Color(0xFF10B981) else Color(0xFFEF4444)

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
                        .background(
                            if (category != null) parseHexColor(category.color).copy(alpha = 0.15f)
                            else accentColor.copy(alpha = 0.1f)
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val baseColor = if (category != null) parseHexColor(category.color) else accentColor
                        drawCircle(
                            brush = Brush.radialGradient(
                                colors = listOf(baseColor.copy(alpha = 0.2f), Color.Transparent),
                                center = center,
                                radius = size.width * 0.5f
                            )
                        )
                    }
                    Icon(
                        imageVector = if (category != null) getCategoryIcon(category.icon)
                        else Icons.Filled.QuestionMark,
                        contentDescription = null,
                        tint = if (category != null) parseHexColor(category.color)
                        else Color(0xFFD4AF37),
                        modifier = Modifier.size(32.dp)
                    )
                }
                Spacer(modifier = Modifier.height(12.dp))

                Text(
                    text = transaction.description,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = BrandTitleFont,
                    color = Color.White,
                    textAlign = TextAlign.Center
                )

                Spacer(modifier = Modifier.height(6.dp))

                Text(
                    text = "${if (isIncome) "+" else "−"}${transaction.currency} ${"%,.2f".format(transaction.amount)}",
                    fontSize = 28.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = BrandTitleFont,
                    color = accentColor,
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

                DetailRow(label = "Fecha", value = transaction.date)

                if (account != null) {
                    DetailRow(
                        label = "Cuenta",
                        value = account.name,
                        valueColor = parseHexColor(account.color)
                    )
                }

                if (!transaction.paymentMethod.isNullOrBlank() && transaction.paymentMethod != "none") {
                    val methodLabel = when (transaction.paymentMethod.lowercase()) {
                        "card" -> "💳 Tarjeta"
                        "cash" -> "💵 Efectivo"
                        "transfer" -> "🏦 Transferencia"
                        else -> transaction.paymentMethod
                    }
                    DetailRow(label = "Medio de Pago", value = methodLabel)
                }

                val ownerLabel = when {
                    partnerState.partnerId != null && transaction.userId == partnerState.userId -> partnerState.userName
                    partnerState.partnerId != null && transaction.userId == partnerState.partnerId -> partnerState.partnerName
                    else -> null
                }
                if (ownerLabel != null) {
                    val textColor = when (ownerLabel) {
                        partnerState.userName -> Emerald500
                        partnerState.partnerName -> Color(0xFFC084FC)
                        else -> Color(0xFF818CF8)
                    }
                    DetailRow(
                        label = "Propietario",
                        value = ownerLabel.uppercase(),
                        valueColor = textColor
                    )
                }

                DetailRow(
                    label = "Tipo",
                    value = if (isIncome) "Ingreso" else "Gasto",
                    valueColor = accentColor
                )

                val hasFiscal = !transaction.ruc.isNullOrBlank() ||
                        !transaction.fiscalSocialReason.isNullOrBlank() ||
                        (!transaction.documentNumber.isNullOrBlank() && transaction.documentNumber != "none") ||
                        (transaction.isDeclared == true)

                if (hasFiscal) {
                    HorizontalDivider(color = Color.White.copy(alpha = 0.08f))

                    Text(
                        text = "Información Fiscal y Tributaria",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = BrandMediumFont,
                        color = Color.White.copy(alpha = 0.4f),
                        letterSpacing = 0.5.sp
                    )

                    if (!transaction.fiscalSocialReason.isNullOrBlank()) {
                        DetailRow(label = "Razón Social", value = transaction.fiscalSocialReason)
                    }
                    if (!transaction.ruc.isNullOrBlank()) {
                        DetailRow(label = "RUC", value = transaction.ruc)
                    }
                    if (!transaction.documentNumber.isNullOrBlank() && transaction.documentNumber != "none") {
                        val docType = when (transaction.documentType?.lowercase()) {
                            "invoice" -> "Factura"
                            "ticket" -> "Boleta"
                            else -> transaction.documentType?.uppercase() ?: "DOCUMENTO"
                        }
                        DetailRow(label = "$docType N°", value = transaction.documentNumber)
                    }
                    if (transaction.isDeclared == true) {
                        DetailRow(
                            label = "Estado Fiscal",
                            value = "Declarado",
                            valueColor = Color(0xFF10B981)
                        )
                    }
                    if (transaction.installmentCount != null && transaction.installmentCount > 1) {
                        DetailRow(label = "Cuotas", value = "${transaction.installmentCount} meses")
                    }
                }
            }
        },
        confirmButton = {
            val isLocked = isTransactionLocked(transaction.date)
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                if (isLocked) {
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                        colors = CardDefaults.cardColors(containerColor = Color(0xFFFFB300).copy(alpha = 0.12f))
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .border(1.dp, Color(0xFFFFB300).copy(alpha = 0.3f), RoundedCornerShape(14.dp))
                                .padding(14.dp),
                            verticalAlignment = Alignment.Top,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(Icons.Filled.Lock, contentDescription = null, tint = Color(0xFFFFB300), modifier = Modifier.size(18.dp))
                            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(
                                    text = "Historial Protegido (+45 días)",
                                    fontSize = 12.sp,
                                    fontFamily = BrandMediumFont,
                                    fontWeight = FontWeight.Bold,
                                    color = Color(0xFFFFB300)
                                )
                                Text(
                                    text = "Para garantizar la exactitud de tus balances y reportes contables pasados, los movimientos con más de 45 días de antigüedad quedan sellados contra modificaciones.",
                                    fontSize = 11.sp,
                                    fontFamily = BrandNormalFont,
                                    color = Color.White.copy(alpha = 0.8f),
                                    lineHeight = 15.sp
                                )
                            }
                        }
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

                val isOwnTransaction = partnerState.partnerId == null || transaction.userId.isBlank() || transaction.userId == partnerState.userId

                if (!isOwnTransaction) {
                    val partnerDisplayName = partnerState.partnerName ?: "tu pareja"
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFF8B5CF6).copy(alpha = 0.15f))
                            .border(0.5.dp, Color(0xFFC084FC).copy(alpha = 0.3f), RoundedCornerShape(12.dp))
                            .padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Lock,
                            contentDescription = null,
                            tint = Color(0xFFC084FC),
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "Movimiento de $partnerDisplayName (Solo lectura)",
                            fontSize = 12.sp,
                            fontFamily = BrandMediumFont,
                            color = Color(0xFFC084FC),
                            textAlign = TextAlign.Center
                        )
                    }
                }

                if (!isLocked && isOwnTransaction) {
                    val isTransfer = transaction.mirrorOf != null
                    if (!isTransfer) {
                        Button(
                            onClick = onEditClick,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Emerald500,
                                contentColor = Color.White
                            ),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Edit,
                                    contentDescription = "Editar",
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Editar Movimiento", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold)
                            }
                        }
                    }

                    TextButton(
                        onClick = onDeleteClick,
                        colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.Delete,
                                contentDescription = "Eliminar",
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Eliminar Movimiento", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        },
        dismissButton = null,
        shape = RoundedCornerShape(24.dp),
        containerColor = Slate900
    )
}

@Composable
fun DetailRow(
    label: String,
    value: String,
    valueColor: Color = Color.White
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            fontSize = 14.sp,
            fontFamily = BrandNormalFont,
            color = Color.White.copy(alpha = 0.5f)
        )
        Text(
            text = value,
            fontSize = 14.sp,
            fontFamily = BrandMediumFont,
            fontWeight = FontWeight.Bold,
            color = valueColor
        )
    }
}

@Composable
fun AuditRulesDialog(onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(CircleShape)
                        .background(Emerald500.copy(alpha = 0.15f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Filled.Shield,
                        contentDescription = null,
                        tint = Emerald500,
                        modifier = Modifier.size(20.dp)
                    )
                }
                Column {
                    Text(
                        text = "Reglas de tu Historial",
                        fontFamily = BrandTitleFont,
                        fontWeight = FontWeight.Bold,
                        fontSize = 17.sp,
                        color = Color.White
                    )
                    Text(
                        text = "Transparencia y seguridad contable",
                        fontFamily = BrandNormalFont,
                        fontSize = 11.sp,
                        color = Color.White.copy(alpha = 0.5f)
                    )
                }
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // Regla 1: 45 días
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.6f))
                ) {
                    Row(
                        modifier = Modifier
                            .border(0.5.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(12.dp))
                            .padding(12.dp),
                        verticalAlignment = Alignment.Top,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text("⏱️", fontSize = 16.sp)
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = "Ventana de edición de 45 días",
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp,
                                color = Color.White
                            )
                            Text(
                                text = "Puedes modificar, recategorizar o eliminar cualquier gasto o ingreso durante sus primeros 45 días.",
                                fontFamily = BrandNormalFont,
                                fontSize = 11.sp,
                                color = Color.White.copy(alpha = 0.7f),
                                lineHeight = 15.sp
                            )
                        }
                    }
                }

                // Regla 2: Sellado
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFFFFB300).copy(alpha = 0.08f))
                ) {
                    Row(
                        modifier = Modifier
                            .border(0.5.dp, Color(0xFFFFB300).copy(alpha = 0.25f), RoundedCornerShape(12.dp))
                            .padding(12.dp),
                        verticalAlignment = Alignment.Top,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text("🔒", fontSize = 16.sp)
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = "Sellado histórico (Audit Lock)",
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp,
                                color = Color(0xFFFFB300)
                            )
                            Text(
                                text = "Pasados los 45 días, los movimientos se sellan automáticamente para que tus balances mensuales y patrimonio histórico nunca se descuadren por error.",
                                fontFamily = BrandNormalFont,
                                fontSize = 11.sp,
                                color = Color.White.copy(alpha = 0.7f),
                                lineHeight = 15.sp
                            )
                        }
                    }
                }

                // Regla 3: Pareja
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFF8B5CF6).copy(alpha = 0.08f))
                ) {
                    Row(
                        modifier = Modifier
                            .border(0.5.dp, Color(0xFF8B5CF6).copy(alpha = 0.25f), RoundedCornerShape(12.dp))
                            .padding(12.dp),
                        verticalAlignment = Alignment.Top,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text("👥", fontSize = 16.sp)
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = "Seguridad en Pareja",
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp,
                                color = Color(0xFFC084FC)
                            )
                            Text(
                                text = "En cuentas mancomunadas, los movimientos personales de tu pareja son de solo lectura para preservar la privacidad y evitar ediciones cruzadas.",
                                fontFamily = BrandNormalFont,
                                fontSize = 11.sp,
                                color = Color.White.copy(alpha = 0.7f),
                                lineHeight = 15.sp
                            )
                        }
                    }
                }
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
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("Entendido", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold)
            }
        },
        containerColor = Slate900,
        shape = RoundedCornerShape(20.dp)
    )
}
