package lat.contro.app.ui.auth

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.*
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import lat.contro.app.ui.theme.*
import kotlin.math.abs

data class WelcomePage(
    val title: String,
    val description: String,
    val quote: String? = null,
    val illustrationType: Int // 0: LineChart, 1: Indicator, 2: Cards
)

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun WelcomeScreen(
    onNavigateToLogin: () -> Unit,
    onNavigateToRegister: () -> Unit
) {
    // Copy simple, orientada a beneficios y exenta de tecnicismos
    val pages = listOf(
        WelcomePage(
            title = "Toma el Control",
            description = "Sigue tus ingresos y egresos de forma sencilla. Visualiza con total claridad a dónde va cada centavo y planifica tu mes con tranquilidad.",
            quote = "“Lo que no se mide, no se controla”",
            illustrationType = 0
        ),
        WelcomePage(
            title = "Recomendaciones Inteligentes",
            description = "Recibe alertas automáticas que analizan tus hábitos diarios para ayudarte a evitar gastos innecesarios, deudas pendientes y suscripciones sin uso.",
            illustrationType = 1
        ),
        WelcomePage(
            title = "Finanzas Compartidas",
            description = "Comparte tus cuentas en pareja y sincroniza tus registros al instante. Administra gastos compartidos y personales en un mismo lugar.",
            illustrationType = 2
        )
    )

    val pagerState = rememberPagerState { pages.size }

    AuroraBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Header Logo
            Spacer(modifier = Modifier.height(20.dp))
            ControlaTBrand(logoSize = 54, fontSizeVal = 32)

            Spacer(modifier = Modifier.weight(1f))

            // Carousel Pager con Transformación 3D
            HorizontalPager(
                state = pagerState,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(440.dp)
            ) { pageIndex ->
                val page = pages[pageIndex]
                
                val pageOffset = (pagerState.currentPage - pageIndex) + pagerState.currentPageOffsetFraction
                val scale = 1f - (abs(pageOffset) * 0.16f).coerceIn(0f, 0.16f)
                val alpha = 1f - (abs(pageOffset) * 0.5f).coerceIn(0f, 0.5f)
                val rotationY = pageOffset * -18f

                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier
                        .fillMaxWidth()
                        .graphicsLayer {
                            scaleX = scale
                            scaleY = scale
                            this.alpha = alpha
                            this.rotationY = rotationY
                            cameraDistance = 8 * density
                        }
                        .padding(horizontal = 16.dp)
                ) {
                    // Ilustración financiera standalone (sin bordes ruidosos para mayor amplitud y limpieza)
                    Box(
                        modifier = Modifier
                            .size(190.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        when (page.illustrationType) {
                            0 -> FinancialLineChart(modifier = Modifier.fillMaxSize().padding(8.dp))
                            1 -> FinancialIndicatorChart(modifier = Modifier.fillMaxSize().padding(8.dp))
                            2 -> FinancialCardStack(modifier = Modifier.fillMaxSize().padding(8.dp))
                        }
                    }

                    Spacer(modifier = Modifier.height(32.dp))

                    Text(
                        text = page.title,
                        fontSize = 26.sp,
                        fontFamily = BrandTitleFont,
                        color = Color.White,
                        textAlign = TextAlign.Center,
                        letterSpacing = (-0.8).sp
                    )

                    if (page.quote != null) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = page.quote,
                            fontSize = 15.sp,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.SemiBold,
                            color = Color(0xFF10B981), // Menta/Esmeralda
                            textAlign = TextAlign.Center,
                            letterSpacing = 0.2.sp
                        )
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    Text(
                        text = page.description,
                        fontSize = 15.sp,
                        lineHeight = 23.sp,
                        fontFamily = BrandNormalFont,
                        color = Slate50.copy(alpha = 0.6f),
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(horizontal = 8.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Indicadores elásticos
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                pages.forEachIndexed { index, _ ->
                    val isSelected = pagerState.currentPage == index
                    
                    val dotWidth by animateDpAsState(
                        targetValue = if (isSelected) 26.dp else 8.dp,
                        animationSpec = spring(
                            dampingRatio = Spring.DampingRatioMediumBouncy,
                            stiffness = Spring.StiffnessMedium
                        ),
                        label = "dotWidth"
                    )
                    
                    val dotColor by animateColorAsState(
                        targetValue = if (isSelected) Color(0xFF10B981) else Color.White.copy(alpha = 0.2f),
                        animationSpec = tween(300),
                        label = "dotColor"
                    )

                    Box(
                        modifier = Modifier
                            .height(8.dp)
                            .width(dotWidth)
                            .clip(CircleShape)
                            .background(dotColor)
                    )
                }
            }

            Spacer(modifier = Modifier.weight(1f))

            // Action Buttons
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(16.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                ShimmerButton(
                    text = "Comenzar Gratis",
                    onClick = onNavigateToRegister,
                    modifier = Modifier.fillMaxWidth()
                )

                TextButton(
                    onClick = onNavigateToLogin,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = buildAnnotatedString {
                            append("¿Ya tienes una cuenta? ")
                            withStyle(style = SpanStyle(color = Color(0xFF10B981), fontWeight = FontWeight.Bold)) {
                                append("Iniciar Sesión")
                            }
                        },
                        color = Color.White.copy(alpha = 0.5f),
                        fontSize = 14.sp,
                        fontFamily = BrandMediumFont
                    )
                }
            }
            
            Spacer(modifier = Modifier.height(16.dp))

            // ── Trust badges (seguridad y confianza) ─────────────────────
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                val trustItems = listOf("🔒 Cifrado AES-256", "🚫 Sin publicidad", "📤 Tus datos son tuyos")
                trustItems.forEachIndexed { index, label ->
                    Text(
                        text = label,
                        style = MaterialTheme.typography.labelSmall.copy(
                            color = Color.White.copy(alpha = 0.40f),
                            fontFamily = BrandNormalFont
                        ),
                        fontSize = 10.sp
                    )
                    if (index < trustItems.lastIndex) {
                        Text(
                            text = "  ·  ",
                            color = Color.White.copy(alpha = 0.18f),
                            fontSize = 10.sp
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(8.dp))
        }
    }
}
