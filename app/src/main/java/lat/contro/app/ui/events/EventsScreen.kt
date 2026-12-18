package lat.contro.app.ui.events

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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.unit.DpOffset
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.domain.model.Event
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import lat.contro.app.ui.dashboard.PartnerState
import lat.contro.app.ui.theme.*
import lat.contro.app.ui.auth.*
import lat.contro.app.ui.transaction.getCategoryIcon
import lat.contro.app.ui.transaction.parseHexColor
import java.time.LocalDate
import java.util.Calendar
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EventsScreen(
    onNavigateBack: () -> Unit,
    onNavigateToNewTransaction: (String?, String?) -> Unit,
    viewModel: EventsViewModel = hiltViewModel()
) {
    val eventsWithStats by viewModel.eventsWithStats.collectAsState()
    val partnerState by viewModel.partnerState.collectAsState()
    val identityFilter by viewModel.identityFilter.collectAsState()
    val allTransactions by viewModel.transactions.collectAsState()
    val accounts by viewModel.accounts.collectAsState()

    var showCreateDialog by remember { mutableStateOf(false) }
    var selectedEventWithStats by remember { mutableStateOf<EventWithStats?>(null) }
    var showEditDialog by remember { mutableStateOf<Event?>(null) }
    var showDeleteConfirm by remember { mutableStateOf<Event?>(null) }

    val isJointMode = partnerState.partnerId != null

    // Trigger mission check when viewing this screen
    DisposableEffect(Unit) {
        viewModel.visitEventsModule()
        onDispose {}
    }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = "Eventos y Proyectos",
                            fontFamily = BrandMediumFont,
                            fontSize = 20.sp,
                            color = Color.White
                        )
                        Text(
                            text = "Agrupa y controla gastos especiales 🚀",
                            fontSize = 12.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.6f)
                        )
                    }
                },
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
                onClick = { showCreateDialog = true },
                containerColor = Emerald500,
                contentColor = Color.White,
                shape = RoundedCornerShape(16.dp)
            ) {
                Icon(Icons.Default.Add, contentDescription = "Nuevo Evento")
            }
        }
    ) { paddingValues ->
        AuroraBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .padding(horizontal = 16.dp)
        ) {
            // Chips de Identidad Dinámicos para Cuentas Mancomunadas
            if (isJointMode) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 8.dp)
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

            Spacer(modifier = Modifier.height(8.dp))

            // Events List
            if (eventsWithStats.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    contentAlignment = Alignment.Center
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Box(
                            modifier = Modifier
                                .size(80.dp)
                                .background(Emerald500.copy(alpha = 0.1f), CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                Icons.Default.Event,
                                contentDescription = "Calendario",
                                tint = Emerald500,
                                modifier = Modifier.size(40.dp)
                            )
                        }
                        Spacer(modifier = Modifier.height(16.dp))
                        Text(
                            text = "No hay proyectos creados",
                            fontFamily = BrandMediumFont,
                            fontSize = 18.sp,
                            color = Color.White
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "Crea un proyecto (viaje, boda, obra) para agrupar gastos.",
                            color = Color.White.copy(alpha = 0.6f),
                            fontFamily = BrandNormalFont,
                            fontSize = 14.sp
                        )
                    }
                }
            } else {
                LazyColumn(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                    contentPadding = PaddingValues(bottom = 80.dp)
                ) {
                    items(eventsWithStats) { item ->
                        EventCard(
                            item = item,
                            partnerState = partnerState,
                            onClick = { selectedEventWithStats = item }
                        )
                    }
                }
            }
        } // Column
        } // AuroraBackground
    }

    // Modal para Ver Detalles de un Evento
    selectedEventWithStats?.let { item ->
        val event = item.event
        val isMine = partnerState.userId.isBlank() || event.userId == partnerState.userId
        val isJointEvent = event.world.equals("joint", ignoreCase = true)
        val isPartnerPersonal = isJointMode && !isMine && !isJointEvent

        val linkedTx = remember(allTransactions, event.id) {
            allTransactions.filter { it.eventId == event.id }
        }
        val context = androidx.compose.ui.platform.LocalContext.current

        AlertDialog(
            onDismissRequest = { selectedEventWithStats = null },
            containerColor = Color(0xFF1E293B),
            shape = RoundedCornerShape(24.dp),
            title = {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Box(
                        modifier = Modifier
                            .size(42.dp)
                            .clip(CircleShape)
                            .background(Emerald500.copy(alpha = 0.2f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(event.icon ?: "📅", fontSize = 22.sp)
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = event.name,
                            fontFamily = BrandTitleFont,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = if (isJointEvent) "👥 Proyecto Compartido" else if (isMine) "👤 Proyecto de ${partnerState.userName}" else "👤 Proyecto de ${partnerState.partnerName ?: "Pareja"}",
                            fontSize = 12.sp,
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
                        .heightIn(max = 420.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    // Banner de Solo Lectura si es proyecto personal de la pareja
                    if (isPartnerPersonal) {
                        Surface(
                            color = Color(0xFF9333EA).copy(alpha = 0.2f),
                            shape = RoundedCornerShape(12.dp),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF9333EA).copy(alpha = 0.4f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(
                                    Icons.Default.Lock,
                                    contentDescription = "Solo lectura",
                                    tint = Color(0xFFC084FC),
                                    modifier = Modifier.size(18.dp)
                                )
                                Text(
                                    text = "🔒 Proyecto personal de ${partnerState.partnerName ?: "tu pareja"} (Solo lectura)",
                                    fontSize = 12.sp,
                                    fontFamily = BrandMediumFont,
                                    color = Color(0xFFE9D5FF)
                                )
                            }
                        }
                    }

                    // Budget Progress detail
                    val budget = event.budget
                    if (budget != null && budget > 0) {
                        val pct = (item.totalSpent / budget).coerceIn(0.0, 1.0)
                        Surface(
                            color = Slate950.copy(alpha = 0.4f),
                            shape = RoundedCornerShape(14.dp),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.08f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(14.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text("Límite de presupuesto:", fontSize = 12.sp, fontFamily = BrandNormalFont, color = Color.White.copy(alpha = 0.6f))
                                    Text("${event.currency} ${"%,.2f".format(Locale.US, budget)}", fontFamily = BrandTitleFont, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                }
                                LinearProgressIndicator(
                                    progress = { pct.toFloat() },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(8.dp)
                                        .clip(RoundedCornerShape(4.dp)),
                                    color = if (pct >= 0.9) Color(0xFFEF4444) else Emerald500,
                                    trackColor = Color.White.copy(alpha = 0.1f)
                                )
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text("Consumido: ${"%.1f".format(Locale.US, pct * 100)}%", fontSize = 11.sp, fontFamily = BrandNormalFont, color = Color.White.copy(alpha = 0.5f))
                                    Text(
                                        text = "${event.currency} ${"%,.2f".format(Locale.US, item.totalSpent)} gastados",
                                        fontFamily = BrandTitleFont,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (pct >= 0.9) Color(0xFFEF4444) else Color(0xFF34D399)
                                    )
                                }
                            }
                        }
                    } else {
                        // Stat values without budget
                        Surface(
                            color = Slate950.copy(alpha = 0.4f),
                            shape = RoundedCornerShape(14.dp),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.08f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(14.dp),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column {
                                    Text("Total Gastado", fontSize = 11.sp, fontFamily = BrandNormalFont, color = Color.White.copy(alpha = 0.6f))
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text("${event.currency} ${"%,.2f".format(Locale.US, item.totalSpent)}", fontFamily = BrandTitleFont, fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color(0xFFF87171))
                                }
                                Column(horizontalAlignment = Alignment.End) {
                                    Text("Total Ingresado", fontSize = 11.sp, fontFamily = BrandNormalFont, color = Color.White.copy(alpha = 0.6f))
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text("${event.currency} ${"%,.2f".format(Locale.US, item.totalIncome)}", fontFamily = BrandTitleFont, fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color(0xFF34D399))
                                }
                            }
                        }
                    }

                    // Date range
                    if (!event.startDate.isNullOrBlank() || !event.endDate.isNullOrBlank()) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.CalendarToday, contentDescription = "Fechas", modifier = Modifier.size(14.dp), tint = Emerald500)
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "Periodo: ${event.startDate ?: "?"} a ${event.endDate ?: "?"}",
                                fontSize = 12.sp,
                                fontFamily = BrandMediumFont,
                                color = Color.White.copy(alpha = 0.7f)
                            )
                        }
                    }

                    // Transactions Subtitle
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Movimientos Asociados (${linkedTx.size})", fontFamily = BrandTitleFont, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = Color.White)
                        if (linkedTx.isNotEmpty()) {
                            IconButton(
                                onClick = { viewModel.exportEventToExcel(context, event.id) },
                                modifier = Modifier
                                    .size(32.dp)
                                    .clip(CircleShape)
                                    .background(Emerald500.copy(alpha = 0.15f))
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.TableChart,
                                    contentDescription = "Exportar a Excel",
                                    tint = Emerald500,
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                        }
                    }

                    if (linkedTx.isEmpty()) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(80.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("Aún no has registrado gastos en este proyecto.", fontSize = 13.sp, fontFamily = BrandNormalFont, color = Color.White.copy(alpha = 0.5f))
                        }
                    } else {
                        LazyColumn(
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            items(linkedTx) { tx ->
                                Card(
                                    modifier = Modifier.fillMaxWidth(),
                                    colors = CardDefaults.cardColors(containerColor = Slate950.copy(alpha = 0.4f)),
                                    shape = RoundedCornerShape(10.dp),
                                    border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.05f))
                                ) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(10.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(tx.description, fontFamily = BrandMediumFont, fontSize = 13.sp, color = Color.White, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                            Text(tx.date, fontSize = 11.sp, fontFamily = BrandNormalFont, color = Color.White.copy(alpha = 0.5f))
                                        }
                                        Text(
                                            text = "${if (tx.type == TransactionType.INCOME) "+" else "-"} ${tx.currency} ${"%,.2f".format(Locale.US, tx.amount)}",
                                            fontFamily = BrandTitleFont,
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = if (tx.type == TransactionType.INCOME) Color(0xFF34D399) else Color(0xFFF87171)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                if (!isPartnerPersonal) {
                    Button(
                        onClick = {
                            selectedEventWithStats = null
                            onNavigateToNewTransaction(null, event.id)
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = Emerald500, contentColor = Color.White),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(Icons.Default.Add, contentDescription = "Registrar Gasto", modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Gasto", fontFamily = BrandMediumFont)
                    }
                }
            },
            dismissButton = {
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                    if (!isPartnerPersonal) {
                        IconButton(onClick = {
                            selectedEventWithStats = null
                            showEditDialog = event
                        }) {
                            Icon(Icons.Default.Edit, contentDescription = "Editar", tint = Color(0xFF34D399))
                        }
                        IconButton(onClick = {
                            selectedEventWithStats = null
                            showDeleteConfirm = event
                        }) {
                            Icon(Icons.Default.Delete, contentDescription = "Eliminar", tint = Color(0xFFF87171))
                        }
                    }
                    TextButton(
                        onClick = { selectedEventWithStats = null },
                        colors = ButtonDefaults.textButtonColors(contentColor = Color.White.copy(alpha = 0.7f))
                    ) {
                        Text("Cerrar", fontFamily = BrandMediumFont)
                    }
                }
            }
        )
    }

    // Modal de Diálogo para Confirmar Borrado
    showDeleteConfirm?.let { event ->
        AlertDialog(
            onDismissRequest = { showDeleteConfirm = null },
            containerColor = Color(0xFF1E293B),
            shape = RoundedCornerShape(24.dp),
            title = {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(Icons.Default.Delete, contentDescription = null, tint = Color(0xFFEF4444))
                    Text("Eliminar Proyecto", fontFamily = BrandTitleFont, fontWeight = FontWeight.Bold, color = Color.White)
                }
            },
            text = {
                Text(
                    "¿Estás seguro de que deseas eliminar \"${event.name}\"? Se desvincularán todas sus transacciones asociadas (pero no se borrarán).",
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.8f)
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.deleteEvent(event.id)
                        showDeleteConfirm = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444), contentColor = Color.White),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text("Eliminar", fontFamily = BrandMediumFont)
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { showDeleteConfirm = null },
                    colors = ButtonDefaults.textButtonColors(contentColor = Color.White.copy(alpha = 0.7f))
                ) {
                    Text("Cancelar", fontFamily = BrandMediumFont)
                }
            }
        )
    }

    // Modal de Creación de Evento
    if (showCreateDialog) {
        EventFormDialog(
            title = "Nuevo Proyecto",
            accounts = accounts,
            partnerState = partnerState,
            onDismiss = { showCreateDialog = false },
            onConfirm = { name, icon, budget, currency, start, end, world ->
                viewModel.createEvent(name, icon, budget, currency, start, end, world)
                showCreateDialog = false
            }
        )
    }

    // Modal de Edición de Evento
    showEditDialog?.let { event ->
        EventFormDialog(
            title = "Editar Proyecto",
            event = event,
            accounts = accounts,
            partnerState = partnerState,
            onDismiss = { showEditDialog = null },
            onConfirm = { name, icon, budget, currency, start, end, world ->
                viewModel.updateEvent(
                    event.copy(
                        name = name,
                        icon = icon,
                        budget = budget,
                        currency = currency,
                        startDate = start,
                        endDate = end,
                        world = world
                    )
                )
                showEditDialog = null
            }
        )
    }
}

@Composable
fun EventCard(
    item: EventWithStats,
    partnerState: PartnerState,
    onClick: () -> Unit
) {
    val event = item.event
    val budget = event.budget
    val progress = if (budget != null && budget > 0) (item.totalSpent / budget).coerceIn(0.0, 1.0) else 0.0

    val isJointMode = partnerState.partnerId != null
    val isMine = partnerState.userId.isBlank() || event.userId == partnerState.userId
    val isJointEvent = event.world.equals("joint", ignoreCase = true)
    val isPartnerPersonal = isJointMode && !isMine && !isJointEvent

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
        border = androidx.compose.foundation.BorderStroke(1.2.dp, Color.White.copy(alpha = 0.15f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // Header Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.weight(1f, fill = false)
                ) {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .background(Emerald500.copy(alpha = 0.1f), RoundedCornerShape(10.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(event.icon ?: "📅", fontSize = 18.sp)
                    }
                    Column {
                        Text(
                            text = event.name,
                            fontFamily = BrandMediumFont,
                            fontSize = 15.sp,
                            color = Color.White,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (isJointMode) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                                modifier = Modifier.padding(top = 2.dp)
                            ) {
                                if (isJointEvent) {
                                    Surface(
                                        color = Color(0xFF6366F1).copy(alpha = 0.15f),
                                        shape = RoundedCornerShape(6.dp)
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
                                        shape = RoundedCornerShape(6.dp)
                                    ) {
                                        Text(
                                            text = "👤 ${partnerState.userName}",
                                            fontSize = 9.sp,
                                            fontFamily = BrandMediumFont,
                                            color = Color(0xFF60A5FA),
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                        )
                                    }
                                } else {
                                    Surface(
                                        color = Color(0xFF9333EA).copy(alpha = 0.15f),
                                        shape = RoundedCornerShape(6.dp)
                                    ) {
                                        Text(
                                            text = "👤 ${partnerState.partnerName ?: "Pareja"}",
                                            fontSize = 9.sp,
                                            fontFamily = BrandMediumFont,
                                            color = Color(0xFFC084FC),
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                        )
                                    }
                                    Surface(
                                        color = Color(0xFF6B7280).copy(alpha = 0.15f),
                                        shape = RoundedCornerShape(6.dp)
                                    ) {
                                        Text(
                                            text = "🔒 Solo lectura",
                                            fontSize = 9.sp,
                                            fontFamily = BrandMediumFont,
                                            color = Color(0xFF9CA3AF),
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
                
                // Active status chip
                Box(
                    modifier = Modifier
                        .background(
                            if (event.status == "active") Emerald500.copy(alpha = 0.1f) else Color.Gray.copy(alpha = 0.1f),
                            RoundedCornerShape(6.dp)
                        )
                        .padding(horizontal = 8.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = if (event.status == "active") "Activo" else "Archivado",
                        fontSize = 10.sp,
                        fontFamily = BrandMediumFont,
                        color = if (event.status == "active") Emerald500 else Color.Gray
                    )
                }
            }

            // Financial stats and progress
            if (budget != null && budget > 0) {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    LinearProgressIndicator(
                        progress = { progress.toFloat() },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(6.dp)
                            .clip(RoundedCornerShape(3.dp)),
                        color = if (progress >= 0.9) MaterialTheme.colorScheme.error else Emerald500,
                        trackColor = MaterialTheme.colorScheme.outline.copy(alpha = 0.2f)
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "${event.currency} ${"%,.2f".format(item.totalSpent)} / ${"%,.2f".format(budget)}",
                            fontSize = 12.sp,
                            fontFamily = BrandMediumFont,
                            color = if (progress >= 0.9) Color(0xFFEF4444) else Color.White
                        )
                        Text(
                            text = "${"%.1f".format(progress * 100)}%",
                            fontSize = 12.sp,
                            fontFamily = BrandTitleFont,
                            color = if (progress >= 0.9) Color(0xFFEF4444) else Emerald500
                        )
                    }
                }
            } else {
                // No budget configured, display spent and income directly
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(6.dp)
                                .background(MaterialTheme.colorScheme.error, CircleShape)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "Gastado: ${event.currency} ${"%,.2f".format(item.totalSpent)}",
                            fontSize = 12.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.8f)
                        )
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(6.dp)
                                .background(Emerald500, CircleShape)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "Ingresos: ${event.currency} ${"%,.2f".format(item.totalIncome)}",
                            fontSize = 12.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.8f)
                        )
                    }
                }
            }

            // Dates range if set
            if (!event.startDate.isNullOrBlank() || !event.endDate.isNullOrBlank()) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(top = 4.dp)
                ) {
                    Icon(
                        Icons.Default.DateRange,
                        contentDescription = "Calendario",
                        modifier = Modifier.size(14.dp),
                        tint = Color.White.copy(alpha = 0.6f)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = "${event.startDate ?: "?"} a ${event.endDate ?: "?"}",
                        fontSize = 11.sp,
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = 0.6f)
                    )
                }
            }
        }
    }
}

@Composable
fun EventFormDialog(
    title: String,
    event: Event? = null,
    accounts: List<Account>,
    partnerState: PartnerState,
    onDismiss: () -> Unit,
    onConfirm: (name: String, icon: String?, budget: Double?, currency: String, start: String?, end: String?, world: String) -> Unit
) {
    var name by remember { mutableStateOf(event?.name ?: "") }
    var icon by remember { mutableStateOf(event?.icon ?: "✈️") }
    var budgetStr by remember { mutableStateOf(event?.budget?.let { if (it > 0) "%.2f".format(Locale.US, it) else "" } ?: "") }
    var currency by remember {
        mutableStateOf(
            event?.currency ?: accounts.firstOrNull()?.currency?.uppercase() ?: "PEN"
        )
    }
    var start by remember { mutableStateOf(event?.startDate ?: "") }
    var end by remember { mutableStateOf(event?.endDate ?: "") }
    var world by remember { mutableStateOf(event?.world ?: "personal") }

    val isJointMode = partnerState.partnerId != null
    var currencyMenuExpanded by remember { mutableStateOf(false) }

    val currenciesToShow = remember(accounts) {
        val userCurrencies = accounts.mapNotNull { it.currency }
            .filter { it.isNotBlank() }
            .map { it.uppercase() }
            .distinct()
        val list = if (userCurrencies.isEmpty()) listOf("PEN", "USD") else userCurrencies
        list.distinct().map { AppCurrencies.findByCode(it) }
    }

    val context = androidx.compose.ui.platform.LocalContext.current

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
                    Text(icon.ifBlank { "📅" }, fontSize = 18.sp)
                }
                Text(
                    text = title,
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
                // Selector de Ámbito (Personal vs Compartido) si tiene cuenta mancomunada
                if (isJointMode) {
                    Column {
                        Text(
                            "¿PARA QUIÉN ES ESTE PROYECTO?",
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

                // Project Name Input
                Column {
                    Text(
                        "NOMBRE DEL PROYECTO",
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
                        placeholder = { Text("Ej. Viaje a Cusco, Fiesta sorpresa...", color = Color.White.copy(alpha = 0.35f)) },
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

                // Emoji and Budget Row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Column(modifier = Modifier.weight(0.32f)) {
                        Text(
                            "ICONO",
                            fontSize = 11.sp,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.6f),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        OutlinedTextField(
                            value = icon,
                            onValueChange = { icon = it },
                            placeholder = { Text("✈️", color = Color.White.copy(alpha = 0.35f)) },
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
                                cursorColor = Emerald500
                            )
                        )
                    }

                    Column(modifier = Modifier.weight(0.68f)) {
                        Text(
                            "PRESUPUESTO TOPE (OPCIONAL)",
                            fontSize = 11.sp,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.6f),
                            letterSpacing = 0.5.sp
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        OutlinedTextField(
                            value = budgetStr,
                            onValueChange = { budgetStr = it },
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
                                if (currencyMenuExpanded) Emerald500 else Color.White.copy(alpha = 0.15f),
                                RoundedCornerShape(14.dp)
                            )
                            .clickable { currencyMenuExpanded = true }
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
                            expanded = currencyMenuExpanded,
                            onDismissRequest = { currencyMenuExpanded = false },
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
                                        currencyMenuExpanded = false
                                    }
                                )
                            }
                        }
                    }
                }

                // Interactive Calendar Date Pickers (Fecha Inicio & Fecha Fin)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    // Start Date
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            "FECHA INICIO",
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
                                    showAndroidDatePicker(context, start) { start = it }
                                }
                                .padding(horizontal = 10.dp),
                            contentAlignment = Alignment.CenterStart
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    modifier = Modifier.weight(1f, fill = false)
                                ) {
                                    Icon(
                                        Icons.Default.CalendarToday,
                                        contentDescription = null,
                                        tint = Emerald500,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Text(
                                        text = if (start.isNotBlank()) start else "Sin definir",
                                        color = if (start.isNotBlank()) Color.White else Color.White.copy(alpha = 0.35f),
                                        fontSize = 12.sp,
                                        fontFamily = BrandMediumFont,
                                        maxLines = 1
                                    )
                                }
                                if (start.isNotBlank()) {
                                    IconButton(
                                        onClick = { start = "" },
                                        modifier = Modifier.size(24.dp)
                                    ) {
                                        Icon(Icons.Default.Close, contentDescription = "Limpiar", tint = Color.White.copy(alpha = 0.6f), modifier = Modifier.size(14.dp))
                                    }
                                }
                            }
                        }
                    }

                    // End Date
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            "FECHA FIN",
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
                                    showAndroidDatePicker(context, end) { end = it }
                                }
                                .padding(horizontal = 10.dp),
                            contentAlignment = Alignment.CenterStart
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    modifier = Modifier.weight(1f, fill = false)
                                ) {
                                    Icon(
                                        Icons.Default.CalendarToday,
                                        contentDescription = null,
                                        tint = Emerald500,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Text(
                                        text = if (end.isNotBlank()) end else "Sin definir",
                                        color = if (end.isNotBlank()) Color.White else Color.White.copy(alpha = 0.35f),
                                        fontSize = 12.sp,
                                        fontFamily = BrandMediumFont,
                                        maxLines = 1
                                    )
                                }
                                if (end.isNotBlank()) {
                                    IconButton(
                                        onClick = { end = "" },
                                        modifier = Modifier.size(24.dp)
                                    ) {
                                        Icon(Icons.Default.Close, contentDescription = "Limpiar", tint = Color.White.copy(alpha = 0.6f), modifier = Modifier.size(14.dp))
                                    }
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
                        onConfirm(
                            name.trim(),
                            icon.ifBlank { "📅" },
                            budgetStr.toDoubleOrNull(),
                            currency,
                            start.ifBlank { null },
                            end.ifBlank { null },
                            world
                        )
                    }
                },
                enabled = name.isNotBlank(),
                colors = ButtonDefaults.buttonColors(containerColor = Emerald500, contentColor = Color.White),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text("Guardar", fontFamily = BrandMediumFont)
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
