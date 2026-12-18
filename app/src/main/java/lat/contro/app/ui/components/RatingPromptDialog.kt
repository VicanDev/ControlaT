package lat.contro.app.ui.components

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.ThumbUp
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.auth.BrandTitleFont
import lat.contro.app.ui.theme.Emerald500
import lat.contro.app.ui.theme.Emerald700
import lat.contro.app.ui.theme.Slate900
import lat.contro.app.ui.theme.Slate950

/**
 * Diálogo de Calificación con Estrategia "Smart Gating" (Filtro de 5 Estrellas).
 */
@Composable
fun RatingPromptDialog(
    onRatePositive: () -> Unit,
    onContactSupport: () -> Unit,
    onDismiss: () -> Unit
) {
    var step by remember { mutableStateOf(1) } // 1: Pre-filtro, 2: Feedback negativo privado

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Card(
            modifier = Modifier
                .fillMaxWidth(0.92f)
                .padding(vertical = 24.dp),
            shape = RoundedCornerShape(28.dp),
            colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.95f)),
            border = BorderStroke(
                1.dp,
                Brush.linearGradient(
                    listOf(
                        Color(0xFF10B981).copy(alpha = 0.35f),
                        Color(0xFF6366F1).copy(alpha = 0.35f)
                    )
                )
            ),
            elevation = CardDefaults.cardElevation(defaultElevation = 16.dp)
        ) {
            Box(modifier = Modifier.fillMaxWidth()) {
                // Botón Cerrar (X)
                IconButton(
                    onClick = onDismiss,
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.Close,
                        contentDescription = "Cerrar",
                        tint = Color.White.copy(alpha = 0.5f),
                        modifier = Modifier.size(20.dp)
                    )
                }

                AnimatedContent(
                    targetState = step,
                    transitionSpec = { fadeIn() togetherWith fadeOut() },
                    label = "RatingStepAnimation"
                ) { currentStep ->
                    if (currentStep == 1) {
                        // ── PASO 1: PRE-FILTRO DE SATISFACCIÓN ──
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 24.dp, vertical = 28.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            // Icono decorativo con resplandor
                            Box(
                                modifier = Modifier
                                    .size(64.dp)
                                    .clip(CircleShape)
                                    .background(Color(0xFFFBBF24).copy(alpha = 0.15f))
                                    .border(1.dp, Color(0xFFFBBF24).copy(alpha = 0.4f), CircleShape),
                                contentAlignment = Alignment.Center
                            ) {
                                Text("⭐", fontSize = 32.sp)
                            }

                            Spacer(modifier = Modifier.height(16.dp))

                            Text(
                                text = "¿Te está gustando ControlaT?",
                                fontSize = 20.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = BrandTitleFont,
                                color = Color.White,
                                textAlign = TextAlign.Center
                            )

                            Spacer(modifier = Modifier.height(8.dp))

                            Text(
                                text = "Tu valoración nos ayuda a seguir manteniendo la app rápida, segura y libre de publicidad.",
                                fontSize = 13.sp,
                                fontFamily = BrandNormalFont,
                                color = Color.White.copy(alpha = 0.7f),
                                textAlign = TextAlign.Center,
                                lineHeight = 18.sp
                            )

                            Spacer(modifier = Modifier.height(24.dp))

                            // Botón 1: Positivo (5 Estrellas en Google Play)
                            Button(
                                onClick = onRatePositive,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(50.dp),
                                shape = RoundedCornerShape(16.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = Emerald500,
                                    contentColor = Slate950
                                ),
                                elevation = ButtonDefaults.buttonElevation(defaultElevation = 6.dp)
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Star,
                                        contentDescription = null,
                                        tint = Slate950,
                                        modifier = Modifier.size(20.dp)
                                    )
                                    Text(
                                        text = "¡Sí, me encanta! (5 ⭐)",
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = BrandMediumFont
                                    )
                                }
                            }

                            Spacer(modifier = Modifier.height(10.dp))

                            // Botón 2: Constructivo / Queja privada
                            OutlinedButton(
                                onClick = { step = 2 },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(48.dp),
                                shape = RoundedCornerShape(16.dp),
                                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.15f)),
                                colors = ButtonDefaults.outlinedButtonColors(
                                    contentColor = Color.White.copy(alpha = 0.85f)
                                )
                            ) {
                                Text(
                                    text = "Podría mejorar / Tengo dudas",
                                    fontSize = 13.sp,
                                    fontFamily = BrandMediumFont
                                )
                            }

                            Spacer(modifier = Modifier.height(6.dp))

                            // Botón 3: Más tarde
                            TextButton(
                                onClick = onDismiss,
                                modifier = Modifier.padding(top = 4.dp)
                            ) {
                                Text(
                                    text = "Quizás más tarde",
                                    fontSize = 12.sp,
                                    color = Color.White.copy(alpha = 0.45f),
                                    fontFamily = BrandNormalFont
                                )
                            }
                        }
                    } else {
                        // ── PASO 2: FEEDBACK PRIVADO (SOPORTE DIRECTO) ──
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 24.dp, vertical = 28.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(64.dp)
                                    .clip(CircleShape)
                                    .background(Color(0xFF25D366).copy(alpha = 0.15f))
                                    .border(1.dp, Color(0xFF25D366).copy(alpha = 0.4f), CircleShape),
                                contentAlignment = Alignment.Center
                            ) {
                                Text("💬", fontSize = 32.sp)
                            }

                            Spacer(modifier = Modifier.height(16.dp))

                            Text(
                                text = "Queremos escucharte",
                                fontSize = 20.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = BrandTitleFont,
                                color = Color.White,
                                textAlign = TextAlign.Center
                            )

                            Spacer(modifier = Modifier.height(8.dp))

                            Text(
                                text = "Escríbenos directamente a nuestro WhatsApp oficial. Resolveremos tus dudas y tomaremos en cuenta tus ideas para la próxima actualización.",
                                fontSize = 13.sp,
                                fontFamily = BrandNormalFont,
                                color = Color.White.copy(alpha = 0.7f),
                                textAlign = TextAlign.Center,
                                lineHeight = 18.sp
                            )

                            Spacer(modifier = Modifier.height(24.dp))

                            Button(
                                onClick = onContactSupport,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(50.dp),
                                shape = RoundedCornerShape(16.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = Color(0xFF25D366),
                                    contentColor = Color.White
                                )
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Chat,
                                        contentDescription = null,
                                        tint = Color.White,
                                        modifier = Modifier.size(20.dp)
                                    )
                                    Text(
                                        text = "Contactar Soporte por WhatsApp",
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = BrandMediumFont
                                    )
                                }
                            }

                            Spacer(modifier = Modifier.height(10.dp))

                            TextButton(onClick = onDismiss) {
                                Text(
                                    text = "Volver a la app",
                                    fontSize = 13.sp,
                                    color = Color.White.copy(alpha = 0.5f),
                                    fontFamily = BrandNormalFont
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
