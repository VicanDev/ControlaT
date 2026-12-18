package lat.contro.app.ui.accounts

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.automirrored.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.AccountType
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.domain.model.AppCurrency
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import lat.contro.app.ui.auth.AuroraBackground
import lat.contro.app.ui.auth.BrandTitleFont
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.theme.*
import lat.contro.app.ui.dashboard.PartnerState
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Locale
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.horizontalScroll

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AccountsScreen(
    viewModel: AccountsViewModel = hiltViewModel(),
    onNavigateToTransfer: (String) -> Unit = {}
) {
    val accounts by viewModel.accounts.collectAsState()
    val pausedAccounts by viewModel.pausedAccounts.collectAsState()
    val allAccounts by viewModel.allAccounts.collectAsState()
    val ownerFilter by viewModel.ownerFilter.collectAsState()
    val isFreeTier by viewModel.isFreeTier.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()
    val partnerState by viewModel.partnerState.collectAsState()
    val selectedAccountId by viewModel.selectedAccountId.collectAsState()
    val accountTransactions by viewModel.selectedAccountTransactions.collectAsState()

    var showAddAccountDialog by remember { mutableStateOf(false) }
    var accountToEdit by remember { mutableStateOf<Account?>(null) }
    var accountToConvert by remember { mutableStateOf<Account?>(null) }
    var accountToAdjust by remember { mutableStateOf<Account?>(null) }

    // Cuenta seleccionada para el bottom sheet
    val selectedAccount = allAccounts.find { it.id == selectedAccountId }

    AuroraBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
        ) {
            // Título de sección con botón de agregar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 24.dp, vertical = 16.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = if (partnerState.partnerId != null) "Nuestras Cuentas y Tarjetas" else "Mis Cuentas y Tarjetas",
                    style = MaterialTheme.typography.titleMedium.copy(
                        fontWeight = FontWeight.Bold,
                        fontFamily = BrandMediumFont
                    ),
                    color = Color.White
                )
                IconButton(
                    onClick = { accountToEdit = null; showAddAccountDialog = true },
                    colors = IconButtonDefaults.iconButtonColors(
                        containerColor = Emerald500.copy(alpha = 0.12f),
                        contentColor = Emerald500
                    ),
                    modifier = Modifier
                        .size(36.dp)
                        .clip(CircleShape)
                        .border(1.dp, Emerald500.copy(alpha = 0.25f), CircleShape)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Add,
                        contentDescription = "Agregar Cuenta",
                        modifier = Modifier.size(20.dp)
                    )
                }
            }

            // Selector de Propietario (si hay pareja vinculada en cuenta mancomunada)
            if (partnerState.partnerId != null) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 24.dp, vertical = 4.dp)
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
                        label = { Text("COMPARTIDAS", fontSize = 11.sp, fontFamily = BrandMediumFont) },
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
                Spacer(modifier = Modifier.height(4.dp))
            }

            if (accounts.isEmpty() && pausedAccounts.isEmpty() && !isLoading) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(24.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "No tienes cuentas registradas.",
                        color = Color.White.copy(alpha = 0.5f),
                        fontFamily = BrandNormalFont,
                        fontSize = 16.sp
                    )
                }
            } else {
                LazyColumn(
                    contentPadding = PaddingValues(start = 24.dp, end = 24.dp, top = 8.dp, bottom = 140.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                    modifier = Modifier.fillMaxSize()
                ) {
                    if (accounts.isNotEmpty()) {
                        items(accounts, key = { it.id }) { account ->
                            AccountCard(
                                account = account,
                                partnerState = partnerState,
                                onClick = { viewModel.selectAccount(account.id) }
                            )
                        }
                    }

                    if (pausedAccounts.isNotEmpty()) {
                        item {
                            Spacer(modifier = Modifier.height(12.dp))
                            PausedJointAccountsVaultSection(
                                pausedAccounts = pausedAccounts,
                                onAccountClick = { viewModel.selectAccount(it.id) },
                                onConvertClick = { accountToConvert = it }
                            )
                        }
                    }

                    item {
                        Spacer(modifier = Modifier.height(32.dp))
                    }
                }
            }
        }
    }

    // Bottom Sheet de detalle de cuenta
    if (selectedAccount != null) {
        val context = androidx.compose.ui.platform.LocalContext.current
        AccountDetailBottomSheet(
            account = selectedAccount,
            transactions = accountTransactions,
            partnerState = partnerState,
            isFreeTier = isFreeTier,
            onDismiss = { viewModel.selectAccount(null) },
            onEditAccount = {
                accountToEdit = selectedAccount
                viewModel.selectAccount(null)
                showAddAccountDialog = true
            },
            onConvertToPersonal = {
                accountToConvert = selectedAccount
                viewModel.selectAccount(null)
            },
            onAdjustBalance = {
                accountToAdjust = selectedAccount
                viewModel.selectAccount(null)
            },
            onPayCreditCard = { accountId ->
                viewModel.selectAccount(null)
                onNavigateToTransfer(accountId)
            },
            onExportExcel = {
                viewModel.exportSelectedAccountToExcel(context)
            },
            onSetDefault = {
                viewModel.setDefaultAccount(selectedAccount)
                viewModel.selectAccount(null)
            },
            onToggleActive = { isActive ->
                viewModel.toggleAccountActiveStatus(selectedAccount, isActive)
                viewModel.selectAccount(null)
            },
            onDeleteAccount = {
                viewModel.deleteAccount(selectedAccount)
                viewModel.selectAccount(null)
            }
        )
    }

    if (accountToConvert != null) {
        ConvertAccountDialog(
            account = accountToConvert!!,
            onDismiss = { accountToConvert = null },
            onConfirm = {
                viewModel.convertToPersonal(accountToConvert!!)
                accountToConvert = null
            }
        )
    }

    if (accountToAdjust != null) {
        AdjustBalanceDialog(
            account = accountToAdjust!!,
            onDismiss = { accountToAdjust = null },
            onConfirm = { newBalance ->
                viewModel.adjustAccountBalance(
                    account = accountToAdjust!!,
                    newBalance = newBalance,
                    onSuccess = { accountToAdjust = null }
                )
            }
        )
    }

    if (showAddAccountDialog) {
        AddAccountDialog(
            partnerState = partnerState,
            accountToEdit = accountToEdit,
            onDismiss = { showAddAccountDialog = false; accountToEdit = null },
            onConfirm = { name, type, currency, initialBalance, creditLimit, cutoffDay, paymentDay, color, world, isDefault ->
                if (accountToEdit != null) {
                    viewModel.updateAccount(
                        accountId = accountToEdit!!.id,
                        name = name,
                        type = type,
                        currency = currency,
                        creditLimit = creditLimit,
                        cutoffDay = cutoffDay,
                        paymentDay = paymentDay,
                        color = color,
                        world = world,
                        isDefault = isDefault
                    )
                } else {
                    viewModel.createAccount(
                        name = name,
                        type = type,
                        currency = currency,
                        initialBalance = initialBalance,
                        creditLimit = creditLimit,
                        cutoffDay = cutoffDay,
                        paymentDay = paymentDay,
                        color = color,
                        world = world,
                        isDefault = isDefault
                    )
                }
                showAddAccountDialog = false
                accountToEdit = null
            }
        )
    }
}

@Composable
fun AccountCard(account: Account, partnerState: PartnerState, onClick: () -> Unit = {}) {
    val baseColor = parseHexColor(account.color)
    val parsedColor = if (account.isActive == false) Color.DarkGray else baseColor
    val alphaMult = if (account.isActive == false) 0.6f else 1.0f
    
    val gradient = Brush.linearGradient(
        colors = listOf(
            parsedColor.copy(alpha = 0.8f * alphaMult),
            parsedColor.copy(alpha = 0.55f * alphaMult)
        )
    )

    val icon = when (account.type) {
        AccountType.DEBIT -> Icons.Filled.Wallet
        AccountType.CREDIT -> Icons.Filled.CreditCard
        AccountType.CASH -> Icons.Filled.Payments
        AccountType.SAVINGS -> Icons.Filled.Savings
    }

    val typeLabel = when (account.type) {
        AccountType.DEBIT -> "Débito"
        AccountType.CREDIT -> "Crédito"
        AccountType.CASH -> "Efectivo"
        AccountType.SAVINGS -> "Ahorros"
    }

    // Moneda y Balance a prueba de nulos para evitar cierres inesperados (NPE)
    val accCurrency = account.currency ?: "PEN"
    val accBalance = account.balance ?: 0.0
    val accLimit = account.creditLimit ?: 0.0

    val locale = when (accCurrency) {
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
    val formatter = remember(accCurrency) { NumberFormat.getCurrencyInstance(locale) }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .height(150.dp)
            .clickable { onClick() },
        shape = RoundedCornerShape(24.dp),
        colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.5f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 6.dp),
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(gradient)
                .border(
                    width = 1.dp,
                    color = parsedColor.copy(alpha = 0.4f),
                    shape = RoundedCornerShape(24.dp)
                )
                .padding(20.dp)
        ) {
            // Fondo de diseño técnico (Financial lines)
            Canvas(modifier = Modifier.fillMaxSize()) {
                val w = size.width
                val h = size.height
                // Sutiles círculos radiales
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(Color.White.copy(alpha = 0.06f), Color.Transparent),
                        radius = w * 0.35f
                    ),
                    center = Offset(w * 0.9f, h * 0.8f)
                )
            }

            Column(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                // Fila Superior: Icono + Nombre | Badge propietario
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.Top
                ) {
                    // Izquierda: Icono + Nombre + Tipo (subtítulo)
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(32.dp)
                                .clip(CircleShape)
                                .background(Color.White.copy(alpha = 0.12f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = icon,
                                contentDescription = typeLabel,
                                tint = Color.White,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = account.name,
                                color = Color.White,
                                fontSize = 17.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = BrandMediumFont
                            )
                            Text(
                                text = typeLabel.uppercase(),
                                color = Color.White.copy(alpha = 0.45f),
                                fontSize = 9.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = BrandMediumFont,
                                letterSpacing = 0.5.sp
                            )
                        }
                    }

                    // Derecha: Badge de propietario (solo si aplica)
                    val isShared = account.isShared == true
                    val isOwn = account.userId == partnerState.userId
                    val isPartner = partnerState.partnerId != null && account.userId == partnerState.partnerId && !isShared
                    val hasPartner = partnerState.partnerId != null

                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        if (account.isDefault == true) {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(Color(0xFFF59E0B).copy(alpha = 0.25f))
                                    .border(0.5.dp, Color(0xFFFBBF24), RoundedCornerShape(8.dp))
                                    .padding(horizontal = 6.dp, vertical = 3.dp)
                            ) {
                                Text(
                                    text = "⭐ PREDETERMINADA",
                                    fontSize = 8.sp,
                                    fontWeight = FontWeight.Black,
                                    fontFamily = BrandMediumFont,
                                    color = Color(0xFFFDE68A)
                                )
                            }
                        }
                        if (account.isActive == false) {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(Color.White.copy(alpha = 0.15f))
                                    .border(0.5.dp, Color.White.copy(alpha = 0.3f), RoundedCornerShape(8.dp))
                                    .padding(horizontal = 6.dp, vertical = 3.dp)
                            ) {
                                Text(
                                    text = "INACTIVA",
                                    fontSize = 8.sp,
                                    fontWeight = FontWeight.Black,
                                    fontFamily = BrandMediumFont,
                                    color = Color.White.copy(alpha = 0.8f)
                                )
                            }
                        }
                        if (isShared || (hasPartner && (isOwn || isPartner))) {
                            val (badgeBg, badgeBorder, labelText) = when {
                                isShared -> Triple(
                                    Color(0xFF6366F1).copy(alpha = 0.35f),
                                    Color(0xFF818CF8),
                                    "COMPARTIDO"
                                )
                                isPartner -> Triple(
                                    Color(0xFF8B5CF6).copy(alpha = 0.35f),
                                    Color(0xFFC084FC),
                                    (partnerState.partnerName ?: "PAREJA").trim().split(" ")[0].uppercase()
                                )
                                else -> Triple(
                                    Color(0xFF059669).copy(alpha = 0.35f),
                                    Color(0xFF34D399),
                                    (partnerState.userName.ifBlank { "TÚ" }).trim().split(" ")[0].uppercase()
                                )
                            }
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(badgeBg)
                                    .border(0.5.dp, badgeBorder, RoundedCornerShape(8.dp))
                                    .padding(horizontal = 6.dp, vertical = 3.dp)
                            ) {
                                Text(
                                    text = labelText,
                                    fontSize = 8.sp,
                                    fontWeight = FontWeight.Black,
                                    fontFamily = BrandMediumFont,
                                    color = Color.White
                                )
                            }
                        }
                    }
                }

                // Fila Inferior: Balance, Límites de Crédito y Corte
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.Bottom
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = formatter.format(accBalance),
                            color = Color.White,
                            fontSize = 26.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandTitleFont
                        )
                        if (account.type == AccountType.CREDIT) {
                            Text(
                                text = "Límite: ${formatter.format(accLimit)}",
                                color = Color.White.copy(alpha = 0.7f),
                                fontSize = 11.sp,
                                fontFamily = BrandNormalFont
                            )
                        }
                    }
                    
                    if (account.type == AccountType.CREDIT && account.cutoffDay != null) {
                        Column(horizontalAlignment = Alignment.End) {
                            Text(
                                text = "Corte: Día ${account.cutoffDay}",
                                color = Color.White.copy(alpha = 0.9f),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = BrandMediumFont
                            )
                            if (account.paymentDay != null) {
                                Text(
                                    text = "Pago: Día ${account.paymentDay}",
                                    color = Color.White.copy(alpha = 0.8f),
                                    fontSize = 10.sp,
                                    fontFamily = BrandNormalFont
                                )
                            }
                        }
                    }
                }
            }
        }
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
    } catch (e: Exception) {
        Emerald700
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AddAccountDialog(
    partnerState: PartnerState,
    accountToEdit: Account? = null,
    onDismiss: () -> Unit,
    onConfirm: (
        name: String,
        type: AccountType,
        currency: String,
        initialBalance: Double,
        creditLimit: Double,
        cutoffDay: Int?,
        paymentDay: Int?,
        color: String,
        world: lat.contro.app.domain.model.WorldType,
        isDefault: Boolean
    ) -> Unit
) {
    var name by remember { mutableStateOf(accountToEdit?.name ?: "") }
    var selectedType by remember { mutableStateOf(accountToEdit?.type ?: AccountType.DEBIT) }
    var selectedCurrency by remember { mutableStateOf(accountToEdit?.currency ?: "PEN") }
    var isDefault by remember { mutableStateOf(accountToEdit?.isDefault ?: false) }
    
    // Al editar, si el initialBalance es 0.0, mostramos vacío, si no, el valor real. Para créditos puede ser negativo, mostramos absoluto.
    val initialBalanceValue = accountToEdit?.initialBalance
    val initialBalanceString = if (initialBalanceValue != null && initialBalanceValue != 0.0) kotlin.math.abs(initialBalanceValue).toString() else ""
    var initialBalanceText by remember { mutableStateOf(initialBalanceString) }
    var showInitialBalanceInfoDialog by remember { mutableStateOf(false) }
    
    val creditLimitString = if (accountToEdit?.creditLimit != null && accountToEdit.creditLimit > 0.0) accountToEdit.creditLimit.toString() else ""
    var creditLimitText by remember { mutableStateOf(creditLimitString) }
    
    var cutoffDayText by remember { mutableStateOf(accountToEdit?.cutoffDay?.toString() ?: "") }
    var paymentDayText by remember { mutableStateOf(accountToEdit?.paymentDay?.toString() ?: "") }
    
    val colors = listOf(
        // Verdes & Esmeraldas
        "#10B981", // Esmeralda ControlaT
        "#059669", // Verde Bosque
        "#84CC16", // Verde Lima
        
        // Azules & Cianes
        "#06B6D4", // Cian Aqua
        "#3B82F6", // Azul Clásico
        "#1E40AF", // Azul Marino
        "#6366F1", // Índigo
        
        // Púrpuras & Rosas
        "#8B5CF6", // Púrpura / Violeta
        "#A855F7", // Morado Neón
        "#D946EF", // Fucsia
        "#EC4899", // Rosa
        
        // Cálidos & Dorados
        "#EF4444", // Rojo Rubí
        "#F97316", // Naranja
        "#F59E0B", // Ámbar
        "#EAB308", // Amarillo
        
        // Teals & Neutros / Metálicos
        "#14B8A6", // Teal Turquesa
        "#64748B", // Acero Slate
        "#0F172A"  // Negro Carbón
    )
    var selectedColor by remember { mutableStateOf(accountToEdit?.color ?: colors[0]) }
    
    var selectedWorld by remember { mutableStateOf(accountToEdit?.world ?: lat.contro.app.domain.model.WorldType.PERSONAL) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = if (accountToEdit != null) "Editar Cuenta o Tarjeta" else "Nueva Cuenta o Tarjeta",
                fontWeight = FontWeight.Bold,
                fontFamily = BrandTitleFont,
                fontSize = 20.sp,
                color = Color.White
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Nombre de la cuenta o tarjeta") },
                    placeholder = { Text("Ej. BCP Sueldo, Visa BBVA") },
                    shape = RoundedCornerShape(12.dp),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = Slate950.copy(alpha = 0.3f),
                        unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                        focusedBorderColor = Emerald500,
                        unfocusedBorderColor = Color.White.copy(alpha = 0.12f),
                        focusedLabelColor = Emerald500,
                        unfocusedLabelColor = Color.White.copy(alpha = 0.4f),
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White
                    )
                )

                Text(
                    text = "Tipo de Cuenta",
                    fontWeight = FontWeight.SemiBold,
                    fontFamily = BrandMediumFont,
                    fontSize = 14.sp,
                    color = Color.White.copy(alpha = 0.8f)
                )
                
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    val types = listOf(
                        AccountType.DEBIT to "Débito",
                        AccountType.CREDIT to "Crédito",
                        AccountType.CASH to "Efectivo",
                        AccountType.SAVINGS to "Ahorros"
                    )
                    
                    types.forEach { (type, label) ->
                        val isSelected = selectedType == type
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(42.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(
                                    if (isSelected) Emerald500 else Color.White.copy(alpha = 0.05f)
                                )
                                .border(
                                    width = 1.dp,
                                    color = if (isSelected) Emerald500 else Color.White.copy(alpha = 0.08f),
                                    shape = RoundedCornerShape(10.dp)
                                )
                                .clickable { selectedType = type },
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = label,
                                color = if (isSelected) Color.White else Color.White.copy(alpha = 0.6f),
                                fontSize = 11.sp,
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }

                Text(
                    text = "Moneda",
                    fontWeight = FontWeight.SemiBold,
                    fontFamily = BrandMediumFont,
                    fontSize = 14.sp,
                    color = Color.White.copy(alpha = 0.8f)
                )

                var showCurrencyDialog by remember { mutableStateOf(false) }
                val currentCurrency = AppCurrencies.findByCode(selectedCurrency)

                // Selector Principal de Moneda (Muestra Bandera, Código, Nombre y Símbolo)
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(Slate950.copy(alpha = 0.3f))
                        .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(12.dp))
                        .clickable { showCurrencyDialog = true }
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
                            Text(currentCurrency.flag, fontSize = 22.sp)
                            Column {
                                Text(
                                    text = "${currentCurrency.code} — ${currentCurrency.name}",
                                    color = Color.White,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.sp,
                                    fontFamily = BrandMediumFont
                                )
                                Text(
                                    text = "Símbolo: ${currentCurrency.symbol}",
                                    color = Emerald500,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Medium
                                )
                            }
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Text(
                                text = "Cambiar",
                                color = Emerald500,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Icon(
                                imageVector = Icons.Default.KeyboardArrowDown,
                                contentDescription = "Seleccionar moneda",
                                tint = Emerald500,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }
                }

                // Chips de selección rápida para las monedas más frecuentes
                val quickCurrencyCodes = remember(selectedCurrency) {
                    val base = listOf("PEN", "USD", "EUR", "MXN")
                    if (!base.contains(selectedCurrency)) {
                        (listOf(selectedCurrency) + base.take(3)).distinct()
                    } else {
                        base
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    quickCurrencyCodes.forEach { code ->
                        val curr = AppCurrencies.findByCode(code)
                        val isSelected = selectedCurrency.equals(code, ignoreCase = true)
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(34.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background(
                                    if (isSelected) Emerald500.copy(alpha = 0.2f) else Color.White.copy(alpha = 0.04f)
                                )
                                .border(
                                    width = 1.dp,
                                    color = if (isSelected) Emerald500 else Color.White.copy(alpha = 0.08f),
                                    shape = RoundedCornerShape(8.dp)
                                )
                                .clickable { selectedCurrency = code },
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "${curr.flag} ${curr.code}",
                                color = if (isSelected) Emerald500 else Color.White.copy(alpha = 0.7f),
                                fontSize = 11.sp,
                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal
                            )
                        }
                    }
                }

                // Diálogo con buscador para las 24 monedas disponibles
                if (showCurrencyDialog) {
                    var searchQuery by remember { mutableStateOf("") }
                    val filteredCurrencies = remember(searchQuery) {
                        if (searchQuery.isBlank()) AppCurrencies.ALL
                        else AppCurrencies.ALL.filter {
                            it.name.contains(searchQuery, ignoreCase = true) ||
                            it.code.contains(searchQuery, ignoreCase = true) ||
                            it.symbol.contains(searchQuery, ignoreCase = true)
                        }
                    }

                    AlertDialog(
                        onDismissRequest = { showCurrencyDialog = false },
                        title = {
                            Text(
                                "Seleccionar Moneda 🌎",
                                fontWeight = FontWeight.Bold,
                                fontFamily = BrandTitleFont,
                                color = Color.White,
                                fontSize = 18.sp
                            )
                        },
                        text = {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(max = 400.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                OutlinedTextField(
                                    value = searchQuery,
                                    onValueChange = { searchQuery = it },
                                    placeholder = { Text("Buscar moneda o país...", color = Color.Gray, fontSize = 12.sp) },
                                    leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = Color.Gray, modifier = Modifier.size(18.dp)) },
                                    singleLine = true,
                                    shape = RoundedCornerShape(10.dp),
                                    colors = OutlinedTextFieldDefaults.colors(
                                        focusedBorderColor = Emerald500,
                                        unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                                        focusedTextColor = Color.White,
                                        unfocusedTextColor = Color.White
                                    ),
                                    modifier = Modifier.fillMaxWidth()
                                )

                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .verticalScroll(rememberScrollState()),
                                    verticalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    filteredCurrencies.forEach { curr ->
                                        val isSelected = selectedCurrency.equals(curr.code, ignoreCase = true)
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clip(RoundedCornerShape(10.dp))
                                                .background(
                                                    if (isSelected) Emerald500.copy(alpha = 0.15f)
                                                    else Color.Transparent
                                                )
                                                .clickable {
                                                    selectedCurrency = curr.code
                                                    showCurrencyDialog = false
                                                }
                                                .padding(horizontal = 10.dp, vertical = 8.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.SpaceBetween
                                        ) {
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                                            ) {
                                                Text(curr.flag, fontSize = 20.sp)
                                                Column {
                                                    Text(
                                                        text = "${curr.code} — ${curr.name}",
                                                        color = if (isSelected) Emerald500 else Color.White,
                                                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                                                        fontSize = 13.sp
                                                    )
                                                    Text(
                                                        text = "Símbolo: ${curr.symbol}",
                                                        color = Color.White.copy(alpha = 0.5f),
                                                        fontSize = 11.sp
                                                    )
                                                }
                                            }
                                            if (isSelected) {
                                                Icon(
                                                    imageVector = Icons.Default.Check,
                                                    contentDescription = null,
                                                    tint = Emerald500,
                                                    modifier = Modifier.size(18.dp)
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        },
                        confirmButton = {},
                        dismissButton = {
                            TextButton(onClick = { showCurrencyDialog = false }) {
                                Text("Cerrar", color = Color.White.copy(alpha = 0.7f))
                            }
                        },
                        containerColor = Color(0xFF1E293B)
                    )
                }

                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    OutlinedTextField(
                        value = initialBalanceText,
                        onValueChange = { initialBalanceText = it },
                        label = { Text(if (selectedType == AccountType.CREDIT) "Deuda de Tarjeta Actual (Base)" else "Saldo Inicial (Base)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        shape = RoundedCornerShape(12.dp),
                        singleLine = true,
                        enabled = accountToEdit == null,
                        trailingIcon = {
                            IconButton(onClick = { showInitialBalanceInfoDialog = true }) {
                                Icon(
                                    imageVector = Icons.Default.Info,
                                    contentDescription = "Información de Saldo Inicial",
                                    tint = Emerald500
                                )
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = Slate950.copy(alpha = 0.3f),
                            unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                            focusedBorderColor = Emerald500,
                            unfocusedBorderColor = Color.White.copy(alpha = 0.12f),
                            focusedLabelColor = Emerald500,
                            unfocusedLabelColor = Color.White.copy(alpha = 0.4f),
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            disabledContainerColor = Slate950.copy(alpha = 0.25f),
                            disabledBorderColor = Color.White.copy(alpha = 0.08f),
                            disabledLabelColor = Color.White.copy(alpha = 0.35f),
                            disabledTextColor = Color.White.copy(alpha = 0.7f)
                        )
                    )
                    Text(
                        text = if (accountToEdit != null) "💡 Punto de partida inicial fijo al crear la cuenta" else "💡 Punto de partida contable (no genera movimiento en el historial)",
                        color = Color.White.copy(alpha = 0.5f),
                        fontSize = 11.sp,
                        fontFamily = BrandNormalFont,
                        modifier = Modifier.padding(start = 4.dp)
                    )
                }

                if (showInitialBalanceInfoDialog) {
                    AlertDialog(
                        onDismissRequest = { showInitialBalanceInfoDialog = false },
                        title = {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Info,
                                    contentDescription = null,
                                    tint = Emerald500,
                                    modifier = Modifier.size(22.dp)
                                )
                                Text(
                                    text = if (selectedType == AccountType.CREDIT) "Deuda de Tarjeta Base" else "Saldo Inicial de Cuenta",
                                    fontFamily = BrandTitleFont,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 18.sp,
                                    color = Color.White
                                )
                            }
                        },
                        text = {
                            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Text(
                                    text = if (selectedType == AccountType.CREDIT) {
                                        "Es la deuda pendiente con la que comienzas a registrar esta tarjeta de crédito en ControlaT."
                                    } else {
                                        "Es el monto de dinero con el que comienzas a registrar esta cuenta en ControlaT."
                                    },
                                    color = Color.White.copy(alpha = 0.9f),
                                    fontSize = 13.sp,
                                    fontFamily = BrandNormalFont,
                                    lineHeight = 18.sp
                                )
                                Card(
                                    shape = RoundedCornerShape(12.dp),
                                    colors = CardDefaults.cardColors(containerColor = Emerald500.copy(alpha = 0.1f)),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .border(1.dp, Emerald500.copy(alpha = 0.25f), RoundedCornerShape(12.dp))
                                ) {
                                    Column(
                                        modifier = Modifier.padding(12.dp),
                                        verticalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Text(
                                            text = "✨ ¿Cómo funciona?",
                                            color = Emerald500,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 12.sp,
                                            fontFamily = BrandMediumFont
                                        )
                                        Text(
                                            text = "• No crea ninguna transacción en tu historial de movimientos.\n• No altera tus ingresos ni gastos mensuales.\n• Tu saldo actual se calcula sumando y restando tus movimientos a partir de este punto de partida.",
                                            color = Color.White.copy(alpha = 0.85f),
                                            fontSize = 11.sp,
                                            fontFamily = BrandNormalFont,
                                            lineHeight = 16.sp
                                        )
                                    }
                                }
                            }
                        },
                        confirmButton = {
                            Button(
                                onClick = { showInitialBalanceInfoDialog = false },
                                colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                                shape = RoundedCornerShape(10.dp)
                            ) {
                                Text("Entendido", color = Color.White, fontWeight = FontWeight.Bold, fontFamily = BrandMediumFont)
                            }
                        },
                        containerColor = Color(0xFF1E293B),
                        shape = RoundedCornerShape(20.dp),
                        modifier = Modifier.border(1.dp, Color.White.copy(alpha = 0.1f), RoundedCornerShape(20.dp))
                    )
                }

                if (selectedType == AccountType.CREDIT) {
                    OutlinedTextField(
                        value = creditLimitText,
                        onValueChange = { creditLimitText = it },
                        label = { Text("Límite de Crédito") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        shape = RoundedCornerShape(12.dp),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = Slate950.copy(alpha = 0.3f),
                            unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                            focusedBorderColor = Emerald500,
                            unfocusedBorderColor = Color.White.copy(alpha = 0.12f),
                            focusedLabelColor = Emerald500,
                            unfocusedLabelColor = Color.White.copy(alpha = 0.4f),
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White
                        )
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedTextField(
                            value = cutoffDayText,
                            onValueChange = { cutoffDayText = it },
                            label = { Text("Día Corte") },
                            placeholder = { Text("1-31") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            shape = RoundedCornerShape(12.dp),
                            singleLine = true,
                            modifier = Modifier.weight(1f),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = Slate950.copy(alpha = 0.3f),
                                unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                                focusedBorderColor = Emerald500,
                                unfocusedBorderColor = Color.White.copy(alpha = 0.12f),
                                focusedLabelColor = Emerald500,
                                unfocusedLabelColor = Color.White.copy(alpha = 0.4f),
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White
                            )
                        )

                        OutlinedTextField(
                            value = paymentDayText,
                            onValueChange = { paymentDayText = it },
                            label = { Text("Día Pago") },
                            placeholder = { Text("1-31") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            shape = RoundedCornerShape(12.dp),
                            singleLine = true,
                            modifier = Modifier.weight(1f),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = Slate950.copy(alpha = 0.3f),
                                unfocusedContainerColor = Slate950.copy(alpha = 0.2f),
                                focusedBorderColor = Emerald500,
                                unfocusedBorderColor = Color.White.copy(alpha = 0.12f),
                                focusedLabelColor = Emerald500,
                                unfocusedLabelColor = Color.White.copy(alpha = 0.4f),
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White
                            )
                        )
                    }
                }

                Text(
                    text = "Color de la Tarjeta",
                    fontWeight = FontWeight.SemiBold,
                    fontFamily = BrandMediumFont,
                    fontSize = 14.sp,
                    color = Color.White.copy(alpha = 0.8f)
                )
                
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    colors.chunked(6).forEach { rowColors ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            rowColors.forEach { hex ->
                                val color = parseHexColor(hex)
                                val isSelected = selectedColor.equals(hex, ignoreCase = true)
                                Box(
                                    modifier = Modifier
                                        .size(36.dp)
                                        .clip(CircleShape)
                                        .background(color)
                                        .border(
                                            width = if (isSelected) 2.5.dp else 1.dp,
                                            color = if (isSelected) Color.White else Color.White.copy(alpha = 0.15f),
                                            shape = CircleShape
                                        )
                                        .clickable { selectedColor = hex },
                                    contentAlignment = Alignment.Center
                                ) {
                                    if (isSelected) {
                                        Icon(
                                            imageVector = Icons.Default.Check,
                                            contentDescription = "Seleccionado",
                                            tint = Color.White,
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // Toggle Cuenta Predeterminada
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(Slate950.copy(alpha = 0.3f))
                        .border(1.dp, if (isDefault) Color(0xFFF59E0B).copy(alpha = 0.4f) else Color.White.copy(alpha = 0.12f), RoundedCornerShape(12.dp))
                        .clickable { isDefault = !isDefault }
                        .padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(
                            imageVector = if (isDefault) Icons.Filled.Star else Icons.Filled.StarBorder,
                            contentDescription = null,
                            tint = if (isDefault) Color(0xFFFBBF24) else Color.White.copy(alpha = 0.4f),
                            modifier = Modifier.size(20.dp)
                        )
                        Column {
                            Text(
                                text = "Cuenta Predeterminada",
                                color = if (isDefault) Color(0xFFFDE68A) else Color.White,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = BrandMediumFont
                            )
                            Text(
                                text = "Seleccionar automáticamente al registrar gastos",
                                color = Color.White.copy(alpha = 0.5f),
                                fontSize = 10.sp,
                                fontFamily = BrandNormalFont
                            )
                        }
                    }
                    Switch(
                        checked = isDefault,
                        onCheckedChange = { isDefault = it },
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = Color(0xFFFBBF24),
                            checkedTrackColor = Color(0xFFF59E0B).copy(alpha = 0.3f)
                        )
                    )
                }

                if (partnerState.partnerId != null) {
                    Text(
                        text = "Propietario / Tipo de Cuenta",
                        fontWeight = FontWeight.SemiBold,
                        fontFamily = BrandMediumFont,
                        fontSize = 14.sp,
                        color = Color.White.copy(alpha = 0.8f)
                    )
                    
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        val isPersonal = selectedWorld == lat.contro.app.domain.model.WorldType.PERSONAL
                        Card(
                            modifier = Modifier
                                .weight(1f)
                                .clickable { selectedWorld = lat.contro.app.domain.model.WorldType.PERSONAL }
                                .border(
                                    width = if (isPersonal) 1.5.dp else 1.dp,
                                    color = if (isPersonal) Emerald500 else Color.White.copy(alpha = 0.08f),
                                    shape = RoundedCornerShape(14.dp)
                                ),
                            shape = RoundedCornerShape(14.dp),
                            colors = CardDefaults.cardColors(
                                containerColor = if (isPersonal) Emerald500.copy(alpha = 0.08f) else Slate900.copy(alpha = 0.5f)
                            )
                        ) {
                            Column(
                                modifier = Modifier.padding(14.dp),
                                horizontalAlignment = Alignment.Start
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Person,
                                    contentDescription = "Personal",
                                    tint = if (isPersonal) Emerald500 else Color.White.copy(alpha = 0.4f),
                                    modifier = Modifier.size(20.dp)
                                )
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = "Personal",
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = BrandMediumFont,
                                    fontSize = 13.sp,
                                    color = if (isPersonal) Emerald500 else Color.White
                                )
                                Text(
                                    text = "Solo tú (${partnerState.userName})",
                                    fontSize = 10.sp,
                                    fontFamily = BrandNormalFont,
                                    color = Color.White.copy(alpha = 0.5f)
                                )
                            }
                        }

                        val isJoint = selectedWorld == lat.contro.app.domain.model.WorldType.JOINT
                        Card(
                            modifier = Modifier
                                .weight(1f)
                                .clickable { selectedWorld = lat.contro.app.domain.model.WorldType.JOINT }
                                .border(
                                    width = if (isJoint) 1.5.dp else 1.dp,
                                    color = if (isJoint) Emerald500 else Color.White.copy(alpha = 0.08f),
                                    shape = RoundedCornerShape(14.dp)
                                ),
                            shape = RoundedCornerShape(14.dp),
                            colors = CardDefaults.cardColors(
                                containerColor = if (isJoint) Emerald500.copy(alpha = 0.08f) else Slate900.copy(alpha = 0.5f)
                            )
                        ) {
                            Column(
                                modifier = Modifier.padding(14.dp),
                                horizontalAlignment = Alignment.Start
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.People,
                                    contentDescription = "Mancomunada",
                                    tint = if (isJoint) Emerald500 else Color.White.copy(alpha = 0.4f),
                                    modifier = Modifier.size(20.dp)
                                )
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = "Mancomunada",
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = BrandMediumFont,
                                    fontSize = 13.sp,
                                    color = if (isJoint) Emerald500 else Color.White
                                )
                                Text(
                                    text = "Compartida con ${partnerState.partnerName}",
                                    fontSize = 10.sp,
                                    fontFamily = BrandNormalFont,
                                    color = Color.White.copy(alpha = 0.5f)
                                )
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    if (name.isNotBlank()) {
                        val initBalance = initialBalanceText.toDoubleOrNull() ?: 0.0
                        val limit = creditLimitText.toDoubleOrNull() ?: 0.0
                        val cutoff = cutoffDayText.toIntOrNull()
                        val payment = paymentDayText.toIntOrNull()
                        onConfirm(
                            name,
                            selectedType,
                            selectedCurrency,
                            initBalance,
                            limit,
                            cutoff,
                            payment,
                            selectedColor,
                            selectedWorld,
                            isDefault
                        )
                    }
                },
                enabled = name.isNotBlank(),
                colors = ButtonDefaults.buttonColors(
                    containerColor = Emerald500,
                    contentColor = Color.White,
                    disabledContainerColor = Color.White.copy(alpha = 0.05f),
                    disabledContentColor = Color.White.copy(alpha = 0.2f)
                ),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(if (accountToEdit != null) "Actualizar" else "Guardar", fontWeight = FontWeight.Bold, fontFamily = BrandMediumFont)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar", color = Color.White.copy(alpha = 0.6f), fontFamily = BrandMediumFont)
            }
        },
        shape = RoundedCornerShape(24.dp),
        containerColor = Slate900.copy(alpha = 0.95f),
        modifier = Modifier.border(1.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(24.dp))
    )
}

// =====================================================================
// BOTTOM SHEET: DETALLE DE CUENTA CON HISTORIAL DE MOVIMIENTOS
// =====================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AccountDetailBottomSheet(
    account: Account,
    transactions: List<lat.contro.app.domain.model.Transaction>,
    partnerState: PartnerState = PartnerState(),
    isFreeTier: Boolean = false,
    onDismiss: () -> Unit,
    onEditAccount: () -> Unit = {},
    onConvertToPersonal: () -> Unit = {},
    onAdjustBalance: () -> Unit = {},
    onPayCreditCard: (String) -> Unit = {},
    onExportExcel: () -> Unit = {},
    onSetDefault: () -> Unit = {},
    onToggleActive: (Boolean) -> Unit = {},
    onDeleteAccount: () -> Unit = {}
) {
    val isShared = account.isShared == true
    val isOwn = account.userId == partnerState.userId || isShared || partnerState.partnerId == null

    val parsedColor = parseHexColor(account.color)
    val accCurrency = account.currency ?: "PEN"
    val accBalance = account.balance ?: 0.0
    val locale = when (accCurrency) {
        "PEN" -> Locale("es", "PE")
        "USD" -> Locale("en", "US")
        "EUR" -> Locale("de", "DE")
        "ARS" -> Locale("es", "AR")
        "COP" -> Locale("es", "CO")
        "MXN" -> Locale("es", "MX")
        else -> Locale.getDefault()
    }
    val formatter = remember(accCurrency) { NumberFormat.getCurrencyInstance(locale) }

    // Estadísticas de la cuenta
    val totalIncome = transactions.filter { it.type == lat.contro.app.domain.model.TransactionType.INCOME }.sumOf { it.amount }
    val totalExpense = transactions.filter { it.type == lat.contro.app.domain.model.TransactionType.EXPENSE }.sumOf { it.amount }

    var selectedTab by remember { mutableIntStateOf(0) }
    var showDeleteConfirm by remember { mutableStateOf(false) }
    val sheetState = rememberModalBottomSheetState()

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = Color(0xFF0D1117),
        dragHandle = {
            Box(
                modifier = Modifier
                    .padding(top = 12.dp)
                    .width(40.dp)
                    .height(4.dp)
                    .clip(RoundedCornerShape(2.dp))
                    .background(Color.White.copy(alpha = 0.2f))
            )
        }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(bottom = 32.dp)
        ) {
            // ── Header: Tarjeta mini con color de la cuenta ──
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 12.dp)
                    .clip(RoundedCornerShape(20.dp))
                    .background(
                        Brush.linearGradient(
                            colors = listOf(parsedColor.copy(alpha = 0.85f), parsedColor.copy(alpha = 0.5f))
                        )
                    )
                    .border(1.dp, parsedColor.copy(alpha = 0.4f), RoundedCornerShape(20.dp))
                    .padding(18.dp)
            ) {
                Column {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            val icon = when (account.type) {
                                AccountType.DEBIT -> Icons.Filled.Wallet
                                AccountType.CREDIT -> Icons.Filled.CreditCard
                                AccountType.CASH -> Icons.Filled.Payments
                                AccountType.SAVINGS -> Icons.Filled.Savings
                            }
                            val typeLabel = when (account.type) {
                                AccountType.DEBIT -> "Débito"
                                AccountType.CREDIT -> "Crédito"
                                AccountType.CASH -> "Efectivo"
                                AccountType.SAVINGS -> "Ahorros"
                            }
                            Box(
                                modifier = Modifier
                                    .size(28.dp)
                                    .clip(CircleShape)
                                    .background(Color.White.copy(alpha = 0.15f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(icon, contentDescription = null, tint = Color.White, modifier = Modifier.size(14.dp))
                            }
                            Column {
                                Text(account.name, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold, fontFamily = BrandMediumFont)
                                Text(typeLabel.uppercase(), color = Color.White.copy(alpha = 0.6f), fontSize = 9.sp, fontFamily = BrandMediumFont, letterSpacing = 0.5.sp)
                            }
                        }
                        if (isOwn) {
                            Box(
                                modifier = Modifier
                                    .size(28.dp)
                                    .clip(CircleShape)
                                    .background(Color.White.copy(alpha = 0.15f))
                                    .clickable { onEditAccount() },
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Edit,
                                    contentDescription = "Editar",
                                    tint = Color.White,
                                    modifier = Modifier.size(14.dp)
                                )
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(12.dp))
                    Text(formatter.format(accBalance), color = Color.White, fontSize = 28.sp, fontFamily = BrandTitleFont)
                    if (account.type == AccountType.CREDIT && account.creditLimit != null) {
                        Text("Límite: ${formatter.format(account.creditLimit)}", color = Color.White.copy(alpha = 0.6f), fontSize = 12.sp, fontFamily = BrandNormalFont)
                    }
                }
            }

            // ── Banner Solo Lectura si es cuenta personal de la pareja ──
            if (!isOwn) {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 20.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFF8B5CF6).copy(alpha = 0.12f))
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, Color(0xFF8B5CF6).copy(alpha = 0.3f), RoundedCornerShape(12.dp))
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("🔒", fontSize = 16.sp)
                        Text(
                            text = "Cuenta personal de ${partnerState.partnerName ?: "tu pareja"} (Solo lectura)",
                            color = Color(0xFFC084FC),
                            fontSize = 12.sp,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }
                Spacer(modifier = Modifier.height(8.dp))
            }

            // ── Stats: Ingresos vs Egresos ──
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Ingresos
                Card(
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFF10B981).copy(alpha = 0.08f))
                ) {
                    Column(
                        modifier = Modifier.padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            Icon(Icons.Filled.ArrowDownward, contentDescription = null, tint = Color(0xFF10B981), modifier = Modifier.size(13.dp))
                            Text("Ingresos", color = Color(0xFF10B981), fontSize = 11.sp, fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold)
                        }
                        Text(formatter.format(totalIncome), color = Color.White, fontSize = 14.sp, fontFamily = BrandTitleFont)
                    }
                }
                // Egresos
                Card(
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFFEF4444).copy(alpha = 0.08f))
                ) {
                    Column(
                        modifier = Modifier.padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            Icon(Icons.Filled.ArrowUpward, contentDescription = null, tint = Color(0xFFEF4444), modifier = Modifier.size(13.dp))
                            Text("Egresos", color = Color(0xFFEF4444), fontSize = 11.sp, fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold)
                        }
                        Text(formatter.format(totalExpense), color = Color.White, fontSize = 14.sp, fontFamily = BrandTitleFont)
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            // ── Selector de Pestañas (Pill Tabs) ──
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(Color.White.copy(alpha = 0.04f))
                    .border(1.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(14.dp))
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                // Tab 0: Movimientos
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (selectedTab == 0) Emerald500.copy(alpha = 0.18f) else Color.Transparent)
                        .border(
                            width = if (selectedTab == 0) 1.dp else 0.dp,
                            color = if (selectedTab == 0) Emerald500.copy(alpha = 0.5f) else Color.Transparent,
                            shape = RoundedCornerShape(10.dp)
                        )
                        .clickable { selectedTab = 0 }
                        .padding(vertical = 10.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ReceiptLong,
                            contentDescription = null,
                            tint = if (selectedTab == 0) Emerald500 else Color.White.copy(alpha = 0.5f),
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = "Movimientos",
                            color = if (selectedTab == 0) Color.White else Color.White.copy(alpha = 0.5f),
                            fontSize = 13.sp,
                            fontWeight = if (selectedTab == 0) FontWeight.Bold else FontWeight.Medium,
                            fontFamily = BrandMediumFont
                        )
                    }
                }

                // Tab 1: Configuración
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (selectedTab == 1) Emerald500.copy(alpha = 0.18f) else Color.Transparent)
                        .border(
                            width = if (selectedTab == 1) 1.dp else 0.dp,
                            color = if (selectedTab == 1) Emerald500.copy(alpha = 0.5f) else Color.Transparent,
                            shape = RoundedCornerShape(10.dp)
                        )
                        .clickable { selectedTab = 1 }
                        .padding(vertical = 10.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Settings,
                            contentDescription = null,
                            tint = if (selectedTab == 1) Emerald500 else Color.White.copy(alpha = 0.5f),
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = "Configuración",
                            color = if (selectedTab == 1) Color.White else Color.White.copy(alpha = 0.5f),
                            fontSize = 13.sp,
                            fontWeight = if (selectedTab == 1) FontWeight.Bold else FontWeight.Medium,
                            fontFamily = BrandMediumFont
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            // ── CONTENIDO SEGÚN LA PESTAÑA SELECCIONADA ──
            if (selectedTab == 0) {
                // ════════════════════════════════════════════
                // PESTAÑA 1: MOVIMIENTOS Y DETALLES
                // ════════════════════════════════════════════
                Box(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 20.dp, vertical = 2.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                "${transactions.size} movimientos registrados",
                                color = Color.White.copy(alpha = 0.5f),
                                fontSize = 12.sp,
                                fontFamily = BrandNormalFont
                            )
                            
                            if (transactions.isNotEmpty() && !isFreeTier) {
                                Row(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(Color(0xFF10B981).copy(alpha = 0.15f))
                                        .clickable { onExportExcel() }
                                        .padding(horizontal = 10.dp, vertical = 6.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Filled.TableChart,
                                        contentDescription = "Exportar a Excel",
                                        tint = Color(0xFF10B981),
                                        modifier = Modifier.size(14.dp)
                                    )
                                    Text(
                                        text = "Excel",
                                        color = Color(0xFF10B981),
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = BrandMediumFont
                                    )
                                }
                            }
                        }

                        Spacer(modifier = Modifier.height(8.dp))

                        if (transactions.isEmpty()) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 48.dp, horizontal = 20.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Icon(Icons.AutoMirrored.Filled.ReceiptLong, contentDescription = null, tint = Color.White.copy(alpha = 0.2f), modifier = Modifier.size(48.dp))
                                    Text("Sin movimientos aún en esta cuenta", color = Color.White.copy(alpha = 0.4f), fontSize = 13.sp, fontFamily = BrandNormalFont)
                                }
                            }
                        } else {
                            LazyColumn(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 280.dp, max = 460.dp),
                                contentPadding = PaddingValues(
                                    start = 20.dp,
                                    end = 20.dp,
                                    top = 4.dp,
                                    bottom = if (account.type == AccountType.CREDIT && isOwn) 64.dp else 4.dp
                                ),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                items(transactions, key = { it.id }) { tx ->
                                    val isIncome = tx.type == lat.contro.app.domain.model.TransactionType.INCOME
                                    val txColor = if (isIncome) Color(0xFF10B981) else Color(0xFFEF4444)
                                    val sign = if (isIncome) "+" else "-"
                                    val txFormatter = remember(tx.currency ?: accCurrency) {
                                        val txLocale = when (tx.currency ?: accCurrency) {
                                            "PEN" -> Locale("es", "PE")
                                            "USD" -> Locale("en", "US")
                                            "EUR" -> Locale("de", "DE")
                                            else -> Locale.getDefault()
                                        }
                                        NumberFormat.getCurrencyInstance(txLocale)
                                    }

                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(Color.White.copy(alpha = 0.04f))
                                            .border(0.5.dp, Color.White.copy(alpha = 0.06f), RoundedCornerShape(12.dp))
                                            .padding(horizontal = 14.dp, vertical = 12.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.weight(1f)) {
                                            Box(
                                                modifier = Modifier
                                                    .size(36.dp)
                                                    .clip(CircleShape)
                                                    .background(txColor.copy(alpha = 0.12f)),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Icon(
                                                    imageVector = if (isIncome) Icons.Filled.ArrowDownward else Icons.Filled.ArrowUpward,
                                                    contentDescription = null,
                                                    tint = txColor,
                                                    modifier = Modifier.size(16.dp)
                                                )
                                            }
                                            Column {
                                                Text(
                                                    text = tx.description,
                                                    color = Color.White,
                                                    fontSize = 13.sp,
                                                    fontFamily = BrandMediumFont,
                                                    fontWeight = FontWeight.SemiBold,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                                Text(
                                                    text = tx.date,
                                                    color = Color.White.copy(alpha = 0.4f),
                                                    fontSize = 11.sp,
                                                    fontFamily = BrandNormalFont
                                                )
                                            }
                                        }
                                        Text(
                                            text = "$sign${txFormatter.format(tx.amount)}",
                                            color = txColor,
                                            fontSize = 14.sp,
                                            fontWeight = FontWeight.Bold,
                                            fontFamily = BrandTitleFont
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // ── Botón Flotante Pagar Tarjeta (Esquina Inferior Derecha) ──
                    if (account.type == AccountType.CREDIT && isOwn) {
                        ExtendedFloatingActionButton(
                            onClick = { onPayCreditCard(account.id) },
                            modifier = Modifier
                                .align(Alignment.BottomEnd)
                                .padding(end = 20.dp, bottom = 8.dp),
                            containerColor = Color(0xFF3B82F6),
                            contentColor = Color.White,
                            shape = RoundedCornerShape(16.dp),
                            elevation = FloatingActionButtonDefaults.elevation(defaultElevation = 6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.CreditCard,
                                contentDescription = "Pagar Tarjeta",
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "Pagar Tarjeta",
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp
                            )
                        }
                    }
                }
            } else {
                // ════════════════════════════════════════════
                // PESTAÑA 2: CONFIGURACIÓN
                // ════════════════════════════════════════════
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 20.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    if (isOwn) {
                        // ── Botón Ajustar Saldo (Calibrar) ──
                        Button(
                            onClick = onAdjustBalance,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Color(0xFFF59E0B).copy(alpha = 0.15f),
                                contentColor = Color(0xFFFBBF24)
                            ),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFFF59E0B).copy(alpha = 0.4f)),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Tune,
                                contentDescription = "Ajustar Saldo",
                                modifier = Modifier.size(18.dp),
                                tint = Color(0xFFFBBF24)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "AJUSTAR SALDO (CALIBRAR)",
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                letterSpacing = 0.5.sp
                            )
                        }

                        // ── Botón Convertir a Cuenta 100% Personal (si es compartida) ──
                        if (isShared) {
                            Button(
                                onClick = onConvertToPersonal,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(50.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = Color(0xFF2563EB).copy(alpha = 0.2f),
                                    contentColor = Color(0xFF60A5FA)
                                ),
                                border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF3B82F6).copy(alpha = 0.4f)),
                                shape = RoundedCornerShape(14.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Person,
                                    contentDescription = "Convertir a Personal",
                                    modifier = Modifier.size(18.dp),
                                    tint = Color(0xFF60A5FA)
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = "CONVERTIR A CUENTA 100% PERSONAL",
                                    fontFamily = BrandMediumFont,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 11.sp,
                                    letterSpacing = 0.5.sp
                                )
                            }
                        }

                        // ── Toggle Cuenta Predeterminada ──
                        val isDefault = account.isDefault == true
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(if (isDefault) Color(0xFFF59E0B).copy(alpha = 0.1f) else Color.White.copy(alpha = 0.04f))
                                .border(
                                    width = if (isDefault) 1.dp else 0.5.dp,
                                    color = if (isDefault) Color(0xFFF59E0B).copy(alpha = 0.4f) else Color.White.copy(alpha = 0.08f),
                                    shape = RoundedCornerShape(14.dp)
                                )
                                .clickable {
                                    if (!isDefault) {
                                        onSetDefault()
                                    }
                                }
                                .padding(16.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Icon(
                                    imageVector = if (isDefault) Icons.Filled.Star else Icons.Filled.StarBorder,
                                    contentDescription = null,
                                    tint = if (isDefault) Color(0xFFFBBF24) else Color.White.copy(alpha = 0.4f),
                                    modifier = Modifier.size(22.dp)
                                )
                                Column {
                                    Text(
                                        text = "Cuenta Predeterminada",
                                        color = if (isDefault) Color(0xFFFDE68A) else Color.White,
                                        fontSize = 13.sp,
                                        fontFamily = BrandMediumFont,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Text(
                                        text = if (isDefault) "Esta es tu cuenta predeterminada para nuevos gastos" else "Toca para hacerla tu cuenta predeterminada",
                                        color = Color.White.copy(alpha = 0.5f),
                                        fontSize = 11.sp,
                                        fontFamily = BrandNormalFont
                                    )
                                }
                            }
                            if (isDefault) {
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(Color(0xFFF59E0B).copy(alpha = 0.2f))
                                        .padding(horizontal = 8.dp, vertical = 4.dp)
                                ) {
                                    Text(
                                        text = "ACTIVA",
                                        color = Color(0xFFFCD34D),
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = BrandMediumFont
                                    )
                                }
                            } else {
                                Text(
                                    text = "Elegir",
                                    color = Emerald500,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = BrandMediumFont
                                )
                            }
                        }

                        // ── Toggle Cuenta Activa / Inactiva ──
                        val isActive = account.isActive ?: true
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(Color.White.copy(alpha = 0.04f))
                                .border(0.5.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(14.dp))
                                .clickable { onToggleActive(!isActive) }
                                .padding(16.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text("Cuenta Activa", color = Color.White, fontSize = 13.sp, fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold)
                                Text(if (isActive) "Visible para nuevos gastos" else "Oculta, pero mantiene historial", color = Color.White.copy(alpha = 0.5f), fontSize = 11.sp, fontFamily = BrandNormalFont)
                            }
                            Switch(
                                checked = isActive,
                                onCheckedChange = { onToggleActive(it) },
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = Emerald500,
                                    checkedTrackColor = Emerald500.copy(alpha = 0.3f)
                                )
                            )
                        }

                        // ── Botón Eliminar Cuenta (Solo si no tiene movimientos) ──
                        if (transactions.isEmpty()) {
                            Spacer(modifier = Modifier.height(4.dp))
                            Button(
                                onClick = { showDeleteConfirm = true },
                                modifier = Modifier.fillMaxWidth().height(50.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444).copy(alpha = 0.15f), contentColor = Color(0xFFEF4444)),
                                shape = RoundedCornerShape(14.dp)
                            ) {
                                Icon(Icons.Filled.Delete, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Eliminar Cuenta Definitivamente", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                            }
                        }
                    } else {
                        // Modo Solo Lectura (Cuenta de la pareja)
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(Color.White.copy(alpha = 0.04f))
                                .border(1.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(14.dp))
                                .padding(20.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Lock,
                                    contentDescription = null,
                                    tint = Color(0xFFC084FC),
                                    modifier = Modifier.size(32.dp)
                                )
                                Text(
                                    text = "Ajustes bloqueados",
                                    color = Color.White,
                                    fontFamily = BrandMediumFont,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 14.sp
                                )
                                Text(
                                    text = "Esta cuenta es personal de tu pareja. Solo su dueño puede calibrar el saldo o modificar su configuración.",
                                    color = Color.White.copy(alpha = 0.6f),
                                    fontFamily = BrandNormalFont,
                                    fontSize = 12.sp,
                                    textAlign = TextAlign.Center
                                )
                            }
                        }
                    }
                }
            }

            // ── Dialog de confirmación para eliminar cuenta ──
            if (showDeleteConfirm) {
                AlertDialog(
                    onDismissRequest = { showDeleteConfirm = false },
                    title = { Text("¿Eliminar ${account.name}?", color = Color.White, fontFamily = BrandTitleFont) },
                    text = { Text("Esta cuenta no tiene historial, así que puedes borrarla de forma segura. ¿Estás seguro?", color = Color.White.copy(alpha = 0.8f), fontFamily = BrandNormalFont) },
                    confirmButton = {
                        TextButton(onClick = { showDeleteConfirm = false; onDeleteAccount() }) {
                            Text("Eliminar", color = Color(0xFFEF4444), fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold)
                        }
                    },
                    dismissButton = {
                        TextButton(onClick = { showDeleteConfirm = false }) {
                            Text("Cancelar", color = Color.White.copy(alpha = 0.6f))
                        }
                    },
                    containerColor = Slate900
                )
            }
        }
    }
}

@Composable
fun ConvertAccountDialog(
    account: Account,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit
) {
    val accCurrency = account.currency ?: "PEN"
    val locale = when (accCurrency) {
        "PEN" -> Locale("es", "PE")
        "USD" -> Locale("en", "US")
        "EUR" -> Locale("de", "DE")
        "ARS" -> Locale("es", "AR")
        "COP" -> Locale("es", "CO")
        "MXN" -> Locale("es", "MX")
        else -> Locale.getDefault()
    }
    val formatter = remember(accCurrency) { NumberFormat.getCurrencyInstance(locale) }
    val formattedBalance = formatter.format(account.balance ?: 0.0)

    val typeLabel = when (account.type) {
        AccountType.DEBIT -> "Tarjeta de Débito"
        AccountType.CREDIT -> "Tarjeta de Crédito"
        AccountType.CASH -> "Efectivo"
        AccountType.SAVINGS -> "Cuenta de Ahorros"
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.LockOpen,
                    contentDescription = null,
                    tint = Color(0xFF3B82F6),
                    modifier = Modifier.size(24.dp)
                )
                Text(
                    text = "Convertir a Cuenta Personal",
                    fontFamily = BrandTitleFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp,
                    color = Color.White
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
                // Info Box de la Cuenta
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.6f)),
                    border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.1f))
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = account.name,
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandMediumFont,
                            fontSize = 15.sp,
                            color = Color.White
                        )
                        Text(
                            text = "$typeLabel • $accCurrency",
                            fontSize = 12.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.5f)
                        )
                        HorizontalDivider(
                            modifier = Modifier.padding(vertical = 4.dp),
                            color = Color.White.copy(alpha = 0.08f)
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Saldo Actual:",
                                fontSize = 12.sp,
                                fontFamily = BrandMediumFont,
                                color = Color.White.copy(alpha = 0.6f)
                            )
                            Text(
                                text = formattedBalance,
                                fontSize = 15.sp,
                                fontFamily = BrandTitleFont,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                        }
                    }
                }

                // Advertencia de irreversibilidad
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFFF59E0B).copy(alpha = 0.12f)),
                    border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFFF59E0B).copy(alpha = 0.3f))
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Warning,
                                contentDescription = null,
                                tint = Color(0xFFFBBF24),
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = "¿Qué pasará al convertirla?",
                                fontWeight = FontWeight.Bold,
                                fontFamily = BrandMediumFont,
                                fontSize = 13.sp,
                                color = Color(0xFFFDE68A)
                            )
                        }

                        Text(
                            text = "• La cuenta pasará a ser exclusivamente tuya.\n• Todos los movimientos históricos se sumarán a tu historial personal.\n• Esta acción es irreversible: desvincula la cuenta de la pareja anterior de forma definitiva.",
                            fontSize = 11.sp,
                            fontFamily = BrandNormalFont,
                            color = Color(0xFFFDE68A).copy(alpha = 0.9f),
                            lineHeight = 16.sp
                        )
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = onConfirm,
                colors = ButtonDefaults.buttonColors(
                    containerColor = Color(0xFF2563EB),
                    contentColor = Color.White
                ),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(
                    text = "Sí, convertir a Personal",
                    fontWeight = FontWeight.Bold,
                    fontFamily = BrandMediumFont,
                    fontSize = 13.sp
                )
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(
                    text = "Cancelar",
                    color = Color.White.copy(alpha = 0.6f),
                    fontFamily = BrandMediumFont,
                    fontSize = 13.sp
                )
            }
        },
        shape = RoundedCornerShape(24.dp),
        containerColor = Color(0xFF0F172A),
        modifier = Modifier.border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(24.dp))
    )
}

@Composable
fun PausedJointAccountsVaultSection(
    pausedAccounts: List<Account>,
    onAccountClick: (Account) -> Unit,
    onConvertClick: (Account) -> Unit
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(24.dp),
        colors = CardDefaults.cardColors(
            containerColor = Color(0xFF0F172A).copy(alpha = 0.9f)
        ),
        border = androidx.compose.foundation.BorderStroke(
            1.2.dp,
            Brush.linearGradient(
                listOf(
                    Color(0xFFF59E0B).copy(alpha = 0.6f),
                    Color(0xFFD97706).copy(alpha = 0.3f)
                )
            )
        )
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFFF59E0B).copy(alpha = 0.2f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Lock,
                            contentDescription = "Pausa",
                            tint = Color(0xFFF59E0B),
                            modifier = Modifier.size(20.dp)
                        )
                    }
                    Column {
                        Text(
                            text = "Cuentas en Pareja",
                            color = Color.White,
                            fontSize = 16.sp,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Surface(
                                shape = RoundedCornerShape(6.dp),
                                color = Color(0xFFF59E0B).copy(alpha = 0.2f)
                            ) {
                                Text(
                                    text = "EN PAUSA",
                                    color = Color(0xFFFCD34D),
                                    fontSize = 10.sp,
                                    fontFamily = BrandMediumFont,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                )
                            }
                            Text(
                                text = "• ${pausedAccounts.size} ${if (pausedAccounts.size == 1) "cuenta" else "cuentas"}",
                                color = Color.White.copy(alpha = 0.5f),
                                fontSize = 12.sp,
                                fontFamily = BrandNormalFont
                            )
                        }
                    }
                }
            }

            // Explicación
            Text(
                text = "Estas cuentas compartidas se crearon en el mundo pareja. Están congeladas de forma segura. Puedes convertirlas a tu cuenta personal o mantenerlas aquí intactas para cuando vuelvas a ControlaTodo.",
                color = Color.White.copy(alpha = 0.7f),
                fontSize = 12.sp,
                fontFamily = BrandNormalFont,
                lineHeight = 17.sp
            )

            // Lista de cuentas pausadas
            Column(
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                pausedAccounts.forEach { account ->
                    PausedAccountCard(
                        account = account,
                        onClick = { onAccountClick(account) },
                        onConvertClick = { onConvertClick(account) }
                    )
                }
            }
        }
    }
}

@Composable
fun PausedAccountCard(
    account: Account,
    onClick: () -> Unit,
    onConvertClick: () -> Unit
) {
    val accCurrency = account.currency ?: "PEN"
    val accBalance = account.balance ?: 0.0
    val baseColor = parseHexColor(account.color)

    val locale = when (accCurrency) {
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
    val formatter = remember(accCurrency) { NumberFormat.getCurrencyInstance(locale) }

    val icon = when (account.type) {
        AccountType.DEBIT -> Icons.Filled.Wallet
        AccountType.CREDIT -> Icons.Filled.CreditCard
        AccountType.CASH -> Icons.Filled.Payments
        AccountType.SAVINGS -> Icons.Filled.Savings
    }

    val typeLabel = when (account.type) {
        AccountType.DEBIT -> "Débito Compartida"
        AccountType.CREDIT -> "Crédito Compartida"
        AccountType.CASH -> "Efectivo Compartido"
        AccountType.SAVINGS -> "Ahorros Compartidos"
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() },
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(
            containerColor = Color(0xFF1E293B).copy(alpha = 0.75f)
        ),
        border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.08f))
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(CircleShape)
                            .background(baseColor.copy(alpha = 0.25f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = icon,
                            contentDescription = account.name,
                            tint = baseColor,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                    Column {
                        Text(
                            text = account.name,
                            color = Color.White,
                            fontSize = 14.sp,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = typeLabel,
                            color = Color.White.copy(alpha = 0.5f),
                            fontSize = 11.sp,
                            fontFamily = BrandNormalFont
                        )
                    }
                }

                Text(
                    text = formatter.format(accBalance),
                    color = Color.White,
                    fontSize = 15.sp,
                    fontFamily = BrandTitleFont,
                    fontWeight = FontWeight.Bold
                )
            }

            // Botón de conversión
            Button(
                onClick = onConvertClick,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = Color(0xFFD97706)
                ),
                contentPadding = PaddingValues(vertical = 8.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.Person,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(15.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "CONVERTIR A PERSONAL",
                    fontSize = 11.sp,
                    fontFamily = BrandMediumFont,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
            }
        }
    }
}


