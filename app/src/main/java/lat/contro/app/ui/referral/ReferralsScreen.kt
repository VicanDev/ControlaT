package lat.contro.app.ui.referral

import android.content.Intent
import android.widget.Toast
import androidx.compose.animation.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.ui.auth.AuroraBackground
import lat.contro.app.ui.auth.BrandTitleFont
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.theme.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReferralsScreen(
    onNavigateBack: () -> Unit,
    viewModel: ReferralsViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    val clipboardManager = LocalClipboardManager.current

    val refCode by viewModel.refCode.collectAsState()
    val summary by viewModel.summary.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()
    val isClaiming by viewModel.isClaiming.collectAsState()
    var showEarlyClaimDialog by remember { mutableStateOf(false) }

    val currentMonthsAwarded = when {
        summary.qualified >= 5 -> 6
        summary.qualified >= 3 -> 3
        else -> 1
    }

    val shareUrl = remember(refCode) {
        "https://controla-t.vercel.app/register?ref=${refCode ?: ""}"
    }

    AuroraBackground {
        Scaffold(
            containerColor = Color.Transparent,
            topBar = {
                TopAppBar(
                    title = { 
                        Text(
                            text = "Premios y Referidos", 
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandTitleFont,
                            color = Color.White
                        ) 
                    },
                    navigationIcon = {
                        IconButton(onClick = onNavigateBack) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = "Volver",
                                tint = Emerald500
                            )
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = Color.Transparent,
                        titleContentColor = Color.White
                    )
                )
            }
        ) { paddingValues ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(paddingValues)
            ) {
                if (isLoading || isClaiming) {
                    LinearProgressIndicator(
                        modifier = Modifier.fillMaxWidth().align(Alignment.TopCenter),
                        color = Emerald500,
                        trackColor = Color.Transparent
                    )
                }

                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(24.dp),
                    verticalArrangement = Arrangement.spacedBy(20.dp)
                ) {
                    // 1. Hero Promo Card with Ticket layout
                    item {
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(24.dp),
                            colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.65f)),
                            elevation = CardDefaults.cardElevation(defaultElevation = 8.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .border(
                                        width = 1.2.dp,
                                        brush = Brush.linearGradient(
                                            colors = listOf(
                                                Color(0xFFFBBF24).copy(alpha = 0.35f),
                                                Color(0xFF10B981).copy(alpha = 0.35f)
                                            )
                                        ),
                                        shape = RoundedCornerShape(24.dp)
                                    )
                            ) {
                                Canvas(modifier = Modifier.matchParentSize()) {
                                    drawCircle(
                                        brush = Brush.radialGradient(
                                            colors = listOf(Color(0xFFFBBF24).copy(alpha = 0.08f), Color.Transparent),
                                            radius = size.width * 0.4f
                                        ),
                                        center = Offset(size.width / 2f, size.height * 0.3f)
                                    )
                                }

                                Column(
                                    modifier = Modifier.padding(24.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(64.dp)
                                            .clip(CircleShape)
                                            .background(
                                                Brush.linearGradient(
                                                    colors = listOf(Color(0xFFFBBF24).copy(alpha = 0.15f), Color(0xFF10B981).copy(alpha = 0.15f))
                                                )
                                            )
                                            .border(1.dp, Color(0xFFFBBF24).copy(alpha = 0.3f), CircleShape),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.CardGiftcard,
                                            contentDescription = null,
                                            tint = Color(0xFFFBBF24),
                                            modifier = Modifier.size(32.dp)
                                        )
                                    }

                                    Spacer(modifier = Modifier.height(16.dp))

                                    Text(
                                        text = "¡Comparte ControlaT!",
                                        fontWeight = FontWeight.Black,
                                        fontFamily = BrandTitleFont,
                                        fontSize = 22.sp,
                                        color = Color.White
                                    )

                                    Spacer(modifier = Modifier.height(8.dp))

                                    Text(
                                        text = "Comparte tu enlace de invitación. Cuando tus amigos se registren y empiecen a usar la aplicación, ganarás meses de ControlaT Pro gratis.",
                                        textAlign = TextAlign.Center,
                                        fontSize = 13.sp,
                                        fontFamily = BrandNormalFont,
                                        lineHeight = 19.sp,
                                        color = Color.White.copy(alpha = 0.7f)
                                    )
                                }
                            }
                        }
                    }

                    // 2. Rewards Milestones Card
                    item {
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(20.dp),
                            colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.5f)),
                            elevation = CardDefaults.cardElevation(defaultElevation = 4.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .border(
                                        width = 1.dp,
                                        color = Color.White.copy(alpha = 0.08f),
                                        shape = RoundedCornerShape(20.dp)
                                    )
                            ) {
                                Column(modifier = Modifier.padding(20.dp)) {
                                    Text(
                                        text = "TABLA DE RECOMPENSAS",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = BrandMediumFont,
                                        color = Color(0xFFFBBF24),
                                        letterSpacing = 1.sp,
                                        modifier = Modifier.padding(bottom = 12.dp)
                                    )

                                    RewardMilestoneRow(friendsCount = 1, monthsAwarded = 1, isCompleted = summary.qualified >= 1)
                                    HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp), color = Color.White.copy(alpha = 0.06f))
                                    RewardMilestoneRow(friendsCount = 3, monthsAwarded = 2, isCompleted = summary.qualified >= 3, additional = true)
                                    HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp), color = Color.White.copy(alpha = 0.06f))
                                    RewardMilestoneRow(friendsCount = 5, monthsAwarded = 3, isCompleted = summary.qualified >= 5, additional = true)

                                    Spacer(modifier = Modifier.height(14.dp))

                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(
                                            imageVector = Icons.Default.Info,
                                            contentDescription = null,
                                            tint = Color(0xFFFBBF24).copy(alpha = 0.8f),
                                            modifier = Modifier.size(14.dp)
                                        )
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(
                                            text = "Tu amigo también recibe 1 mes gratis de Pro al activarse.",
                                            fontSize = 11.sp,
                                            fontFamily = BrandNormalFont,
                                            fontWeight = FontWeight.Medium,
                                            color = Color.White.copy(alpha = 0.6f)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // 3. User Referral Code Box (Voucher Ticket style)
                    item {
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(20.dp),
                            colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.6f)),
                            elevation = CardDefaults.cardElevation(defaultElevation = 6.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .border(
                                        width = 1.dp,
                                        brush = Brush.linearGradient(
                                            colors = listOf(
                                                Color(0xFF10B981).copy(alpha = 0.25f),
                                                Color(0xFF6366F1).copy(alpha = 0.25f)
                                            )
                                        ),
                                        shape = RoundedCornerShape(20.dp)
                                    )
                            ) {
                                Column(
                                    modifier = Modifier.padding(20.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    Text(
                                        text = "TU CÓDIGO DE INVITACIÓN",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = BrandMediumFont,
                                        color = Color.White.copy(alpha = 0.5f),
                                        letterSpacing = 0.8.sp
                                    )

                                    Spacer(modifier = Modifier.height(12.dp))

                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(14.dp))
                                            .background(Color.Black.copy(alpha = 0.3f))
                                            .border(1.dp, Color(0xFF10B981).copy(alpha = 0.3f), RoundedCornerShape(14.dp))
                                            .padding(vertical = 12.dp, horizontal = 16.dp),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = refCode ?: "CARGANDO...",
                                            fontWeight = FontWeight.Black,
                                            fontSize = 26.sp,
                                            fontFamily = FontFamily.Monospace,
                                            color = Color(0xFF10B981),
                                            letterSpacing = 2.sp
                                        )
                                    }

                                    Spacer(modifier = Modifier.height(8.dp))

                                    Text(
                                        text = shareUrl,
                                        fontSize = 10.sp,
                                        fontFamily = FontFamily.Monospace,
                                        color = Color.White.copy(alpha = 0.4f),
                                        modifier = Modifier.padding(horizontal = 16.dp),
                                        maxLines = 1,
                                        textAlign = TextAlign.Center
                                    )

                                    Spacer(modifier = Modifier.height(20.dp))

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                                    ) {
                                        Button(
                                            onClick = {
                                                clipboardManager.setText(AnnotatedString(shareUrl))
                                                Toast.makeText(context, "Enlace copiado al portapapeles", Toast.LENGTH_SHORT).show()
                                            },
                                            modifier = Modifier.weight(1f),
                                            colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                                            shape = RoundedCornerShape(12.dp)
                                        ) {
                                            Icon(Icons.Default.ContentCopy, contentDescription = null, modifier = Modifier.size(16.dp))
                                            Spacer(modifier = Modifier.width(8.dp))
                                            Text("Copiar", fontWeight = FontWeight.Bold, fontFamily = BrandMediumFont)
                                        }

                                        Button(
                                            onClick = {
                                                val sendIntent: Intent = Intent().apply {
                                                    action = Intent.ACTION_SEND
                                                    putExtra(
                                                        Intent.EXTRA_TEXT,
                                                        "¡Hola! Te invito a usar ControlaT para gestionar tus finanzas personales de forma simple y premium. Regístrate usando mi enlace de invitación: $shareUrl"
                                                    )
                                                    type = "text/plain"
                                                }
                                                val shareIntent = Intent.createChooser(sendIntent, "Compartir enlace")
                                                context.startActivity(shareIntent)
                                            },
                                            modifier = Modifier.weight(1f),
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = Color.White.copy(alpha = 0.08f),
                                                contentColor = Color.White
                                            ),
                                            shape = RoundedCornerShape(12.dp),
                                            border = borderStroke(1.dp, Color.White.copy(alpha = 0.05f))
                                        ) {
                                            Icon(Icons.Default.Share, contentDescription = null, modifier = Modifier.size(16.dp))
                                            Spacer(modifier = Modifier.width(8.dp))
                                            Text("Compartir", fontWeight = FontWeight.Bold, fontFamily = BrandMediumFont)
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // 4. Progress Summary Card
                    item {
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(20.dp),
                            colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.5f)),
                            elevation = CardDefaults.cardElevation(defaultElevation = 4.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .border(
                                        width = 1.dp,
                                        color = Color.White.copy(alpha = 0.08f),
                                        shape = RoundedCornerShape(20.dp)
                                    )
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(18.dp),
                                    horizontalArrangement = Arrangement.SpaceEvenly,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                        Text(
                                            text = "TOTAL INVITADOS",
                                            fontSize = 9.sp,
                                            fontWeight = FontWeight.Bold,
                                            fontFamily = BrandMediumFont,
                                            color = Color.White.copy(alpha = 0.5f),
                                            letterSpacing = 0.5.sp
                                        )
                                        Spacer(modifier = Modifier.height(4.dp))
                                        Text(
                                            text = "${summary.total}",
                                            fontSize = 26.sp,
                                            fontWeight = FontWeight.Black,
                                            fontFamily = BrandTitleFont,
                                            color = Color.White
                                        )
                                    }

                                    Box(
                                        modifier = Modifier
                                            .width(1.dp)
                                            .height(44.dp)
                                            .background(Color.White.copy(alpha = 0.08f))
                                    )

                                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                        Text(
                                            text = "REFERIDOS VÁLIDOS",
                                            fontSize = 9.sp,
                                            fontWeight = FontWeight.Bold,
                                            fontFamily = BrandMediumFont,
                                            color = Color.White.copy(alpha = 0.5f),
                                            letterSpacing = 0.5.sp
                                        )
                                        Spacer(modifier = Modifier.height(4.dp))
                                        Text(
                                            text = "${summary.qualified}",
                                            fontSize = 26.sp,
                                            fontWeight = FontWeight.Black,
                                            fontFamily = BrandTitleFont,
                                            color = Color(0xFF10B981)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // 4b. One-time claim alert if already claimed
                    if (summary.has_claimed) {
                        item {
                            Card(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(20.dp),
                                colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.6f)),
                                border = borderStroke(1.dp, Color(0xFF10B981).copy(alpha = 0.3f))
                            ) {
                                Row(
                                    modifier = Modifier.padding(18.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(44.dp)
                                            .clip(CircleShape)
                                            .background(Color(0xFF10B981).copy(alpha = 0.15f)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.CheckCircle,
                                            contentDescription = null,
                                            tint = Color(0xFF10B981),
                                            modifier = Modifier.size(24.dp)
                                        )
                                    }
                                    Column {
                                        Text(
                                            text = "¡Premio Único Canjeado! ✓",
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 15.sp,
                                            fontFamily = BrandTitleFont,
                                            color = Color.White
                                        )
                                        Text(
                                            text = "Ya has canjeado tu recompensa de referidos para esta cuenta. ¡Gracias por recomendar ControlaT!",
                                            fontSize = 12.sp,
                                            fontFamily = BrandNormalFont,
                                            color = Color.White.copy(alpha = 0.7f),
                                            lineHeight = 16.sp
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // 4c. Amber Warning Banner for One-Time Claim
                    if (summary.qualified in 1..4 && !summary.has_claimed) {
                        item {
                            Card(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(20.dp),
                                colors = CardDefaults.cardColors(containerColor = Color(0xFFF59E0B).copy(alpha = 0.12f)),
                                border = borderStroke(1.dp, Color(0xFFF59E0B).copy(alpha = 0.35f))
                            ) {
                                Row(
                                    modifier = Modifier.padding(16.dp),
                                    verticalAlignment = Alignment.Top,
                                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(38.dp)
                                            .clip(CircleShape)
                                            .background(Color(0xFFF59E0B).copy(alpha = 0.2f)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.Warning,
                                            contentDescription = null,
                                            tint = Color(0xFFFBBF24),
                                            modifier = Modifier.size(20.dp)
                                        )
                                    }
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "⚠️ Aviso: Beneficio de Canje Único",
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 14.sp,
                                            fontFamily = BrandTitleFont,
                                            color = Color(0xFFFBBF24)
                                        )
                                        Spacer(modifier = Modifier.height(4.dp))
                                        Text(
                                            text = "Tienes ${summary.qualified} amigo${if (summary.qualified > 1) "s" else ""} calificado${if (summary.qualified > 1) "s" else ""} (+$currentMonthsAwarded mes${if (currentMonthsAwarded > 1) "es" else ""} Pro). Si canjeas ahora, se cerrará tu beneficio de referidos para siempre y no podrás reclamar los meses adicionales. ¡Te sugerimos llegar a los 5 amigos para llevarte el paquete completo de 6 meses Pro!",
                                            fontSize = 12.sp,
                                            fontFamily = BrandNormalFont,
                                            color = Color.White.copy(alpha = 0.85f),
                                            lineHeight = 17.sp
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // 5. Claim Rewards Button
                    item {
                        val isClaimEnabled = summary.qualified > 0 && !isClaiming && !summary.has_claimed
                        Button(
                            onClick = {
                                if (summary.qualified < 5) {
                                    showEarlyClaimDialog = true
                                } else {
                                    viewModel.claimReward { result ->
                                        Toast.makeText(context, result.message ?: "Premio reclamado correctamente", Toast.LENGTH_LONG).show()
                                    }
                                }
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(56.dp),
                            enabled = isClaimEnabled,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Emerald500,
                                disabledContainerColor = Color.White.copy(alpha = 0.05f),
                                disabledContentColor = Color.White.copy(alpha = 0.2f)
                            ),
                            shape = RoundedCornerShape(16.dp),
                            border = if (!isClaimEnabled) null else borderStroke(1.dp, Color.White.copy(alpha = 0.1f))
                        ) {
                            Text(
                                text = if (isClaiming) "Procesando..." else if (summary.has_claimed) "Premio ya reclamado (1 vez por cuenta)" else if (summary.qualified > 0) "Reclamar Premio (${summary.qualified} calificado${if (summary.qualified > 1) "s" else ""})" else "Reclamar Premio",
                                fontSize = 15.sp,
                                fontFamily = BrandMediumFont,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }

                    // 6. Guidelines / Info Footer
                    item {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 8.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Text("• Solo se consideran referidos a personas reales. No se validan registros múltiples desde el mismo dispositivo o cuentas repetidas.", fontSize = 10.sp, fontFamily = BrandNormalFont, color = Color.White.copy(alpha = 0.4f), lineHeight = 14.sp)
                            Text("• El referido debe crear su cuenta y registrar movimientos reales en la app para ser calificado como válido.", fontSize = 10.sp, fontFamily = BrandNormalFont, color = Color.White.copy(alpha = 0.4f), lineHeight = 14.sp)
                            Text("• ControlaT se reserva el derecho de anular referidos o cuentas sospechosas de fraude.", fontSize = 10.sp, fontFamily = BrandNormalFont, color = Color.White.copy(alpha = 0.4f), lineHeight = 14.sp)
                        }
                    }
                }

                // Diálogo de confirmación antes de quemar el canje único
                if (showEarlyClaimDialog) {
                    AlertDialog(
                        onDismissRequest = { showEarlyClaimDialog = false },
                        containerColor = Slate900,
                        shape = RoundedCornerShape(24.dp),
                        icon = {
                            Icon(
                                imageVector = Icons.Default.Warning,
                                contentDescription = null,
                                tint = Color(0xFFFBBF24),
                                modifier = Modifier.size(36.dp)
                            )
                        },
                        title = {
                            Text(
                                text = "¿Seguro que deseas canjear ahora?",
                                fontWeight = FontWeight.Bold,
                                fontSize = 18.sp,
                                fontFamily = BrandTitleFont,
                                color = Color.White,
                                textAlign = TextAlign.Center
                            )
                        },
                        text = {
                            Text(
                                text = "Tienes ${summary.qualified} de 5 amigos calificados (+$currentMonthsAwarded mes${if (currentMonthsAwarded > 1) "es" else ""} Pro).\n\nEste beneficio es de ÚNICA VEZ por cuenta. Si lo canjeas hoy, ya no podrás reclamar los meses restantes aunque invites a más personas en el futuro.",
                                fontSize = 13.sp,
                                fontFamily = BrandNormalFont,
                                color = Color.White.copy(alpha = 0.75f),
                                lineHeight = 18.sp,
                                textAlign = TextAlign.Center
                            )
                        },
                        confirmButton = {
                            Button(
                                onClick = { showEarlyClaimDialog = false },
                                colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Text(
                                    text = "Seguir invitando",
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = BrandMediumFont,
                                    color = Color.White
                                )
                            }
                        },
                        dismissButton = {
                            TextButton(
                                onClick = {
                                    showEarlyClaimDialog = false
                                    viewModel.claimReward { result ->
                                        Toast.makeText(context, result.message ?: "Premio reclamado correctamente", Toast.LENGTH_LONG).show()
                                    }
                                }
                            ) {
                                Text(
                                    text = "Canjear de todas formas",
                                    fontSize = 12.sp,
                                    fontFamily = BrandMediumFont,
                                    color = Color.White.copy(alpha = 0.5f)
                                )
                            }
                        }
                    )
                }
            }
        }
    }
}

@Composable
fun RewardMilestoneRow(
    friendsCount: Int,
    monthsAwarded: Int,
    isCompleted: Boolean,
    additional: Boolean = false
) {
    val accentColor = if (isCompleted) Color(0xFF10B981) else Color.White.copy(alpha = 0.3f)
    val textColor = if (isCompleted) Color.White else Color.White.copy(alpha = 0.5f)
    
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier
                    .size(28.dp)
                    .clip(CircleShape)
                    .background(accentColor.copy(alpha = 0.12f))
                    .border(1.dp, accentColor.copy(alpha = 0.25f), CircleShape),
                contentAlignment = Alignment.Center
            ) {
                if (isCompleted) {
                    Icon(
                        imageVector = Icons.Default.Check,
                        contentDescription = "Completado",
                        tint = Color(0xFF10B981),
                        modifier = Modifier.size(14.dp)
                    )
                } else {
                    Text(
                        text = "$friendsCount",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Black,
                        fontFamily = BrandMediumFont,
                        color = textColor
                    )
                }
            }
            Spacer(modifier = Modifier.width(10.dp))
            Text(
                text = "${if (friendsCount == 1) "amigo" else "amigos"} registrado${if (friendsCount == 1) "" else "s"}",
                fontSize = 13.sp,
                fontFamily = BrandMediumFont,
                fontWeight = FontWeight.SemiBold,
                color = textColor
            )
        }
        Text(
            text = "+$monthsAwarded mes${if (monthsAwarded == 1) "" else "es"}${if (additional) " más" else ""}",
            fontSize = 13.sp,
            fontWeight = FontWeight.Black,
            fontFamily = BrandTitleFont,
            color = if (isCompleted) Color(0xFF10B981) else Color.White.copy(alpha = 0.4f)
        )
    }
}

private fun borderStroke(width: androidx.compose.ui.unit.Dp, color: Color) =
    androidx.compose.foundation.BorderStroke(width, color)
