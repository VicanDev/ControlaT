package lat.contro.app.ui.components

import androidx.annotation.RawRes
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.airbnb.lottie.compose.LottieAnimation
import com.airbnb.lottie.compose.LottieCompositionSpec
import com.airbnb.lottie.compose.LottieConstants
import com.airbnb.lottie.compose.animateLottieCompositionAsState
import com.airbnb.lottie.compose.rememberLottieComposition
import lat.contro.app.R

/**
 * Componente base para renderizar animaciones Lottie desde la carpeta res/raw.
 */
@Composable
fun LottieRawAnimation(
    @RawRes rawRes: Int,
    modifier: Modifier = Modifier,
    iterations: Int = 1,
    isPlaying: Boolean = true,
    speed: Float = 1f,
    onAnimationEnd: (() -> Unit)? = null
) {
    val composition by rememberLottieComposition(LottieCompositionSpec.RawRes(rawRes))
    val progress by animateLottieCompositionAsState(
        composition = composition,
        isPlaying = isPlaying,
        iterations = iterations,
        speed = speed
    )

    LaunchedEffect(progress) {
        if (progress == 1f && onAnimationEnd != null) {
            onAnimationEnd()
        }
    }

    LottieAnimation(
        composition = composition,
        progress = { progress },
        modifier = modifier
    )
}

/**
 * Checkmark animado verde para confirmación de transacciones guardadas con éxito.
 */
@Composable
fun SuccessCheckAnimation(
    modifier: Modifier = Modifier.size(120.dp),
    onAnimationEnd: (() -> Unit)? = null
) {
    LottieRawAnimation(
        rawRes = R.raw.lottie_success,
        modifier = modifier,
        iterations = 1,
        speed = 1f,
        onAnimationEnd = onAnimationEnd
    )
}

/**
 * Estallido de confeti y estrellas para logros y celebraciones de metas.
 */
@Composable
fun ConfettiCelebrationAnimation(
    modifier: Modifier = Modifier.size(220.dp),
    onAnimationEnd: (() -> Unit)? = null
) {
    LottieRawAnimation(
        rawRes = R.raw.lottie_confetti,
        modifier = modifier,
        iterations = 1,
        speed = 1.2f,
        onAnimationEnd = onAnimationEnd
    )
}

/**
 * Spinner animado moderno para estados de carga y sincronización.
 */
@Composable
fun LoadingSpinnerAnimation(
    modifier: Modifier = Modifier.size(64.dp)
) {
    val composition by rememberLottieComposition(LottieCompositionSpec.RawRes(R.raw.lottie_loading))
    val progress by animateLottieCompositionAsState(
        composition = composition,
        iterations = LottieConstants.IterateForever,
        speed = 1f
    )

    LottieAnimation(
        composition = composition,
        progress = { progress },
        modifier = modifier
    )
}
