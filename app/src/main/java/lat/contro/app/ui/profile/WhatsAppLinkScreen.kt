package lat.contro.app.ui.profile

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import lat.contro.app.ui.theme.*

data class CountryCodeItem(
    val flag: String,
    val countryName: String,
    val dialCode: String
)

val latinCountryList = listOf(
    CountryCodeItem("🇵🇪", "Perú", "51"),
    CountryCodeItem("🇲🇽", "México", "52"),
    CountryCodeItem("🇨🇴", "Colombia", "57"),
    CountryCodeItem("🇨🇱", "Chile", "56"),
    CountryCodeItem("🇦🇷", "Argentina", "54"),
    CountryCodeItem("🇪🇨", "Ecuador", "593"),
    CountryCodeItem("🇧🇴", "Bolivia", "591"),
    CountryCodeItem("🇻🇪", "Venezuela", "58"),
    CountryCodeItem("🇺🇸", "EE.UU. / Canadá", "1"),
    CountryCodeItem("🇪🇸", "España", "34"),
    CountryCodeItem("🇺🇾", "Uruguay", "598"),
    CountryCodeItem("🇵🇾", "Paraguay", "595"),
    CountryCodeItem("🇨🇷", "Costa Rica", "506"),
    CountryCodeItem("🇵🇦", "Panamá", "507"),
    CountryCodeItem("🇩🇴", "Rep. Dominicana", "1"),
    CountryCodeItem("🇬🇹", "Guatemala", "502"),
    CountryCodeItem("🇭🇳", "Honduras", "504"),
    CountryCodeItem("🇸🇻", "El Salvador", "503"),
    CountryCodeItem("🇳🇮", "Nicaragua", "505"),
    CountryCodeItem("🇨🇺", "Cuba", "53"),
    CountryCodeItem("🇵🇷", "Puerto Rico", "1"),
    CountryCodeItem("🇬🇶", "Guinea Ecuatorial", "240"),
    CountryCodeItem("🇧🇷", "Brasil", "55"),
    CountryCodeItem("🇮🇹", "Italia", "39"),
    CountryCodeItem("🇵🇹", "Portugal", "351"),
    CountryCodeItem("🌐", "Otro (Código Manual)", "custom")
)

const val CONTROLAT_WHATSAPP_NUMBER = "51997528170"

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun WhatsAppLinkScreen(
    viewModel: ProfileViewModel,
    onNavigateBack: () -> Unit
) {
    val context = LocalContext.current
    val userProfile by viewModel.userProfile.collectAsState()
    val scrollState = rememberScrollState()

    LaunchedEffect(Unit) {
        viewModel.loadProfile()
    }

    var selectedCountry by remember { mutableStateOf(latinCountryList[0]) }
    var customCodeInput by remember { mutableStateOf("") }
    var isCountryMenuExpanded by remember { mutableStateOf(false) }
    var phoneInput by remember { mutableStateOf("") }
    var isLoading by remember { mutableStateOf(false) }
    var showUnlinkConfirm by remember { mutableStateOf(false) }

    val whatsappGreen = Color(0xFF25D366)
    val whatsappDarkGreen = Color(0xFF128C7E)
    val linkedPhone = userProfile?.whatsappPhone

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        "Asistente de WhatsApp",
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                },
                navigationIcon = {
                    IconButton(onClick = onNavigateBack) {
                        Icon(
                            Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Volver",
                            tint = Color.White
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Color(0xFF0F172A)
                )
            )
        },
        containerColor = Color(0xFF0F172A)
    ) { paddingValues ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .verticalScroll(scrollState)
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp)
        ) {
            // ── Banner de Presentación ──
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(24.dp),
                colors = CardDefaults.cardColors(
                    containerColor = Color(0xFF1E293B)
                )
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(64.dp)
                            .clip(CircleShape)
                            .background(whatsappGreen.copy(alpha = 0.15f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            Icons.Default.Chat,
                            contentDescription = "WhatsApp",
                            tint = whatsappGreen,
                            modifier = Modifier.size(36.dp)
                        )
                    }

                    Text(
                        text = "Registra tus finanzas escribiendo por WhatsApp",
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White,
                        modifier = Modifier.padding(horizontal = 8.dp),
                        textAlign = androidx.compose.ui.text.style.TextAlign.Center
                    )

                    Text(
                        text = "El Asistente de WhatsApp es exclusivo del Plan ControlaTodo. Registra tus gastos e ingresos directamente escribiéndole por mensaje de texto con lenguaje natural.",
                        fontSize = 13.sp,
                        color = Color.White.copy(alpha = 0.7f),
                        textAlign = androidx.compose.ui.text.style.TextAlign.Center
                    )
                }
            }

            // ── Estado de Vinculación ──
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(24.dp),
                colors = CardDefaults.cardColors(
                    containerColor = Color(0xFF1E293B)
                )
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(12.dp)
                                .clip(CircleShape)
                                .background(if (linkedPhone != null) whatsappGreen else Color.Gray)
                        )
                        Text(
                            text = if (linkedPhone != null) "Estado: Vinculado 🟢" else "Estado: No Vinculado ⚪",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                    }

                    if (linkedPhone != null) {
                        // VINCULADO
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(Color(0xFF0F172A))
                                .padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                text = "Número registrado:",
                                fontSize = 12.sp,
                                color = Color.White.copy(alpha = 0.6f)
                            )
                            Text(
                                text = "+$linkedPhone",
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Bold,
                                color = whatsappGreen
                            )
                        }

                        Button(
                            onClick = { showUnlinkConfirm = true },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Color(0xFFEF4444).copy(alpha = 0.15f),
                                contentColor = Color(0xFFEF4444)
                            ),
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Default.LinkOff, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Desvincular WhatsApp", fontWeight = FontWeight.Bold)
                        }
                    } else {
                        // NO VINCULADO - Formulario con Selector de Países
                        Text(
                            text = "Selecciona tu país e ingresa tu número de WhatsApp:",
                            fontSize = 13.sp,
                            color = Color.White.copy(alpha = 0.8f)
                        )

                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            // Selector de País con Banderas
                            Box {
                                Surface(
                                    onClick = { isCountryMenuExpanded = true },
                                    shape = RoundedCornerShape(16.dp),
                                    color = Color(0xFF0F172A),
                                    border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.2f)),
                                    modifier = Modifier.height(56.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 10.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                                    ) {
                                        Text(selectedCountry.flag, fontSize = 20.sp)
                                        Text(
                                            text = if (selectedCountry.dialCode == "custom") "Otro" else "+${selectedCountry.dialCode}",
                                            fontWeight = FontWeight.Bold,
                                            color = Color.White,
                                            fontSize = 14.sp
                                        )
                                        Icon(Icons.Default.ArrowDropDown, contentDescription = null, tint = Color.Gray)
                                    }
                                }

                                DropdownMenu(
                                    expanded = isCountryMenuExpanded,
                                    onDismissRequest = { isCountryMenuExpanded = false },
                                    modifier = Modifier
                                        .background(Color(0xFF1E293B))
                                        .heightIn(max = 320.dp)
                                ) {
                                    latinCountryList.forEach { country ->
                                        DropdownMenuItem(
                                            text = {
                                                Row(
                                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    modifier = Modifier.fillMaxWidth()
                                                ) {
                                                    Text(country.flag, fontSize = 20.sp)
                                                    Text(country.countryName, color = Color.White, fontWeight = FontWeight.Medium, fontSize = 14.sp)
                                                    Spacer(modifier = Modifier.weight(1f))
                                                     if (country.dialCode != "custom") {
                                                        Text(
                                                            text = "+${country.dialCode}",
                                                            color = whatsappGreen,
                                                            fontWeight = FontWeight.Bold,
                                                            fontSize = 13.sp
                                                        )
                                                     }
                                                }
                                            },
                                            onClick = {
                                                selectedCountry = country
                                                isCountryMenuExpanded = false
                                            }
                                        )
                                    }
                                }
                            }

                            // Campo de Número de Teléfono
                            OutlinedTextField(
                                value = phoneInput,
                                onValueChange = { phoneInput = it.filter { char -> char.isDigit() } },
                                placeholder = { Text("987654321", color = Color.Gray) },
                                leadingIcon = {
                                    Icon(Icons.Default.Phone, contentDescription = null, tint = whatsappGreen)
                                },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                singleLine = true,
                                shape = RoundedCornerShape(16.dp),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedBorderColor = whatsappGreen,
                                    unfocusedBorderColor = Color.White.copy(alpha = 0.2f),
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White
                                ),
                                modifier = Modifier.weight(1f)
                            )
                        }

                        // Campo opcional para Código Telefónico Manual si elige "Otro"
                        if (selectedCountry.dialCode == "custom") {
                            OutlinedTextField(
                                value = customCodeInput,
                                onValueChange = { customCodeInput = it.filter { char -> char.isDigit() } },
                                placeholder = { Text("Ej: 44 (Reino Unido), 49 (Alemania)...", color = Color.Gray) },
                                leadingIcon = {
                                    Text(" + ", color = whatsappGreen, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                                },
                                label = { Text("Código telefónico del país", color = Color.White.copy(alpha = 0.7f)) },
                                singleLine = true,
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                shape = RoundedCornerShape(16.dp),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedBorderColor = whatsappGreen,
                                    unfocusedBorderColor = Color.White.copy(alpha = 0.2f),
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White
                                ),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }

                        Button(
                            onClick = {
                                val codeToUse = if (selectedCountry.dialCode == "custom") customCodeInput.trim() else selectedCountry.dialCode
                                if (codeToUse.isBlank()) {
                                    Toast.makeText(context, "Ingresa el código telefónico del país", Toast.LENGTH_SHORT).show()
                                    return@Button
                                }
                                if (phoneInput.isBlank()) {
                                    Toast.makeText(context, "Ingresa tu número de teléfono", Toast.LENGTH_SHORT).show()
                                    return@Button
                                }
                                val fullPhone = (codeToUse + phoneInput.trim()).replace("+", "").replace(" ", "")
                                isLoading = true
                                viewModel.linkWhatsAppPhone(fullPhone) { success, errorMsg ->
                                    isLoading = false
                                    if (success) {
                                        Toast.makeText(context, "¡WhatsApp vinculado correctamente! 🎉", Toast.LENGTH_LONG).show()
                                        phoneInput = ""
                                        customCodeInput = ""
                                    } else {
                                        Toast.makeText(context, errorMsg ?: "Error al vincular", Toast.LENGTH_LONG).show()
                                    }
                                }
                            },
                            enabled = !isLoading,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = whatsappGreen,
                                contentColor = Color.Black
                            ),
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            if (isLoading) {
                                CircularProgressIndicator(modifier = Modifier.size(20.dp), color = Color.Black, strokeWidth = 2.dp)
                            } else {
                                Icon(Icons.Default.Link, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Vincular Número", fontWeight = FontWeight.Bold, fontSize = 15.sp)
                            }
                        }
                    }
                }
            }

            // ── Acceso directo al Chat de WhatsApp (Habilitado SOLO si está vinculado) ──
            val isLinked = !linkedPhone.isNullOrBlank()

            Column(
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Button(
                    onClick = {
                        if (!isLinked) return@Button
                        val intent = Intent(Intent.ACTION_VIEW).apply {
                            data = Uri.parse("https://wa.me/$CONTROLAT_WHATSAPP_NUMBER")
                        }
                        try {
                            context.startActivity(intent)
                        } catch (e: Exception) {
                            Toast.makeText(context, "No se pudo abrir WhatsApp", Toast.LENGTH_SHORT).show()
                        }
                    },
                    enabled = isLinked,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (isLinked) whatsappDarkGreen else Color(0xFF1E293B),
                        contentColor = if (isLinked) Color.White else Color.White.copy(alpha = 0.4f),
                        disabledContainerColor = Color(0xFF1E293B),
                        disabledContentColor = Color.White.copy(alpha = 0.4f)
                    ),
                    shape = RoundedCornerShape(20.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(56.dp)
                ) {
                    Icon(
                        Icons.Default.Send, 
                        contentDescription = null,
                        tint = if (isLinked) Color.White else Color.White.copy(alpha = 0.4f)
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                    Text(
                        text = if (isLinked) "Abrir Chat con ControlaT en WhatsApp" else "Chat Deshabilitado (Vincular Primero)",
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp
                    )
                }

                if (!isLinked) {
                    Text(
                        text = "🔒 Debes vincular tu número arriba para poder chatear con el bot.",
                        fontSize = 11.sp,
                        color = Color(0xFFF59E0B),
                        modifier = Modifier.padding(start = 8.dp)
                    )
                }
            }

            // ── Guía Explicativa de Selección de Cuenta y Ejemplos ──
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(24.dp),
                colors = CardDefaults.cardColors(
                    containerColor = Color(0xFF1E293B)
                )
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Default.Lightbulb, contentDescription = null, tint = Color(0xFFF59E0B))
                        Text(
                            text = "Guía del Asistente de WhatsApp",
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                    }

                    // Flujo guiado en 3 pasos
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(Color(0xFF0F172A))
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = "📱 Registro interactivo en 3 pasos:",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFF10B981)
                        )
                        Text(
                            text = "1️⃣ Escribe el tipo de movimiento:\n   • 'gasto' 💸  o  'ingreso' 💰\n\n" +
                                   "2️⃣ Ingresa monto y detalle:\n   • Ej: 45 cena  o  15 taxi, 3 pan\n   • Ej: 1500 quincena  o  50 propina\n\n" +
                                   "3️⃣ Elige tu cuenta con su número:\n   • El bot te mostrará tu lista de cuentas (1. BCP, 2. Yape, etc.). Solo respondes con el número ¡y listo!",
                            fontSize = 12.sp,
                            color = Color.White.copy(alpha = 0.85f),
                            lineHeight = 18.sp
                        )
                    }

                    // Atajo rápido
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(Color(0xFF0F172A))
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = "⚡ Atajo rápido (en un solo mensaje):",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFF38BDF8)
                        )
                        Text(
                            text = "También puedes registrar directamente sin esperar pasos:\n" +
                                   "• 'gasto 45 cena'\n" +
                                   "• 'ingreso 1200 sueldo'",
                            fontSize = 12.sp,
                            color = Color.White.copy(alpha = 0.8f),
                            lineHeight = 18.sp
                        )
                    }

                    Text(
                        text = "📊 Consultas y comandos disponibles:",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )

                    WhatsAppExamplePill("💸 '¿Cuánto gasté hoy?' — Gastos de hoy")
                    WhatsAppExamplePill("📈 'Resumen del mes' — Total gastos vs ingresos")
                    WhatsAppExamplePill("💰 'Balance' o 'Mis saldos' — Saldo por cuenta")
                    WhatsAppExamplePill("🎯 'Presupuestos' o '¿Cuánto me queda en comida?'")
                    WhatsAppExamplePill("❌ 'cancelar' — Cancela la operación en curso")
                    WhatsAppExamplePill("❓ 'ayuda' o '?' — Ver menú completo de comandos")

                    // Tarjeta de Privacidad
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(Color(0xFF0F172A))
                            .padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(Icons.Default.Shield, contentDescription = null, tint = Emerald500, modifier = Modifier.size(20.dp))
                        Text(
                            text = "ControlaT solo lee los mensajes que envíes directamente a su chat oficial. Tus otros chats de WhatsApp permanecen 100% privados.",
                            fontSize = 11.sp,
                            color = Color.White.copy(alpha = 0.7f),
                            lineHeight = 15.sp
                        )
                    }
                }
            }
        }
    }

    // Modal de Confirmación para Desvincular
    if (showUnlinkConfirm) {
        AlertDialog(
            onDismissRequest = { showUnlinkConfirm = false },
            title = { Text("¿Desvincular WhatsApp?", fontWeight = FontWeight.Bold) },
            text = { Text("Si desvinculas tu número, no podrás registrar gastos escribiendo por WhatsApp hasta que vuelvas a conectarlo.") },
            confirmButton = {
                TextButton(
                    onClick = {
                        showUnlinkConfirm = false
                        viewModel.unlinkWhatsAppPhone { success, errorMsg ->
                            if (success) {
                                Toast.makeText(context, "WhatsApp desvinculado.", Toast.LENGTH_SHORT).show()
                            } else {
                                Toast.makeText(context, errorMsg ?: "Error al desvincular", Toast.LENGTH_SHORT).show()
                            }
                        }
                    }
                ) {
                    Text("Desvincular", color = Color(0xFFEF4444), fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showUnlinkConfirm = false }) {
                    Text("Cancelar", color = Color.Gray)
                }
            },
            containerColor = Color(0xFF1E293B),
            titleContentColor = Color.White,
            textContentColor = Color.White.copy(alpha = 0.8f)
        )
    }
}

@Composable
fun WhatsAppExamplePill(text: String) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(Color(0xFF0F172A))
            .padding(horizontal = 14.dp, vertical = 10.dp)
    ) {
        Text(
            text = text,
            fontSize = 13.sp,
            color = Color(0xFFE2E8F0)
        )
    }
}
