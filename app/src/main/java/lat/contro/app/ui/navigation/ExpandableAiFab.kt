package lat.contro.app.ui.navigation

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.*
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import lat.contro.app.ui.theme.Emerald500
import lat.contro.app.ui.theme.Slate900
import lat.contro.app.ui.auth.BrandNormalFont

@Composable
fun ExpandableAiFab(
    onNavigateToNewTransaction: () -> Unit,
    onNavigateToChatAssistant: () -> Unit,
    modifier: Modifier = Modifier
) {
    var expanded by remember { mutableStateOf(false) }

    // Animación de rotación para el ícono principal (+ a x)
    val rotation by animateFloatAsState(
        targetValue = if (expanded) 45f else 0f,
        animationSpec = spring(stiffness = Spring.StiffnessLow),
        label = "fab_rotation"
    )

    // Animación de pulsación continua (respiración) para el borde o escala
    val infiniteTransition = rememberInfiniteTransition(label = "pulse_transition")
    val pulseScale by infiniteTransition.animateFloat(
        initialValue = 1f,
        targetValue = 1.05f,
        animationSpec = infiniteRepeatable(
            animation = tween(1200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "pulse_scale"
    )

    Box(
        modifier = modifier,
        contentAlignment = Alignment.BottomEnd
    ) {
        Column(
            horizontalAlignment = Alignment.End
        ) {
            // Botón secundario: IA
            AnimatedVisibility(
                visible = expanded,
                enter = fadeIn() + slideInVertically(initialOffsetY = { 50 }),
                exit = fadeOut() + slideOutVertically(targetOffsetY = { 50 })
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(bottom = 16.dp)
                ) {
                    Text(
                        text = "Asistente IA",
                        color = Color.White,
                        fontFamily = BrandNormalFont,
                        fontSize = 14.sp,
                        modifier = Modifier
                            .background(Slate900.copy(alpha = 0.8f), RoundedCornerShape(8.dp))
                            .padding(horizontal = 12.dp, vertical = 6.dp)
                    )
                    Spacer(modifier = Modifier.width(12.dp))
                    SmallFloatingActionButton(
                        onClick = {
                            expanded = false
                            onNavigateToChatAssistant()
                        },
                        containerColor = Color(0xFF8B5CF6), // Púrpura IA
                        contentColor = Color.White,
                        shape = CircleShape
                    ) {
                        Icon(Icons.Filled.AutoAwesome, contentDescription = "IA")
                    }
                }
            }

            // Botón secundario: Nueva Transacción
            AnimatedVisibility(
                visible = expanded,
                enter = fadeIn() + slideInVertically(initialOffsetY = { 50 }),
                exit = fadeOut() + slideOutVertically(targetOffsetY = { 50 })
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(bottom = 16.dp)
                ) {
                    Text(
                        text = "Añadir Transacción",
                        color = Color.White,
                        fontFamily = BrandNormalFont,
                        fontSize = 14.sp,
                        modifier = Modifier
                            .background(Slate900.copy(alpha = 0.8f), RoundedCornerShape(8.dp))
                            .padding(horizontal = 12.dp, vertical = 6.dp)
                    )
                    Spacer(modifier = Modifier.width(12.dp))
                    SmallFloatingActionButton(
                        onClick = {
                            expanded = false
                            onNavigateToNewTransaction()
                        },
                        containerColor = Emerald500,
                        contentColor = Color.White,
                        shape = CircleShape
                    ) {
                        Icon(Icons.Filled.Add, contentDescription = "Nueva Transacción")
                    }
                }
            }

            // Botón Principal
            FloatingActionButton(
                onClick = { expanded = !expanded },
                modifier = Modifier.scale(if (!expanded) pulseScale else 1f),
                containerColor = Emerald500,
                contentColor = Color.White,
                shape = RoundedCornerShape(16.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.Add,
                    contentDescription = "Expandir Menú",
                    tint = Color.White,
                    modifier = Modifier.rotate(rotation)
                )
            }
        }
    }
}
