package lat.contro.app.ui.calendar

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.platform.LocalContext
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.domain.model.CalendarEvent
import lat.contro.app.domain.model.CalendarEventType
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.auth.BrandTitleFont
import lat.contro.app.ui.transaction.getCategoryIcon
import lat.contro.app.ui.theme.*
import lat.contro.app.ui.auth.AuroraBackground
import java.time.LocalDate
import java.time.YearMonth

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CalendarScreen(
    onNavigateBack: () -> Unit,
    onNavigateToNewTransaction: (String?) -> Unit,
    viewModel: CalendarViewModel = hiltViewModel()
) {
    val currentMonth by viewModel.currentMonth.collectAsState()
    val selectedDate by viewModel.selectedDate.collectAsState()
    val showSubscriptions by viewModel.showSubscriptions.collectAsState()
    val showDebts by viewModel.showDebts.collectAsState()

    val calendarDaysData by viewModel.calendarDaysData.collectAsState()
    val selectedDayData by viewModel.selectedDayData.collectAsState()

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            TopAppBar(
                title = { Text("Calendario Financiero", fontFamily = BrandMediumFont, color = Color.White) },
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
        }
    ) { paddingValues ->
        AuroraBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .padding(horizontal = 16.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Header de Navegación de Meses
            MonthNavigatorHeader(
                currentMonth = currentMonth,
                onPreviousMonth = { viewModel.selectMonth(currentMonth.minusMonths(1)) },
                onNextMonth = { viewModel.selectMonth(currentMonth.plusMonths(1)) }
            )

            // Toggles de Filtro (Recurrentes y Deudas)
            FilterToggles(
                showSubscriptions = showSubscriptions,
                showDebts = showDebts,
                onToggleSubscriptions = { viewModel.toggleSubscriptions() },
                onToggleDebts = { viewModel.toggleDebts() }
            )

            // Grilla de Calendario
            CalendarGrid(
                calendarDays = calendarDaysData,
                selectedDate = selectedDate,
                onDateSelected = { viewModel.selectDate(it) }
            )

            // Panel de Detalle del Día Seleccionado
            selectedDayData?.let { dayData ->
                DayDetailPanel(
                    dayData = dayData,
                    onNavigateToNewTransaction = onNavigateToNewTransaction
                )
            }

            Spacer(modifier = Modifier.height(24.dp))
        }
        }
    }
}

@Composable
fun MonthNavigatorHeader(
    currentMonth: YearMonth,
    onPreviousMonth: () -> Unit,
    onNextMonth: () -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(16.dp)),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.6f))
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onPreviousMonth) {
                Icon(Icons.Default.ChevronLeft, contentDescription = "Mes anterior", tint = Color.White)
            }

            val monthName = getMonthNameSpanish(currentMonth.monthValue)
            Text(
                text = "$monthName ${currentMonth.year}",
                fontFamily = BrandTitleFont,
                fontSize = 18.sp,
                color = Color.White,
                modifier = Modifier.padding(horizontal = 16.dp)
            )

            IconButton(onClick = onNextMonth) {
                Icon(Icons.Default.ChevronRight, contentDescription = "Siguiente mes", tint = Color.White)
            }
        }
    }
}

@Composable
fun FilterToggles(
    showSubscriptions: Boolean,
    showDebts: Boolean,
    onToggleSubscriptions: () -> Unit,
    onToggleDebts: () -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        FilterChip(
            selected = showSubscriptions,
            onClick = onToggleSubscriptions,
            label = { Text("Recurrentes", fontFamily = BrandMediumFont) },
            leadingIcon = {
                Icon(
                    imageVector = Icons.Default.Autorenew,
                    contentDescription = null,
                    modifier = Modifier.size(16.dp)
                )
            },
            colors = FilterChipDefaults.filterChipColors(
                selectedContainerColor = Emerald500.copy(alpha = 0.15f),
                selectedLabelColor = Emerald500,
                selectedLeadingIconColor = Emerald500
            ),
            modifier = Modifier.weight(1f)
        )

        FilterChip(
            selected = showDebts,
            onClick = onToggleDebts,
            label = { Text("Deudas", fontFamily = BrandMediumFont) },
            leadingIcon = {
                Icon(
                    imageVector = Icons.Default.NotificationImportant,
                    contentDescription = null,
                    modifier = Modifier.size(16.dp)
                )
            },
            colors = FilterChipDefaults.filterChipColors(
                selectedContainerColor = Color(0xFFFF9800).copy(alpha = 0.15f),
                selectedLabelColor = Color(0xFFFF9800),
                selectedLeadingIconColor = Color(0xFFFF9800)
            ),
            modifier = Modifier.weight(1f)
        )
    }
}

@Composable
fun CalendarGrid(
    calendarDays: List<DayCalendarData>,
    selectedDate: LocalDate,
    onDateSelected: (LocalDate) -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(24.dp)),
        shape = RoundedCornerShape(24.dp),
        colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.6f))
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp)
        ) {
            // Cabecera de días de la semana
            Row(modifier = Modifier.fillMaxWidth()) {
                val weekDays = listOf("Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom")
                weekDays.forEach { day ->
                    Text(
                        text = day,
                        modifier = Modifier.weight(1f),
                        textAlign = TextAlign.Center,
                        fontFamily = BrandMediumFont,
                        fontSize = 12.sp,
                        color = Color.White.copy(alpha = 0.6f)
                    )
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            // Grilla de celdas (6 semanas * 7 días = 42 celdas)
            for (w in 0 until 6) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceEvenly
                ) {
                    for (d in 0 until 7) {
                        val index = w * 7 + d
                        if (index < calendarDays.size) {
                            val dayData = calendarDays[index]
                            CalendarDayCell(
                                dayData = dayData,
                                isSelected = dayData.date == selectedDate,
                                onClick = { onDateSelected(dayData.date) },
                                modifier = Modifier.weight(1f)
                            )
                        } else {
                            Box(modifier = Modifier.weight(1f))
                        }
                    }
                }
                if (w < 5) Spacer(modifier = Modifier.height(4.dp))
            }
        }
    }
}

@Composable
fun CalendarDayCell(
    dayData: DayCalendarData,
    isSelected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val date = dayData.date
    val isToday = dayData.isToday
    val isCurrentMonth = dayData.isCurrentMonth

    Column(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Box(
            modifier = Modifier
                .size(32.dp)
                .clip(CircleShape)
                .background(
                    when {
                        isToday -> Emerald500
                        isSelected -> Emerald500.copy(alpha = 0.15f)
                        else -> Color.Transparent
                    }
                )
                .border(
                    width = if (isSelected && !isToday) 2.dp else 0.dp,
                    color = if (isSelected && !isToday) Emerald500 else Color.Transparent,
                    shape = CircleShape
                ),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = date.dayOfMonth.toString(),
                fontFamily = BrandMediumFont,
                fontSize = 14.sp,
                color = when {
                    isToday -> Color.White
                    isSelected -> Emerald500
                    !isCurrentMonth -> Color.White.copy(alpha = 0.2f)
                    else -> Color.White
                }
            )
        }

        Spacer(modifier = Modifier.height(4.dp))

        // Indicadores (dots de transacciones e íconos de compromisos)
        Row(
            horizontalArrangement = Arrangement.spacedBy(2.dp),
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.height(8.dp)
        ) {
            // Ingresos (Puntito verde)
            if (dayData.incomeAmount > 0) {
                Box(
                    modifier = Modifier
                        .size(4.dp)
                        .clip(CircleShape)
                        .background(Color(0xFF10B981))
                )
            }

            // Gastos (Puntito rojo)
            if (dayData.expenseAmount > 0) {
                Box(
                    modifier = Modifier
                        .size(4.dp)
                        .clip(CircleShape)
                        .background(Color(0xFFEF4444))
                )
            }

            // Suscripciones / Recurrentes (🔄)
            val hasSubs = dayData.events.any { it.type == CalendarEventType.SUBSCRIPTION }
            if (hasSubs) {
                Text("🔄", fontSize = 6.sp)
            }

            // Deudas (🔔)
            val hasDebts = dayData.events.any { it.type == CalendarEventType.DEBT }
            if (hasDebts) {
                Text("🔔", fontSize = 6.sp)
            }
        }
    }
}

@Composable
fun DayDetailPanel(
    dayData: DayCalendarData,
    onNavigateToNewTransaction: (String?) -> Unit
) {
    val date = dayData.date
    val events = dayData.events
    val transactions = dayData.transactions

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(24.dp)),
        shape = RoundedCornerShape(24.dp),
        colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.6f))
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Cabecera del Panel (Día)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = formatSelectedDate(date),
                        fontFamily = BrandTitleFont,
                        fontSize = 16.sp,
                        color = Color.White
                    )
                    if (dayData.isToday) {
                        Text(
                            text = "Hoy",
                            color = Emerald500,
                            fontFamily = BrandMediumFont,
                            fontSize = 12.sp
                        )
                    }
                }

                // Botón Nueva Transacción
                Button(
                    onClick = { onNavigateToNewTransaction(date.toString()) },
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.Add,
                        contentDescription = "Nueva Transacción",
                        modifier = Modifier.size(16.dp),
                        tint = Color.White
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Nuevo", fontSize = 12.sp, fontFamily = BrandMediumFont, color = Color.White)
                }
            }

            Divider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

            if (events.isEmpty() && transactions.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 24.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "Sin movimientos ni compromisos este día.",
                        color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f),
                        fontSize = 14.sp
                    )
                }
            } else {
                // Sección de Compromisos
                if (events.isNotEmpty()) {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = "Compromisos programados",
                            fontFamily = BrandMediumFont,
                            fontSize = 13.sp,
                            color = Color.White.copy(alpha = 0.6f)
                        )

                        events.forEach { event ->
                            val isUrgent = event.type == CalendarEventType.DEBT && 
                                           event.dueDate < LocalDate.now().toString()
                            
                            Card(
                                shape = RoundedCornerShape(12.dp),
                                colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.05f)),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier.padding(12.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(36.dp)
                                            .clip(CircleShape)
                                            .background(
                                                if (event.type == CalendarEventType.SUBSCRIPTION) {
                                                    Emerald500.copy(alpha = 0.15f)
                                                } else {
                                                    Color(0xFFFF9800).copy(alpha = 0.15f)
                                                }
                                            ),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = if (event.type == CalendarEventType.SUBSCRIPTION) {
                                                Icons.Default.Autorenew
                                            } else {
                                                Icons.Default.NotificationImportant
                                            },
                                            contentDescription = null,
                                            tint = if (event.type == CalendarEventType.SUBSCRIPTION) Emerald500 else Color(0xFFFF9800),
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }

                                    Spacer(modifier = Modifier.width(12.dp))

                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = event.description,
                                            fontFamily = BrandMediumFont,
                                            fontSize = 14.sp,
                                            color = Color.White
                                        )
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            Text(
                                                text = if (event.type == CalendarEventType.SUBSCRIPTION) "Recurrente" else "Cobro / Pago",
                                                fontSize = 11.sp,
                                                fontFamily = BrandNormalFont,
                                                color = Color.White.copy(alpha = 0.5f)
                                            )
                                            if (isUrgent) {
                                                Box(
                                                    modifier = Modifier
                                                        .clip(RoundedCornerShape(4.dp))
                                                        .background(Color(0xFFEF4444).copy(alpha = 0.15f))
                                                        .padding(horizontal = 4.dp, vertical = 2.dp)
                                                ) {
                                                    Text(
                                                        text = "Vencido",
                                                        color = Color(0xFFEF4444),
                                                        fontWeight = FontWeight.Bold,
                                                        fontSize = 9.sp
                                                    )
                                                }
                                            }
                                        }
                                    }

                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                                    ) {
                                        Text(
                                            text = "${event.currency} ${"%,.2f".format(event.amount)}",
                                            fontFamily = BrandTitleFont,
                                            fontSize = 14.sp,
                                            color = if (event.type == CalendarEventType.SUBSCRIPTION) Emerald500 else Color(0xFFFF9800)
                                        )
                                        val context = LocalContext.current
                                        IconButton(
                                            onClick = {
                                                val actionTitle = if (event.type == CalendarEventType.SUBSCRIPTION) "Pago Recurrente" else "Vencimiento"
                                                lat.contro.app.util.CalendarIntentHelper.openCalendarForDate(
                                                    context = context,
                                                    title = "[ControlaT] $actionTitle: ${event.description}",
                                                    description = "Monto: ${event.currency} ${"%,.2f".format(event.amount)}\nTipo: $actionTitle\nSincronizado desde ControlaT",
                                                    date = dayData.date
                                                )
                                            },
                                            modifier = Modifier.size(24.dp)
                                        ) {
                                            Icon(
                                                imageVector = Icons.Default.DateRange,
                                                contentDescription = "Agendar en Google Calendar",
                                                tint = if (event.type == CalendarEventType.SUBSCRIPTION) Emerald500 else Color(0xFFFF9800),
                                                modifier = Modifier.size(16.dp)
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Sección de Transacciones Realizadas
                if (transactions.isNotEmpty()) {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = "Transacciones registradas",
                            fontFamily = BrandMediumFont,
                            fontSize = 13.sp,
                            color = Color.White.copy(alpha = 0.6f)
                        )

                        transactions.forEach { tx ->
                            val isIncome = tx.type == TransactionType.INCOME
                            Card(
                                shape = RoundedCornerShape(12.dp),
                                colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.05f)),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier.padding(12.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(36.dp)
                                            .clip(CircleShape)
                                            .background(
                                                if (isIncome) Color(0xFF10B981).copy(alpha = 0.1f) else Color(0xFFEF4444).copy(alpha = 0.1f)
                                            ),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        // Si tx tiene category, usamos su ícono, de lo contrario un genérico
                                        // Para simplificar, usamos getCategoryIcon que definimos
                                        Icon(
                                            imageVector = getCategoryIcon(null), // TODO: se podría asociar con categoría si el objeto tuviera su nombre de icono
                                            contentDescription = null,
                                            tint = if (isIncome) Color(0xFF10B981) else Color(0xFFEF4444),
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }

                                    Spacer(modifier = Modifier.width(12.dp))

                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = tx.description,
                                            fontFamily = BrandMediumFont,
                                            fontSize = 14.sp,
                                            color = Color.White
                                        )
                                        Text(
                                            text = if (isIncome) "Ingreso" else "Gasto",
                                            fontSize = 11.sp,
                                            fontFamily = BrandNormalFont,
                                            color = Color.White.copy(alpha = 0.5f)
                                        )
                                    }

                                    Text(
                                        text = "${if (isIncome) "+" else "-"}${tx.currency} ${"%,.2f".format(tx.amount)}",
                                        fontFamily = BrandTitleFont,
                                        fontSize = 14.sp,
                                        color = if (isIncome) Emerald500 else Color(0xFFEF4444)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

fun getMonthNameSpanish(month: Int): String {
    return when (month) {
        1 -> "Enero"
        2 -> "Febrero"
        3 -> "Marzo"
        4 -> "Abril"
        5 -> "Mayo"
        6 -> "Junio"
        7 -> "Julio"
        8 -> "Agosto"
        9 -> "Septiembre"
        10 -> "Octubre"
        11 -> "Noviembre"
        12 -> "Diciembre"
        else -> ""
    }
}

fun formatSelectedDate(date: LocalDate): String {
    val day = date.dayOfMonth
    val monthName = getMonthNameSpanish(date.monthValue)
    val year = date.year
    return "$day de $monthName, $year"
}
