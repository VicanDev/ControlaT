package lat.contro.app.ui.tax

import android.widget.Toast
import androidx.compose.animation.*
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.TrendingDown
import androidx.compose.material.icons.automirrored.filled.TrendingUp
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import lat.contro.app.ui.theme.*
import lat.contro.app.ui.auth.*
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TaxCenterScreen(
    onNavigateBack: () -> Unit,
    viewModel: TaxCenterViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    val transactions by viewModel.fiscalTransactions.collectAsState()
    val totalSales by viewModel.totalSales.collectAsState()
    val totalPurchases by viewModel.totalPurchases.collectAsState()
    val selectedDate by viewModel.selectedDate.collectAsState()
    val activeFilter by viewModel.filter.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()
    val accounts by viewModel.accounts.collectAsState()
    val categories by viewModel.categories.collectAsState()
    val userProfile by viewModel.userProfile.collectAsState()
    val userCurrency = userProfile?.currency ?: "PEN"

    var detailTransaction by remember { mutableStateOf<Transaction?>(null) }

    val formattedMonth = remember(selectedDate) {
        selectedDate.format(DateTimeFormatter.ofPattern("MMMM yyyy", Locale("es")))
    }

    val pendingDeclareCount = remember(transactions) {
        transactions.count { it.isDeclared != true }
    }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            TopAppBar(
                title = { Text("Centro de Comprobantes", fontFamily = BrandMediumFont, fontSize = 20.sp, color = Color.White) },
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
                    titleContentColor = Color.White
                ),
                actions = {
                    IconButton(onClick = {
                        if (transactions.isNotEmpty()) {
                            val uri = lat.contro.app.util.ExportHelper.generateTransactionsCsv(
                                context = context,
                                transactions = transactions,
                                accounts = accounts,
                                categories = categories,
                                fileName = "reporte_fiscal_${System.currentTimeMillis()}"
                            )
                            if (uri != null) {
                                lat.contro.app.util.ExportHelper.shareFile(context, uri)
                            } else {
                                Toast.makeText(context, "Error al generar el reporte", Toast.LENGTH_SHORT).show()
                            }
                        } else {
                            Toast.makeText(context, "No hay comprobantes para exportar", Toast.LENGTH_SHORT).show()
                        }
                    }) {
                        Icon(
                            imageVector = Icons.Default.Download,
                            contentDescription = "Exportar Reporte Fiscal",
                            tint = Color.White
                        )
                    }
                }
            )
        }
    ) { padding ->
        AuroraBackground {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .padding(horizontal = 20.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
                contentPadding = PaddingValues(bottom = 32.dp)
            ) {
                // 1. Header Month Selector & Stats
                item {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        // Month Selector
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(20.dp))
                                .background(Color(0xFF0F172A).copy(alpha = 0.82f))
                                .border(1.2.dp, Color.White.copy(alpha = 0.15f), RoundedCornerShape(20.dp))
                                .padding(horizontal = 12.dp, vertical = 6.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            IconButton(onClick = { viewModel.changeMonth(-1) }) {
                                Icon(Icons.Default.ChevronLeft, contentDescription = "Mes anterior", tint = Color.White)
                            }

                            Text(
                                text = formattedMonth.replaceFirstChar { if (it.isLowerCase()) it.titlecase(Locale.getDefault()) else it.toString() },
                                fontFamily = BrandTitleFont,
                                fontSize = 16.sp,
                                color = Color.White
                            )

                            IconButton(onClick = { viewModel.changeMonth(1) }) {
                                Icon(Icons.Default.ChevronRight, contentDescription = "Mes siguiente", tint = Color.White)
                            }
                        }

                        // Status Info Banner
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(20.dp))
                                .background(if (pendingDeclareCount == 0) Emerald500.copy(alpha = 0.1f) else Color(0xFFF59E0B).copy(alpha = 0.1f))
                                .border(1.2.dp, (if (pendingDeclareCount == 0) Emerald500 else Color(0xFFF59E0B)).copy(alpha = 0.4f), RoundedCornerShape(20.dp))
                                .padding(16.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(36.dp)
                                        .clip(CircleShape)
                                        .background((if (pendingDeclareCount == 0) Emerald500 else Color(0xFFF59E0B)).copy(alpha = 0.2f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = if (pendingDeclareCount == 0) Icons.Default.CheckCircle else Icons.Default.Warning,
                                        contentDescription = null,
                                        tint = if (pendingDeclareCount == 0) Emerald500 else Color(0xFFFBBF24),
                                        modifier = Modifier.size(20.dp)
                                    )
                                }

                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = if (pendingDeclareCount == 0) "Todo al día con tus Impuestos" else "Comprobantes por cotejar",
                                        fontFamily = BrandMediumFont,
                                        fontSize = 14.sp,
                                        color = Color.White
                                    )
                                    Text(
                                        text = if (pendingDeclareCount == 0) "Has cotejado todos tus comprobantes este mes." else "Tienes $pendingDeclareCount comprobante(s) pendientes de verificar con tu contador.",
                                        fontFamily = BrandNormalFont,
                                        fontSize = 11.sp,
                                        color = Color.White.copy(alpha = 0.6f)
                                    )
                                }
                            }
                        }
                    }
                }

                // 2. Action: Declare All Button (if any pending)
                if (pendingDeclareCount > 0) {
                    item {
                        Button(
                            onClick = { viewModel.declareAllInMonth() },
                            modifier = Modifier.fillMaxWidth().height(48.dp),
                            shape = RoundedCornerShape(16.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFF59E0B))
                        ) {
                            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Marcar Todos como Cotejados", fontFamily = BrandMediumFont, color = Color.White, fontSize = 14.sp)
                        }
                    }
                }

                // 3. Tax / Financial Metrics Cards
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.fillMaxWidth()) {
                            // Sales
                            Card(
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(20.dp),
                                colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
                                border = androidx.compose.foundation.BorderStroke(1.2.dp, Color.White.copy(alpha = 0.15f)),
                                elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
                            ) {
                                Column(modifier = Modifier.padding(16.dp)) {
                                    pText("VENTAS (INGRESOS)")
                                    Text(
                                        text = AppCurrencies.format(totalSales, userCurrency),
                                        fontFamily = BrandTitleFont,
                                        fontSize = 18.sp,
                                        color = Color.White
                                    )
                                    Text(
                                        text = "${transactions.count { it.type == TransactionType.INCOME }} comprobantes",
                                        fontSize = 10.sp,
                                        color = Emerald500,
                                        fontFamily = BrandMediumFont,
                                        modifier = Modifier.padding(top = 4.dp)
                                    )
                                }
                            }

                            // Purchases
                            Card(
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(20.dp),
                                colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
                                border = androidx.compose.foundation.BorderStroke(1.2.dp, Color.White.copy(alpha = 0.15f)),
                                elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
                            ) {
                                Column(modifier = Modifier.padding(16.dp)) {
                                    pText("COMPRAS (GASTOS)")
                                    Text(
                                        text = AppCurrencies.format(totalPurchases, userCurrency),
                                        fontFamily = BrandTitleFont,
                                        fontSize = 18.sp,
                                        color = Color.White
                                    )
                                    Text(
                                        text = "${transactions.count { it.type == TransactionType.EXPENSE }} comprobantes",
                                        fontSize = 10.sp,
                                        color = Color(0xFFEF4444),
                                        fontFamily = BrandMediumFont,
                                        modifier = Modifier.padding(top = 4.dp)
                                    )
                                }
                            }
                        }

                        // Reconciliation Card (Cotejo Tributario)
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(24.dp),
                            colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
                            border = androidx.compose.foundation.BorderStroke(1.2.dp, (if (pendingDeclareCount == 0) Emerald500 else Color(0xFFF59E0B)).copy(alpha = 0.4f)),
                            elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
                        ) {
                            Box(modifier = Modifier.fillMaxWidth()) {
                                Box(
                                    modifier = Modifier
                                        .matchParentSize()
                                        .background(
                                            Brush.linearGradient(
                                                if (pendingDeclareCount == 0) {
                                                    listOf(Emerald500.copy(alpha = 0.1f), Color.Transparent)
                                                } else {
                                                    listOf(Color(0xFFF59E0B).copy(alpha = 0.1f), Color.Transparent)
                                                }
                                            )
                                        )
                                )

                                Row(
                                    modifier = Modifier.padding(20.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Column {
                                        pText("COTEJO TRIBUTARIO")
                                        Text(
                                            text = "${transactions.size - pendingDeclareCount} / ${transactions.size}",
                                            fontFamily = BrandTitleFont,
                                            fontSize = 24.sp,
                                            color = if (pendingDeclareCount == 0) Emerald500 else Color(0xFFFBBF24)
                                        )
                                        Text(
                                            text = if (pendingDeclareCount == 0) "100% Cotejado y Declarado" else "$pendingDeclareCount comprobantes por cotejar",
                                            fontSize = 10.sp,
                                            color = Color.White.copy(alpha = 0.7f),
                                            fontFamily = BrandNormalFont,
                                            modifier = Modifier.padding(top = 2.dp)
                                        )
                                    }

                                    Box(
                                        modifier = Modifier
                                            .size(44.dp)
                                            .clip(CircleShape)
                                            .background(if (pendingDeclareCount == 0) Emerald500.copy(alpha = 0.2f) else Color(0xFFF59E0B).copy(alpha = 0.2f)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = if (pendingDeclareCount == 0) Icons.Default.CheckCircle else Icons.Default.Warning,
                                            contentDescription = null,
                                            tint = if (pendingDeclareCount == 0) Emerald500 else Color(0xFFFBBF24)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // 4. Filters Segment Button (Todos, Ventas, Compras)
                item {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color.White.copy(alpha = 0.05f))
                            .padding(4.dp)
                    ) {
                        FilterButton(
                            title = "Todos",
                            selected = activeFilter == "all",
                            modifier = Modifier.weight(1f),
                            onClick = { viewModel.setFilter("all") }
                        )
                        FilterButton(
                            title = "Ventas",
                            selected = activeFilter == "sales",
                            modifier = Modifier.weight(1f),
                            onClick = { viewModel.setFilter("sales") }
                        )
                        FilterButton(
                            title = "Compras",
                            selected = activeFilter == "purchases",
                            modifier = Modifier.weight(1f),
                            onClick = { viewModel.setFilter("purchases") }
                        )
                    }
                }

                // 5. Document List
                if (transactions.isEmpty()) {
                    item {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 36.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                "No hay comprobantes para este filtro 🧾",
                                fontSize = 12.sp,
                                fontFamily = BrandMediumFont,
                                color = Color.White.copy(alpha = 0.6f),
                                textAlign = TextAlign.Center
                            )
                        }
                    }
                } else {
                    items(transactions, key = { it.id }) { transaction ->
                        TransactionDocRow(
                            transaction = transaction,
                            currencyCode = userCurrency,
                            onClick = { detailTransaction = transaction }
                        )
                    }
                }
            }

            detailTransaction?.let { tx ->
                DocDetailsDialog(
                    transaction = tx,
                    currencyCode = userCurrency,
                    onDismiss = { detailTransaction = null },
                    onDeclare = {
                        viewModel.declareTransaction(tx)
                        detailTransaction = null
                        Toast.makeText(context, "Comprobante marcado como cotejado", Toast.LENGTH_SHORT).show()
                    }
                )
            }
        }
    }
}

@Composable
fun FilterButton(
    title: String,
    selected: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(if (selected) Slate900 else Color.Transparent)
            .clickable { onClick() }
            .padding(vertical = 8.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = title,
            fontSize = 12.sp,
            fontFamily = BrandMediumFont,
            color = if (selected) Color.White else Color.White.copy(alpha = 0.6f)
        )
    }
}

@Composable
fun TransactionDocRow(
    transaction: Transaction,
    currencyCode: String = "PEN",
    onClick: () -> Unit
) {
    val isIncome = transaction.type == TransactionType.INCOME
    val docName = transaction.documentType?.uppercase(Locale.getDefault()) ?: "DOC"

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() },
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp),
        border = androidx.compose.foundation.BorderStroke(1.2.dp, Color.White.copy(alpha = 0.15f))
    ) {
        Row(
            modifier = Modifier
                .padding(16.dp)
                .fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.weight(1f)
            ) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (isIncome) Color(0xFFD1FAE5) else Color(0xFFF3F4F6)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = if (isIncome) Icons.AutoMirrored.Filled.TrendingUp else Icons.AutoMirrored.Filled.TrendingDown,
                        contentDescription = null,
                        tint = if (isIncome) Emerald700 else Color.Gray,
                        modifier = Modifier.size(18.dp)
                    )
                }

                Spacer(modifier = Modifier.width(12.dp))

                Column {
                    Text(
                        text = transaction.description,
                        fontFamily = BrandMediumFont,
                        fontSize = 14.sp,
                        color = Color.White
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                        modifier = Modifier.padding(top = 2.dp)
                    ) {
                        Text(
                            text = docName,
                            fontSize = 9.sp,
                            fontFamily = BrandMediumFont,
                            color = Emerald500
                        )
                        Text("·", fontSize = 9.sp, color = Color.Gray)
                        Text(
                            text = transaction.date,
                            fontSize = 10.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.6f)
                        )
                    }
                }
            }

            Column(horizontalAlignment = Alignment.End) {
                Text(
                    text = "${if (isIncome) "+" else "-"} ${AppCurrencies.format(transaction.amount, transaction.currency ?: currencyCode)}",
                    fontFamily = BrandTitleFont,
                    fontSize = 14.sp,
                    color = if (isIncome) Emerald500 else Color.White
                )
                
                Spacer(modifier = Modifier.height(4.dp))

                if (transaction.isDeclared == true) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.CheckCircle, contentDescription = null, tint = Emerald500, modifier = Modifier.size(10.dp))
                        Spacer(modifier = Modifier.width(2.dp))
                        Text("Declarado", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Emerald500)
                    }
                } else {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Warning, contentDescription = null, tint = Color(0xFFF59E0B), modifier = Modifier.size(10.dp))
                        Spacer(modifier = Modifier.width(2.dp))
                        Text("Pendiente", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Color(0xFFF59E0B))
                    }
                }
            }
        }
    }
}

@Composable
fun DocDetailsDialog(
    transaction: Transaction,
    currencyCode: String = "PEN",
    onDismiss: () -> Unit,
    onDeclare: () -> Unit
) {
    val isIncome = transaction.type == TransactionType.INCOME

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = "Detalles de Comprobante",
                fontFamily = BrandMediumFont
            )
        },
        text = {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                // Main Info Card
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.05f))
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(
                            text = transaction.description,
                            fontFamily = BrandMediumFont,
                            fontSize = 16.sp,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = "Monto Total: ${AppCurrencies.format(transaction.amount, transaction.currency ?: currencyCode)}",
                            fontFamily = BrandMediumFont,
                            fontSize = 13.sp,
                            color = if (isIncome) Emerald700 else MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.padding(top = 4.dp)
                        )
                    }
                }

                // Grid Details
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    DetailRow(label = "TIPO DOCUMENTO", value = transaction.documentType?.uppercase(Locale.getDefault()) ?: "FACTURA")
                    
                    transaction.documentNumber?.let {
                        DetailRow(label = "SERIE - NÚMERO", value = it, isMono = true)
                    }

                    transaction.ruc?.let {
                        DetailRow(label = "RUC EMISOR", value = it, isMono = true)
                    }

                    transaction.fiscalSocialReason?.let {
                        DetailRow(label = "RAZÓN SOCIAL", value = it)
                    }

                    transaction.fiscalEmissionDate?.let {
                        DetailRow(label = "FECHA EMISIÓN", value = it)
                    }

                    DetailRow(
                        label = "ESTADO FISCAL",
                        value = if (transaction.isDeclared == true) "DECLARADO" else "PENDIENTE",
                        valueColor = if (transaction.isDeclared == true) Emerald700 else Color(0xFFF59E0B)
                    )
                }
            }
        },
        confirmButton = {
            if (transaction.isDeclared != true) {
                Button(
                    onClick = onDeclare,
                    colors = ButtonDefaults.buttonColors(containerColor = Emerald500, contentColor = Color.White),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Text("Marcar Declarado", fontFamily = BrandMediumFont)
                }
            } else {
                Button(
                    onClick = onDismiss,
                    colors = ButtonDefaults.buttonColors(containerColor = Slate900.copy(alpha = 0.1f), contentColor = MaterialTheme.colorScheme.onSurface),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Text("Cerrar", fontFamily = BrandMediumFont)
                }
            }
        },
        dismissButton = {
            if (transaction.isDeclared != true) {
                TextButton(onClick = onDismiss) {
                    Text("Cerrar", color = MaterialTheme.colorScheme.onSurfaceVariant, fontFamily = BrandMediumFont)
                }
            }
        }
    )
}

@Composable
fun DetailRow(
    label: String,
    value: String,
    isMono: Boolean = false,
    valueColor: Color = MaterialTheme.colorScheme.onSurface
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            fontSize = 9.sp,
            fontFamily = BrandMediumFont,
            color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f)
        )
        Text(
            text = value,
            fontSize = 12.sp,
            fontFamily = if (isMono) FontFamily.Monospace else BrandTitleFont,
            color = valueColor
        )
    }
}

@Composable
fun pText(text: String) {
    Text(
        text = text,
        fontSize = 9.sp,
        fontFamily = BrandMediumFont,
        color = Color.White.copy(alpha = 0.5f),
        modifier = Modifier.padding(bottom = 2.dp)
    )
}

private fun borderStroke(width: androidx.compose.ui.unit.Dp, color: Color) =
    androidx.compose.foundation.BorderStroke(width, color)

