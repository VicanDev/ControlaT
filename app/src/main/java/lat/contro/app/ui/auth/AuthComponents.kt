package lat.contro.app.ui.auth

import android.graphics.Typeface
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import lat.contro.app.R
import lat.contro.app.ui.theme.*
import kotlin.math.cos
import kotlin.math.sin
import androidx.compose.ui.autofill.AutofillType
import androidx.compose.ui.autofill.AutofillNode
import androidx.compose.ui.platform.LocalAutofill
import androidx.compose.ui.platform.LocalAutofillTree
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.composed

@OptIn(ExperimentalComposeUiApi::class)
fun Modifier.autofill(
    autofillTypes: List<AutofillType>,
    onFill: (String) -> Unit,
) = composed {
    val autofill = LocalAutofill.current
    val autofillNode = AutofillNode(onFill = onFill, autofillTypes = autofillTypes)
    LocalAutofillTree.current += autofillNode

    this.onGloballyPositioned {
        autofillNode.boundingBox = it.boundsInWindow()
    }.onFocusChanged { focusState ->
        autofill?.run {
            if (focusState.isFocused) {
                requestAutofillForNode(autofillNode)
            } else {
                cancelAutofillForNode(autofillNode)
            }
        }
    }
}

/**
 * Tipografías de corte geométrico y corporativo usando typefaces del sistema.
 * Evitan Roboto básico y dan un look premium a lo Montserrat/Inter.
 */
val BrandTitleFont = FontFamily(Typeface.create("sans-serif-black", Typeface.NORMAL))
val BrandMediumFont = FontFamily(Typeface.create("sans-serif-medium", Typeface.NORMAL))
val BrandNormalFont = FontFamily(Typeface.create("sans-serif", Typeface.NORMAL))

/**
 * =====================================================================
 * LOGO OFICIAL HD DE CONTROLAT (PURO Y FLOTANTE)
 * Glifo oficial transparente sin recuadros ni marcos, integrándose
 * limpiamente y con máxima nitidez sobre el fondo de la pantalla.
 * =====================================================================
 */
@Composable
fun ControlaTLogo(
    modifier: Modifier = Modifier
) {
    Image(
        painter = painterResource(id = R.drawable.ic_splash_logo),
        contentDescription = "Logo ControlaT",
        modifier = modifier
    )
}

/**
 * Brand title con logo integrado y tipografía oficial bicolor
 */
@Composable
fun ControlaTBrand(
    modifier: Modifier = Modifier,
    logoSize: Int = 52,
    fontSizeVal: Int = 32
) {
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center
    ) {
        ControlaTLogo(modifier = Modifier.size(logoSize.dp))
        Spacer(modifier = Modifier.width(14.dp))
        Text(
            text = buildAnnotatedString {
                withStyle(style = SpanStyle(color = Color.White)) {
                    append("Controla")
                }
                withStyle(
                    style = SpanStyle(
                        color = Emerald400,
                        fontWeight = FontWeight.Black
                    )
                ) {
                    append("T")
                }
            },
            fontSize = fontSizeVal.sp,
            fontFamily = BrandTitleFont,
            fontWeight = FontWeight.Bold,
            letterSpacing = (-0.5).sp
        )
    }
}

/**
 * =====================================================================
 * AURORA BACKGROUND CON REJILLA FINANCIERA (GRID)
 * Fondo premium obsidian-dark con un brillo de marca muy sutil y elegante.
 * Limpio de grids ruidosos para un look premium y sofisticado.
 * =====================================================================
 */
@Composable
fun AuroraBackground(
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.() -> Unit
) {
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(
                brush = Brush.verticalGradient(
                    colors = listOf(
                        Color(0xFF0A0C10), // Obsidiana superior
                        Color(0xFF030406)  // Negro absoluto
                    )
                )
            )
            .drawBehind {
                val w = size.width
                val h = size.height

                // Un único resplandor cian/esmeralda muy suave en el tope para identidad de marca
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(Color(0xFF0FAF71).copy(alpha = 0.06f), Color.Transparent),
                        center = Offset(w * 0.5f, 0f),
                        radius = w * 0.8f
                    ),
                    center = Offset(w * 0.5f, 0f),
                    radius = w * 0.8f
                )

                // Un sutil resplandor índigo en el fondo
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(Color(0xFF4F46E5).copy(alpha = 0.05f), Color.Transparent),
                        center = Offset(w * 0.5f, h),
                        radius = w * 0.8f
                    ),
                    center = Offset(w * 0.5f, h),
                    radius = w * 0.8f
                )
            }
    ) {
        content()
    }
}

/**
 * =====================================================================
 * ILUSTRACIÓN 1: GRÁFICO FINANCIERO DINÁMICO (FINANCIAL LINE CHART)
 * Dibuja un gráfico de líneas limpio, moderno y minimalista.
 * =====================================================================
 */
@Composable
fun FinancialLineChart(
    modifier: Modifier = Modifier
) {
    val transition = rememberInfiniteTransition(label = "chartTransition")
    
    val pulseScale by transition.animateFloat(
        initialValue = 4f,
        targetValue = 10f,
        animationSpec = infiniteRepeatable(
            animation = tween(1400, easing = EaseInOutSine),
            repeatMode = RepeatMode.Reverse
        ),
        label = "pulse"
    )

    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val padding = w * 0.08f

        val gridStep = (w - 2 * padding) / 4f

        val points = listOf(
            Offset(padding, h * 0.72f),
            Offset(padding + gridStep, h * 0.62f),
            Offset(padding + 2 * gridStep, h * 0.78f),
            Offset(padding + 3 * gridStep, h * 0.42f),
            Offset(w - padding, h * 0.22f)
        )

        val path = Path().apply {
            moveTo(points[0].x, points[0].y)
            for (i in 0 until points.size - 1) {
                val p1 = points[i]
                val p2 = points[i + 1]
                val controlX = (p1.x + p2.x) / 2f
                cubicTo(controlX, p1.y, controlX, p2.y, p2.x, p2.y)
            }
        }

        val fillPath = Path().apply {
            addPath(path)
            lineTo(w - padding, h - padding)
            lineTo(padding, h - padding)
            close()
        }

        // 1. Área degradada
        drawPath(
            path = fillPath,
            brush = Brush.verticalGradient(
                colors = listOf(Color(0xFF10B981).copy(alpha = 0.15f), Color.Transparent),
                startY = h * 0.22f,
                endY = h - padding
            )
        )

        // 2. Línea neon
        drawPath(
            path = path,
            color = Color(0xFF10B981),
            style = Stroke(width = 5f, cap = StrokeCap.Round)
        )

        // 3. Nodo final
        val lastPoint = points.last()
        drawCircle(
            color = Color(0xFF10B981).copy(alpha = 0.2f),
            radius = pulseScale,
            center = lastPoint
        )
        drawCircle(
            color = Color.White,
            radius = 4f,
            center = lastPoint
        )
    }
}

/**
 * =====================================================================
 * ILUSTRACIÓN 2: AGENTE ANALIZADOR DE DERIVA (RADAR INDICATOR CHART)
 * Anillos minimalistas de progreso financiero.
 * =====================================================================
 */
@Composable
fun FinancialIndicatorChart(
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val center = Offset(w / 2f, h / 2f)

        // Anillo 1 (Esmeralda)
        drawArc(
            color = Color.White.copy(alpha = 0.04f),
            startAngle = 0f,
            sweepAngle = 360f,
            useCenter = false,
            topLeft = Offset(center.x - w * 0.38f, center.y - w * 0.38f),
            size = Size(w * 0.76f, w * 0.76f),
            style = Stroke(width = w * 0.04f)
        )
        drawArc(
            color = Color(0xFF10B981),
            startAngle = -90f,
            sweepAngle = 220f,
            useCenter = false,
            topLeft = Offset(center.x - w * 0.38f, center.y - w * 0.38f),
            size = Size(w * 0.76f, w * 0.76f),
            style = Stroke(width = w * 0.04f, cap = StrokeCap.Round)
        )

        // Anillo 2 (Índigo)
        drawArc(
            color = Color.White.copy(alpha = 0.04f),
            startAngle = 0f,
            sweepAngle = 360f,
            useCenter = false,
            topLeft = Offset(center.x - w * 0.26f, center.y - w * 0.26f),
            size = Size(w * 0.52f, w * 0.52f),
            style = Stroke(width = w * 0.04f)
        )
        drawArc(
            color = Color(0xFF6366F1),
            startAngle = -90f,
            sweepAngle = 150f,
            useCenter = false,
            topLeft = Offset(center.x - w * 0.26f, center.y - w * 0.26f),
            size = Size(w * 0.52f, w * 0.52f),
            style = Stroke(width = w * 0.04f, cap = StrokeCap.Round)
        )
    }
}

/**
 * =====================================================================
 * ILUSTRACIÓN 3: TARJETAS COMPARTIDAS (FINANCIAL CARD STACK)
 * Dos tarjetas de crédito minimalistas solapadas.
 * =====================================================================
 */
@Composable
fun FinancialCardStack(
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        
        val cardW = w * 0.65f
        val cardH = cardW * 0.62f
        val rx = cardW * 0.12f

        // Tarjeta trasera (Índigo)
        drawRoundRect(
            brush = Brush.linearGradient(
                colors = listOf(Color(0xFF4F46E5), Color(0xFF4338CA)),
                start = Offset(0f, 0f),
                end = Offset(cardW, cardH)
            ),
            topLeft = Offset(w * 0.12f, h * 0.26f),
            size = Size(cardW, cardH),
            cornerRadius = CornerRadius(rx, rx)
        )

        // Tarjeta delantera (Menta)
        drawRoundRect(
            brush = Brush.linearGradient(
                colors = listOf(Color(0xFF10B981), Color(0xFF059669)),
                start = Offset(0f, 0f),
                end = Offset(cardW, cardH)
            ),
            topLeft = Offset(w * 0.24f, h * 0.36f),
            size = Size(cardW, cardH),
            cornerRadius = CornerRadius(rx, rx)
        )
    }
}

/**
 * =====================================================================
 * SHIMMER BUTTON (BOTÓN METALIZADO CON DESTELLO)
 * Un botón premium con un efecto shimmer diagonal que barre de izquierda
 * a derecha constantemente, incitando a la interacción.
 * =====================================================================
 */
@Composable
fun ShimmerButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    isLoading: Boolean = false
) {
    val infiniteTransition = rememberInfiniteTransition(label = "btnShimmer")
    
    val progress by infiniteTransition.animateFloat(
        initialValue = -0.3f,
        targetValue = 1.3f,
        animationSpec = infiniteRepeatable(
            animation = tween(2200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "progress"
    )

    Button(
        onClick = onClick,
        modifier = modifier
            .fillMaxWidth()
            .height(56.dp)
            .clip(RoundedCornerShape(16.dp))
            .drawBehind {
                if (enabled && !isLoading) {
                    val brushWidth = size.width
                    val currentX = brushWidth * progress
                    
                    val shimmerBrush = Brush.linearGradient(
                        colors = listOf(
                            Color(0xFF0FAF71),
                            Color(0xFF10B981),
                            Color.White.copy(alpha = 0.4f),
                            Color(0xFF10B981),
                            Color(0xFF0D9488)
                        ),
                        start = Offset(currentX, 0f),
                        end = Offset(currentX + 260f, size.height)
                    )
                    drawRect(brush = shimmerBrush)
                }
            },
        shape = RoundedCornerShape(16.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = if (enabled) Color.Transparent else Color.White.copy(alpha = 0.08f),
            disabledContainerColor = Color.White.copy(alpha = 0.08f)
        ),
        enabled = enabled && !isLoading,
        contentPadding = PaddingValues()
    ) {
        if (isLoading) {
            CircularProgressIndicator(
                color = Color.White,
                modifier = Modifier.size(24.dp),
                strokeWidth = 2.5.dp
            )
        } else {
            Text(
                text = text,
                color = if (enabled) Color.White else Color.White.copy(alpha = 0.3f),
                fontSize = 16.sp,
                fontFamily = BrandMediumFont,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.2.sp
            )
        }
    }
}

/**
 * =====================================================================
 * PREMIUM TEXT FIELD (INPUT CON EFECTOS DE FOCO)
 * Campo de texto personalizado que escala ligeramente al recibir foco
 * y transiciona de color con interpolaciones suaves.
 * =====================================================================
 */
@OptIn(ExperimentalMaterial3Api::class, ExperimentalComposeUiApi::class)
@Composable
fun PremiumTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    visualTransformation: VisualTransformation = VisualTransformation.None,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    keyboardActions: KeyboardActions = KeyboardActions.Default,
    singleLine: Boolean = true,
    leadingIcon: @Composable (() -> Unit)? = null,
    trailingIcon: @Composable (() -> Unit)? = null,
    autofillTypes: List<AutofillType> = emptyList()
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isFocused by interactionSource.collectIsFocusedAsState()

    val scale by animateFloatAsState(
        targetValue = if (isFocused) 1.01f else 1f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessLow
        ),
        label = "fieldScale"
    )

    val borderColor by animateColorAsState(
        targetValue = if (isFocused) Color(0xFF10B981) else Color.White.copy(alpha = 0.08f),
        animationSpec = tween(200),
        label = "borderColor"
    )

    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(label) },
        visualTransformation = visualTransformation,
        keyboardOptions = keyboardOptions,
        keyboardActions = keyboardActions,
        singleLine = singleLine,
        interactionSource = interactionSource,
        leadingIcon = leadingIcon,
        trailingIcon = trailingIcon,
        modifier = modifier
            .fillMaxWidth()
            .then(
                if (autofillTypes.isNotEmpty()) {
                    Modifier.autofill(
                        autofillTypes = autofillTypes,
                        onFill = onValueChange
                    )
                } else Modifier
            )
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            },
        shape = RoundedCornerShape(14.dp),
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = borderColor,
            unfocusedBorderColor = borderColor,
            focusedLabelColor = Color(0xFF10B981),
            unfocusedLabelColor = Slate50.copy(alpha = 0.75f),
            focusedPlaceholderColor = Slate50.copy(alpha = 0.75f),
            unfocusedPlaceholderColor = Slate50.copy(alpha = 0.65f),
            focusedTextColor = Color.White,
            unfocusedTextColor = Color.White,
            focusedContainerColor = Slate900.copy(alpha = 0.3f),
            unfocusedContainerColor = Slate900.copy(alpha = 0.1f)
        )
    )
}


