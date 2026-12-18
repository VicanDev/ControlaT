package lat.contro.app.ui.stats

import androidx.compose.animation.animateColorAsState
import lat.contro.app.ui.auth.AuroraBackground
import lat.contro.app.ui.auth.BrandTitleFont
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.theme.Slate950
import lat.contro.app.ui.theme.Slate900

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.PieChart
import androidx.compose.material.icons.filled.TrendingDown
import androidx.compose.material.icons.filled.TrendingUp
import androidx.compose.material.icons.filled.Wallet
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Group
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Savings
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Paid
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.ui.stats.components.DonutChart
import lat.contro.app.ui.stats.components.TrendChart
import lat.contro.app.ui.stats.components.parseHexColor
import lat.contro.app.ui.theme.Emerald500
import lat.contro.app.ui.theme.Emerald700
import java.time.format.DateTimeFormatter
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StatsScreen(
    viewModel: StatsViewModel = hiltViewModel()
) {
    val selectedPreset by viewModel.selectedPreset.collectAsState()
    val activeRange by viewModel.activeDateRange.collectAsState()
    val metrics by viewModel.metrics.collectAsState()
    val categoryShares by viewModel.categoryShares.collectAsState()
    val isFreeTier by viewModel.isFreeTier.collectAsState()
    val accountShares by viewModel.accountShares.collectAsState()
    val trendPoints by viewModel.trendPoints.collectAsState()
    val partnerState by viewModel.partnerState.collectAsState()
    val ownerFilter by viewModel.ownerFilter.collectAsState()
    val coupleContribution by viewModel.coupleContribution.collectAsState()
    val vampireExpenses by viewModel.vampireExpenses.collectAsState()
    val activeTransactionsCount by viewModel.activeTransactionsCount.collectAsState()

    val baseCurrency by viewModel.baseCurrency.collectAsState()
    val currencyFilter by viewModel.currencyFilter.collectAsState()
    val availableCurrencies by viewModel.availableCurrencies.collectAsState()
    val displayCurrency by viewModel.displayCurrency.collectAsState()

    val context = androidx.compose.ui.platform.LocalContext.current

    val dateFormatter = DateTimeFormatter.ofPattern("d MMM yyyy", Locale("es", "PE"))
    val activeRangeText = "${activeRange.first.format(dateFormatter)} – ${activeRange.second.format(dateFormatter)}"

    val scrollState = rememberScrollState()
    var showDatePicker by remember { mutableStateOf(false) }

    if (showDatePicker) {
        CustomDateRangePickerDialog(
            onDismiss = { showDatePicker = false },
            onConfirm = { startMillis, endMillis ->
                showDatePicker = false
                if (startMillis != null && endMillis != null) {
                    val start = java.time.Instant.ofEpochMilli(startMillis).atZone(java.time.ZoneId.of("UTC")).toLocalDate()
                    val end = java.time.Instant.ofEpochMilli(endMillis).atZone(java.time.ZoneId.of("UTC")).toLocalDate()
                    viewModel.setCustomRange(start, end)
                }
            }
        )
    }

    AuroraBackground {
        Scaffold(
            containerColor = Color.Transparent,
            topBar = {
                TopAppBar(
                    title = { 
                        Text(
                            "Auditoría Financiera 360°", 
                            fontWeight = FontWeight.ExtraBold,
                            fontFamily = BrandTitleFont,
                            color = Color.White
                        ) 
                    },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = Color.Transparent,
                        titleContentColor = Color.White
                    ),
                    actions = {
                        if (!isFreeTier) {
                            IconButton(onClick = {
                                val uri = lat.contro.app.util.ExportHelper.generateAnalysisPdf(
                                    context = context,
                                    dateRangeText = activeRangeText,
                                    metrics = metrics,
                                    categoryShares = categoryShares,
                                    accountShares = accountShares,
                                    currencyCode = displayCurrency,
                                    fileName = "auditoria_financiera_${System.currentTimeMillis()}"
                                )
                                if (uri != null) {
                                    lat.contro.app.util.ExportHelper.shareFile(context, uri, mimeType = "application/pdf")
                                } else {
                                    android.widget.Toast.makeText(context, "Error al generar el PDF", android.widget.Toast.LENGTH_SHORT).show()
                                }
                            }) {
                                Icon(
                                    imageVector = Icons.Default.Download,
                                    contentDescription = "Exportar a PDF",
                                    tint = Color.White
                                )
                            }
                        }
                    }
                )
            }
        ) { paddingValues ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(paddingValues)
                    .verticalScroll(scrollState)
                    .padding(horizontal = 20.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                // 1. Selector de Presets de Fechas
                PresetSelector(
                    selectedPreset = selectedPreset,
                    onPresetSelected = { viewModel.selectPreset(it) },
                    onCustomClick = { showDatePicker = true }
                )

                // 2. Selector de Moneda (Filtro Multimoneda Dinámico)
                CurrencyFilterSelector(
                    currencyFilter = currencyFilter,
                    baseCurrency = baseCurrency,
                    availableCurrencies = availableCurrencies,
                    onCurrencySelected = { viewModel.setCurrencyFilter(it) }
                )

                // 3. Selector de Titularidad (Solo en Modo Mancomunado)
                if (partnerState.isJoint) {
                    IdentityFilterBar(
                        ownerFilter = ownerFilter,
                        myName = partnerState.userName,
                        partnerName = partnerState.partnerName,
                        onFilterSelected = { viewModel.selectOwnerFilter(it) }
                    )

                    // Banner de Contexto
                    ContextualSecurityBanner(
                        ownerFilter = ownerFilter,
                        myName = partnerState.userName,
                        partnerName = partnerState.partnerName
                    )
                }

                // Texto descriptivo del Rango de Fechas
                Text(
                    text = activeRangeText,
                    fontSize = 13.sp,
                    fontFamily = BrandMediumFont,
                    color = Color.White.copy(alpha = 0.6f),
                    modifier = Modifier.fillMaxWidth(),
                    textAlign = TextAlign.Center
                )

                // Si no hay transacciones en el periodo
                if (activeTransactionsCount == 0) {
                    EmptyPeriodCard()
                }

                // 4. Widget de Distribución y Aportes del Hogar (Cuando se ve el consolidado en pareja)
                if (partnerState.isJoint && ownerFilter == "all" && coupleContribution != null) {
                    CoupleExpensesSection(
                        contribution = coupleContribution!!,
                        myName = partnerState.userName,
                        partnerName = partnerState.partnerName,
                        currencyCode = displayCurrency
                    )
                }

                // 5. Tarjetas de Métricas de Resumen (4 KPIs)
                MetricsSummarySection(
                    metrics = metrics,
                    currencyCode = displayCurrency
                )

                // 6. Gastos Hormiga Detectados
                if (activeTransactionsCount > 0) {
                    VampireExpensesSection(
                        vampires = vampireExpenses,
                        currencyCode = displayCurrency
                    )
                }

                // 7. Gráfico de Evolución Temporal
                TrendChart(
                    trendPoints = trendPoints,
                    currencyCode = displayCurrency
                )

                // 8. Gráfico de Dona por Categorías
                DonutChart(
                    categoryShares = categoryShares,
                    currencyCode = displayCurrency
                )

                // 9. Gastos por Cuenta
                if (accountShares.isNotEmpty()) {
                    AccountExpensesSection(
                        accountShares = accountShares,
                        currencyCode = displayCurrency
                    )
                }

                Spacer(modifier = Modifier.height(100.dp))
            }
        }
    }
}

@Composable
fun CurrencyFilterSelector(
    currencyFilter: String,
    baseCurrency: String,
    availableCurrencies: List<String>,
    onCurrencySelected: (String) -> Unit
) {
    var expanded by remember { mutableStateOf(false) }
    val baseObj = remember(baseCurrency) { AppCurrencies.findByCode(baseCurrency) }
    val otherCurrencies = remember(availableCurrencies, baseCurrency) {
        availableCurrencies.filter { !it.equals(baseCurrency, ignoreCase = true) }
    }

    val selectedLabel = if (currencyFilter == "base") {
        "Mi moneda (${baseObj.symbol})"
    } else {
        val currObj = AppCurrencies.findByCode(currencyFilter)
        "Solo ${currObj.code} (${currObj.symbol})"
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(Color(0xFF0F172A).copy(alpha = 0.82f))
            .border(1.2.dp, Color.White.copy(alpha = 0.15f), RoundedCornerShape(16.dp))
            .padding(horizontal = 14.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Icon(
                imageVector = Icons.Default.Paid,
                contentDescription = null,
                tint = Emerald500,
                modifier = Modifier.size(18.dp)
            )
            Text(
                text = "VER EN:",
                fontSize = 11.sp,
                fontFamily = BrandTitleFont,
                fontWeight = FontWeight.Bold,
                color = Color.White.copy(alpha = 0.6f)
            )
        }

        Box {
            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(if (currencyFilter != "base") Emerald500.copy(alpha = 0.2f) else Color.White.copy(alpha = 0.08f))
                    .border(
                        1.dp,
                        if (currencyFilter != "base") Emerald500.copy(alpha = 0.4f) else Color.White.copy(alpha = 0.12f),
                        RoundedCornerShape(10.dp)
                    )
                    .clickable { expanded = true }
                    .padding(horizontal = 12.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = selectedLabel,
                    fontSize = 12.sp,
                    fontFamily = BrandMediumFont,
                    fontWeight = FontWeight.Bold,
                    color = if (currencyFilter != "base") Emerald500 else Color.White
                )
                Icon(
                    imageVector = Icons.Default.ArrowDropDown,
                    contentDescription = null,
                    tint = if (currencyFilter != "base") Emerald500 else Color.White.copy(alpha = 0.7f),
                    modifier = Modifier.size(16.dp)
                )
            }

            DropdownMenu(
                expanded = expanded,
                onDismissRequest = { expanded = false },
                modifier = Modifier
                    .background(Slate950)
                    .border(1.dp, Color.White.copy(alpha = 0.1f), RoundedCornerShape(12.dp))
            ) {
                // Opción Principal: Mi moneda base (con conversión dinámica de todas las cuentas/movimientos)
                DropdownMenuItem(
                    text = {
                        Column {
                            Text(
                                text = "Mi moneda (${baseObj.symbol}) · ${baseObj.name}",
                                fontFamily = BrandMediumFont,
                                fontWeight = if (currencyFilter == "base") FontWeight.Bold else FontWeight.Normal,
                                color = if (currencyFilter == "base") Emerald500 else Color.White,
                                fontSize = 13.sp
                            )
                            Text(
                                text = "Conversión universal consolidada",
                                fontFamily = BrandNormalFont,
                                fontSize = 10.sp,
                                color = Color.White.copy(alpha = 0.45f)
                            )
                        }
                    },
                    onClick = {
                        onCurrencySelected("base")
                        expanded = false
                    },
                    leadingIcon = {
                        Text(text = baseObj.flag, fontSize = 16.sp)
                    }
                )

                // Opciones por cada otra moneda que el usuario posee en sus cuentas/transacciones
                otherCurrencies.forEach { code ->
                    val curr = AppCurrencies.findByCode(code)
                    val isSelected = currencyFilter.equals(code, ignoreCase = true)
                    DropdownMenuItem(
                        text = {
                            Column {
                                Text(
                                    text = "Solo ${curr.code} (${curr.symbol}) · ${curr.name}",
                                    fontFamily = BrandMediumFont,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                                    color = if (isSelected) Emerald500 else Color.White,
                                    fontSize = 13.sp
                                )
                                Text(
                                    text = "Solo movimientos en esta moneda",
                                    fontFamily = BrandNormalFont,
                                    fontSize = 10.sp,
                                    color = Color.White.copy(alpha = 0.45f)
                                )
                            }
                        },
                        onClick = {
                            onCurrencySelected(code)
                            expanded = false
                        },
                        leadingIcon = {
                            Text(text = curr.flag, fontSize = 16.sp)
                        }
                    )
                }
            }
        }
    }
}

@Composable
fun IdentityFilterBar(
    ownerFilter: String,
    myName: String,
    partnerName: String,
    onFilterSelected: (String) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color(0xFF0F172A).copy(alpha = 0.82f), RoundedCornerShape(16.dp))
            .border(1.2.dp, Color.White.copy(alpha = 0.15f), RoundedCornerShape(16.dp))
            .padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        val options = listOf(
            Triple("all", "TODOS", Color(0xFF334155)),
            Triple("mine", myName, Color(0xFF2563EB)),
            Triple("partner", partnerName, Color(0xFF7C3AED))
        )

        options.forEach { (key, label, activeBgColor) ->
            val isSelected = ownerFilter == key
            val containerColor = if (isSelected) activeBgColor else Color.Transparent
            val borderColor = if (isSelected) {
                when (key) {
                    "mine" -> Color(0xFF93C5FD).copy(alpha = 0.5f)
                    "partner" -> Color(0xFFD8B4FE).copy(alpha = 0.5f)
                    else -> Color.White.copy(alpha = 0.4f)
                }
            } else Color.Transparent

            Box(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(12.dp))
                    .background(containerColor)
                    .then(
                        if (isSelected) Modifier.border(1.dp, borderColor, RoundedCornerShape(12.dp))
                        else Modifier
                    )
                    .clickable { onFilterSelected(key) }
                    .padding(vertical = 10.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = label.uppercase(),
                    fontSize = 11.sp,
                    fontFamily = BrandTitleFont,
                    fontWeight = FontWeight.Black,
                    color = if (isSelected) Color.White else Color.White.copy(alpha = 0.45f)
                )
            }
        }
    }
}

@Composable
fun ContextualSecurityBanner(
    ownerFilter: String,
    myName: String,
    partnerName: String
) {
    val (icon, text, bgColor, borderColor, textColor) = when (ownerFilter) {
        "partner" -> Tuple5(
            Icons.Default.Lock,
            "🔒 Análisis de los movimientos de $partnerName (Solo lectura)",
            Color(0xFF581C87).copy(alpha = 0.25f),
            Color(0xFF9333EA).copy(alpha = 0.4f),
            Color(0xFFD8B4FE)
        )
        "mine" -> Tuple5(
            Icons.Default.Person,
            "👤 Análisis exclusivo de tus finanzas personales ($myName)",
            Color(0xFF1E3A8A).copy(alpha = 0.25f),
            Color(0xFF3B82F6).copy(alpha = 0.4f),
            Color(0xFF93C5FD)
        )
        else -> Tuple5(
            Icons.Default.Group,
            "👥 Auditoría Consolidada del Hogar ($myName + $partnerName)",
            Color(0xFF312E81).copy(alpha = 0.25f),
            Color(0xFF6366F1).copy(alpha = 0.4f),
            Color(0xFFA5B4FC)
        )
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(bgColor)
            .border(1.2.dp, borderColor, RoundedCornerShape(14.dp))
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = textColor,
            modifier = Modifier.size(16.dp)
        )
        Text(
            text = text,
            fontSize = 12.sp,
            fontFamily = BrandMediumFont,
            color = textColor
        )
    }
}

data class Tuple5<A, B, C, D, E>(val a: A, val b: B, val c: C, val d: D, val e: E)

@Composable
fun EmptyPeriodCard() {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
        border = androidx.compose.foundation.BorderStroke(1.2.dp, Color(0xFF3B82F6).copy(alpha = 0.4f))
    ) {
        Column(
            modifier = Modifier.padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Text(
                text = "Aún no hay movimientos en este periodo",
                fontSize = 14.sp,
                fontFamily = BrandTitleFont,
                fontWeight = FontWeight.Bold,
                color = Color.White
            )
            Text(
                text = "Registra gastos o ingresos para visualizar el análisis completo aquí.",
                fontSize = 12.sp,
                fontFamily = BrandNormalFont,
                color = Color.White.copy(alpha = 0.6f),
                textAlign = TextAlign.Center
            )
        }
    }
}

@Composable
fun CoupleExpensesSection(
    contribution: CoupleContribution,
    myName: String,
    partnerName: String,
    currencyCode: String
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(24.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
        border = androidx.compose.foundation.BorderStroke(1.2.dp, Color(0xFF6366F1).copy(alpha = 0.4f))
    ) {
        Column(
            modifier = Modifier.padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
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
                    Icon(
                        imageVector = Icons.Default.Group,
                        contentDescription = null,
                        tint = Color(0xFFA5B4FC),
                        modifier = Modifier.size(20.dp)
                    )
                    Text(
                        text = "Distribución del Hogar",
                        fontFamily = BrandTitleFont,
                        fontSize = 15.sp,
                        color = Color.White
                    )
                }

                Text(
                    text = "Total: ${AppCurrencies.format(contribution.totalExpense, currencyCode)}",
                    fontSize = 12.sp,
                    fontFamily = BrandMediumFont,
                    color = Color.White.copy(alpha = 0.7f)
                )
            }

            // Barra bicolor combinada
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(10.dp)
                    .clip(RoundedCornerShape(5.dp))
                    .background(Color.White.copy(alpha = 0.1f))
            ) {
                if (contribution.myExpensePct > 0) {
                    Box(
                        modifier = Modifier
                            .weight(contribution.myExpensePct.toFloat())
                            .fillMaxHeight()
                            .background(Color(0xFF3B82F6))
                    )
                }
                if (contribution.partnerExpensePct > 0) {
                    Box(
                        modifier = Modifier
                            .weight(contribution.partnerExpensePct.toFloat())
                            .fillMaxHeight()
                            .background(Color(0xFF8B5CF6))
                    )
                }
            }

            // Desglose por miembro
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // Mi parte
                Card(
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFF1E3A8A).copy(alpha = 0.35f)),
                    border = androidx.compose.foundation.BorderStroke(1.2.dp, Color(0xFF3B82F6).copy(alpha = 0.4f))
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Text(
                            text = "👤 $myName",
                            fontSize = 11.sp,
                            fontFamily = BrandTitleFont,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFF93C5FD)
                        )
                        Text(
                            text = AppCurrencies.format(contribution.myExpense, currencyCode),
                            fontSize = 15.sp,
                            fontFamily = BrandTitleFont,
                            color = Color.White
                        )
                        Text(
                            text = "${contribution.myExpensePct}% del total familiar",
                            fontSize = 10.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.5f)
                        )
                    }
                }

                // Parte de pareja
                Card(
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFF581C87).copy(alpha = 0.35f)),
                    border = androidx.compose.foundation.BorderStroke(1.2.dp, Color(0xFF9333EA).copy(alpha = 0.4f))
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Text(
                            text = "👤 $partnerName",
                            fontSize = 11.sp,
                            fontFamily = BrandTitleFont,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFFD8B4FE)
                        )
                        Text(
                            text = AppCurrencies.format(contribution.partnerExpense, currencyCode),
                            fontSize = 15.sp,
                            fontFamily = BrandTitleFont,
                            color = Color.White
                        )
                        Text(
                            text = "${contribution.partnerExpensePct}% del total familiar",
                            fontSize = 10.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.5f)
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun VampireExpensesSection(
    vampires: List<VampireExpense>,
    currencyCode: String
) {
    if (vampires.isEmpty()) {
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(20.dp),
            colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
            border = androidx.compose.foundation.BorderStroke(1.2.dp, Emerald500.copy(alpha = 0.4f))
        ) {
            Row(
                modifier = Modifier.padding(16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(Emerald500.copy(alpha = 0.2f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.Shield,
                        contentDescription = null,
                        tint = Emerald500,
                        modifier = Modifier.size(20.dp)
                    )
                }
                Column {
                    Text(
                        text = "Sin gastos hormiga detectados 🐜🛡️",
                        fontFamily = BrandTitleFont,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                    Text(
                        text = "No tienes pagos repetidos en este periodo. ¡Tus compras están bajo control!",
                        fontFamily = BrandNormalFont,
                        fontSize = 11.sp,
                        color = Color.White.copy(alpha = 0.6f)
                    )
                }
            }
        }
    } else {
        val totalImpact = vampires.sumOf { it.totalImpact }
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
            border = androidx.compose.foundation.BorderStroke(1.2.dp, Color(0xFFEF4444).copy(alpha = 0.5f))
        ) {
            Column(
                modifier = Modifier.padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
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
                        Icon(
                            imageVector = Icons.Default.Warning,
                            contentDescription = null,
                            tint = Color(0xFFF87171),
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = "Gastos Hormiga Detectados 🐜",
                            fontFamily = BrandTitleFont,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFFF87171)
                        )
                    }

                    Text(
                        text = AppCurrencies.format(totalImpact, currencyCode),
                        fontFamily = BrandTitleFont,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Black,
                        color = Color(0xFFF87171)
                    )
                }

                Text(
                    text = "Hemos detectado compras repetitivas que acumulan un impacto invisible en tu bolsillo:",
                    fontFamily = BrandNormalFont,
                    fontSize = 11.sp,
                    color = Color.White.copy(alpha = 0.6f)
                )

                vampires.forEach { item ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color.White.copy(alpha = 0.04f))
                            .padding(12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = item.description,
                                fontFamily = BrandTitleFont,
                                fontSize = 13.sp,
                                color = Color.White
                            )
                            Text(
                                text = "${item.count} veces x ${AppCurrencies.format(item.unitAmount, currencyCode)}",
                                fontFamily = BrandNormalFont,
                                fontSize = 11.sp,
                                color = Color.White.copy(alpha = 0.5f)
                            )
                        }

                        Text(
                            text = AppCurrencies.format(item.totalImpact, currencyCode),
                            fontFamily = BrandTitleFont,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFFF87171)
                        )
                    }
                }
            }
        }
    }
}

val Emerald900 = Color(0xFF064E3B)

@Composable
fun PresetSelector(
    selectedPreset: String,
    onPresetSelected: (String) -> Unit,
    onCustomClick: () -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        val presets = listOf(
            "this_month" to "Mes",
            "last_month" to "Anterior",
            "this_year" to "Año"
        )
        presets.forEach { (id, label) ->
            val isSelected = selectedPreset == id
            Button(
                onClick = { onPresetSelected(id) },
                modifier = Modifier.weight(1f),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (isSelected) Emerald500 else Slate900.copy(alpha = 0.5f),
                    contentColor = if (isSelected) Color.White else Color.White.copy(alpha = 0.6f)
                ),
                elevation = ButtonDefaults.buttonElevation(
                    defaultElevation = if (isSelected) 4.dp else 0.dp
                ),
                contentPadding = PaddingValues(vertical = 12.dp)
            ) {
                Text(
                    text = label,
                    fontFamily = BrandMediumFont,
                    fontWeight = FontWeight.Bold,
                    fontSize = 13.sp
                )
            }
        }

        // Botón Personalizado
        val isCustom = selectedPreset == "custom"
        IconButton(
            onClick = onCustomClick,
            modifier = Modifier
                .size(46.dp)
                .background(
                    if (isCustom) Emerald500 else Slate900.copy(alpha = 0.5f),
                    RoundedCornerShape(14.dp)
                )
        ) {
            Icon(
                imageVector = Icons.Default.DateRange,
                contentDescription = "Personalizado",
                tint = if (isCustom) Color.White else Color.White.copy(alpha = 0.6f),
                modifier = Modifier.size(20.dp)
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CustomDateRangePickerDialog(
    onDismiss: () -> Unit,
    onConfirm: (Long?, Long?) -> Unit
) {
    val dateRangePickerState = rememberDateRangePickerState()

    DatePickerDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton(
                onClick = {
                    onConfirm(dateRangePickerState.selectedStartDateMillis, dateRangePickerState.selectedEndDateMillis)
                }
            ) {
                Text("Aplicar", color = Emerald500)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    ) {
        DateRangePicker(
            state = dateRangePickerState,
            showModeToggle = false,
            title = {
                Text("Seleccionar periodo", modifier = Modifier.padding(16.dp))
            },
            headline = {
                val startMillis = dateRangePickerState.selectedStartDateMillis
                val endMillis = dateRangePickerState.selectedEndDateMillis
                
                val startText = if (startMillis != null) {
                    val date = java.time.Instant.ofEpochMilli(startMillis).atZone(java.time.ZoneId.of("UTC")).toLocalDate()
                    date.format(java.time.format.DateTimeFormatter.ofPattern("dd MMM", java.util.Locale("es", "PE")))
                } else "Inicio"

                val endText = if (endMillis != null) {
                    val date = java.time.Instant.ofEpochMilli(endMillis).atZone(java.time.ZoneId.of("UTC")).toLocalDate()
                    date.format(java.time.format.DateTimeFormatter.ofPattern("dd MMM yyyy", java.util.Locale("es", "PE")))
                } else "Fin"

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 24.dp, vertical = 12.dp)
                        .background(Slate900.copy(alpha = 0.5f), RoundedCornerShape(12.dp))
                        .padding(16.dp),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = startText,
                        fontFamily = BrandTitleFont,
                        fontSize = 18.sp,
                        color = Emerald500
                    )
                    Text(
                        text = " — ",
                        fontSize = 18.sp,
                        color = Color.White.copy(alpha = 0.5f)
                    )
                    Text(
                        text = endText,
                        fontFamily = BrandTitleFont,
                        fontSize = 18.sp,
                        color = if (endMillis != null) Emerald500 else Color.White.copy(alpha = 0.5f)
                    )
                }
            },
            modifier = Modifier.weight(1f)
        )
    }
}

@Composable
fun MetricsSummarySection(
    metrics: StatsMetrics,
    currencyCode: String
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Ingresos
        MetricCard(
            title = "INGRESOS",
            amountText = AppCurrencies.format(metrics.currentIncome, currencyCode),
            percent = metrics.incomeGrowthPercent,
            prevAmountText = AppCurrencies.format(metrics.prevIncome, currencyCode),
            isExpense = false,
            modifier = Modifier.weight(1f)
        )
        // Gastos
        MetricCard(
            title = "GASTOS",
            amountText = AppCurrencies.format(metrics.currentExpense, currencyCode),
            percent = metrics.expenseGrowthPercent,
            prevAmountText = AppCurrencies.format(metrics.prevExpense, currencyCode),
            isExpense = true,
            modifier = Modifier.weight(1f)
        )
    }

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Balance neto
        Card(
            modifier = Modifier.weight(1f),
            shape = RoundedCornerShape(20.dp),
            colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
            border = androidx.compose.foundation.BorderStroke(1.2.dp, Color.White.copy(alpha = 0.15f)),
            elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text(
                    text = "BALANCE NETO",
                    fontSize = 10.sp,
                    fontFamily = BrandMediumFont,
                    color = Color.White.copy(alpha = 0.5f)
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = AppCurrencies.format(metrics.currentBalance, currencyCode),
                    fontSize = 18.sp,
                    fontFamily = BrandTitleFont,
                    fontWeight = FontWeight.Bold,
                    color = if (metrics.currentBalance >= 0) Emerald500 else MaterialTheme.colorScheme.error
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = if (metrics.currentBalance >= 0) "✨ Superávit" else "⚠️ Déficit",
                    fontSize = 11.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.4f)
                )
            }
        }

        // Tasa de Ahorro
        Card(
            modifier = Modifier.weight(1f),
            shape = RoundedCornerShape(20.dp),
            colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
            border = androidx.compose.foundation.BorderStroke(1.2.dp, Color.White.copy(alpha = 0.15f)),
            elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text(
                    text = "TASA DE AHORRO",
                    fontSize = 10.sp,
                    fontFamily = BrandMediumFont,
                    color = Color.White.copy(alpha = 0.5f)
                )
                Spacer(modifier = Modifier.height(4.dp))
                val rate = metrics.savingsRate
                Text(
                    text = if (rate != null) "${"%,.1f".format(rate)}%" else "N/D",
                    fontSize = 18.sp,
                    fontFamily = BrandTitleFont,
                    fontWeight = FontWeight.Bold,
                    color = if (rate != null && rate >= 20) Emerald500 else if (rate != null && rate >= 0) Color(0xFFF59E0B) else Color.White.copy(alpha = 0.5f)
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = if (rate != null) {
                        if (rate >= 20) "🎯 Excelente" else if (rate >= 0) "👍 Moderado" else "📉 Alerta"
                    } else "Sin ingresos",
                    fontSize = 11.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.4f)
                )
            }
        }
    }
}

@Composable
fun MetricCard(
    title: String,
    amountText: String,
    percent: Double,
    prevAmountText: String,
    isExpense: Boolean,
    modifier: Modifier = Modifier
) {
    Card(
        modifier = modifier,
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A).copy(alpha = 0.82f)),
        border = androidx.compose.foundation.BorderStroke(1.2.dp, Color.White.copy(alpha = 0.15f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text(
                text = title,
                fontSize = 10.sp,
                fontFamily = BrandMediumFont,
                color = Color.White.copy(alpha = 0.5f)
            )
            Text(
                text = amountText,
                fontSize = 18.sp,
                fontFamily = BrandTitleFont,
                color = Color.White
            )

            // Indicador de Tendencia
            val isGood = if (isExpense) percent < 0 else percent > 0
            val trendColor = if (isGood) Emerald500 else MaterialTheme.colorScheme.error
            val trendIcon = if (percent >= 0) Icons.Default.TrendingUp else Icons.Default.TrendingDown
            
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Icon(
                    imageVector = trendIcon,
                    contentDescription = null,
                    tint = trendColor,
                    modifier = Modifier.size(12.dp)
                )
                Text(
                    text = "${if (percent >= 0) "+" else ""}${"%,.1f".format(percent)}%",
                    fontSize = 12.sp,
                    fontFamily = BrandMediumFont,
                    color = trendColor
                )
            }

            Text(
                text = "Prev: $prevAmountText",
                fontSize = 11.sp,
                fontFamily = BrandNormalFont,
                color = Color.White.copy(alpha = 0.4f)
            )
        }
    }
}

@Composable
fun AccountExpensesSection(
    accountShares: List<AccountShare>,
    currencyCode: String,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .border(1.2.dp, Color.White.copy(alpha = 0.15f), RoundedCornerShape(24.dp))
            .background(Color(0xFF0F172A).copy(alpha = 0.82f), RoundedCornerShape(24.dp))
            .padding(24.dp)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.padding(bottom = 16.dp)
        ) {
            Icon(
                imageVector = Icons.Default.Wallet,
                contentDescription = null,
                tint = Emerald500,
                modifier = Modifier.size(20.dp)
            )
            Text(
                text = "Gastos por Cuenta",
                fontFamily = BrandTitleFont,
                fontSize = 16.sp,
                color = Color.White
            )
        }

        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            accountShares.forEach { share ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    // Círculo de color de cuenta
                    Box(
                        modifier = Modifier
                            .size(12.dp)
                            .background(parseHexColor(share.color), RoundedCornerShape(6.dp))
                    )
                    
                    Spacer(modifier = Modifier.width(12.dp))
                    
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = share.name,
                            fontFamily = BrandMediumFont,
                            fontSize = 14.sp,
                            color = Color.White
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        // Barra de progreso de participación
                        LinearProgressIndicator(
                            progress = { (share.percentage / 100f).toFloat() },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(6.dp)
                                .clip(RoundedCornerShape(3.dp)),
                            color = parseHexColor(share.color),
                            trackColor = Color.White.copy(alpha = 0.05f)
                        )
                    }

                    Spacer(modifier = Modifier.width(16.dp))

                    Column(horizontalAlignment = Alignment.End) {
                        Text(
                            text = AppCurrencies.format(share.amount, currencyCode),
                            fontFamily = BrandMediumFont,
                            fontSize = 14.sp,
                            color = Color.White
                        )
                        Text(
                            text = "${"%,.1f".format(share.percentage)}%",
                            fontSize = 11.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.5f)
                        )
                    }
                }
            }
        }
    }
}
