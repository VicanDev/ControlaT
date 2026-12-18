package lat.contro.app.ui.transaction

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.CompareArrows
import androidx.compose.material.icons.automirrored.filled.Notes
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.Event
import lat.contro.app.domain.model.TransactionType
import lat.contro.app.ui.theme.Emerald500
import lat.contro.app.ui.theme.Emerald700
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import lat.contro.app.ui.auth.AuroraBackground
import lat.contro.app.ui.auth.BrandTitleFont
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.components.SuccessCheckAnimation
import lat.contro.app.ui.theme.Slate900
import lat.contro.app.ui.theme.Slate950
import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle

import android.widget.Toast
import androidx.compose.ui.platform.LocalContext
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.format.TextStyle as JavaTextStyle
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Suppress("SpellCheckingInspection")
@Composable
fun TransactionFormScreen(
    onNavigateBack: () -> Unit,
    viewModel: TransactionFormViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    val focusManager = LocalFocusManager.current
    val keyboardController = LocalSoftwareKeyboardController.current
    var description by remember { mutableStateOf("") }
    var amount by remember { mutableStateOf("") }
    val initialType = when (viewModel.preselectedType?.lowercase()) {
        "income" -> "INCOME"
        "transfer" -> "TRANSFER"
        else -> "EXPENSE"
    }
    var transactionType by remember { mutableStateOf(initialType) } // "EXPENSE", "INCOME", "TRANSFER"
    val isIncome = transactionType == "INCOME"
    val isTransfer = transactionType == "TRANSFER"

    var selectedDate by remember { mutableStateOf(LocalDate.now()) }
    var keepOpen by remember { mutableStateOf(false) }

    val baseCurrency by viewModel.baseCurrency.collectAsState()
    var transactionCurrency by remember { mutableStateOf("PEN") }
    var exchangeRate by remember { mutableStateOf("") }

    LaunchedEffect(baseCurrency) {
        if (viewModel.transactionToEdit.value == null) {
            transactionCurrency = baseCurrency
        }
    }

    var hasFiscalDoc by remember { mutableStateOf(false) }
    var documentType by remember { mutableStateOf("factura") }
    var documentNumber by remember { mutableStateOf("") }
    var ruc by remember { mutableStateOf("") }
    var fiscalSocialReason by remember { mutableStateOf("") }


    val accounts by viewModel.accounts.collectAsState()
    val categories by viewModel.categories.collectAsState()
    val events by viewModel.events.collectAsState()
    val uiState by viewModel.uiState.collectAsState()
    val transactionToEdit by viewModel.transactionToEdit.collectAsState()

    var selectedAccount by remember { mutableStateOf<Account?>(null) }
    var destinationAccount by remember { mutableStateOf<Account?>(null) }
    var selectedCategory by remember { mutableStateOf<Category?>(null) }
    var selectedEvent by remember { mutableStateOf<Event?>(null) }

    var showAccountPickerDialog by remember { mutableStateOf(false) }
    var showDestinationAccountPickerDialog by remember { mutableStateOf(false) }
    var showCategoryPickerDialog by remember { mutableStateOf(false) }
    var showEventPickerDialog by remember { mutableStateOf(false) }
    var showCreateCategoryDialog by remember { mutableStateOf(false) }
    
    val categoryCreationState by viewModel.categoryCreationState.collectAsState()
    
    LaunchedEffect(categoryCreationState) {
        if (categoryCreationState is CategoryCreationState.Success) {
            showCreateCategoryDialog = false
            viewModel.resetCategoryCreationState()
        }
    }

    val preselectedEventId = viewModel.preselectedEventId

    // Seleccionar por defecto si viene por parámetro
    LaunchedEffect(events, preselectedEventId) {
        if (!preselectedEventId.isNullOrBlank()) {
            selectedEvent = events.find { it.id == preselectedEventId }
        }
    }

    val preselectedDestinationId = viewModel.preselectedDestinationId

    LaunchedEffect(accounts, preselectedDestinationId) {
        if (!preselectedDestinationId.isNullOrBlank()) {
            transactionType = "TRANSFER"
            destinationAccount = accounts.find { it.id == preselectedDestinationId }
        }
    }

    val preselectedDate = viewModel.preselectedDate
    LaunchedEffect(preselectedDate) {
        if (!preselectedDate.isNullOrBlank()) {
            selectedDate = lat.contro.app.utils.NlpDateParser.parseDateLocal(preselectedDate)
        }
    }

    // Auto-rellenar monto si viene de notificación o bandeja inteligente
    LaunchedEffect(viewModel.preselectedAmount) {
        if (!viewModel.preselectedAmount.isNullOrBlank() && amount.isBlank()) {
            amount = viewModel.preselectedAmount
        }
    }

    // Auto-rellenar descripción/comercio
    LaunchedEffect(viewModel.preselectedDescription) {
        if (!viewModel.preselectedDescription.isNullOrBlank() && description.isBlank()) {
            description = viewModel.preselectedDescription
        }
    }

    // Auto-seleccionar moneda
    LaunchedEffect(viewModel.preselectedCurrency) {
        if (!viewModel.preselectedCurrency.isNullOrBlank()) {
            transactionCurrency = viewModel.preselectedCurrency
        }
    }

    // Auto-seleccionar categoría sugerida
    LaunchedEffect(categories, viewModel.preselectedCategoryName) {
        if (!viewModel.preselectedCategoryName.isNullOrBlank() && selectedCategory == null) {
            val found = categories.find { it.name.equals(viewModel.preselectedCategoryName, ignoreCase = true) }
            if (found != null) {
                selectedCategory = found
            }
        }
    }

    // Auto-seleccionar cuenta bancaria sugerida según app origen
    LaunchedEffect(accounts, viewModel.preselectedSourceApp) {
        if (!viewModel.preselectedSourceApp.isNullOrBlank() && selectedAccount == null) {
            val suggested = lat.contro.app.utils.NotificationTransactionHelper.suggestAccount(viewModel.preselectedSourceApp, accounts)
            if (suggested != null) {
                selectedAccount = suggested
            }
        }
    }

    // Filtrar categorías según si es Ingreso o Gasto
    val filteredCategories = remember(categories, isIncome) {
        categories.filter {
            if (isIncome) it.type == TransactionType.INCOME else it.type == TransactionType.EXPENSE
        }
    }

    // Resetear categoría si cambia el tipo y ya no es válida
    LaunchedEffect(isIncome) {
        selectedCategory = null
    }

    // Selección inteligente de cuenta: se re-ejecuta cada vez que cambia baseCurrency o accounts.
    // Esto cubre el caso de race condition donde baseCurrency llega tarde de Supabase.
    LaunchedEffect(accounts, baseCurrency) {
        if (accounts.isNotEmpty() && transactionToEdit == null) {
            val hasBaseCurrencyAccount = accounts.any { it.currency?.trim().equals(baseCurrency.trim(), ignoreCase = true) }
            val currentAccountMatchesBase = selectedAccount?.currency?.trim().equals(baseCurrency.trim(), ignoreCase = true)

            // Re-seleccionar si: (1) aún no hay cuenta elegida, o
            // (2) hay una cuenta en baseCurrency pero la actual no coincide (baseCurrency llegó tarde)
            val shouldReselect = selectedAccount == null || (hasBaseCurrencyAccount && !currentAccountMatchesBase)

            if (shouldReselect) {
                val preferredAcc = accounts.firstOrNull { it.isDefault == true && it.currency?.trim().equals(baseCurrency.trim(), ignoreCase = true) }
                    ?: accounts.firstOrNull { it.currency?.trim().equals(baseCurrency.trim(), ignoreCase = true) }
                    ?: accounts.firstOrNull { it.isDefault == true }
                    ?: accounts.first()

                selectedAccount = preferredAcc

                // Si ninguna cuenta está en baseCurrency, sincronizar transactionCurrency con la cuenta
                // para evitar que aparezca el tipo de cambio innecesariamente
                if (!hasBaseCurrencyAccount && !preferredAcc.currency.isNullOrBlank()) {
                    transactionCurrency = preferredAcc.currency!!.trim()
                }
            }
        }
    }

    var isEditingInitialized by remember { mutableStateOf(false) }
    var showSuccessAnimation by remember { mutableStateOf(false) }

    LaunchedEffect(transactionToEdit, accounts, categories, events) {
        if (transactionToEdit != null && !isEditingInitialized && accounts.isNotEmpty() && categories.isNotEmpty()) {
            val tx = transactionToEdit!!
            description = tx.description
            amount = tx.amount.toString()
            transactionType = if (tx.mirrorOf != null) "TRANSFER" else if (tx.type == TransactionType.INCOME) "INCOME" else "EXPENSE"
            transactionCurrency = tx.currency ?: "PEN"
            exchangeRate = tx.exchangeRate.toString()
            hasFiscalDoc = tx.documentType != "none"
            documentType = tx.documentType ?: "factura"
            documentNumber = tx.documentNumber ?: ""
            ruc = tx.ruc ?: ""
            fiscalSocialReason = tx.fiscalSocialReason ?: ""
            selectedAccount = accounts.find { it.id == tx.accountId }
            selectedCategory = categories.find { it.id == tx.categoryId }
            selectedEvent = events.find { it.id == tx.eventId }
            if (tx.date.isNotBlank()) {
                selectedDate = lat.contro.app.utils.NlpDateParser.parseDateLocal(tx.date)
            }
            isEditingInitialized = true
        }
    }

    LaunchedEffect(uiState) {
        if (uiState is FormUiState.Success) {
            if (keepOpen && transactionToEdit == null) {
                Toast.makeText(context, "¡Movimiento guardado! Listo para el siguiente", Toast.LENGTH_SHORT).show()
                amount = ""
                description = ""
                documentNumber = ""
                ruc = ""
                fiscalSocialReason = ""
                hasFiscalDoc = false
                viewModel.resetUiState()
            } else {
                showSuccessAnimation = true
            }
        }
    }

    val accentColor = when (transactionType) {
        "INCOME" -> Emerald500
        "TRANSFER" -> Color(0xFF3B82F6) // Blue
        else -> Color(0xFFEF4444)
    }

    // Animated colors for Gasto vs Ingreso toggle
    val expenseBgColor by animateColorAsState(
        targetValue = if (transactionType == "EXPENSE") Color(0xFFEF4444).copy(alpha = 0.12f) else Color.Transparent,
        label = "expenseBg"
    )
    val expenseBorderColor by animateColorAsState(
        targetValue = if (transactionType == "EXPENSE") Color(0xFFEF4444) else Color.White.copy(alpha = 0.05f),
        label = "expenseBorder"
    )
    val expenseTextColor by animateColorAsState(
        targetValue = if (transactionType == "EXPENSE") Color(0xFFEF4444) else Color.White.copy(alpha = 0.4f),
        label = "expenseText"
    )

    val incomeBgColor by animateColorAsState(
        targetValue = if (transactionType == "INCOME") Emerald500.copy(alpha = 0.12f) else Color.Transparent,
        label = "incomeBg"
    )
    val incomeBorderColor by animateColorAsState(
        targetValue = if (transactionType == "INCOME") Emerald500 else Color.White.copy(alpha = 0.05f),
        label = "incomeBorder"
    )
    val incomeTextColor by animateColorAsState(
        targetValue = if (transactionType == "INCOME") Emerald500 else Color.White.copy(alpha = 0.4f),
        label = "incomeText"
    )

    val transferBgColor by animateColorAsState(
        targetValue = if (transactionType == "TRANSFER") Color(0xFF3B82F6).copy(alpha = 0.12f) else Color.Transparent,
        label = "transferBg"
    )
    val transferBorderColor by animateColorAsState(
        targetValue = if (transactionType == "TRANSFER") Color(0xFF3B82F6) else Color.White.copy(alpha = 0.05f),
        label = "transferBorder"
    )
    val transferTextColor by animateColorAsState(
        targetValue = if (transactionType == "TRANSFER") Color(0xFF3B82F6) else Color.White.copy(alpha = 0.4f),
        label = "transferText"
    )

    AuroraBackground {
        Scaffold(
            containerColor = Color.Transparent,
            topBar = {
                TopAppBar(
                    title = {
                        Text(
                            text = "Nueva Transacción",
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandTitleFont,
                            color = Color.White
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
                    .padding(24.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(20.dp)
            ) {


                // Custom Sliding Segmented Control for Gasto / Ingreso
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Slate950.copy(alpha = 0.5f), RoundedCornerShape(16.dp))
                        .border(1.dp, Color.White.copy(alpha = 0.06f), RoundedCornerShape(16.dp))
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(expenseBgColor)
                            .clickable { transactionType = "EXPENSE" }
                            .border(
                                width = 1.dp,
                                color = expenseBorderColor,
                                shape = RoundedCornerShape(12.dp)
                            )
                            .padding(vertical = 12.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "Gasto",
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandMediumFont,
                            color = expenseTextColor,
                            fontSize = 14.sp
                        )
                    }
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(transferBgColor)
                            .clickable { transactionType = "TRANSFER" }
                            .border(
                                width = 1.dp,
                                color = transferBorderColor,
                                shape = RoundedCornerShape(12.dp)
                            )
                            .padding(vertical = 12.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "Transf.",
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandMediumFont,
                            color = transferTextColor,
                            fontSize = 14.sp
                        )
                    }
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(incomeBgColor)
                            .clickable { transactionType = "INCOME" }
                            .border(
                                width = 1.dp,
                                color = incomeBorderColor,
                                shape = RoundedCornerShape(12.dp)
                            )
                            .padding(vertical = 12.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "Ingreso",
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandMediumFont,
                            color = incomeTextColor,
                            fontSize = 14.sp
                        )
                    }
                }

                // Custom Calculator/Amount Card with Glow Border
                val cardBorderBrush = Brush.linearGradient(
                    colors = listOf(
                        accentColor.copy(alpha = 0.35f),
                        Color.White.copy(alpha = 0.04f),
                        accentColor.copy(alpha = 0.04f)
                    )
                )
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, cardBorderBrush, RoundedCornerShape(24.dp)),
                    colors = CardDefaults.cardColors(
                        containerColor = Slate950.copy(alpha = 0.45f)
                    ),
                    shape = RoundedCornerShape(24.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            text = "Monto de la transacción",
                            fontFamily = BrandMediumFont,
                            color = Color.White.copy(alpha = 0.4f),
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium
                        )
                        Spacer(modifier = Modifier.height(14.dp))
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.Center,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            var currencyDropdownExpanded by remember { mutableStateOf(false) }
                            Box {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(accentColor.copy(alpha = 0.15f))
                                        .clickable { currencyDropdownExpanded = true }
                                        .padding(horizontal = 12.dp, vertical = 6.dp)
                                ) {
                                    Text(
                                        text = transactionCurrency,
                                        fontWeight = FontWeight.ExtraBold,
                                        fontFamily = BrandTitleFont,
                                        fontSize = 24.sp,
                                        color = accentColor
                                    )
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Icon(
                                        imageVector = Icons.Default.KeyboardArrowDown,
                                        contentDescription = "Cambiar moneda",
                                        tint = accentColor,
                                        modifier = Modifier.size(24.dp)
                                    )
                                }
                                DropdownMenu(
                                    expanded = currencyDropdownExpanded,
                                    onDismissRequest = { currencyDropdownExpanded = false }
                                ) {
                                    val userCurrencies = remember(accounts, baseCurrency, transactionCurrency) {
                                        val fromAccounts = accounts.mapNotNull { it.currency }.filter { it.isNotBlank() }
                                        (listOf(baseCurrency) + fromAccounts + listOf(transactionCurrency)).distinct()
                                    }
                                    userCurrencies.forEach { curr ->
                                        DropdownMenuItem(
                                            text = { Text(curr) },
                                            onClick = {
                                                transactionCurrency = curr
                                                // Smart Auto-Switch: buscar si el usuario tiene una cuenta en esa misma moneda
                                                val matchingAcc = accounts.firstOrNull { it.isDefault == true && it.currency.equals(curr, ignoreCase = true) }
                                                    ?: accounts.firstOrNull { it.currency.equals(curr, ignoreCase = true) }
                                                if (matchingAcc != null) {
                                                    selectedAccount = matchingAcc
                                                }
                                                currencyDropdownExpanded = false
                                            }
                                        )
                                    }
                                }
                            }
                            Spacer(modifier = Modifier.width(6.dp))
                            BasicTextField(
                                value = amount,
                                onValueChange = { input ->
                                    val cleanInput = input.replace(",", ".")
                                    if (cleanInput.isEmpty() || cleanInput.matches(Regex("""^\d*(\.\d{0,2})?$"""))) {
                                        amount = cleanInput
                                    }
                                },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal, imeAction = ImeAction.Next),
                                singleLine = true,
                                textStyle = TextStyle(
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 42.sp,
                                    fontFamily = BrandTitleFont,
                                    color = accentColor,
                                    textAlign = TextAlign.Start
                                ),
                                cursorBrush = SolidColor(accentColor),
                                decorationBox = { innerTextField ->
                                    Box(contentAlignment = Alignment.CenterStart) {
                                        if (amount.isEmpty()) {
                                            Text(
                                                text = "0.00",
                                                fontFamily = BrandTitleFont,
                                                fontSize = 42.sp,
                                                color = Color.White.copy(alpha = 0.12f),
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                        innerTextField()
                                    }
                                },
                                modifier = Modifier
                                    .width(IntrinsicSize.Min)
                                    .defaultMinSize(minWidth = 120.dp)
                            )
                        }

                        // Suggestion chips for fast input increments
                        val quickAmounts = if (isIncome) listOf(50.0, 100.0, 500.0, 1000.0) else listOf(10.0, 20.0, 50.0, 100.0)
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(top = 20.dp)
                        ) {
                            quickAmounts.forEach { quickVal ->
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(20.dp))
                                        .background(Color.White.copy(alpha = 0.05f))
                                        .border(0.5.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(20.dp))
                                        .clickable {
                                            val current = amount.replace(",", ".").toDoubleOrNull() ?: 0.0
                                            val newAmount = current + quickVal
                                            amount = if (newAmount % 1.0 == 0.0) newAmount.toInt().toString() else String.format(Locale.US, "%.2f", newAmount)
                                        }
                                        .padding(horizontal = 12.dp, vertical = 6.dp)
                                ) {
                                    Text(
                                        text = "+${quickVal.toInt()}",
                                        color = Color.White.copy(alpha = 0.6f),
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = BrandMediumFont
                                    )
                                }
                            }

                            // Limpiar (Clear amount) chip
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(20.dp))
                                    .background(Color.White.copy(alpha = 0.03f))
                                    .border(0.5.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(20.dp))
                                    .clickable { amount = "" }
                                    .padding(horizontal = 12.dp, vertical = 6.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Clear,
                                    contentDescription = "Limpiar",
                                    tint = Color.White.copy(alpha = 0.4f),
                                    modifier = Modifier.size(14.dp)
                                )
                            }
                        }
                    }
                }

                // Conditional Exchange Rate (solo cuando las monedas difieren de forma real e insensible a mayúsculas/espacios)
                val needsExchangeRate = (selectedAccount != null && !transactionCurrency.trim().equals(selectedAccount?.currency?.trim(), ignoreCase = true) && !isTransfer) ||
                                        (isTransfer && selectedAccount != null && destinationAccount != null && !selectedAccount?.currency?.trim().equals(destinationAccount?.currency?.trim(), ignoreCase = true))

                if (needsExchangeRate) {
                    val parsedAmount = amount.replace(",", ".").toDoubleOrNull() ?: 0.0
                    val parsedRate = exchangeRate.replace(",", ".").toDoubleOrNull() ?: 0.0
                    val totalDeducted = parsedAmount * parsedRate

                    Column(
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(Emerald500.copy(alpha = 0.1f))
                            .border(1.dp, Emerald500.copy(alpha = 0.2f), RoundedCornerShape(16.dp))
                            .padding(16.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = Icons.Default.CurrencyExchange,
                                contentDescription = null,
                                tint = Emerald500,
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "Tipo de Cambio",
                                fontWeight = FontWeight.Bold,
                                fontFamily = BrandMediumFont,
                                color = Emerald500,
                                fontSize = 14.sp
                            )
                        }
                        
                        OutlinedTextField(
                            value = exchangeRate,
                            onValueChange = { exchangeRate = it },
                            placeholder = { Text("Ej: 3.80") },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal, imeAction = ImeAction.Done),
                            keyboardActions = KeyboardActions(
                                onDone = {
                                    focusManager.clearFocus()
                                    keyboardController?.hide()
                                }
                            ),
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = Emerald500,
                                unfocusedBorderColor = Emerald500.copy(alpha = 0.3f),
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White,
                                focusedContainerColor = Slate950.copy(alpha = 0.4f),
                                unfocusedContainerColor = Slate950.copy(alpha = 0.2f)
                            )
                        )
                        
                        if (parsedAmount > 0) {
                            val targetCurrency = if (isTransfer) destinationAccount!!.currency else transactionCurrency
                            val deductedText = if (isTransfer) {
                                "Total a recibir en cuenta destino: $targetCurrency ${String.format(Locale.US, "%.2f", totalDeducted)}"
                            } else {
                                "Total a descontar de tu cuenta: ${selectedAccount!!.currency} ${String.format(Locale.US, "%.2f", totalDeducted)}"
                            }
                            Text(
                                text = deductedText,
                                fontFamily = BrandMediumFont,
                                color = Color.White.copy(alpha = 0.7f),
                                fontSize = 13.sp
                            )
                        }
                    }
                }

                // Description Input Card (Posicionado arriba, justo debajo del Monto)
                val descriptionLabel = when {
                    isTransfer -> "¿Qué estás transfiriendo? (Opcional)"
                    isIncome -> "¿De dónde proviene este ingreso?"
                    else -> "¿En qué has gastado?"
                }
                val descriptionPlaceholder = when {
                    isTransfer -> "Ej: Ahorro del mes, Pago de tarjeta..."
                    isIncome -> "Ej: Sueldo, Venta, Dividendos..."
                    else -> "Ej: Almuerzo, Netflix, Gasolina..."
                }

                OutlinedTextField(
                    value = description,
                    onValueChange = { description = it },
                    label = { Text(descriptionLabel, fontFamily = BrandNormalFont) },
                    placeholder = { Text(descriptionPlaceholder, fontFamily = BrandNormalFont) },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(
                        capitalization = KeyboardCapitalization.Sentences,
                        imeAction = ImeAction.Done
                    ),
                    keyboardActions = KeyboardActions(
                        onDone = {
                            focusManager.clearFocus()
                            keyboardController?.hide()
                        }
                    ),
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    leadingIcon = {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.Notes,
                            contentDescription = null,
                            tint = Color.White.copy(alpha = 0.3f),
                            modifier = Modifier.size(20.dp)
                        )
                    },
                    trailingIcon = if (description.isNotBlank()) {
                        {
                            IconButton(onClick = { description = "" }) {
                                Icon(
                                    imageVector = Icons.Default.Close,
                                    contentDescription = "Limpiar descripción",
                                    tint = Color.White.copy(alpha = 0.4f),
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                    } else null,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = accentColor,
                        unfocusedBorderColor = Color.White.copy(alpha = 0.08f),
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        focusedLabelColor = accentColor,
                        unfocusedLabelColor = Color.White.copy(alpha = 0.4f),
                        focusedContainerColor = Slate950.copy(alpha = 0.3f),
                        unfocusedContainerColor = Slate950.copy(alpha = 0.1f)
                    )
                )

                // Date Selector
                val spanishLocale = remember { Locale.forLanguageTag("es-PE") }
                val isToday = selectedDate == LocalDate.now()
                val isYesterday = selectedDate == LocalDate.now().minusDays(1)
                val dateTitle = when {
                    isToday -> "Hoy, ${selectedDate.dayOfMonth} de ${selectedDate.month.getDisplayName(JavaTextStyle.FULL, spanishLocale)}"
                    isYesterday -> "Ayer, ${selectedDate.dayOfMonth} de ${selectedDate.month.getDisplayName(JavaTextStyle.FULL, spanishLocale)}"
                    else -> selectedDate.format(DateTimeFormatter.ofPattern("EEEE, d 'de' MMMM yyyy", spanishLocale)).replaceFirstChar { it.uppercase() }
                }

                TransactionFormSelector(
                    label = "Fecha del movimiento",
                    title = dateTitle,
                    subtitle = selectedDate.toString(),
                    icon = {
                        Icon(
                            imageVector = Icons.Default.CalendarMonth,
                            contentDescription = null,
                            tint = accentColor,
                            modifier = Modifier.size(20.dp)
                        )
                    },
                    onClick = {
                        val dialog = android.app.DatePickerDialog(
                            context,
                            { _, year, month, dayOfMonth ->
                                selectedDate = LocalDate.of(year, month + 1, dayOfMonth)
                            },
                            selectedDate.year,
                            selectedDate.monthValue - 1,
                            selectedDate.dayOfMonth
                        )
                        val minCalendar = java.util.Calendar.getInstance().apply {
                            add(java.util.Calendar.DAY_OF_YEAR, -45)
                        }
                        dialog.datePicker.minDate = minCalendar.timeInMillis
                        dialog.show()
                    }
                )

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 4.dp, vertical = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.Info,
                        contentDescription = null,
                        tint = Color(0xFFF59E0B),
                        modifier = Modifier.size(13.dp)
                    )
                    Text(
                        text = "Ventana contable: últimos 45 días. Para calibrar tu saldo, usa Ajustar Saldo en Cuentas.",
                        fontSize = 11.sp,
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = 0.5f)
                    )
                }

                // Account Selector
                TransactionFormSelector(
                    label = "Cuenta origen",
                    title = selectedAccount?.name ?: "Selecciona una cuenta",
                    subtitle = selectedAccount?.let { "${it.currency} ${"%,.2f".format(it.balance ?: 0.0)}" } ?: "Presiona para elegir",
                    icon = {
                        if (selectedAccount == null) {
                            Icon(
                                imageVector = Icons.Default.AccountBalanceWallet,
                                contentDescription = null,
                                tint = Color.White.copy(alpha = 0.4f),
                                modifier = Modifier.size(18.dp)
                            )
                        } else {
                            val accountColor = parseHexColor(selectedAccount!!.color)
                            Box(
                                modifier = Modifier.fillMaxSize(),
                                contentAlignment = Alignment.Center
                            ) {
                                Canvas(modifier = Modifier.fillMaxSize()) {
                                    drawCircle(
                                        brush = Brush.radialGradient(
                                            colors = listOf(accountColor.copy(alpha = 0.35f), Color.Transparent),
                                            center = center,
                                            radius = size.width * 0.6f
                                        )
                                    )
                                }
                                Box(
                                    modifier = Modifier
                                        .size(12.dp)
                                        .background(accountColor, CircleShape)
                                )
                            }
                        }
                    },
                    onClick = { showAccountPickerDialog = true }
                )

                // Destination Account Selector (only if Transfer)
                if (isTransfer) {
                    TransactionFormSelector(
                        label = "Cuenta destino",
                        title = destinationAccount?.name ?: "Selecciona cuenta destino",
                        subtitle = destinationAccount?.let { "${it.currency} ${"%,.2f".format(it.balance ?: 0.0)}" } ?: "Presiona para elegir",
                        icon = {
                            if (destinationAccount == null) {
                                Icon(
                                    imageVector = Icons.Default.AccountBalanceWallet,
                                    contentDescription = null,
                                    tint = Color.White.copy(alpha = 0.4f),
                                    modifier = Modifier.size(18.dp)
                                )
                            } else {
                                val accountColor = parseHexColor(destinationAccount!!.color)
                                Box(
                                    modifier = Modifier.fillMaxSize(),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Canvas(modifier = Modifier.fillMaxSize()) {
                                        drawCircle(
                                            brush = Brush.radialGradient(
                                                colors = listOf(accountColor.copy(alpha = 0.35f), Color.Transparent),
                                                center = center,
                                                radius = size.width * 0.6f
                                            )
                                        )
                                    }
                                    Box(
                                        modifier = Modifier
                                            .size(12.dp)
                                            .background(accountColor, CircleShape)
                                    )
                                }
                            }
                        },
                        onClick = { showDestinationAccountPickerDialog = true }
                    )
                }

                // Category Selector
                TransactionFormSelector(
                    label = "Categoría",
                    title = if (isTransfer) "Transferencia" else selectedCategory?.name ?: "Sin categoría",
                    subtitle = if (isTransfer) "Interno" else if (selectedCategory == null) "Presiona para elegir" else if (isIncome) "Ingreso" else "Gasto",
                    icon = {
                        if (isTransfer) {
                            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.CompareArrows,
                                    contentDescription = null,
                                    tint = Color(0xFF3B82F6),
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        } else if (selectedCategory == null) {
                            Icon(
                                imageVector = Icons.Default.Category,
                                contentDescription = null,
                                tint = Color.White.copy(alpha = 0.4f),
                                modifier = Modifier.size(18.dp)
                            )
                        } else {
                            val categoryColor = parseHexColor(selectedCategory!!.color)
                            Box(
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(categoryColor.copy(alpha = 0.2f))
                                    .border(1.dp, categoryColor.copy(alpha = 0.5f), RoundedCornerShape(12.dp)),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = getEmojiForCategoryIcon(selectedCategory!!.icon),
                                    fontSize = 18.sp
                                )
                            }
                        }
                    },
                    onClick = { if (!isTransfer) showCategoryPickerDialog = true }
                )

                // Project/Event Selector (Opcional)
                TransactionFormSelector(
                    label = "Asociar a Proyecto / Evento (Opcional)",
                    title = selectedEvent?.name ?: "Ningún proyecto",
                    subtitle = if (selectedEvent == null) "Sin asociar" else "Proyecto activo",
                    icon = {
                        if (selectedEvent == null) {
                            Icon(
                                imageVector = Icons.Default.Event,
                                contentDescription = null,
                                tint = Color.White.copy(alpha = 0.4f),
                                modifier = Modifier.size(18.dp)
                            )
                        } else {
                            Box(
                                modifier = Modifier.fillMaxSize(),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = selectedEvent!!.icon ?: "📅",
                                    fontSize = 18.sp
                                )
                            }
                        }
                    },
                    onClick = { showEventPickerDialog = true }
                )

                // Sección de comprobante fiscal (Factura / Boleta)
                if (!isTransfer) {
                    Column(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(20.dp))
                        .background(Slate950.copy(alpha = 0.2f))
                        .border(1.dp, Color.White.copy(alpha = 0.04f), RoundedCornerShape(20.dp))
                        .padding(16.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Receipt,
                                contentDescription = null,
                                tint = accentColor.copy(alpha = 0.8f),
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(10.dp))
                            Column {
                                Text(
                                    text = "¿Factura o Boleta fiscal?",
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = BrandMediumFont,
                                    color = Color.White,
                                    fontSize = 14.sp
                                )
                                Text(
                                    text = "Vincular a tu Centro de Impuestos",
                                    fontFamily = BrandNormalFont,
                                    color = Color.White.copy(alpha = 0.4f),
                                    fontSize = 11.sp
                                )
                            }
                        }
                        Switch(
                            checked = hasFiscalDoc,
                            onCheckedChange = { hasFiscalDoc = it },
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = accentColor,
                                checkedTrackColor = accentColor.copy(alpha = 0.3f),
                                uncheckedThumbColor = Color.White.copy(alpha = 0.4f),
                                uncheckedTrackColor = Color.White.copy(alpha = 0.1f)
                            )
                        )
                    }

                    if (hasFiscalDoc) {
                        Spacer(modifier = Modifier.height(6.dp))
                        
                        // Selector Tipo de Documento: Factura vs Boleta
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(Slate950.copy(alpha = 0.4f), RoundedCornerShape(12.dp))
                                .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(12.dp))
                                .padding(3.dp),
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (documentType == "factura") accentColor.copy(alpha = 0.15f) else Color.Transparent)
                                    .clickable { documentType = "factura" }
                                    .border(
                                        width = 1.dp,
                                        color = if (documentType == "factura") accentColor else Color.Transparent,
                                        shape = RoundedCornerShape(8.dp)
                                    )
                                    .padding(vertical = 8.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = "Factura",
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = BrandMediumFont,
                                    color = if (documentType == "factura") accentColor else Color.White.copy(alpha = 0.4f),
                                    fontSize = 13.sp
                                )
                            }
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (documentType == "boleta") accentColor.copy(alpha = 0.15f) else Color.Transparent)
                                    .clickable { documentType = "boleta" }
                                    .border(
                                        width = 1.dp,
                                        color = if (documentType == "boleta") accentColor else Color.Transparent,
                                        shape = RoundedCornerShape(8.dp)
                                    )
                                    .padding(vertical = 8.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = "Boleta",
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = BrandMediumFont,
                                    color = if (documentType == "boleta") accentColor else Color.White.copy(alpha = 0.4f),
                                    fontSize = 13.sp
                                )
                            }
                        }

                        // RUC input
                        OutlinedTextField(
                            value = ruc,
                            onValueChange = { if (it.length <= 11) ruc = it },
                            label = { Text("RUC del Emisor / Receptor", fontFamily = BrandNormalFont) },
                            placeholder = { Text("Ej: 20601234567 (11 dígitos)", fontFamily = BrandNormalFont) },
                            modifier = Modifier.fillMaxWidth(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            shape = RoundedCornerShape(12.dp),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = accentColor,
                                unfocusedBorderColor = Color.White.copy(alpha = 0.08f),
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White,
                                focusedLabelColor = accentColor,
                                unfocusedLabelColor = Color.White.copy(alpha = 0.4f),
                                focusedContainerColor = Slate950.copy(alpha = 0.2f),
                                unfocusedContainerColor = Slate950.copy(alpha = 0.05f)
                            )
                        )

                        // Razón Social input
                        OutlinedTextField(
                            value = fiscalSocialReason,
                            onValueChange = { fiscalSocialReason = it },
                            label = { Text("Razón Social", fontFamily = BrandNormalFont) },
                            placeholder = { Text("Ej: Empresa S.A.C.", fontFamily = BrandNormalFont) },
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = accentColor,
                                unfocusedBorderColor = Color.White.copy(alpha = 0.08f),
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White,
                                focusedLabelColor = accentColor,
                                unfocusedLabelColor = Color.White.copy(alpha = 0.4f),
                                focusedContainerColor = Slate950.copy(alpha = 0.2f),
                                unfocusedContainerColor = Slate950.copy(alpha = 0.05f)
                            )
                        )

                        // Serie - Número input
                        OutlinedTextField(
                            value = documentNumber,
                            onValueChange = { documentNumber = it },
                            label = { Text("Serie y Número de Comprobante", fontFamily = BrandNormalFont) },
                            placeholder = { Text("Ej: F001-00045612", fontFamily = BrandNormalFont) },
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = accentColor,
                                unfocusedBorderColor = Color.White.copy(alpha = 0.08f),
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White,
                                focusedLabelColor = accentColor,
                                unfocusedLabelColor = Color.White.copy(alpha = 0.4f),
                                focusedContainerColor = Slate950.copy(alpha = 0.2f),
                                unfocusedContainerColor = Slate950.copy(alpha = 0.05f)
                            )
                        )
                    }
                    }
                }

                // Validación en vivo de Saldo Disponible para Gastos y Transferencias
                val numAmount = amount.replace(",", ".").toDoubleOrNull() ?: 0.0
                val numRate = exchangeRate.replace(",", ".").toDoubleOrNull() ?: 1.0
                val balanceCheck = remember(selectedAccount, numAmount, transactionCurrency, numRate, isIncome, isTransfer) {
                    if ((!isIncome || isTransfer) && selectedAccount != null && numAmount > 0.0) {
                        lat.contro.app.util.BalanceValidator.validateSufficientBalance(
                            account = selectedAccount,
                            amount = numAmount,
                            transactionCurrency = transactionCurrency,
                            exchangeRate = numRate
                        )
                    } else null
                }

                if (balanceCheck != null && !balanceCheck.isValid) {
                    Card(
                        colors = CardDefaults.cardColors(
                            containerColor = MaterialTheme.colorScheme.errorContainer
                        ),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = balanceCheck.errorMessage ?: "Saldo insuficiente en la cuenta seleccionada",
                            color = MaterialTheme.colorScheme.onErrorContainer,
                            modifier = Modifier.padding(12.dp),
                            fontSize = 13.sp,
                            fontFamily = BrandNormalFont
                        )
                    }
                }

                // Mensaje de Error si hay
                if (uiState is FormUiState.Error) {
                    Card(
                        colors = CardDefaults.cardColors(
                            containerColor = MaterialTheme.colorScheme.errorContainer
                        ),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = (uiState as FormUiState.Error).message,
                            color = MaterialTheme.colorScheme.onErrorContainer,
                            modifier = Modifier.padding(12.dp),
                            fontSize = 14.sp,
                            fontFamily = BrandNormalFont
                        )
                    }
                }

                // Checkbox: Guardar y añadir otro (Continuous entry)
                if (transactionToEdit == null) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .clickable { keepOpen = !keepOpen }
                            .padding(vertical = 4.dp, horizontal = 2.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Checkbox(
                            checked = keepOpen,
                            onCheckedChange = { keepOpen = it },
                            colors = CheckboxDefaults.colors(
                                checkedColor = accentColor,
                                uncheckedColor = Color.White.copy(alpha = 0.4f),
                                checkmarkColor = Color.White
                            )
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Column {
                            Text(
                                text = "Guardar y añadir otro",
                                fontWeight = FontWeight.SemiBold,
                                fontFamily = BrandMediumFont,
                                color = Color.White,
                                fontSize = 14.sp
                            )
                            Text(
                                text = "Mantiene la pantalla abierta para registrar múltiples gastos seguidos",
                                fontFamily = BrandNormalFont,
                                color = Color.White.copy(alpha = 0.4f),
                                fontSize = 11.sp
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(8.dp))

                // Smoothly animated Action Button
                val buttonColor by animateColorAsState(
                    targetValue = accentColor,
                    label = "saveButtonColor"
                )
                val isBalanceValid = balanceCheck == null || balanceCheck.isValid
                Button(
                    onClick = {
                        if (isBalanceValid) {
                            viewModel.saveTransaction(
                                description = description,
                                amountText = amount,
                                isIncome = isIncome,
                                isTransfer = isTransfer,
                                accountId = selectedAccount?.id,
                                destinationAccountId = destinationAccount?.id,
                                categoryId = selectedCategory?.id,
                                eventId = selectedEvent?.id,
                                date = selectedDate.toString(),
                                documentType = if (hasFiscalDoc) documentType else "none",
                                documentNumber = if (hasFiscalDoc && documentNumber.isNotBlank()) documentNumber else null,
                                ruc = if (hasFiscalDoc && ruc.isNotBlank()) ruc else null,
                                fiscalSocialReason = if (hasFiscalDoc && fiscalSocialReason.isNotBlank()) fiscalSocialReason else null,
                                currency = transactionCurrency,
                                exchangeRate = exchangeRate.replace(",", ".").toDoubleOrNull() ?: 1.0
                            )
                        }
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(56.dp)
                        .shadow(
                            elevation = 8.dp,
                            shape = RoundedCornerShape(16.dp),
                            ambientColor = accentColor,
                            spotColor = accentColor
                        ),
                    shape = RoundedCornerShape(16.dp),
                    enabled = uiState !is FormUiState.Saving && isBalanceValid,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = buttonColor,
                        contentColor = Color.White
                    )
                ) {
                    if (uiState is FormUiState.Saving) {
                        CircularProgressIndicator(
                            color = Color.White,
                            modifier = Modifier.size(24.dp),
                            strokeWidth = 2.dp
                        )
                    } else {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.Center
                        ) {
                            Icon(
                                imageVector = if (transactionToEdit != null) Icons.Default.Edit else Icons.Default.CheckCircle,
                                contentDescription = null,
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = if (transactionToEdit != null) "Actualizar Movimiento" else "Guardar Movimiento",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = BrandMediumFont,
                                color = Color.White
                            )
                        }
                    }
                }
            }
        }
    }


    if (showAccountPickerDialog) {
        AccountPickerDialog(
            accounts = accounts,
            onDismiss = { showAccountPickerDialog = false },
            onSelect = { selectedAccount = it }
        )
    }

    if (showDestinationAccountPickerDialog) {
        AccountPickerDialog(
            accounts = accounts,
            onDismiss = { showDestinationAccountPickerDialog = false },
            onSelect = { destinationAccount = it }
        )
    }

    if (showCategoryPickerDialog) {
        CategoryPickerDialog(
            categories = filteredCategories,
            onDismiss = { showCategoryPickerDialog = false },
            onSelect = { selectedCategory = it },
            onCreateClick = {
                showCategoryPickerDialog = false
                showCreateCategoryDialog = true
            }
        )
    }

    if (showCreateCategoryDialog) {
        CreateCategoryDialog(
            onDismiss = { 
                showCreateCategoryDialog = false 
                viewModel.resetCategoryCreationState()
            },
            onSave = { name, emoji ->
                viewModel.createCustomCategory(name, emoji)
            },
            creationState = categoryCreationState
        )
    }

    if (showEventPickerDialog) {
        EventPickerDialog(
            events = events,
            onDismiss = { showEventPickerDialog = false },
            onSelect = { selectedEvent = it }
        )
    }

    if (showSuccessAnimation) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.85f))
                .clickable(enabled = false) {},
            contentAlignment = Alignment.Center
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
                modifier = Modifier.padding(24.dp)
            ) {
                SuccessCheckAnimation(
                    modifier = Modifier.size(150.dp),
                    onAnimationEnd = {
                        onNavigateBack()
                    }
                )
                Spacer(modifier = Modifier.height(16.dp))
                Text(
                    text = if (transactionToEdit != null) "¡Movimiento actualizado!" else "¡Movimiento registrado!",
                    style = TextStyle(
                        fontFamily = BrandTitleFont,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                )
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = if (isTransfer) "Transferencia procesada con éxito" else if (isIncome) "Ingreso registrado correctamente" else "Gasto registrado correctamente",
                    style = TextStyle(
                        fontFamily = BrandNormalFont,
                        fontSize = 14.sp,
                        color = Color.White.copy(alpha = 0.7f)
                    )
                )
            }
        }
    }
}

@Composable
fun TransactionFormSelector(
    label: String,
    title: String,
    subtitle: String,
    icon: @Composable () -> Unit,
    onClick: () -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(
            text = label,
            fontSize = 13.sp,
            fontWeight = FontWeight.SemiBold,
            fontFamily = BrandMediumFont,
            color = Color.White.copy(alpha = 0.5f),
            modifier = Modifier.padding(horizontal = 4.dp)
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(Slate950.copy(alpha = 0.35f))
                .border(1.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(16.dp))
                .clickable { onClick() }
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color.White.copy(alpha = 0.05f)),
                contentAlignment = Alignment.Center
            ) {
                icon()
            }
            Spacer(modifier = Modifier.width(16.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    fontWeight = FontWeight.Medium,
                    fontFamily = BrandMediumFont,
                    color = Color.White,
                    fontSize = 15.sp
                )
                Text(
                    text = subtitle,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.4f),
                    fontSize = 12.sp,
                    modifier = Modifier.padding(top = 2.dp)
                )
            }
            Icon(
                imageVector = Icons.Default.ChevronRight,
                contentDescription = "Seleccionar",
                tint = Color.White.copy(alpha = 0.3f),
                modifier = Modifier.size(20.dp)
            )
        }
    }
}

@Composable
fun AccountPickerDialog(
    accounts: List<Account>,
    onDismiss: () -> Unit,
    onSelect: (Account) -> Unit
) {
    AlertDialog(
        modifier = Modifier.border(1.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(24.dp)),
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = "Seleccionar Cuenta",
                fontWeight = FontWeight.Bold,
                fontFamily = BrandTitleFont,
                color = Color.White,
                fontSize = 18.sp
            )
        },
        text = {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                items(accounts) { account ->
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                onSelect(account)
                                onDismiss()
                            }
                            .border(0.5.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(12.dp)),
                        colors = CardDefaults.cardColors(
                            containerColor = Slate950.copy(alpha = 0.4f)
                        ),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(16.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(12.dp)
                                    .background(parseHexColor(account.color), CircleShape)
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Text(
                                text = account.name,
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.SemiBold,
                                color = Color.White,
                                modifier = Modifier.weight(1f)
                            )
                            Text(
                                text = "${account.currency} ${"%,.2f".format(account.balance ?: 0.0)}",
                                fontFamily = BrandNormalFont,
                                color = Color.White.copy(alpha = 0.5f),
                                fontSize = 12.sp
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar", fontFamily = BrandMediumFont, color = Color.White.copy(alpha = 0.6f))
            }
        },
        shape = RoundedCornerShape(24.dp),
        containerColor = Slate900
    )
}

@Composable
fun CategoryPickerDialog(
    categories: List<Category>,
    onDismiss: () -> Unit,
    onSelect: (Category) -> Unit,
    onCreateClick: () -> Unit
) {
    AlertDialog(
        modifier = Modifier.border(1.dp, Color.White.copy(alpha = 0.1f), RoundedCornerShape(28.dp)),
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = "Seleccionar Categoría",
                fontWeight = FontWeight.ExtraBold,
                fontFamily = BrandTitleFont,
                color = Color.White,
                fontSize = 20.sp
            )
        },
        text = {
            Box(modifier = Modifier.heightIn(min = 280.dp, max = 400.dp).fillMaxWidth()) {
                LazyVerticalGrid(
                    columns = GridCells.Fixed(3),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                    contentPadding = PaddingValues(top = 8.dp, bottom = 32.dp),
                    modifier = Modifier.fillMaxSize()
                ) {
                    item {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(20.dp))
                                .clickable { onCreateClick() }
                                .background(Color.White.copy(alpha = 0.05f))
                                .border(1.dp, Color.White.copy(alpha = 0.1f), RoundedCornerShape(20.dp))
                                .padding(vertical = 12.dp, horizontal = 4.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(52.dp)
                                    .clip(RoundedCornerShape(16.dp))
                                    .background(Color.White.copy(alpha = 0.1f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Add,
                                    contentDescription = "Nueva",
                                    tint = Color.White,
                                    modifier = Modifier.size(26.dp)
                                )
                            }
                            Spacer(modifier = Modifier.height(10.dp))
                            Text(
                                text = "Nueva",
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 11.sp,
                                color = Color.White.copy(alpha = 0.9f)
                            )
                        }
                    }
                    items(categories) { category ->
                        val catColor = parseHexColor(category.color)
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(20.dp))
                                .clickable {
                                    onSelect(category)
                                    onDismiss()
                                }
                                .background(Color.White.copy(alpha = 0.03f))
                                .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(20.dp))
                                .padding(vertical = 12.dp, horizontal = 4.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(52.dp)
                                    .clip(RoundedCornerShape(16.dp))
                                    .background(catColor.copy(alpha = 0.15f))
                                    .border(1.5.dp, catColor.copy(alpha = 0.4f), RoundedCornerShape(16.dp)),
                                contentAlignment = Alignment.Center
                            ) {
                                // Glow effect interno sutil
                                Canvas(modifier = Modifier.fillMaxSize()) {
                                    drawCircle(
                                        brush = Brush.radialGradient(
                                            colors = listOf(catColor.copy(alpha = 0.3f), Color.Transparent),
                                            center = center,
                                            radius = size.width * 0.8f
                                        )
                                    )
                                }
                                // Renderizamos directamente el string o lo convertimos a Emoji si es un string legacy
                                Text(
                                    text = getEmojiForCategoryIcon(category.icon),
                                    fontSize = 26.sp
                                )
                            }
                            Spacer(modifier = Modifier.height(10.dp))
                            Text(
                                text = category.name,
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 11.sp,
                                color = Color.White.copy(alpha = 0.9f),
                                textAlign = TextAlign.Center,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(
                onClick = onDismiss,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp)
            ) {
                Text(
                    "Cancelar", 
                    fontFamily = BrandMediumFont, 
                    fontWeight = FontWeight.Bold,
                    color = Color.White.copy(alpha = 0.5f)
                )
            }
        },
        shape = RoundedCornerShape(28.dp),
        containerColor = Slate900.copy(alpha = 0.95f),
        tonalElevation = 10.dp
    )
}

@Composable
fun EventPickerDialog(
    events: List<Event>,
    onDismiss: () -> Unit,
    onSelect: (Event?) -> Unit
) {
    AlertDialog(
        modifier = Modifier.border(1.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(24.dp)),
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = "Asociar a Proyecto",
                fontWeight = FontWeight.Bold,
                fontFamily = BrandTitleFont,
                color = Color.White,
                fontSize = 18.sp
            )
        },
        text = {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                item {
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                onSelect(null)
                                onDismiss()
                            }
                            .border(0.5.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(12.dp)),
                        colors = CardDefaults.cardColors(
                            containerColor = Slate950.copy(alpha = 0.2f)
                        ),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(16.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Ninguno",
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.SemiBold,
                                color = Color.White.copy(alpha = 0.6f),
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
                items(events) { event ->
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                onSelect(event)
                                onDismiss()
                            }
                            .border(0.5.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(12.dp)),
                        colors = CardDefaults.cardColors(
                            containerColor = Slate950.copy(alpha = 0.4f)
                        ),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(16.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = event.icon ?: "📅",
                                fontSize = 18.sp
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Text(
                                text = event.name,
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.SemiBold,
                                color = Color.White,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar", fontFamily = BrandMediumFont, color = Color.White.copy(alpha = 0.6f))
            }
        },
        shape = RoundedCornerShape(24.dp),
        containerColor = Slate900
    )
}

fun getCategoryIcon(iconName: String?): ImageVector {
    return when (iconName?.lowercase()?.trim()) {
        "food", "restaurant", "dining", "alimentacion", "🍽️" -> Icons.Default.Restaurant
        "car", "directions_car", "transportation", "transporte", "🚗" -> Icons.Default.DirectionsCar
        "fuel", "gas", "combustible", "gasolina", "⛽" -> Icons.Default.LocalGasStation
        "shopping", "shopping_cart", "cart", "compras", "🛒" -> Icons.Default.ShoppingCart
        "utilities", "build", "electric_bolt", "servicios", "💡" -> Icons.Default.Lightbulb
        "entertainment", "movie", "theater_comedy", "local_activity", "entretenimiento", "🎬" -> Icons.Default.LocalActivity
        "health", "medical_services", "favorite", "salud", "🏥" -> Icons.Default.MedicalServices
        "education", "school", "book", "educacion", "📚", "🎓" -> Icons.Default.School
        "home", "house", "cottage", "hogar", "🏠" -> Icons.Default.Home
        "personal_care", "spa", "face", "cuidado_personal", "💆" -> Icons.Default.Spa
        "debt", "payments", "prestamos", "🤝", "💸" -> Icons.Default.Payments
        "savings", "savings_pig", "ahorros", "🐷" -> Icons.Default.Savings
        "gifts", "card_giftcard", "gift", "regalos", "🎁" -> Icons.Default.CardGiftcard
        else -> Icons.Default.Category
    }
}

fun getEmojiForCategoryIcon(iconName: String?): String {
    if (iconName.isNullOrBlank()) return "📁"
    return when (iconName.lowercase().trim()) {
        "savings" -> "🤝"
        "food", "restaurant", "dining", "alimentacion" -> "🍽️"
        "car", "directions_car", "transportation", "transporte" -> "🚗"
        "fuel", "gas", "combustible", "gasolina" -> "⛽"
        "shopping", "shopping_cart", "cart", "compras" -> "🛒"
        "utilities", "build", "electric_bolt", "servicios" -> "💡"
        "entertainment", "movie", "theater_comedy", "local_activity", "entretenimiento" -> "🎬"
        "health", "medical_services", "favorite", "salud" -> "🏥"
        "education", "school", "book", "educacion" -> "📚"
        "home", "house", "cottage", "hogar" -> "🏠"
        "personal_care", "spa", "face", "cuidado_personal" -> "💆"
        "debt", "payments", "prestamos" -> "🤝"
        "gifts", "card_giftcard", "gift", "regalos" -> "🎁"
        else -> iconName // Es un emoji o un texto no reconocido
    }
}

fun parseHexColor(hexString: String?): Color {
    if (hexString.isNullOrBlank()) return Emerald700
    return try {
        val cleanHex = hexString.removePrefix("#")
        val colorInt = when (cleanHex.length) {
            6 -> "FF$cleanHex".toLong(16).toInt()
            8 -> cleanHex.toLong(16).toInt()
            else -> return Emerald700
        }
        Color(colorInt)
    } catch (_: Exception) {
        Emerald700
    }
}

@Composable
fun CreateCategoryDialog(
    onDismiss: () -> Unit,
    onSave: (name: String, emoji: String) -> Unit,
    creationState: CategoryCreationState
) {
    var name by remember { mutableStateOf("") }
    var selectedEmoji by remember { mutableStateOf("📁") }
    var customEmojiInput by remember { mutableStateOf("") }
    
    val emojiOptions = listOf(
        "🍔", "☕", "🍺", "✈️", "🚗", "🚌", "🏥", "💊", "🎉", 
        "🎬", "🎮", "👕", "👟", "💻", "📱", "🏠", "🛠️", "📚", 
        "🎓", "🐾", "🐶", "🎁", "🛍️", "💰", "💸", "💳", "🔥", "🔌"
    )

    AlertDialog(
        modifier = Modifier.border(1.dp, Color.White.copy(alpha = 0.1f), RoundedCornerShape(28.dp)),
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = "Nueva Categoría",
                fontWeight = FontWeight.ExtraBold,
                fontFamily = BrandTitleFont,
                color = Color.White,
                fontSize = 20.sp
            )
        },
        text = {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                // Name Input
                OutlinedTextField(
                    value = name,
                    onValueChange = { if (it.length <= 25) name = it },
                    label = { Text("Nombre", fontFamily = BrandNormalFont) },
                    placeholder = { Text("Ej: Mascotas", fontFamily = BrandNormalFont) },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Emerald500,
                        unfocusedBorderColor = Color.White.copy(alpha = 0.08f),
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        focusedLabelColor = Emerald500,
                        unfocusedLabelColor = Color.White.copy(alpha = 0.4f),
                        focusedContainerColor = Slate950.copy(alpha = 0.3f),
                        unfocusedContainerColor = Slate950.copy(alpha = 0.1f)
                    ),
                    singleLine = true
                )

                // Error Message
                if (creationState is CategoryCreationState.Error) {
                    Text(
                        text = creationState.message,
                        color = MaterialTheme.colorScheme.error,
                        fontSize = 12.sp,
                        fontFamily = BrandNormalFont,
                        modifier = Modifier.padding(start = 4.dp)
                    )
                }

                Text(
                    text = "Elige un ícono:",
                    fontFamily = BrandMediumFont,
                    color = Color.White.copy(alpha = 0.7f),
                    fontSize = 14.sp
                )

                // Emoji Palette Grid
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(200.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(Slate950.copy(alpha = 0.3f))
                        .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(16.dp))
                        .padding(8.dp)
                ) {
                    LazyVerticalGrid(
                        columns = GridCells.Fixed(5),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.fillMaxSize()
                    ) {
                        items(emojiOptions) { emoji ->
                            val isSelected = selectedEmoji == emoji
                            Box(
                                modifier = Modifier
                                    .size(44.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(if (isSelected) Emerald500.copy(alpha = 0.2f) else Color.Transparent)
                                    .border(
                                        width = if (isSelected) 1.5.dp else 1.dp,
                                        color = if (isSelected) Emerald500 else Color.White.copy(alpha = 0.05f),
                                        shape = RoundedCornerShape(12.dp)
                                    )
                                    .clickable { 
                                        selectedEmoji = emoji 
                                        customEmojiInput = ""
                                    },
                                contentAlignment = Alignment.Center
                            ) {
                                Text(text = emoji, fontSize = 22.sp)
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(4.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "O usa tu propio teclado:",
                        fontFamily = BrandMediumFont,
                        color = Color.White.copy(alpha = 0.7f),
                        fontSize = 14.sp,
                        modifier = Modifier.weight(1f)
                    )
                    
                    BasicTextField(
                        value = customEmojiInput,
                        onValueChange = { newValue ->
                            val filtered = newValue.filter { !it.isLetterOrDigit() && !it.isWhitespace() }
                            if (filtered.length <= 4) {
                                customEmojiInput = filtered
                                if (filtered.isNotBlank()) selectedEmoji = filtered
                            }
                        },
                        textStyle = TextStyle(fontSize = 24.sp, textAlign = TextAlign.Center, color = Color.White),
                        modifier = Modifier
                            .size(44.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(Slate950.copy(alpha = 0.5f))
                            .border(1.dp, Color.White.copy(alpha = 0.2f), RoundedCornerShape(12.dp))
                            .padding(top = 6.dp),
                        singleLine = true,
                        cursorBrush = SolidColor(Emerald500)
                    )
                }
            }
        },
        confirmButton = {
            Button(
                onClick = { onSave(name, selectedEmoji) },
                enabled = name.isNotBlank() && creationState !is CategoryCreationState.Saving,
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = Emerald500,
                    disabledContainerColor = Emerald500.copy(alpha = 0.5f)
                ),
                modifier = Modifier.fillMaxWidth().height(50.dp)
            ) {
                if (creationState is CategoryCreationState.Saving) {
                    CircularProgressIndicator(color = Color.White, modifier = Modifier.size(24.dp))
                } else {
                    Text("Crear", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold, color = Color.White)
                }
            }
        },
        dismissButton = {
            TextButton(
                onClick = onDismiss,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp)
            ) {
                Text("Cancelar", fontFamily = BrandMediumFont, color = Color.White.copy(alpha = 0.5f))
            }
        },
        shape = RoundedCornerShape(28.dp),
        containerColor = Slate900.copy(alpha = 0.95f),
        tonalElevation = 10.dp
    )
}

