package lat.contro.app.ui.stats.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.roundToInt
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.ui.stats.TrendPoint
import lat.contro.app.ui.theme.Emerald500
import lat.contro.app.ui.theme.Slate900
import lat.contro.app.ui.auth.BrandTitleFont
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont

@Composable
fun TrendChart(
    trendPoints: List<TrendPoint>,
    currencyCode: String = "PEN",
    modifier: Modifier = Modifier
) {
    // Animación de entrada suave
    val animationProgress = remember { Animatable(0f) }
    LaunchedEffect(trendPoints) {
        animationProgress.snapTo(0f)
        animationProgress.animateTo(
            targetValue = 1f,
            animationSpec = tween(durationMillis = 850)
        )
    }

    // Estado de inspección táctil (scrubbing)
    var selectedIndex by remember(trendPoints) { mutableStateOf<Int?>(null) }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .border(1.2.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(24.dp))
            .background(Color(0xFF0F172A).copy(alpha = 0.85f), RoundedCornerShape(24.dp))
            .padding(20.dp)
    ) {
        // ── Cabecera: Título y estado interactivo ──
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = "Evolución Financiera",
                    fontFamily = BrandTitleFont,
                    fontSize = 16.sp,
                    color = Color.White
                )
                Text(
                    text = if (selectedIndex != null) {
                        val pt = trendPoints.getOrNull(selectedIndex!!)
                        "Día ${pt?.label ?: ""} • Toca para restablecer"
                    } else {
                        "Ingresos vs Gastos en el tiempo"
                    },
                    fontSize = 12.sp,
                    fontFamily = BrandNormalFont,
                    color = if (selectedIndex != null) Emerald500 else Color.White.copy(alpha = 0.6f)
                )
            }

            if (selectedIndex != null) {
                Box(
                    modifier = Modifier
                        .background(Color.White.copy(alpha = 0.08f), RoundedCornerShape(10.dp))
                        .clickable { selectedIndex = null }
                        .padding(horizontal = 8.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = "Ver todo ✕",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        color = Color.White.copy(alpha = 0.7f)
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        if (trendPoints.size < 2) {
            Box(
                modifier = Modifier
                    .height(200.dp)
                    .fillMaxWidth(),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "Datos insuficientes para graficar",
                    fontFamily = BrandMediumFont,
                    color = Color.White.copy(alpha = 0.5f)
                )
            }
        } else {
            // Totales o valor seleccionado
            val selectedPoint = selectedIndex?.let { trendPoints.getOrNull(it) }
            val displayIncome = selectedPoint?.income ?: trendPoints.sumOf { it.income }
            val displayExpense = selectedPoint?.expense ?: trendPoints.sumOf { it.expense }

            // ── Cápsula resumen ejecutiva ──
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color(0xFF1E293B).copy(alpha = 0.6f), RoundedCornerShape(14.dp))
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                // Ingresos
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(8.dp)
                            .background(Emerald500, CircleShape)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Column {
                        Text(
                            text = if (selectedPoint != null) "Ingreso día" else "Total Ingresos",
                            fontSize = 10.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.5f)
                        )
                        Text(
                            text = "+${AppCurrencies.format(displayIncome, currencyCode)}",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            fontFamily = BrandMediumFont,
                            color = Emerald500
                        )
                    }
                }

                // Divisor sutil
                Box(
                    modifier = Modifier
                        .height(24.dp)
                        .width(1.dp)
                        .background(Color.White.copy(alpha = 0.1f))
                )

                // Gastos
                val expenseColor = Color(0xFFF43F5E) // Rose 500 elegante
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(8.dp)
                            .background(expenseColor, CircleShape)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Column {
                        Text(
                            text = if (selectedPoint != null) "Gasto día" else "Total Gastos",
                            fontSize = 10.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.5f)
                        )
                        Text(
                            text = "-${AppCurrencies.format(displayExpense, currencyCode)}",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            fontFamily = BrandMediumFont,
                            color = expenseColor
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // ── Gráfico Canvas Interactivo ──
            val highestVal = trendPoints.maxOf { maxOf(it.income, it.expense) }
            // Dar 15% de holgura superior para que la curva no pegue contra el techo
            val maxVal = (highestVal * 1.15).coerceAtLeast(10.0).toFloat()
            val gridColor = Color.White.copy(alpha = 0.06f)
            val incomeColor = Emerald500
            val expenseColor = Color(0xFFF43F5E)

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(200.dp)
            ) {
                androidx.compose.foundation.Canvas(
                    modifier = Modifier
                        .fillMaxSize()
                        .pointerInput(trendPoints) {
                            detectTapGestures { offset ->
                                val stepX = size.width / (trendPoints.size - 1).coerceAtLeast(1)
                                val idx = (offset.x / stepX).roundToInt().coerceIn(0, trendPoints.lastIndex)
                                selectedIndex = if (selectedIndex == idx) null else idx
                            }
                        }
                        .pointerInput(trendPoints) {
                            detectHorizontalDragGestures(
                                onHorizontalDrag = { change, _ ->
                                    val stepX = size.width / (trendPoints.size - 1).coerceAtLeast(1)
                                    val idx = (change.position.x / stepX).roundToInt().coerceIn(0, trendPoints.lastIndex)
                                    selectedIndex = idx
                                }
                            )
                        }
                ) {
                    val width = size.width
                    val height = size.height - 24f // Espacio para el baseline
                    val pointsCount = trendPoints.size
                    val stepX = width / (pointsCount - 1).coerceAtLeast(1)

                    // 1. Líneas de cuadrícula sutiles
                    val gridLines = 3
                    for (i in 0 until gridLines) {
                        val y = (height / (gridLines - 1)) * i
                        drawLine(
                            color = gridColor,
                            start = Offset(0f, y),
                            end = Offset(width, y),
                            strokeWidth = 1.dp.toPx(),
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(8f, 8f), 0f)
                        )
                    }

                    // 2. Construir caminos vectoriales (Bézier controlado sin efecto caricatura)
                    val incomePath = Path()
                    val expensePath = Path()
                    val incomeFill = Path()
                    val expenseFill = Path()

                    val animProgress = animationProgress.value

                    trendPoints.forEachIndexed { index, point ->
                        val x = index * stepX * animProgress
                        val incomeY = height - ((point.income.toFloat() / maxVal) * height)
                        val expenseY = height - ((point.expense.toFloat() / maxVal) * height)

                        if (index == 0) {
                            incomePath.moveTo(x, incomeY)
                            expensePath.moveTo(x, expenseY)

                            incomeFill.moveTo(x, height)
                            incomeFill.lineTo(x, incomeY)

                            expenseFill.moveTo(x, height)
                            expenseFill.lineTo(x, expenseY)
                        } else {
                            val prevX = (index - 1) * stepX * animProgress
                            val prevIncomeY = height - ((trendPoints[index - 1].income.toFloat() / maxVal) * height)
                            val prevExpenseY = height - ((trendPoints[index - 1].expense.toFloat() / maxVal) * height)

                            val dx = x - prevX

                            // Ingresos: línea recta en base para ceros, o curva tangente suave sin sobregiro
                            if (prevIncomeY >= height - 0.5f && incomeY >= height - 0.5f) {
                                incomePath.lineTo(x, height)
                                incomeFill.lineTo(x, height)
                            } else {
                                val cx1 = prevX + dx * 0.42f
                                val cx2 = x - dx * 0.42f
                                incomePath.cubicTo(cx1, prevIncomeY, cx2, incomeY, x, incomeY)
                                incomeFill.cubicTo(cx1, prevIncomeY, cx2, incomeY, x, incomeY)
                            }

                            // Gastos: línea recta en base para ceros, o curva tangente suave
                            if (prevExpenseY >= height - 0.5f && expenseY >= height - 0.5f) {
                                expensePath.lineTo(x, height)
                                expenseFill.lineTo(x, height)
                            } else {
                                val cx1 = prevX + dx * 0.42f
                                val cx2 = x - dx * 0.42f
                                expensePath.cubicTo(cx1, prevExpenseY, cx2, expenseY, x, expenseY)
                                expenseFill.cubicTo(cx1, prevExpenseY, cx2, expenseY, x, expenseY)
                            }
                        }

                        if (index == pointsCount - 1) {
                            incomeFill.lineTo(x, height)
                            incomeFill.close()

                            expenseFill.lineTo(x, height)
                            expenseFill.close()
                        }
                    }

                    // 3. Relleno con degradado elegante (área suave, no fosforescente)
                    drawPath(
                        path = incomeFill,
                        brush = Brush.verticalGradient(
                            colors = listOf(
                                incomeColor.copy(alpha = 0.16f),
                                incomeColor.copy(alpha = 0.03f),
                                Color.Transparent
                            ),
                            startY = 0f,
                            endY = height
                        )
                    )

                    drawPath(
                        path = expenseFill,
                        brush = Brush.verticalGradient(
                            colors = listOf(
                                expenseColor.copy(alpha = 0.14f),
                                expenseColor.copy(alpha = 0.02f),
                                Color.Transparent
                            ),
                            startY = 0f,
                            endY = height
                        )
                    )

                    // 4. Líneas vectoriales principales (2.dp nítidas, sin halo grueso)
                    drawPath(
                        path = incomePath,
                        color = incomeColor,
                        style = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round)
                    )

                    drawPath(
                        path = expensePath,
                        color = expenseColor,
                        style = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round)
                    )

                    // 5. Puntos sutiles en nodos activos (> 0) — ¡CERO bolitas en valores 0!
                    trendPoints.forEachIndexed { index, point ->
                        val targetProgress = index.toFloat() / (pointsCount - 1).coerceAtLeast(1).toFloat()
                        if (animProgress >= targetProgress - 0.03f) {
                            val x = index * stepX * animProgress

                            // Punto de ingreso: SOLO si hubo ingreso real
                            if (point.income > 0.01) {
                                val y = height - ((point.income.toFloat() / maxVal) * height)
                                drawCircle(color = Slate900, radius = 3.5.dp.toPx(), center = Offset(x, y))
                                drawCircle(color = incomeColor, radius = 2.2.dp.toPx(), center = Offset(x, y))
                            }

                            // Punto de gasto: SOLO si hubo gasto real
                            if (point.expense > 0.01) {
                                val y = height - ((point.expense.toFloat() / maxVal) * height)
                                drawCircle(color = Slate900, radius = 3.5.dp.toPx(), center = Offset(x, y))
                                drawCircle(color = expenseColor, radius = 2.2.dp.toPx(), center = Offset(x, y))
                            }
                        }
                    }

                    // 6. Indicador de inspección táctil (Scrubber vertical)
                    val activeIdx = selectedIndex
                    if (activeIdx != null && activeIdx in trendPoints.indices) {
                        val selX = activeIdx * stepX * animProgress
                        val selPt = trendPoints[activeIdx]

                        // Línea vertical guía
                        drawLine(
                            color = Color.White.copy(alpha = 0.35f),
                            start = Offset(selX, 0f),
                            end = Offset(selX, height),
                            strokeWidth = 1.dp.toPx(),
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 6f), 0f)
                        )

                        // Pin destacado de ingreso
                        if (selPt.income > 0.01) {
                            val selIncomeY = height - ((selPt.income.toFloat() / maxVal) * height)
                            drawCircle(color = incomeColor.copy(alpha = 0.25f), radius = 8.dp.toPx(), center = Offset(selX, selIncomeY))
                            drawCircle(color = Slate900, radius = 5.dp.toPx(), center = Offset(selX, selIncomeY))
                            drawCircle(color = incomeColor, radius = 3.2.dp.toPx(), center = Offset(selX, selIncomeY))
                        }

                        // Pin destacado de gasto
                        if (selPt.expense > 0.01) {
                            val selExpenseY = height - ((selPt.expense.toFloat() / maxVal) * height)
                            drawCircle(color = expenseColor.copy(alpha = 0.25f), radius = 8.dp.toPx(), center = Offset(selX, selExpenseY))
                            drawCircle(color = Slate900, radius = 5.dp.toPx(), center = Offset(selX, selExpenseY))
                            drawCircle(color = expenseColor, radius = 3.2.dp.toPx(), center = Offset(selX, selExpenseY))
                        }
                    }
                }
            }

            // ── Etiquetas del eje X (Fechas distribuidas con elegancia) ──
            val labelIndices = remember(trendPoints) {
                if (trendPoints.size <= 6) {
                    trendPoints.indices.toList()
                } else {
                    val count = 5
                    val step = (trendPoints.size - 1).toFloat() / (count - 1)
                    (0 until count).map { (it * step).roundToInt().coerceIn(0, trendPoints.lastIndex) }.distinct()
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 4.dp),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                labelIndices.forEach { idx ->
                    val point = trendPoints[idx]
                    val isSelected = selectedIndex == idx
                    Text(
                        text = point.label,
                        fontSize = 11.sp,
                        color = if (isSelected) Emerald500 else Color.White.copy(alpha = 0.5f),
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                        fontFamily = BrandMediumFont
                    )
                }
            }
        }
    }
}
