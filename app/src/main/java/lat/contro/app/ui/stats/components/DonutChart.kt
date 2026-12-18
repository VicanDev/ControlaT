package lat.contro.app.ui.stats.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import lat.contro.app.ui.auth.BrandTitleFont
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.theme.Emerald500
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.ui.stats.CategoryShare

@Composable
fun DonutChart(
    categoryShares: List<CategoryShare>,
    currencyCode: String = "PEN",
    modifier: Modifier = Modifier
) {
    val totalExpense = categoryShares.sumOf { it.amount }
    val formattedTotal = AppCurrencies.format(totalExpense, currencyCode)

    // Estado de categoría seleccionada/inspeccionada
    var selectedCategoryIndex by remember(categoryShares) { mutableStateOf<Int?>(null) }

    // Animación de entrada para dibujar el círculo
    val animationProgress = remember { Animatable(0f) }
    LaunchedEffect(categoryShares) {
        animationProgress.snapTo(0f)
        animationProgress.animateTo(
            targetValue = 1f,
            animationSpec = tween(durationMillis = 850)
        )
    }

    val baseStrokeWidthPx = with(LocalDensity.current) { 22.dp.toPx() }
    val focusedStrokeWidthPx = with(LocalDensity.current) { 28.dp.toPx() }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .border(1.2.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(24.dp))
            .background(Color(0xFF0F172A).copy(alpha = 0.85f), RoundedCornerShape(24.dp))
            .padding(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        // Cabecera
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = "Distribución de Gastos",
                    fontFamily = BrandTitleFont,
                    fontSize = 16.sp,
                    color = Color.White
                )
                Text(
                    text = if (selectedCategoryIndex != null) "Toca para ver el total general" else "Porcentaje y montos por categoría",
                    fontSize = 12.sp,
                    fontFamily = BrandNormalFont,
                    color = if (selectedCategoryIndex != null) Emerald500 else Color.White.copy(alpha = 0.6f)
                )
            }

            if (selectedCategoryIndex != null) {
                Box(
                    modifier = Modifier
                        .background(Color.White.copy(alpha = 0.08f), RoundedCornerShape(10.dp))
                        .clickable { selectedCategoryIndex = null }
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
        
        Spacer(modifier = Modifier.height(20.dp))

        if (categoryShares.isEmpty()) {
            Box(
                modifier = Modifier
                    .height(180.dp)
                    .fillMaxWidth(),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "Sin gastos registrados",
                    fontFamily = BrandMediumFont,
                    color = Color.White.copy(alpha = 0.5f)
                )
            }
        } else {
            // Contenedor del Canvas y texto central interactivo
            Box(
                modifier = Modifier
                    .size(200.dp)
                    .clickable { selectedCategoryIndex = null },
                contentAlignment = Alignment.Center
            ) {
                androidx.compose.foundation.Canvas(
                    modifier = Modifier.fillMaxSize()
                ) {
                    var startAngle = -90f
                    categoryShares.forEachIndexed { index, share ->
                        val sweepAngle = 360f * (share.percentage.toFloat() / 100f) * animationProgress.value
                        val baseColor = parseHexColor(share.color)

                        // Resaltar si está seleccionada
                        val isSelected = selectedCategoryIndex == index
                        val isAnySelected = selectedCategoryIndex != null

                        val arcColor = when {
                            isSelected -> baseColor
                            isAnySelected -> baseColor.copy(alpha = 0.25f) // Atenuar las demás
                            else -> baseColor
                        }

                        val strokeWidth = if (isSelected) focusedStrokeWidthPx else baseStrokeWidthPx

                        if (sweepAngle > 0f) {
                            drawArc(
                                color = arcColor,
                                startAngle = startAngle,
                                sweepAngle = sweepAngle,
                                useCenter = false,
                                style = Stroke(width = strokeWidth, cap = StrokeCap.Round)
                            )
                        }
                        startAngle += sweepAngle
                    }
                }

                // Información central dinámica
                if (selectedCategoryIndex != null && selectedCategoryIndex!! in categoryShares.indices) {
                    val sel = categoryShares[selectedCategoryIndex!!]
                    val selColor = parseHexColor(sel.color)
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier.padding(horizontal = 16.dp)
                    ) {
                        Text(
                            text = "${getEmojiForCategoryIcon(sel.icon)} ${sel.name}",
                            fontSize = 12.sp,
                            color = selColor,
                            fontFamily = BrandMediumFont,
                            maxLines = 1,
                            textAlign = TextAlign.Center
                        )
                        Spacer(modifier = Modifier.height(3.dp))
                        Text(
                            text = AppCurrencies.format(sel.amount, currencyCode),
                            fontSize = 17.sp,
                            fontFamily = BrandTitleFont,
                            color = Color.White,
                            maxLines = 1
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = "${"%,.1f".format(sel.percentage)}% del total",
                            fontSize = 11.sp,
                            fontFamily = BrandNormalFont,
                            color = selColor.copy(alpha = 0.9f)
                        )
                    }
                } else {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier.padding(horizontal = 16.dp)
                    ) {
                        Text(
                            text = "Total Gastado",
                            fontSize = 11.sp,
                            color = Color.White.copy(alpha = 0.6f),
                            fontFamily = BrandMediumFont
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = formattedTotal,
                            fontSize = 18.sp,
                            fontFamily = BrandTitleFont,
                            color = Color.White,
                            maxLines = 1
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = "${categoryShares.size} categorías",
                            fontSize = 10.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.45f)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(22.dp))

            // ── Leyenda de Categorías con Colores Claros y Sincronizados ──
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                categoryShares.forEachIndexed { index, share ->
                    val catColor = parseHexColor(share.color)
                    val isSelected = selectedCategoryIndex == index

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(
                                if (isSelected) catColor.copy(alpha = 0.12f)
                                else Color.White.copy(alpha = 0.03f)
                            )
                            .border(
                                width = if (isSelected) 1.5.dp else 1.dp,
                                color = if (isSelected) catColor.copy(alpha = 0.6f) else Color.White.copy(alpha = 0.05f),
                                shape = RoundedCornerShape(14.dp)
                            )
                            .clickable {
                                selectedCategoryIndex = if (selectedCategoryIndex == index) null else index
                            }
                            .padding(horizontal = 12.dp, vertical = 11.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        // 1. Barra vertical de color sólido (Anclaje visual directo con la dona)
                        Box(
                            modifier = Modifier
                                .width(4.dp)
                                .height(30.dp)
                                .background(catColor, RoundedCornerShape(2.dp))
                        )

                        Spacer(modifier = Modifier.width(10.dp))

                        // 2. Icono con fondo y borde del color exacto
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .clip(CircleShape)
                                .background(catColor.copy(alpha = 0.16f))
                                .border(1.2.dp, catColor.copy(alpha = 0.45f), CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = getEmojiForCategoryIcon(share.icon),
                                fontSize = 16.sp
                            )
                        }

                        Spacer(modifier = Modifier.width(12.dp))

                        // 3. Nombre, chip de % y barra de progreso
                        Column(modifier = Modifier.weight(1f)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = share.name,
                                    fontFamily = BrandMediumFont,
                                    fontSize = 14.sp,
                                    color = Color.White,
                                    maxLines = 1
                                )
                                // Chip coloreado con el porcentaje
                                Box(
                                    modifier = Modifier
                                        .background(catColor.copy(alpha = 0.18f), RoundedCornerShape(4.dp))
                                        .padding(horizontal = 5.dp, vertical = 1.dp)
                                ) {
                                    Text(
                                        text = "${"%,.1f".format(share.percentage)}%",
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = BrandMediumFont,
                                        color = catColor
                                    )
                                }
                            }

                            Spacer(modifier = Modifier.height(6.dp))

                            // Barra de progreso horizontal con el color de la categoría
                            LinearProgressIndicator(
                                progress = { (share.percentage / 100f).toFloat() },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(4.dp)
                                    .clip(RoundedCornerShape(2.dp)),
                                color = catColor,
                                trackColor = Color.White.copy(alpha = 0.06f)
                            )
                        }

                        Spacer(modifier = Modifier.width(12.dp))

                        // 4. Monto
                        Text(
                            text = AppCurrencies.format(share.amount, currencyCode),
                            fontFamily = BrandMediumFont,
                            fontSize = 14.sp,
                            color = Color.White
                        )
                    }
                }
            }
        }
    }
}
