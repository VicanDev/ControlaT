package lat.contro.app.ui.profile

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import lat.contro.app.R
import lat.contro.app.ui.auth.AuroraBackground
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.auth.BrandTitleFont
import lat.contro.app.ui.auth.ControlaTLogo
import lat.contro.app.ui.theme.Emerald400
import lat.contro.app.ui.theme.Emerald500
import lat.contro.app.ui.theme.Slate900

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AboutScreen(
    onNavigateBack: () -> Unit
) {
    val context = LocalContext.current

    AuroraBackground {
        Scaffold(
            topBar = {
                TopAppBar(
                    title = {
                        Text(
                            text = "Acerca de",
                            color = Color.White,
                            fontFamily = BrandMediumFont,
                            fontWeight = FontWeight.Bold
                        )
                    },
                    navigationIcon = {
                        IconButton(onClick = onNavigateBack) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = "Volver",
                                tint = Color.White
                            )
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = Color.Transparent
                    )
                )
            },
            containerColor = Color.Transparent
        ) { paddingValues ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(paddingValues)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp, vertical = 12.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                // Header (Logo and Version)
                ControlaTLogo(
                    modifier = Modifier.size(90.dp)
                )

                Spacer(modifier = Modifier.height(16.dp))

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
                    fontFamily = BrandTitleFont,
                    fontSize = 26.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "Versión 1.5.0",
                    fontFamily = BrandMediumFont,
                    fontSize = 14.sp,
                    color = Emerald500
                )
                
                Spacer(modifier = Modifier.height(8.dp))

                Text(
                    text = "Tu centro de control financiero inteligente. Diseñado para hacer tu gestión diaria más simple y eficiente.",
                    fontFamily = BrandNormalFont,
                    fontSize = 13.sp,
                    color = Color.White.copy(alpha = 0.7f),
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(horizontal = 16.dp)
                )

                Spacer(modifier = Modifier.height(36.dp))

                // Section: Legal
                AboutSectionCard(title = "Legal y Privacidad") {
                    AboutMenuItem(
                        icon = Icons.Default.PrivacyTip,
                        title = "Política de Privacidad",
                        subtitle = "Cómo protegemos tus datos",
                        iconColor = Emerald500,
                        onClick = {
                            val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://controla-t.vercel.app/legal/politica-privacidad"))
                            context.startActivity(intent)
                        }
                    )
                    AboutDivider()
                    AboutMenuItem(
                        icon = Icons.Default.Description,
                        title = "Términos de Servicio",
                        subtitle = "Reglas y condiciones de uso",
                        iconColor = Emerald500,
                        onClick = {
                            val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://controla-t.vercel.app/legal/terminos-condiciones"))
                            context.startActivity(intent)
                        }
                    )
                }

                Spacer(modifier = Modifier.height(20.dp))

                // Section: Community
                AboutSectionCard(title = "Comunidad y Contacto") {
                    AboutMenuItem(
                        icon = Icons.Default.Public,
                        title = "Sitio Web Oficial",
                        subtitle = "Visita controla-t.vercel.app",
                        iconColor = Color(0xFF0EA5E9),
                        onClick = {
                            val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://controla-t.vercel.app/"))
                            context.startActivity(intent)
                        }
                    )
                    AboutDivider()
                    AboutMenuItem(
                        icon = Icons.Default.Email,
                        title = "Soporte Técnico",
                        subtitle = "Envíanos un correo a controlatapp@gmail.com",
                        iconColor = Color(0xFFF97316),
                        onClick = {
                            val intent = Intent(Intent.ACTION_SENDTO).apply {
                                data = Uri.parse("mailto:controlatapp@gmail.com")
                                putExtra(Intent.EXTRA_SUBJECT, "Soporte ControlaT App")
                            }
                            context.startActivity(intent)
                        }
                    )
                }
                
                Spacer(modifier = Modifier.height(40.dp))
                
                Text(
                    text = "© 2026 ControlaT por VicanDev.\nDesarrollado por Victor Martinez.\nTodos los derechos reservados.",
                    fontFamily = BrandNormalFont,
                    fontSize = 11.sp,
                    color = Color.White.copy(alpha = 0.4f),
                    textAlign = TextAlign.Center
                )
                
                Spacer(modifier = Modifier.height(40.dp))
            }
        }
    }
}

@Composable
fun AboutSectionCard(
    title: String,
    content: @Composable ColumnScope.() -> Unit
) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = title,
            fontFamily = BrandMediumFont,
            fontSize = 14.sp,
            color = Color.White.copy(alpha = 0.5f),
            modifier = Modifier.padding(start = 12.dp, bottom = 8.dp)
        )
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(20.dp),
            colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.6f)),
            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.05f)),
            elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp),
                content = content
            )
        }
    }
}

@Composable
fun AboutDivider() {
    HorizontalDivider(
        color = Color.White.copy(alpha = 0.05f),
        modifier = Modifier.padding(horizontal = 16.dp)
    )
}

@Composable
fun AboutMenuItem(
    icon: ImageVector,
    title: String,
    subtitle: String,
    iconColor: Color,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(40.dp)
                .clip(CircleShape)
                .background(iconColor.copy(alpha = 0.1f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = iconColor,
                modifier = Modifier.size(20.dp)
            )
        }

        Spacer(modifier = Modifier.width(16.dp))

        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                fontFamily = BrandMediumFont,
                fontSize = 15.sp,
                color = Color.White
            )
            Text(
                text = subtitle,
                fontFamily = BrandNormalFont,
                fontSize = 11.sp,
                color = Color.White.copy(alpha = 0.6f)
            )
        }

        Icon(
            imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
            contentDescription = null,
            tint = Color.White.copy(alpha = 0.2f),
            modifier = Modifier.size(20.dp)
        )
    }
}
