package lat.contro.app.ui.splash

import androidx.compose.animation.core.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import lat.contro.app.R
import lat.contro.app.ui.theme.Emerald400
import lat.contro.app.ui.theme.Emerald500
import lat.contro.app.ui.theme.Slate950

/**
 * Transición cinematográfica fluida de inicio para ControlaT.
 *
 * El conjunto (Logo oficial + Tipografía "ControlaT") realiza un suave
 * zoom continuo hacia adelante durante 2.5 segundos con desvanecimiento inicial
 * y halo de luz ambiental mientras se completa la carga de la aplicación.
 */
@Composable
fun SplashScreen(
    onSplashFinished: () -> Unit
) {
    // Escala continua (zoom suave hacia adelante) de 0.88f a 1.08f durante 2.5s (2500ms)
    val contentScale = remember { Animatable(0.88f) }
    // Fade-in suave inicial
    val contentAlpha = remember { Animatable(0f) }

    // Halo de Luz Pulsante (Latido Esmeralda de fondo)
    val ambientGlowAlpha = remember { Animatable(0f) }
    val infiniteTransition = rememberInfiniteTransition(label = "pulse_aura")
    val glowScale by infiniteTransition.animateFloat(
        initialValue = 0.90f,
        targetValue = 1.25f,
        animationSpec = infiniteRepeatable(
            animation = tween(1250, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "glow_scale"
    )
    val glowAlphaPulse by infiniteTransition.animateFloat(
        initialValue = 0.35f,
        targetValue = 0.70f,
        animationSpec = infiniteRepeatable(
            animation = tween(1250, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "glow_alpha_pulse"
    )

    LaunchedEffect(Unit) {
        // Fade in suave inicial (0 a 500ms)
        launch {
            contentAlpha.animateTo(
                targetValue = 1f,
                animationSpec = tween(durationMillis = 500, easing = LinearOutSlowInEasing)
            )
        }
        // Fade in del resplandor de fondo
        launch {
            ambientGlowAlpha.animateTo(
                targetValue = 1f,
                animationSpec = tween(durationMillis = 600, easing = LinearOutSlowInEasing)
            )
        }
        // Suave zoom continuo hacia adelante por 2.5 segundos (2500ms)
        launch {
            contentScale.animateTo(
                targetValue = 1.08f,
                animationSpec = tween(
                    durationMillis = 2500,
                    easing = CubicBezierEasing(0.2f, 0.0f, 0.2f, 1.0f)
                )
            )
        }

        // Espera exacta de 2.5 segundos antes de terminar el splash y dar paso a la app
        delay(2500)
        onSplashFinished()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Slate950),
        contentAlignment = Alignment.Center
    ) {
        // ── A. Halo de Luz Esmeralda y Dorada de Fondo ───────────────────────
        Box(
            modifier = Modifier
                .size(280.dp)
                .scale(glowScale * contentScale.value)
                .alpha(ambientGlowAlpha.value * glowAlphaPulse)
                .blur(55.dp)
                .background(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            Color(0xFFFDE047).copy(alpha = 0.40f), // Resplandor dorado
                            Emerald400.copy(alpha = 0.60f),        // Luz esmeralda
                            Emerald500.copy(alpha = 0.25f),
                            Color.Transparent
                        )
                    ),
                    shape = CircleShape
                )
        )

        // ── B. Contenedor Unificado (Logo + ControlaT con Zoom Continuo) ─────
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
            modifier = Modifier
                .scale(contentScale.value)
                .alpha(contentAlpha.value)
        ) {
            // Logo Oficial Nítido
            Box(
                modifier = Modifier.size(150.dp),
                contentAlignment = Alignment.Center
            ) {
                Image(
                    painter = painterResource(id = R.drawable.ic_splash_logo),
                    contentDescription = "ControlaT Logo",
                    modifier = Modifier.fillMaxSize()
                )
            }

            Spacer(modifier = Modifier.height(24.dp))

            // Tipografía Oficial "ControlaT"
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
                fontSize = 34.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.5.sp
            )
        }
    }
}
