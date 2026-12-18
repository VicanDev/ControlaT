package lat.contro.app.ui.shopping

import android.widget.Toast
import androidx.compose.animation.*
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.unit.DpOffset
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.domain.model.*
import lat.contro.app.ui.dashboard.PartnerState
import lat.contro.app.ui.theme.*
import lat.contro.app.ui.stats.components.parseHexColor
import lat.contro.app.ui.stats.components.getEmojiForCategoryIcon
import lat.contro.app.ui.auth.AuroraBackground
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.auth.BrandTitleFont
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Calendar
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ShoppingScreen(
    onNavigateBack: () -> Unit,
    viewModel: ShoppingViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    val isLoading by viewModel.isLoading.collectAsState()
    val lists by viewModel.lists.collectAsState()
    val selectedListId by viewModel.selectedListId.collectAsState()
    val selectedList by viewModel.selectedList.collectAsState()
    val items by viewModel.items.collectAsState()
    val accounts by viewModel.accounts.collectAsState()
    val userCurrencies by viewModel.userCurrencies.collectAsState()
    val categories by viewModel.categories.collectAsState()
    val partnerState by viewModel.partnerState.collectAsState()
    val identityFilter by viewModel.identityFilter.collectAsState()
    val isJointMode = partnerState.partnerId != null

    var searchQuery by remember { mutableStateOf("") }
    var showCreateDialog by remember { mutableStateOf(false) }
    var editingList by remember { mutableStateOf<ShoppingList?>(null) }

    // Dialog state for finalizing list
    var showFinalizeDialog by remember { mutableStateOf<ShoppingList?>(null) }
    // Dialog state for converting individual item to transaction
    var showConvertItemDialog by remember { mutableStateOf<ShoppingItem?>(null) }

    val activeLists = remember(lists, searchQuery) {
        lists.filter { it.status == ShoppingListStatus.ACTIVE && it.name.contains(searchQuery, ignoreCase = true) }
    }
    val completedLists = remember(lists, searchQuery) {
        lists.filter { it.status == ShoppingListStatus.COMPLETED && it.name.contains(searchQuery, ignoreCase = true) }
    }

    val isSelectedMine = selectedList?.userId.isNullOrBlank() || selectedList?.userId == partnerState.userId
    val isSelectedJoint = selectedList?.world.equals("joint", ignoreCase = true)
    val isSelectedReadOnly = isJointMode && !isSelectedMine && !isSelectedJoint
    val isSelectedCompleted = selectedList?.status == ShoppingListStatus.COMPLETED
    val isItemReadOnly = isSelectedReadOnly || isSelectedCompleted

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        text = selectedList?.name ?: "Lista de Compras",
                        fontFamily = BrandMediumFont,
                        color = Color.White,
                        fontSize = 20.sp
                    )
                },
                navigationIcon = {
                    IconButton(onClick = {
                        if (selectedListId != null) {
                            viewModel.selectList(null)
                        } else {
                            onNavigateBack()
                        }
                    }) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Volver",
                            tint = Color.White
                        )
                    }
                },
                actions = {
                    if (selectedList != null) {
                        if (isSelectedCompleted) {
                            Button(
                                onClick = {
                                    viewModel.duplicateList(selectedList!!) {
                                        Toast.makeText(context, "Lista duplicada para volver a comprar 🛒", Toast.LENGTH_SHORT).show()
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = Emerald500,
                                    contentColor = Color.White
                                ),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.padding(end = 8.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Replay,
                                    contentDescription = "Volver a comprar",
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Volver a comprar", fontFamily = BrandMediumFont)
                            }
                        } else if (!isSelectedReadOnly) {
                            IconButton(onClick = {
                                editingList = selectedList
                                showCreateDialog = true
                            }) {
                                Icon(
                                    imageVector = Icons.Default.Edit,
                                    contentDescription = "Editar Bolsa",
                                    tint = Color.White
                                )
                            }
                            if (selectedList?.status == ShoppingListStatus.ACTIVE) {
                                Button(
                                    onClick = { showFinalizeDialog = selectedList },
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = Emerald500,
                                        contentColor = Color.White
                                    ),
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier.padding(end = 8.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.CheckCircle,
                                        contentDescription = "Finalizar",
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Finalizar", fontFamily = BrandMediumFont)
                                }
                            }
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
            if (selectedListId == null) {
                FloatingActionButton(
                    onClick = {
                        editingList = null
                        showCreateDialog = true
                    },
                    containerColor = Emerald500,
                    contentColor = Color.White,
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Icon(Icons.Default.Add, contentDescription = "Nueva Lista")
                }
            }
        }
    ) { paddingValues ->
        AuroraBackground {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
        ) {
            if (isLoading) {
                LinearProgressIndicator(
                    modifier = Modifier
                        .fillMaxWidth()
                        .align(Alignment.TopCenter),
                    color = Emerald500
                )
            }

            if (selectedListId == null) {
                // Lists Overview Screen
                Column(modifier = Modifier.fillMaxSize()) {
                    // Chips de Identidad Dinámicos para Cuentas Mancomunadas
                    if (isJointMode) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 6.dp)
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            val filters = listOf(
                                Triple("all", "TODOS", Emerald500),
                                Triple("mine", partnerState.userName.uppercase(), Color(0xFF2563EB)),
                                Triple("partner", (partnerState.partnerName ?: "Pareja").uppercase(), Color(0xFF9333EA)),
                                Triple("joint", "COMPARTIDO", Color(0xFF6366F1))
                            )

                            filters.forEach { (id, label, color) ->
                                val isSelected = identityFilter == id
                                FilterChip(
                                    selected = isSelected,
                                    onClick = { viewModel.setIdentityFilter(id) },
                                    label = {
                                        Text(
                                            text = when (id) {
                                                "mine", "partner" -> "👤 $label"
                                                "joint" -> "👥 $label"
                                                else -> "🏆 $label"
                                            },
                                            fontFamily = BrandMediumFont,
                                            fontSize = 11.sp
                                        )
                                    },
                                    colors = FilterChipDefaults.filterChipColors(
                                        containerColor = if (isSelected) color.copy(alpha = 0.2f) else Slate900.copy(alpha = 0.4f),
                                        labelColor = if (isSelected) color else Color.White.copy(alpha = 0.6f),
                                        selectedContainerColor = color.copy(alpha = 0.25f),
                                        selectedLabelColor = color
                                    ),
                                    border = FilterChipDefaults.filterChipBorder(
                                        borderColor = if (isSelected) color else Color.White.copy(alpha = 0.1f),
                                        selectedBorderColor = color,
                                        borderWidth = 1.dp,
                                        selectedBorderWidth = 1.5.dp,
                                        enabled = true,
                                        selected = isSelected
                                    ),
                                    shape = RoundedCornerShape(12.dp)
                                )
                            }
                        }
                    }

                    // Search bar
                    OutlinedTextField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 6.dp),
                        placeholder = { Text("Buscar listas de compras...", color = Color.White.copy(alpha = 0.5f)) },
                        leadingIcon = { Icon(Icons.Default.Search, contentDescription = "Buscar", tint = Color.White) },
                        trailingIcon = {
                            if (searchQuery.isNotEmpty()) {
                                IconButton(onClick = { searchQuery = "" }) {
                                    Icon(Icons.Default.Clear, contentDescription = "Limpiar", tint = Color.White)
                                }
                            }
                        },
                        shape = RoundedCornerShape(16.dp),
                        singleLine = true,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = Emerald500,
                            unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White
                        )
                    )

                    // Tab-like structure or single list with sections
                    LazyColumn(
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp),
                        modifier = Modifier.fillMaxSize()
                    ) {
                        if (activeLists.isNotEmpty()) {
                            item {
                                SectionHeader(
                                    title = "Bolsas Activas",
                                    count = activeLists.size,
                                    accentColor = Color(0xFF10B981), // Emerald vibrante
                                    badgeBgColor = Color(0xFF065F46).copy(alpha = 0.5f),
                                    icon = Icons.Default.ShoppingBag
                                )
                            }
                            items(activeLists, key = { it.id }) { list ->
                                ShoppingListCard(
                                    list = list,
                                    partnerState = partnerState,
                                    isJointMode = isJointMode,
                                    onClick = { viewModel.selectList(list.id) },
                                    onEdit = {
                                        editingList = list
                                        showCreateDialog = true
                                    },
                                    onDelete = { viewModel.deleteList(list) }
                                )
                            }
                        }

                        if (completedLists.isNotEmpty()) {
                            item {
                                SectionHeader(
                                    title = "Bolsas Completadas",
                                    count = completedLists.size,
                                    accentColor = Color(0xFF60A5FA), // Azul brillante
                                    badgeBgColor = Color(0xFF1E3A8A).copy(alpha = 0.5f),
                                    icon = Icons.Default.CheckCircle
                                )
                            }
                            items(completedLists, key = { it.id }) { list ->
                                ShoppingListCard(
                                    list = list,
                                    partnerState = partnerState,
                                    isJointMode = isJointMode,
                                    onClick = { viewModel.selectList(list.id) },
                                    onEdit = {
                                        editingList = list
                                        showCreateDialog = true
                                    },
                                    onDelete = { viewModel.deleteList(list) },
                                    onDuplicate = {
                                        viewModel.duplicateList(list) {
                                            Toast.makeText(context, "Lista duplicada para volver a comprar 🛒", Toast.LENGTH_SHORT).show()
                                        }
                                    }
                                )
                            }
                        }

                        if (activeLists.isEmpty() && completedLists.isEmpty()) {
                            item {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 64.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                        Icon(
                                            imageVector = Icons.Default.ShoppingCart,
                                            contentDescription = "Vacío",
                                            tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.5f),
                                            modifier = Modifier.size(72.dp)
                                        )
                                        Spacer(modifier = Modifier.height(16.dp))
                                        Text(
                                            text = "No hay listas de compras",
                                            fontFamily = BrandMediumFont,
                                            color = Color.White
                                        )
                                        Spacer(modifier = Modifier.height(8.dp))
                                        Text(
                                            text = "Crea una nueva lista con el botón +",
                                            fontSize = 14.sp,
                                            fontFamily = BrandNormalFont,
                                            color = Color.White.copy(alpha = 0.7f)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            } else {
                // Shopping Mode Details Screen
                selectedList?.let { currentList ->
                    val groupedItems = remember(items) {
                        items.groupBy { it.category?.name ?: "Sin Categoría" }
                    }

                    Column(modifier = Modifier.fillMaxSize()) {
                        // Banner de Lista Finalizada (Solo Lectura como recibo histórico)
                        if (isSelectedCompleted) {
                            Surface(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 16.dp, vertical = 6.dp),
                                color = Emerald500.copy(alpha = 0.15f),
                                border = BorderStroke(1.dp, Emerald500.copy(alpha = 0.4f)),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Row(
                                    modifier = Modifier.padding(12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.ReceiptLong,
                                        contentDescription = "Recibo histórico",
                                        tint = Emerald500,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Column {
                                        Text(
                                            text = "🧾 Lista finalizada (Solo lectura)",
                                            fontFamily = BrandMediumFont,
                                            fontSize = 12.sp,
                                            color = Color.White
                                        )
                                        Text(
                                            text = "Recibo histórico protegido contra modificaciones.",
                                            fontFamily = BrandNormalFont,
                                            fontSize = 11.sp,
                                            color = Color.White.copy(alpha = 0.7f)
                                        )
                                    }
                                }
                            }
                        } else if (isSelectedReadOnly) {
                            Surface(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 16.dp, vertical = 6.dp),
                                color = Color(0xFF9333EA).copy(alpha = 0.15f),
                                border = BorderStroke(1.dp, Color(0xFF9333EA).copy(alpha = 0.4f)),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Row(
                                    modifier = Modifier.padding(12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Icon(Icons.Default.Lock, contentDescription = "Solo lectura", tint = Color(0xFFC084FC), modifier = Modifier.size(18.dp))
                                    Text(
                                        text = "🔒 Lista personal de ${partnerState.partnerName ?: "tu pareja"} (Solo lectura)",
                                        fontFamily = BrandMediumFont,
                                        fontSize = 12.sp,
                                        color = Color(0xFFE9D5FF)
                                    )
                                }
                            }
                        }

                        // Budget vs Spent Progress Bar Card
                        BudgetSpentCard(list = currentList)

                        Spacer(modifier = Modifier.height(8.dp))

                        // Items list grouped by category
                        LazyColumn(
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxWidth(),
                            contentPadding = PaddingValues(bottom = 80.dp) // padding for input form
                        ) {
                            groupedItems.forEach { (categoryName, itemList) ->
                                item {
                                    CategoryGroupHeader(categoryName = categoryName, count = itemList.size)
                                }
                                items(itemList, key = { it.id }) { item ->
                                    ShoppingItemRow(
                                        item = item,
                                        currency = currentList.currency,
                                        isReadOnly = isItemReadOnly,
                                        onCheckedChange = { isChecked ->
                                            viewModel.toggleItemChecked(item, isChecked)
                                        },
                                        onQuantityChange = { qty ->
                                            viewModel.updateItemQuantity(item, qty)
                                        },
                                        onRealPriceChange = { price ->
                                            viewModel.updateItemRealPrice(item, price)
                                        },
                                        onDelete = {
                                            viewModel.deleteItem(item)
                                        },
                                        onConvertToTx = {
                                            showConvertItemDialog = item
                                        }
                                    )
                                }
                            }

                            if (items.isEmpty()) {
                                item {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(64.dp),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                            Icon(
                                                imageVector = Icons.Default.ProductionQuantityLimits,
                                                contentDescription = "Sin productos",
                                                tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.5f),
                                                modifier = Modifier.size(56.dp)
                                            )
                                            Spacer(modifier = Modifier.height(12.dp))
                                            Text(
                                                "Esta lista no tiene productos",
                                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                fontWeight = FontWeight.Medium
                                            )
                                            Text(
                                                "Utiliza el formulario de abajo para agregar",
                                                fontSize = 12.sp,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f)
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // Floating input form at the bottom
                    if (currentList.status == ShoppingListStatus.ACTIVE && !isSelectedReadOnly) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .align(Alignment.BottomCenter)
                        ) {
                            QuickAddItemForm(
                                currency = currentList.currency,
                                categories = categories,
                                onAddItem = { name, categoryId, qty, estPrice, unit ->
                                    viewModel.addItem(name, categoryId, qty, estPrice, unit)
                                },
                                guessCategory = { name -> viewModel.guessCategoryForName(name) }
                            )
                        }
                    }
                }
            }
        }

        // Dialogs setup
        if (showCreateDialog) {
            ShoppingListUpsertDialog(
                list = editingList,
                userCurrencies = userCurrencies,
                partnerState = partnerState,
                isJointMode = isJointMode,
                onDismiss = {
                    showCreateDialog = false
                    editingList = null
                },
                onConfirm = { name, currency, scheduledDate, world ->
                    if (editingList != null) {
                        viewModel.updateList(editingList!!, name, currency, scheduledDate, world)
                        Toast.makeText(context, "Bolsa de compras actualizada", Toast.LENGTH_SHORT).show()
                    } else {
                        viewModel.createList(name, currency, scheduledDate, world)
                        Toast.makeText(context, "Bolsa de compras creada 🛒", Toast.LENGTH_SHORT).show()
                    }
                    showCreateDialog = false
                    editingList = null
                }
            )
        }

        showFinalizeDialog?.let { listToFinalize ->
            FinalizeShoppingDialog(
                list = listToFinalize,
                accounts = accounts,
                onDismiss = { showFinalizeDialog = null },
                onConfirm = { accountId ->
                    viewModel.finalizeShopping(listToFinalize, accountId)
                    showFinalizeDialog = null
                }
            )
        }

        showConvertItemDialog?.let { itemToConvert ->
            ConvertItemToTransactionDialog(
                item = itemToConvert,
                accounts = accounts,
                onDismiss = { showConvertItemDialog = null },
                onConfirm = { accountId ->
                    viewModel.convertItemToTransaction(itemToConvert, accountId)
                    showConvertItemDialog = null
                }
            )
        }
        }
    }
}

@Composable
fun SectionHeader(
    title: String,
    count: Int,
    accentColor: Color,
    badgeBgColor: Color,
    icon: androidx.compose.ui.graphics.vector.ImageVector
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 4.dp, vertical = 6.dp)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(28.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(accentColor.copy(alpha = 0.18f))
                    .border(1.dp, accentColor.copy(alpha = 0.4f), RoundedCornerShape(8.dp)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = accentColor,
                    modifier = Modifier.size(16.dp)
                )
            }
            Text(
                text = title,
                fontFamily = BrandTitleFont,
                fontWeight = FontWeight.Bold,
                fontSize = 15.sp,
                color = accentColor,
                letterSpacing = 0.3.sp
            )
        }

        Box(
            modifier = Modifier
                .clip(RoundedCornerShape(10.dp))
                .background(badgeBgColor)
                .border(0.8.dp, accentColor.copy(alpha = 0.35f), RoundedCornerShape(10.dp))
                .padding(horizontal = 9.dp, vertical = 3.dp)
        ) {
            Text(
                text = "$count ${if (count == 1) "lista" else "listas"}",
                fontFamily = BrandMediumFont,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = Color.White
            )
        }
    }
}

@Composable
fun ShoppingListCard(
    list: ShoppingList,
    partnerState: PartnerState = PartnerState(),
    isJointMode: Boolean = false,
    onClick: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
    onDuplicate: () -> Unit = {}
) {
    var showDeleteConfirm by remember { mutableStateOf(false) }

    val isMine = list.userId.isBlank() || list.userId == partnerState.userId
    val isJoint = list.world.equals("joint", ignoreCase = true)
    val isPartnerPersonal = isJointMode && !isMine && !isJoint
    val ownerName = if (isMine) partnerState.userName else (partnerState.partnerName ?: "Pareja")

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() },
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(
            containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)
        ),
        border = BorderStroke(1.2.dp, Color.White.copy(alpha = 0.15f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    val statusIcon = if (list.status == ShoppingListStatus.COMPLETED) {
                        Icons.Default.CheckCircle
                    } else {
                        Icons.Default.ShoppingCart
                    }
                    val statusColor = if (list.status == ShoppingListStatus.COMPLETED) {
                        Emerald500
                    } else {
                        MaterialTheme.colorScheme.onSurfaceVariant
                    }
                    Icon(
                        imageVector = statusIcon,
                        contentDescription = list.status.name,
                        tint = statusColor,
                        modifier = Modifier.size(24.dp)
                    )
                    Spacer(modifier = Modifier.width(12.dp))
                    Column {
                        Text(
                            text = list.name,
                            fontFamily = BrandTitleFont,
                            fontSize = 16.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            color = Color.White
                        )
                        if (list.scheduledDate != null) {
                            Text(
                                text = "Programado: ${formatDate(list.scheduledDate)}",
                                fontSize = 12.sp,
                                fontFamily = BrandNormalFont,
                                color = Color.White.copy(alpha = 0.7f)
                            )
                        }
                    }
                }

                if (!isPartnerPersonal) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (list.status == ShoppingListStatus.COMPLETED) {
                            IconButton(onClick = onDuplicate) {
                                Icon(
                                    imageVector = Icons.Default.Replay,
                                    contentDescription = "Volver a comprar",
                                    tint = Emerald500,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        } else {
                            IconButton(onClick = onEdit) {
                                Icon(
                                    imageVector = Icons.Default.Edit,
                                    contentDescription = "Editar lista",
                                    tint = Color(0xFF60A5FA),
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }
                        IconButton(onClick = { showDeleteConfirm = true }) {
                            Icon(
                                imageVector = Icons.Default.Delete,
                                contentDescription = "Borrar lista",
                                tint = MaterialTheme.colorScheme.error.copy(alpha = 0.7f),
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }
                }
            }

            // Insignias de Identidad Mancomunada
            if (isJointMode && list.status != ShoppingListStatus.COMPLETED) {
                Spacer(modifier = Modifier.height(8.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    if (isJoint) {
                        Surface(
                            color = Color(0xFF6366F1).copy(alpha = 0.15f),
                            shape = RoundedCornerShape(6.dp),
                            border = BorderStroke(1.dp, Color(0xFF6366F1).copy(alpha = 0.4f))
                        ) {
                            Text(
                                text = "👥 COMPARTIDO",
                                fontSize = 9.sp,
                                fontFamily = BrandMediumFont,
                                color = Color(0xFF818CF8),
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    } else if (isMine) {
                        Surface(
                            color = Color(0xFF2563EB).copy(alpha = 0.15f),
                            shape = RoundedCornerShape(6.dp),
                            border = BorderStroke(1.dp, Color(0xFF2563EB).copy(alpha = 0.4f))
                        ) {
                            Text(
                                text = "👤 $ownerName",
                                fontSize = 9.sp,
                                fontFamily = BrandMediumFont,
                                color = Color(0xFF60A5FA),
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    } else {
                        Surface(
                            color = Color(0xFF9333EA).copy(alpha = 0.15f),
                            shape = RoundedCornerShape(6.dp),
                            border = BorderStroke(1.dp, Color(0xFF9333EA).copy(alpha = 0.4f))
                        ) {
                            Text(
                                text = "👤 $ownerName",
                                fontSize = 9.sp,
                                fontFamily = BrandMediumFont,
                                color = Color(0xFFC084FC),
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                        Surface(
                            color = Color.White.copy(alpha = 0.08f),
                            shape = RoundedCornerShape(6.dp),
                            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.15f))
                        ) {
                            Text(
                                text = "🔒 Solo lectura",
                                fontSize = 9.sp,
                                fontFamily = BrandMediumFont,
                                color = Color.White.copy(alpha = 0.7f),
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Budget info
            Row(
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = "Presupuesto: ${formatCurrency(list.totalEstimated, list.currency)}",
                    fontSize = 13.sp,
                    fontFamily = BrandMediumFont,
                    color = Color.White.copy(alpha = 0.7f)
                )
                Text(
                    text = "Gasto Real: ${formatCurrency(list.totalReal, list.currency)}",
                    fontSize = 13.sp,
                    fontFamily = BrandTitleFont,
                    color = if (list.totalReal > list.totalEstimated && list.totalEstimated > 0) {
                        MaterialTheme.colorScheme.error
                    } else {
                        Emerald500
                    }
                )
            }

            // Progress Bar (if budget is set)
            if (list.totalEstimated > 0.0) {
                Spacer(modifier = Modifier.height(8.dp))
                val progress = (list.totalReal / list.totalEstimated).toFloat().coerceIn(0f, 1f)
                val progressColor = if (list.totalReal > list.totalEstimated) {
                    MaterialTheme.colorScheme.error
                } else {
                    Emerald500
                }
                LinearProgressIndicator(
                    progress = { progress },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(6.dp)
                        .clip(RoundedCornerShape(3.dp)),
                    color = progressColor,
                    trackColor = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.08f)
                )
            }
        }
    }

    if (showDeleteConfirm) {
        AlertDialog(
            onDismissRequest = { showDeleteConfirm = false },
            containerColor = Color(0xFF1E293B),
            shape = RoundedCornerShape(24.dp),
            title = {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(Icons.Default.Delete, contentDescription = null, tint = Color(0xFFEF4444))
                    Text("Eliminar Lista", fontFamily = BrandTitleFont, fontWeight = FontWeight.Bold, color = Color.White)
                }
            },
            text = {
                Text(
                    "¿Estás seguro de que deseas eliminar la lista \"${list.name}\" y todos sus productos? Esta acción no se puede deshacer.",
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.8f)
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        onDelete()
                        showDeleteConfirm = false
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444), contentColor = Color.White),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text("Eliminar", fontFamily = BrandMediumFont)
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { showDeleteConfirm = false },
                    colors = ButtonDefaults.textButtonColors(contentColor = Color.White.copy(alpha = 0.7f))
                ) {
                    Text("Cancelar", fontFamily = BrandMediumFont)
                }
            }
        )
    }
}

@Composable
fun BudgetSpentCard(list: ShoppingList) {
    val isOverBudget = list.totalReal > list.totalEstimated && list.totalEstimated > 0.0
    val progress = if (list.totalEstimated > 0.0) {
        (list.totalReal / list.totalEstimated).toFloat()
    } else {
        0f
    }
    
    val bgBrush = if (isOverBudget) {
        Brush.verticalGradient(listOf(Color(0xFFEF4444).copy(alpha = 0.1f), Color(0xFF991B1B).copy(alpha = 0.2f)))
    } else {
        Brush.verticalGradient(listOf(Emerald500.copy(alpha = 0.1f), Emerald900.copy(alpha = 0.2f)))
    }

    val textAndIconColor = if (isOverBudget) Color(0xFFEF4444) else Emerald500

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(16.dp),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
        border = BorderStroke(1.2.dp, if (isOverBudget) Color(0xFFEF4444).copy(alpha = 0.5f) else Emerald500.copy(alpha = 0.4f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(
            modifier = Modifier
                .background(bgBrush)
                .padding(20.dp)
        ) {
            Row(
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column {
                    Text(
                        "Presupuesto Estimado",
                        fontSize = 12.sp,
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = 0.7f)
                    )
                    Text(
                        formatCurrency(list.totalEstimated, list.currency),
                        fontSize = 20.sp,
                        fontFamily = BrandTitleFont,
                        color = Color.White
                    )
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text(
                        "Gasto Realizado",
                        fontSize = 12.sp,
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = 0.7f)
                    )
                    Text(
                        formatCurrency(list.totalReal, list.currency),
                        fontSize = 20.sp,
                        fontFamily = BrandTitleFont,
                        color = textAndIconColor
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Interactive Progress bar
            val displayProgress = progress.coerceIn(0f, 1f)
            val progressColor = if (isOverBudget) Color(0xFFEF4444) else Emerald500
            
            Column {
                Row(
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = if (isOverBudget) "¡Presupuesto superado!" else "Consumo del presupuesto",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        color = textAndIconColor
                    )
                    Text(
                        text = "${String.format("%.1f", progress * 100)}%",
                        fontSize = 11.sp,
                        fontFamily = BrandTitleFont,
                        color = textAndIconColor
                    )
                }
                Spacer(modifier = Modifier.height(6.dp))
                LinearProgressIndicator(
                    progress = { displayProgress },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                        .clip(CircleShape),
                    color = progressColor,
                    trackColor = Color.White.copy(alpha = 0.1f)
                )
            }
        }
    }
}

@Composable
fun CategoryGroupHeader(categoryName: String, count: Int) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(Slate900.copy(alpha = 0.4f))
            .padding(horizontal = 16.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        val emoji = when (categoryName.lowercase(Locale.getDefault())) {
            "alimentos" -> "🥦"
            "servicios" -> "⚡"
            "transporte" -> "🚗"
            "salud" -> "💊"
            "entretenimiento" -> "🎬"
            "hogar" -> "🧼"
            else -> "📦"
        }
        Text(
            text = "$emoji $categoryName",
            fontFamily = BrandTitleFont,
            fontSize = 13.sp,
            color = Emerald500,
            modifier = Modifier.weight(1f)
        )
        Text(
            text = "$count ${if (count == 1) "producto" else "productos"}",
            fontSize = 11.sp,
            fontFamily = BrandMediumFont,
            color = Color.White.copy(alpha = 0.7f)
        )
    }
}

@Composable
fun ShoppingItemRow(
    item: ShoppingItem,
    currency: String,
    isReadOnly: Boolean = false,
    onCheckedChange: (Boolean) -> Unit,
    onQuantityChange: (Double) -> Unit,
    onRealPriceChange: (Double) -> Unit,
    onDelete: () -> Unit,
    onConvertToTx: () -> Unit
) {
    var realPriceText by remember(item.realPrice) { 
        mutableStateOf(if (item.realPrice > 0.0) item.realPrice.toString() else "") 
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 6.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(
                if (item.isChecked) Emerald500.copy(alpha = 0.08f) 
                else Color(0xFF0F172A).copy(alpha = 0.82f)
            )
            .border(
                width = 1.2.dp,
                color = if (item.isChecked) Emerald500.copy(alpha = 0.4f) else Color.White.copy(alpha = 0.15f),
                shape = RoundedCornerShape(14.dp)
            )
            .padding(horizontal = 8.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        // 1. Checkbox
        Checkbox(
            checked = item.isChecked,
            onCheckedChange = if (isReadOnly) null else onCheckedChange,
            enabled = !isReadOnly,
            colors = CheckboxDefaults.colors(checkedColor = Emerald500)
        )

        // 2. Item Name & Details
        Column(
            modifier = Modifier
                .weight(1f)
                .padding(end = 4.dp)
        ) {
            Text(
                text = item.name,
                fontFamily = BrandMediumFont,
                fontSize = 15.sp,
                textDecoration = if (item.isChecked) TextDecoration.LineThrough else TextDecoration.None,
                color = if (item.isChecked) Color.White.copy(alpha = 0.5f) else Color.White,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = "Est.: ${formatCurrency(item.estimatedPrice, currency)} / ${item.unit}",
                fontSize = 12.sp,
                fontFamily = BrandNormalFont,
                color = Color.White.copy(alpha = 0.7f)
            )
        }

        // 3. Quantity Controls (- Qty +)
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(end = 4.dp)
        ) {
            if (!isReadOnly) {
                IconButton(
                    onClick = { onQuantityChange(item.quantity - 0.5) },
                    modifier = Modifier.size(28.dp),
                    enabled = item.quantity > 0.5
                ) {
                    Icon(
                        imageVector = Icons.Default.Remove, 
                        contentDescription = "Restar 0.5",
                        modifier = Modifier.size(16.dp),
                        tint = if (item.quantity > 0.5) Emerald500 else Color.Gray.copy(alpha = 0.5f)
                    )
                }
            }
            Text(
                text = if (item.quantity % 1.0 == 0.0) item.quantity.toInt().toString() else item.quantity.toString(),
                fontFamily = BrandTitleFont,
                color = Color.White,
                fontSize = 14.sp,
                modifier = Modifier.padding(horizontal = 4.dp)
            )
            if (!isReadOnly) {
                IconButton(
                    onClick = { onQuantityChange(item.quantity + 0.5) },
                    modifier = Modifier.size(28.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.Add, 
                        contentDescription = "Sumar 0.5",
                        modifier = Modifier.size(16.dp),
                        tint = Emerald500
                    )
                }
            }
        }

        // 4. Real Price Input
        OutlinedTextField(
            value = realPriceText,
            onValueChange = { newValue ->
                if (!isReadOnly && (newValue.isEmpty() || newValue.toDoubleOrNull() != null)) {
                    realPriceText = newValue
                    onRealPriceChange(newValue.toDoubleOrNull() ?: 0.0)
                }
            },
            placeholder = { Text("0.00", fontSize = 12.sp) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            singleLine = true,
            readOnly = isReadOnly,
            enabled = !isReadOnly,
            modifier = Modifier
                .width(72.dp)
                .height(48.dp),
            shape = RoundedCornerShape(8.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = Emerald500,
                unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                focusedTextColor = Color.White,
                unfocusedTextColor = Color.White,
                disabledTextColor = Color.White.copy(alpha = 0.6f),
                disabledBorderColor = Color.White.copy(alpha = 0.08f)
            )
        )

        // 5. Action Buttons (Convert & Delete)
        if (!isReadOnly) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                // Individual checkout as transaction button (enabled if item is checked and has price)
                IconButton(
                    onClick = onConvertToTx,
                    enabled = item.isChecked,
                    modifier = Modifier.size(32.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.ReceiptLong,
                        contentDescription = "Convertir a gasto individual",
                        tint = if (item.isChecked) Emerald500 else Color.White.copy(alpha = 0.3f),
                        modifier = Modifier.size(18.dp)
                    )
                }

                IconButton(
                    onClick = onDelete,
                    modifier = Modifier.size(32.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.DeleteOutline,
                        contentDescription = "Borrar",
                        tint = MaterialTheme.colorScheme.error.copy(alpha = 0.7f),
                        modifier = Modifier.size(18.dp)
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun QuickAddItemForm(
    currency: String = "PEN",
    categories: List<Category>,
    onAddItem: (String, String?, Double, Double, String) -> Unit,
    guessCategory: (String) -> Category?
) {
    var name by remember { mutableStateOf("") }
    var qty by remember { mutableStateOf(1.0) }
    var estPrice by remember { mutableStateOf("") }
    var unit by remember { mutableStateOf("un") }
    var selectedCategory by remember { mutableStateOf<Category?>(null) }
    
    var showCategoryDropdown by remember { mutableStateOf(false) }

    val focusManager = LocalFocusManager.current

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .border(
                1.dp,
                Color.White.copy(alpha = 0.08f),
                RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp)
            ),
        color = Slate900.copy(alpha = 0.95f),
        tonalElevation = 4.dp,
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp)
    ) {
        Column(
            modifier = Modifier
                .navigationBarsPadding()
                .imePadding()
                .padding(horizontal = 14.dp, vertical = 12.dp)
        ) {
            // GUESS CATEGORY CHIP (Auto-categorization feature)
            val suggestedCat = remember(name) { 
                if (name.length > 2) guessCategory(name) else null 
            }
            
            // Auto select category if suggested
            LaunchedEffect(suggestedCat) {
                suggestedCat?.let { selectedCategory = it }
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = "Añadir Producto Rápido",
                    fontFamily = BrandTitleFont,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
                
                if (suggestedCat != null) {
                    AssistChip(
                        onClick = { selectedCategory = suggestedCat },
                        label = { 
                            Text(
                                "Auto: ${getEmojiForCategoryIcon(suggestedCat.icon)} ${suggestedCat.name}".trim(), 
                                fontSize = 11.sp, 
                                fontFamily = BrandMediumFont,
                                color = Emerald400
                            ) 
                        },
                        leadingIcon = { 
                            Icon(
                                Icons.Default.AutoAwesome, 
                                contentDescription = null, 
                                modifier = Modifier.size(12.dp), 
                                tint = Emerald400
                            ) 
                        },
                        colors = AssistChipDefaults.assistChipColors(
                            containerColor = Emerald500.copy(alpha = 0.12f)
                        ),
                        border = BorderStroke(1.dp, Emerald500.copy(alpha = 0.3f)),
                        shape = RoundedCornerShape(8.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            // Row 1: Name + Category Selector
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                // Name Input
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    placeholder = { 
                        Text(
                            "¿Qué vas a comprar?...", 
                            fontSize = 13.sp, 
                            color = Color.White.copy(alpha = 0.45f)
                        ) 
                    },
                    singleLine = true,
                    modifier = Modifier.weight(1.3f),
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Emerald500,
                        unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        focusedContainerColor = Slate800.copy(alpha = 0.6f),
                        unfocusedContainerColor = Slate800.copy(alpha = 0.4f)
                    ),
                    textStyle = LocalTextStyle.current.copy(fontSize = 13.sp, fontFamily = BrandMediumFont)
                )

                // Category Selector with Icon + Colored Badge
                Box(modifier = Modifier.weight(1.1f)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(56.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(Slate800.copy(alpha = 0.6f))
                            .border(
                                1.dp, 
                                if (showCategoryDropdown) Emerald500 else Color.White.copy(alpha = 0.15f), 
                                RoundedCornerShape(12.dp)
                            )
                            .clickable { showCategoryDropdown = true }
                            .padding(horizontal = 10.dp)
                    ) {
                        if (selectedCategory != null) {
                            Box(
                                modifier = Modifier
                                    .size(26.dp)
                                    .clip(CircleShape)
                                    .background(parseHexColor(selectedCategory?.color).copy(alpha = 0.25f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(getEmojiForCategoryIcon(selectedCategory?.icon), fontSize = 12.sp)
                            }
                            Text(
                                text = selectedCategory?.name ?: "",
                                fontFamily = BrandMediumFont,
                                fontSize = 13.sp,
                                color = Color.White,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                        } else {
                            Box(
                                modifier = Modifier
                                    .size(26.dp)
                                    .clip(CircleShape)
                                    .background(Color.White.copy(alpha = 0.08f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Text("📦", fontSize = 12.sp)
                            }
                            Text(
                                text = "Categoría",
                                fontFamily = BrandMediumFont,
                                fontSize = 13.sp,
                                color = Color.White.copy(alpha = 0.5f),
                                modifier = Modifier.weight(1f)
                            )
                        }
                        Icon(
                            Icons.Default.ArrowDropDown,
                            contentDescription = "Seleccionar Categoría",
                            tint = Emerald400,
                            modifier = Modifier.size(20.dp)
                        )
                    }

                    DropdownMenu(
                        expanded = showCategoryDropdown,
                        onDismissRequest = { showCategoryDropdown = false },
                        offset = DpOffset(x = 0.dp, y = 4.dp),
                        modifier = Modifier
                            .widthIn(min = 260.dp, max = 340.dp)
                            .heightIn(max = 280.dp)
                            .background(Color(0xFF0F172A))
                            .border(1.dp, Color.White.copy(alpha = 0.15f), RoundedCornerShape(14.dp))
                    ) {
                        DropdownMenuItem(
                            text = {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(26.dp)
                                            .clip(CircleShape)
                                            .background(Color.White.copy(alpha = 0.1f)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text("📦", fontSize = 12.sp)
                                    }
                                    Text("Sin categoría (Varios)", color = Color.White, fontSize = 13.sp, fontFamily = BrandMediumFont)
                                }
                            },
                            onClick = {
                                selectedCategory = null
                                showCategoryDropdown = false
                            }
                        )
                        categories.filter { it.type == TransactionType.EXPENSE }.forEach { cat ->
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
                                    showCategoryDropdown = false
                                }
                            )
                        }
                        // Espaciador dinámico para que la última categoría NUNCA quede cortada
                        Spacer(modifier = Modifier.height(24.dp))
                    }
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            // Row 2: Estimated Price + Quantity Controls + Add Button
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                // Estimated Price
                OutlinedTextField(
                    value = estPrice,
                    onValueChange = { if (it.isEmpty() || it.toDoubleOrNull() != null) estPrice = it },
                    placeholder = { 
                        Text("Precio Est.", fontSize = 12.sp, color = Color.White.copy(alpha = 0.45f)) 
                    },
                    leadingIcon = {
                        Text(
                            text = currency,
                            fontSize = 11.sp,
                            fontFamily = BrandTitleFont,
                            fontWeight = FontWeight.Bold,
                            color = Emerald400,
                            modifier = Modifier.padding(start = 6.dp)
                        )
                    },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Emerald500,
                        unfocusedBorderColor = Color.White.copy(alpha = 0.15f),
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        focusedContainerColor = Slate800.copy(alpha = 0.6f),
                        unfocusedContainerColor = Slate800.copy(alpha = 0.4f)
                    ),
                    textStyle = LocalTextStyle.current.copy(fontSize = 13.sp, fontFamily = BrandMediumFont)
                )

                // Quantity Controls (- Qty +)
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center,
                    modifier = Modifier
                        .height(56.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(Slate800.copy(alpha = 0.8f))
                        .border(
                            1.dp,
                            Color.White.copy(alpha = 0.18f),
                            RoundedCornerShape(12.dp)
                        )
                        .padding(horizontal = 2.dp)
                ) {
                    IconButton(
                        onClick = { if (qty > 0.5) qty -= 0.5 },
                        modifier = Modifier.size(36.dp),
                        enabled = qty > 0.5
                    ) {
                        Icon(
                            Icons.Default.Remove, 
                            contentDescription = "Restar", 
                            modifier = Modifier.size(18.dp),
                            tint = if (qty > 0.5) Emerald400 else Color.White.copy(alpha = 0.25f)
                        )
                    }
                    Text(
                        text = if (qty % 1.0 == 0.0) qty.toInt().toString() else qty.toString(),
                        fontFamily = BrandTitleFont,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White,
                        modifier = Modifier.padding(horizontal = 4.dp)
                    )
                    IconButton(
                        onClick = { qty += 0.5 },
                        modifier = Modifier.size(36.dp)
                    ) {
                        Icon(
                            Icons.Default.Add, 
                            contentDescription = "Sumar", 
                            modifier = Modifier.size(18.dp),
                            tint = Emerald400
                        )
                    }
                }

                // Add button
                Button(
                    onClick = {
                        if (name.isNotBlank()) {
                            onAddItem(
                                name.trim(),
                                selectedCategory?.id,
                                qty,
                                estPrice.toDoubleOrNull() ?: 0.0,
                                unit
                            )
                            // Reset
                            name = ""
                            qty = 1.0
                            estPrice = ""
                            focusManager.clearFocus()
                        }
                    },
                    enabled = name.isNotBlank(),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Emerald500,
                        disabledContainerColor = Emerald500.copy(alpha = 0.3f),
                        contentColor = Color.White,
                        disabledContentColor = Color.White.copy(alpha = 0.4f)
                    ),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .height(56.dp)
                        .weight(0.9f)
                ) {
                    Text(
                        "Añadir", 
                        fontFamily = BrandMediumFont, 
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ShoppingListUpsertDialog(
    list: ShoppingList? = null,
    userCurrencies: List<String>,
    partnerState: PartnerState = PartnerState(),
    isJointMode: Boolean = false,
    onDismiss: () -> Unit,
    onConfirm: (name: String, currency: String, scheduledDate: String?, world: String) -> Unit
) {
    val isEdit = list != null
    var name by remember { mutableStateOf(list?.name ?: "") }
    var currency by remember {
        mutableStateOf(
            list?.currency ?: (userCurrencies.firstOrNull() ?: "PEN")
        )
    }
    var scheduledDate by remember { mutableStateOf<String?>(list?.scheduledDate?.split("T")?.get(0)) }
    var world by remember { mutableStateOf(list?.world ?: "personal") }
    var showCurrencyDropdown by remember { mutableStateOf(false) }

    val currenciesToShow = remember(userCurrencies, list?.currency) {
        val baseList = userCurrencies.map { it.uppercase() }.toMutableList()
        list?.currency?.let {
            if (it.isNotBlank() && !baseList.contains(it.uppercase())) {
                baseList.add(it.uppercase())
            }
        }
        if (baseList.isEmpty()) baseList.add("PEN")
        baseList.distinct().map { AppCurrencies.findByCode(it) }
    }

    val context = LocalContext.current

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
                        imageVector = if (isEdit) Icons.Default.Edit else Icons.Default.ShoppingCart,
                        contentDescription = null,
                        tint = Emerald500,
                        modifier = Modifier.size(20.dp)
                    )
                }
                Text(
                    if (isEdit) "Editar Bolsa de Compras" else "Nueva Bolsa de Compras",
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
                // Selector de Ámbito (Personal vs Compartido)
                if (isJointMode) {
                    Column {
                        Text(
                            "¿PARA QUIÉN ES ESTA BOLSA?",
                            fontSize = 11.sp,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.6f),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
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
                                        if (isPersonalSelected) Color(0xFF3B82F6)
                                        else Color.White.copy(alpha = 0.1f),
                                        RoundedCornerShape(12.dp)
                                    )
                                    .clickable { world = "personal" }
                                    .padding(vertical = 10.dp, horizontal = 8.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Column(
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.Center
                                ) {
                                    Text(
                                        "👤 Para $myFirstName",
                                        fontFamily = BrandMediumFont,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (isPersonalSelected) Color.White else Color.White.copy(alpha = 0.7f),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        "(Personal)",
                                        fontSize = 10.sp,
                                        color = if (isPersonalSelected) Color(0xFF93C5FD) else Color.White.copy(alpha = 0.4f)
                                    )
                                }
                            }

                            val isJointSelected = world == "joint"
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(
                                        if (isJointSelected) Color(0xFF4F46E5).copy(alpha = 0.35f)
                                        else Slate950.copy(alpha = 0.4f)
                                    )
                                    .border(
                                        1.dp,
                                        if (isJointSelected) Color(0xFF6366F1)
                                        else Color.White.copy(alpha = 0.1f),
                                        RoundedCornerShape(12.dp)
                                    )
                                    .clickable { world = "joint" }
                                    .padding(vertical = 10.dp, horizontal = 8.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Column(
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.Center
                                ) {
                                    Text(
                                        "👥 Para Ambos",
                                        fontFamily = BrandMediumFont,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (isJointSelected) Color.White else Color.White.copy(alpha = 0.7f),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        "(Compartido)",
                                        fontSize = 10.sp,
                                        color = if (isJointSelected) Color(0xFFA5B4FC) else Color.White.copy(alpha = 0.4f)
                                    )
                                }
                            }
                        }
                    }
                }

                // Name Input
                Column {
                    Text(
                        "NOMBRE DE LA BOLSA",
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
                        placeholder = { Text("Ej. Supermercado, Farmacia, Ferretería", color = Color.White.copy(alpha = 0.35f)) },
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

                // Currency Dropdown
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
                            .height(56.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(Slate950.copy(alpha = 0.35f))
                            .border(
                                1.dp,
                                if (showCurrencyDropdown) Emerald500 else Color.White.copy(alpha = 0.15f),
                                RoundedCornerShape(14.dp)
                            )
                            .clickable { showCurrencyDropdown = true }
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
                                Text(currentCurrObj.flag, fontSize = 16.sp)
                                Text(
                                    "${currentCurrObj.code} — ${currentCurrObj.name}",
                                    color = Color.White,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.sp,
                                    fontFamily = BrandMediumFont
                                )
                            }
                            Icon(Icons.Default.ArrowDropDown, contentDescription = null, tint = Emerald500)
                        }

                        DropdownMenu(
                            expanded = showCurrencyDropdown,
                            onDismissRequest = { showCurrencyDropdown = false },
                            offset = DpOffset(x = (-90).dp, y = 4.dp),
                            modifier = Modifier
                                .widthIn(min = 180.dp, max = 240.dp)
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
                                        showCurrencyDropdown = false
                                    }
                                )
                            }
                        }
                    }
                }

                // Date Picker trigger
                Column {
                    Text(
                        "FECHA PROGRAMADA (OPCIONAL)",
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
                                showAndroidDatePicker(context, scheduledDate) { scheduledDate = it }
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
                                    text = scheduledDate?.let { formatDate(it) } ?: "Sin fecha programada",
                                    color = if (scheduledDate != null) Color.White else Color.White.copy(alpha = 0.35f),
                                    fontSize = 13.sp,
                                    fontFamily = BrandMediumFont
                                )
                            }
                            if (scheduledDate != null) {
                                IconButton(
                                    onClick = { scheduledDate = null },
                                    modifier = Modifier.size(28.dp)
                                ) {
                                    Icon(Icons.Default.Close, contentDescription = "Limpiar fecha", tint = Color.White.copy(alpha = 0.6f), modifier = Modifier.size(16.dp))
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
                    if (name.isNotBlank()) {
                        onConfirm(name.trim(), currency, scheduledDate, world)
                    }
                },
                enabled = name.isNotBlank(),
                colors = ButtonDefaults.buttonColors(containerColor = Emerald500, contentColor = Color.White),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(if (isEdit) "Guardar Cambios" else "Crear Bolsa", fontFamily = BrandMediumFont, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(
                onClick = onDismiss,
                colors = ButtonDefaults.textButtonColors(contentColor = Color.White.copy(alpha = 0.7f))
            ) {
                Text("Cancelar", fontFamily = BrandMediumFont)
            }
        }
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FinalizeShoppingDialog(
    list: ShoppingList,
    accounts: List<Account>,
    onDismiss: () -> Unit,
    onConfirm: (String?) -> Unit
) {
    var selectedAccountId by remember { mutableStateOf<String?>(null) }
    var showAccountDropdown by remember { mutableStateOf(false) }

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
                        imageVector = Icons.Default.CheckCircle,
                        contentDescription = null,
                        tint = Emerald500,
                        modifier = Modifier.size(20.dp)
                    )
                }
                Text("Finalizar Compra", fontFamily = BrandTitleFont, fontSize = 18.sp, fontWeight = FontWeight.Bold, color = Color.White)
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
                    text = "¿Deseas finalizar la bolsa de compras \"${list.name}\"?",
                    fontSize = 14.sp,
                    fontFamily = BrandMediumFont,
                    color = Color.White.copy(alpha = 0.9f)
                )
                
                Surface(
                    color = Slate950.copy(alpha = 0.4f),
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.08f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Text(
                            text = "GASTO CONSOLIDADO TOTAL",
                            fontSize = 10.sp,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.5f),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = formatCurrency(list.totalReal, list.currency),
                            fontFamily = BrandTitleFont,
                            color = Emerald500,
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }

                HorizontalDivider(color = Color.White.copy(alpha = 0.1f))

                Column {
                    Text(
                        "CUENTA DE PAGO",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    val selectedAccount = accounts.find { it.id == selectedAccountId }
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(Slate950.copy(alpha = 0.35f))
                            .border(1.dp, if (showAccountDropdown) Emerald500 else Color.White.copy(alpha = 0.15f), RoundedCornerShape(14.dp))
                            .clickable { showAccountDropdown = true }
                            .padding(horizontal = 14.dp, vertical = 12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = selectedAccount?.let { "${it.name} (${formatCurrency(it.balance ?: 0.0, it.currency ?: "PEN")})" } 
                                    ?: "No registrar transacción (Solo completar)",
                                color = if (selectedAccount != null) Color.White else Color(0xFFF87171),
                                fontSize = 13.sp,
                                fontFamily = BrandMediumFont,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                            Icon(Icons.Default.ArrowDropDown, contentDescription = null, tint = Emerald500)
                        }

                        DropdownMenu(
                            expanded = showAccountDropdown,
                            onDismissRequest = { showAccountDropdown = false },
                            modifier = Modifier
                                .widthIn(min = 240.dp, max = 290.dp)
                                .background(Color(0xFF0F172A))
                                .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(12.dp))
                        ) {
                            DropdownMenuItem(
                                text = { Text("No registrar transacción (Solo completar)", color = Color(0xFFF87171), fontSize = 13.sp) },
                                onClick = {
                                    selectedAccountId = null
                                    showAccountDropdown = false
                                }
                            )
                            accounts.forEach { acc ->
                                DropdownMenuItem(
                                    text = { 
                                        Column {
                                            Text(acc.name, color = Color.White, fontSize = 13.sp, fontFamily = BrandMediumFont)
                                            Text("Saldo: ${formatCurrency(acc.balance ?: 0.0, acc.currency ?: "PEN")}", color = Color.White.copy(alpha = 0.5f), fontSize = 11.sp)
                                        }
                                    },
                                    onClick = {
                                        selectedAccountId = acc.id
                                        showAccountDropdown = false
                                    }
                                )
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = { onConfirm(selectedAccountId) },
                colors = ButtonDefaults.buttonColors(containerColor = Emerald500, contentColor = Color.White),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text("Finalizar y Guardar", fontFamily = BrandMediumFont)
            }
        },
        dismissButton = {
            TextButton(
                onClick = onDismiss,
                colors = ButtonDefaults.textButtonColors(contentColor = Color.White.copy(alpha = 0.7f))
            ) {
                Text("Cancelar", fontFamily = BrandMediumFont)
            }
        }
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ConvertItemToTransactionDialog(
    item: ShoppingItem,
    accounts: List<Account>,
    onDismiss: () -> Unit,
    onConfirm: (String) -> Unit
) {
    var selectedAccountId by remember { mutableStateOf("") }
    var showAccountDropdown by remember { mutableStateOf(false) }

    LaunchedEffect(accounts) {
        if (accounts.isNotEmpty() && selectedAccountId.isEmpty()) {
            selectedAccountId = accounts.first().id
        }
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
                        imageVector = Icons.Default.ReceiptLong,
                        contentDescription = null,
                        tint = Emerald500,
                        modifier = Modifier.size(20.dp)
                    )
                }
                Text("Convertir a Gasto Individual", fontFamily = BrandTitleFont, fontSize = 18.sp, fontWeight = FontWeight.Bold, color = Color.White)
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
                val price = if (item.realPrice > 0.0) item.realPrice else item.estimatedPrice
                val total = price * item.quantity
                
                Text(
                    text = "Registrarás la compra de ${item.name} (${item.quantity} ${item.unit}) como una transacción individual en el historial de gastos.",
                    fontSize = 13.sp,
                    fontFamily = BrandMediumFont,
                    color = Color.White.copy(alpha = 0.85f)
                )

                Surface(
                    color = Slate950.copy(alpha = 0.4f),
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.08f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Text(
                            text = "MONTO DE GASTO",
                            fontSize = 10.sp,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.5f),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = formatCurrency(total, "PEN"),
                            fontFamily = BrandTitleFont,
                            color = Emerald500,
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }

                Column {
                    Text(
                        "CUENTA DE ORIGEN",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.6f),
                        letterSpacing = 0.5.sp
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    val selectedAccount = accounts.find { it.id == selectedAccountId }
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(Slate950.copy(alpha = 0.35f))
                            .border(1.dp, if (showAccountDropdown) Emerald500 else Color.White.copy(alpha = 0.15f), RoundedCornerShape(14.dp))
                            .clickable { showAccountDropdown = true }
                            .padding(horizontal = 14.dp, vertical = 12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = selectedAccount?.let { "${it.name} (${formatCurrency(it.balance ?: 0.0, it.currency ?: "PEN")})" } ?: "Seleccionar cuenta",
                                color = if (selectedAccount != null) Color.White else Color.White.copy(alpha = 0.4f),
                                fontSize = 13.sp,
                                fontFamily = BrandMediumFont,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                            Icon(Icons.Default.ArrowDropDown, contentDescription = null, tint = Emerald500)
                        }

                        DropdownMenu(
                            expanded = showAccountDropdown,
                            onDismissRequest = { showAccountDropdown = false },
                            modifier = Modifier
                                .widthIn(min = 240.dp, max = 290.dp)
                                .background(Color(0xFF0F172A))
                                .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(12.dp))
                        ) {
                            accounts.forEach { acc ->
                                DropdownMenuItem(
                                    text = {
                                        Column {
                                            Text(acc.name, color = Color.White, fontSize = 13.sp, fontFamily = BrandMediumFont)
                                            Text("Saldo: ${formatCurrency(acc.balance ?: 0.0, acc.currency ?: "PEN")}", color = Color.White.copy(alpha = 0.5f), fontSize = 11.sp)
                                        }
                                    },
                                    onClick = {
                                        selectedAccountId = acc.id
                                        showAccountDropdown = false
                                    }
                                )
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = { if (selectedAccountId.isNotEmpty()) onConfirm(selectedAccountId) },
                enabled = selectedAccountId.isNotEmpty(),
                colors = ButtonDefaults.buttonColors(containerColor = Emerald500, contentColor = Color.White),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text("Registrar Gasto", fontFamily = BrandMediumFont)
            }
        },
        dismissButton = {
            TextButton(
                onClick = onDismiss,
                colors = ButtonDefaults.textButtonColors(contentColor = Color.White.copy(alpha = 0.7f))
            ) {
                Text("Cancelar", fontFamily = BrandMediumFont)
            }
        }
    )
}

// Format Helpers
private fun formatCurrency(amount: Double, code: String): String {
    return lat.contro.app.domain.model.AppCurrencies.format(amount, code)
}

private val serverFormatter = DateTimeFormatter.ofPattern("yyyy-MM-dd")
private val clientFormatter = DateTimeFormatter.ofPattern("dd 'de' MMMM, yyyy", Locale("es", "ES"))

private fun formatDate(dateStr: String): String {
    return try {
        val parsed = LocalDate.parse(dateStr.split("T")[0], serverFormatter)
        parsed.format(clientFormatter)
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
