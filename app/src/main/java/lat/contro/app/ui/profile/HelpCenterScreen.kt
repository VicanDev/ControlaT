package lat.contro.app.ui.profile

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.animation.*
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.Help
import androidx.compose.material.icons.automirrored.filled.Message
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.ui.theme.*

data class FAQItem(
    val id: String,
    val category: String,
    val question: String,
    val answer: String
)

data class QuickGuide(
    val id: String,
    val title: String,
    val icon: ImageVector,
    val description: String,
    val details: String,
    val premium: Boolean,
    val color: Color
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HelpCenterScreen(
    onNavigateBack: () -> Unit,
    onNavigateToOnboarding: () -> Unit,
    viewModel: HelpCenterViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    val uiState by viewModel.uiState.collectAsState()
    
    var searchQuery by remember { mutableStateOf("") }
    var activeCategory by remember { mutableStateOf("all") }
    
    val scrollState = rememberScrollState()

    val categories = listOf(
        Pair("all", "Todo"),
        Pair("basics", "Básicos"),
        Pair("premium", "Premium & IA"),
        Pair("account", "Cuenta & Seguridad")
    )

    val quickGuides = listOf(
        QuickGuide(
            id = "ai_assistant",
            title = "Asistente Financiero IA",
            icon = Icons.Default.AutoAwesome,
            description = "Registra y consulta tus finanzas chateando.",
            details = "Usa el Asistente IA en el menú principal para registrar gastos o consultar tu balance de forma natural. Escribe frases como: 'Gasto 50 en comida hoy' o 'Pagué la luz con BCP' y la IA categorizará y guardará tu movimiento al instante.",
            premium = true,
            color = Color(0xFF8B5CF6)
        ),
        QuickGuide(
            id = "budgets",
            title = "Presupuestos y Metas",
            icon = Icons.Default.Savings,
            description = "Límites de gasto y control mensual.",
            details = "Establece techos de gasto mensuales para tus categorías más importantes y alcancías de ahorro con fechas límite. Recibe alertas visuales antes de sobrepasar tu presupuesto.",
            premium = true,
            color = Color(0xFF0284C7)
        ),
        QuickGuide(
            id = "joint",
            title = "Mundo Mancomunado (Parejas)",
            icon = Icons.Default.People,
            description = "Finanzas en equipo con privacidad.",
            details = "Administra finanzas compartidas manteniendo tu privacidad personal. Alterna entre tu Mundo Personal y Mancomunado, usa los filtros por miembro (👤 Tú, 👤 Pareja, 👥 Compartido) y controla quién aporta a cada meta.",
            premium = true,
            color = Color(0xFF6366F1)
        ),
        QuickGuide(
            id = "shopping",
            title = "Listas de Compras Inteligentes",
            icon = Icons.Default.ShoppingCart,
            description = "Supermercado, recibos y repetir compra.",
            details = "Planifica tus compras con precios estimados y registra los precios reales en la tienda. Al finalizar, la lista queda guardada como un recibo histórico protegido. Usa 'Volver a comprar' (↺) para reutilizarla fácilmente en tu próxima salida.",
            premium = true,
            color = Color(0xFFF97316)
        ),
        QuickGuide(
            id = "goals",
            title = "Metas de Ahorro con Fondos Reales",
            icon = Icons.Default.Star,
            description = "Alcanza tus sueños y sincroniza saldo.",
            details = "Define metas claras (vacaciones, laptop, fondo de emergencia). Al aportar o retirar dinero, el saldo se descuenta automáticamente de tu cuenta bancaria vinculada para que tu progreso coincida con tu dinero real.",
            premium = true,
            color = Color(0xFF0D9488)
        ),
        QuickGuide(
            id = "events",
            title = "Eventos y Proyectos Especiales",
            icon = Icons.Default.DateRange,
            description = "Gastos de viajes, bodas y proyectos.",
            details = "Agrupa gastos relacionados con un proyecto específico (ej. Boda, Viaje, Obra de casa) para medirlos por separado sin distorsionar tu presupuesto mensual regular.",
            premium = true,
            color = Color(0xFF2563EB)
        ),
        QuickGuide(
            id = "subscriptions",
            title = "Suscripciones y Calendario",
            icon = Icons.Default.Autorenew,
            description = "Controla pagos fijos y recordatorios.",
            details = "Gestiona tus suscripciones mes a mes, calcula tu costo anual proyectado y sincroniza las fechas de vencimiento con el calendario de tu celular para no olvidar ningún pago.",
            premium = false,
            color = Color(0xFF0891B2)
        ),
        QuickGuide(
            id = "transactions",
            title = "Transacciones y Cuentas",
            icon = Icons.Default.AddCircle,
            description = "Ingresos, Gastos y Transferencias.",
            details = "El núcleo de la aplicación. Registra cada movimiento bajo una categoría, asócialo a una cuenta de pago y transfiere entre bancos o efectivo con saldos en vivo.",
            premium = false,
            color = Color(0xFF10B981)
        ),
        QuickGuide(
            id = "budget",
            title = "Presupuestos por Categoría",
            icon = Icons.Default.AccountBalanceWallet,
            description = "Define topes mensuales de gasto.",
            details = "Establece topes mensuales para rubros específicos (ej. Entretenimiento). El sistema te alertará visualmente con un semáforo de color cuando consumas más del 80% o 100% de tu límite.",
            premium = true,
            color = Color(0xFFEC4899)
        ),
        QuickGuide(
            id = "debts",
            title = "Deudas y Préstamos",
            icon = Icons.Default.Payments,
            description = "Control de cuentas por cobrar y pagar.",
            details = "Lleva el control de quién te debe dinero (cuentas por cobrar) y a quién le debes (cuentas por pagar). Registra abonos parciales y marca deudas como saldadas en un toque.",
            premium = false,
            color = Color(0xFFEF4444)
        ),
        QuickGuide(
            id = "gamification",
            title = "Misiones y Hábitos Financieros",
            icon = Icons.Default.EmojiEvents,
            description = "Gamifica tu disciplina de ahorro.",
            details = "Mantén tu racha diaria de registro, sube de nivel financiero y desbloquea insignias al cumplir misiones que fortalecen tus hábitos de control y ahorro.",
            premium = false,
            color = Color(0xFFF59E0B)
        ),
        QuickGuide(
            id = "reports",
            title = "Reportes 360° y Exportación",
            icon = Icons.Default.Assessment,
            description = "Auditoría de finanzas y exportación.",
            details = "Accede a gráficos avanzados, detección de gastos hormiga y comparativas mensuales. Exporta tus registros a Excel o PDF profesional en tu moneda local.",
            premium = false,
            color = Color(0xFF4F46E5)
        )
    )

    val faqs = listOf(
        FAQItem(
            id = "1",
            category = "basics",
            question = "¿Cómo registro un gasto rápido?",
            answer = "Puedes presionar el botón flotante '+' en la parte inferior de las pestañas Inicio y Cuentas. Te abrirá un formulario limpio y veloz para ingresar monto, categoría y cuenta con teclado optimizado y autoguardado."
        ),
        FAQItem(
            id = "2",
            category = "premium",
            question = "¿Cómo funcionan las Cuentas Mancomunadas y qué ve mi pareja?",
            answer = "Permite vincular hasta 2 personas en una cuenta mancomunada. Cada miembro conserva su Mundo Personal 100% privado. En el Mundo Mancomunado ven los gastos compartidos, pudiendo filtrar por 'Tú', 'Pareja' o 'Compartido'. Las metas personales solo pueden ser abonadas por su dueño."
        ),
        FAQItem(
            id = "3",
            category = "premium",
            question = "¿Por qué una lista de compras finalizada queda bloqueada y cómo uso 'Volver a comprar'?",
            answer = "Al pulsar 'Finalizar', la lista se convierte en un recibo histórico de solo lectura para evitar alteraciones accidentales en tus gastos ya pagados. Si deseas repetir la compra, pulsa el botón 'Volver a comprar' (↺) y se creará una copia activa con los mismos productos y cantidades."
        ),
        FAQItem(
            id = "4",
            category = "premium",
            question = "¿Qué comandos entiende el Asistente IA?",
            answer = "Puedes interactuar de forma libre: 'Gasto 35 almuerzo ayer', 'Pagué internet 120 con BCP', 'Le presté 100 a Juan', 'Juan me pagó 50', '¿Cuál es mi saldo actual?' o 'Dame un consejo de ahorro'."
        ),
        FAQItem(
            id = "5",
            category = "premium",
            question = "¿Cómo vinculo mis metas de ahorro con mis cuentas bancarias?",
            answer = "Al crear o editar una meta de ahorro, puedes asociarla a una cuenta bancaria. Al presionar '+ Ahorrar', la app transfiere virtualmente el dinero descontándolo del saldo disponible para que tus números cuadren con tu dinero real."
        ),
        FAQItem(
            id = "6",
            category = "basics",
            question = "¿Cómo creo un presupuesto?",
            answer = "Ve a la pestaña Menú e ingresa al módulo 'Presupuestos Mensuales'. Presiona el botón flotante, selecciona la categoría de gasto y define el monto tope mensual. La app auditará tus movimientos automáticamente."
        ),
        FAQItem(
            id = "7",
            category = "basics",
            question = "¿Puedo sincronizar mis pagos con el calendario de mi celular?",
            answer = "Sí. En las pantallas de Suscripciones y Deudas encontrarás opciones para exportar o añadir recordatorios de vencimiento directamente al calendario de tu dispositivo Android."
        ),
        FAQItem(
            id = "8",
            category = "basics",
            question = "¿Puedo exportar mis reportes?",
            answer = "Sí. En varias pantallas, como en Historial, Centro de Impuestos y Listas de Compras, dispones de botones para exportar hojas de cálculo en Excel o PDF profesionales de tus transacciones."
        ),
        FAQItem(
            id = "9",
            category = "account",
            question = "¿Mis datos están seguros y protegidos?",
            answer = "Totalmente. Tu información está protegida con cifrado de grado bancario (AES-256 / SSL) tanto en tu dispositivo como en la nube. Tus datos son 100% privados: nunca se venden ni se comparten con terceros."
        )
    )

    val isSearching = searchQuery.trim().isNotEmpty()

    val filteredFaqs = faqs.filter { faq ->
        val matchesSearch = !isSearching || faq.question.contains(searchQuery.trim(), ignoreCase = true) || faq.answer.contains(searchQuery.trim(), ignoreCase = true)
        val matchesCategory = isSearching || activeCategory == "all" || faq.category == activeCategory
        matchesSearch && matchesCategory
    }

    val filteredQuickGuides = quickGuides.filter { guide ->
        !isSearching || guide.title.contains(searchQuery.trim(), ignoreCase = true) ||
        guide.description.contains(searchQuery.trim(), ignoreCase = true) ||
        guide.details.contains(searchQuery.trim(), ignoreCase = true)
    }

    LaunchedEffect(uiState) {
        if (uiState is HelpCenterUiState.Success) {
            Toast.makeText(context, "Tour reiniciado. Cargando tutorial...", Toast.LENGTH_SHORT).show()
            onNavigateToOnboarding()
        }
    }

    Scaffold(
        containerColor = Slate950,
        topBar = {
            TopAppBar(
                title = { Text("Centro de Ayuda", fontWeight = FontWeight.Bold) },
                navigationIcon = {
                    IconButton(onClick = onNavigateBack) {
                        Icon(imageVector = Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Atrás")
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Slate950,
                    titleContentColor = Color.White,
                    navigationIconContentColor = Color.White
                )
            )
        }
    ) { paddingValues ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .background(Slate950)
                .verticalScroll(scrollState)
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(24.dp)
        ) {
            // Spotlight Banner
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(24.dp))
                    .background(Slate900)
                    .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(24.dp))
                    .padding(24.dp)
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Box(
                        modifier = Modifier
                            .size(54.dp)
                            .clip(CircleShape)
                            .background(Emerald500.copy(alpha = 0.15f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.Help,
                            contentDescription = null,
                            tint = Emerald500,
                            modifier = Modifier.size(28.dp)
                        )
                    }

                    Text(
                        text = "¿Cómo podemos ayudarte?",
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )

                    OutlinedTextField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        placeholder = { Text("Buscar respuestas (ej. presupuestos, metas, deudas)...", color = Color.White.copy(alpha = 0.35f)) },
                        leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = Emerald500) },
                        trailingIcon = {
                            if (searchQuery.isNotEmpty()) {
                                IconButton(onClick = { searchQuery = "" }) {
                                    Icon(Icons.Default.Close, contentDescription = "Limpiar", tint = Color.White.copy(alpha = 0.6f))
                                }
                            }
                        },
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            focusedBorderColor = Emerald500,
                            unfocusedBorderColor = Color.White.copy(alpha = 0.1f),
                            focusedContainerColor = Slate950.copy(alpha = 0.4f),
                            unfocusedContainerColor = Slate950.copy(alpha = 0.4f)
                        ),
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }

            if (isSearching) {
                // ── RESULTADOS DE BÚSQUEDA DIRECTOS ──────────────────────
                val totalResults = filteredFaqs.size + filteredQuickGuides.size

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Resultados para \"${searchQuery.trim()}\" ($totalResults)",
                        fontWeight = FontWeight.Bold,
                        fontSize = 16.sp,
                        color = if (totalResults > 0) Emerald400 else Slate400
                    )
                    TextButton(onClick = { searchQuery = "" }) {
                        Text("Limpiar", color = Emerald500, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                }

                if (totalResults == 0) {
                    Card(
                        colors = CardDefaults.cardColors(containerColor = Slate900),
                        shape = RoundedCornerShape(20.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(28.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.SearchOff,
                                contentDescription = null,
                                tint = Slate400,
                                modifier = Modifier.size(40.dp)
                            )
                            Text(
                                text = "No encontramos respuestas para \"$searchQuery\"",
                                fontWeight = FontWeight.Bold,
                                fontSize = 15.sp,
                                color = Color.White,
                                textAlign = TextAlign.Center
                            )
                            Text(
                                text = "Intenta buscar palabras clave como 'presupuesto', 'metas', 'pareja', 'deudas' o comunícate con nuestro equipo de soporte.",
                                fontSize = 12.sp,
                                color = Slate400,
                                textAlign = TextAlign.Center,
                                lineHeight = 17.sp
                            )
                        }
                    }
                } else {
                    // Preguntas frecuentes encontradas
                    if (filteredFaqs.isNotEmpty()) {
                        Text(
                            "Preguntas y Respuestas (${filteredFaqs.size})",
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp,
                            color = Color.White
                        )
                        Column(
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            filteredFaqs.forEach { faq ->
                                var isExpanded by remember { mutableStateOf(true) }
                                
                                Card(
                                    colors = CardDefaults.cardColors(containerColor = Slate900),
                                    shape = RoundedCornerShape(16.dp),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable { isExpanded = !isExpanded }
                                        .border(
                                            1.dp,
                                            if (isExpanded) Emerald500 else Color.White.copy(alpha = 0.03f),
                                            RoundedCornerShape(16.dp)
                                        )
                                ) {
                                    Column(
                                        modifier = Modifier.padding(16.dp),
                                        verticalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(
                                                text = faq.question,
                                                fontWeight = FontWeight.Bold,
                                                fontSize = 14.sp,
                                                color = if (isExpanded) Emerald500 else Color.White,
                                                modifier = Modifier.weight(1f)
                                            )
                                            Icon(
                                                imageVector = if (isExpanded) Icons.Default.KeyboardArrowUp else Icons.Default.KeyboardArrowDown,
                                                contentDescription = null,
                                                tint = if (isExpanded) Emerald500 else Slate50.copy(alpha = 0.4f)
                                            )
                                        }
                                        if (isExpanded) {
                                            Text(
                                                text = faq.answer,
                                                fontSize = 13.sp,
                                                color = Slate50.copy(alpha = 0.7f),
                                                lineHeight = 18.sp
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // Guías rápidas encontradas
                    if (filteredQuickGuides.isNotEmpty()) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            "Guías Rápidas Relacionadas (${filteredQuickGuides.size})",
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp,
                            color = Color.White
                        )
                        Column(
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            filteredQuickGuides.forEach { guide ->
                                var isExpanded by remember { mutableStateOf(true) }
                                
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(16.dp))
                                        .background(Slate900)
                                        .border(1.dp, guide.color.copy(alpha = 0.5f), RoundedCornerShape(16.dp))
                                        .clickable { isExpanded = !isExpanded }
                                        .padding(14.dp)
                                ) {
                                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .size(34.dp)
                                                    .clip(CircleShape)
                                                    .background(guide.color.copy(alpha = 0.15f)),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Icon(
                                                    imageVector = guide.icon,
                                                    contentDescription = null,
                                                    tint = guide.color,
                                                    modifier = Modifier.size(18.dp)
                                                )
                                            }
                                            Text(
                                                text = guide.title,
                                                fontWeight = FontWeight.Bold,
                                                fontSize = 14.sp,
                                                color = Color.White,
                                                modifier = Modifier.weight(1f)
                                            )
                                        }
                                        Text(
                                            text = guide.details,
                                            fontSize = 12.sp,
                                            color = Slate50.copy(alpha = 0.75f),
                                            lineHeight = 16.sp
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            } else {
                // Quick Actions Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Tour Button
                Card(
                    colors = CardDefaults.cardColors(containerColor = Slate900),
                    modifier = Modifier
                        .weight(1f)
                        .clickable {
                            viewModel.restartTutorial {}
                        }
                        .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(16.dp)),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Default.Refresh, contentDescription = null, tint = Emerald500)
                        Text(
                            "Ver Tour Guiado",
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                            color = Color.White,
                            textAlign = TextAlign.Center
                        )
                        Text(
                            "Reiniciar tutorial",
                            fontSize = 10.sp,
                            color = Slate50.copy(alpha = 0.5f),
                            textAlign = TextAlign.Center
                        )
                    }
                }

                // Soporte Directo / Contacto (Seguro para Google Play Store)
                Card(
                    colors = CardDefaults.cardColors(containerColor = Slate900),
                    modifier = Modifier
                        .weight(1f)
                        .clickable {
                            val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/51977908954?text=Hola%20ControlaT,%20necesito%20asistencia%20técnica%20con%20la%20app"))
                            try {
                                context.startActivity(intent)
                            } catch (e: Exception) {
                                Toast.makeText(context, "No se pudo abrir WhatsApp", Toast.LENGTH_SHORT).show()
                            }
                        }
                        .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(16.dp)),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Default.SupportAgent, contentDescription = null, tint = Color(0xFF8B5CF6))
                        Text(
                            "Soporte y Ayuda",
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                            color = Color.White,
                            textAlign = TextAlign.Center
                        )
                        Text(
                            "Atención directa",
                            fontSize = 10.sp,
                            color = Slate50.copy(alpha = 0.5f),
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }

            // Quick Guides / Glossary
            Column(
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    "Guías Rápidas",
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp,
                    color = Color.White
                )

                Column(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    quickGuides.chunked(2).forEach { rowItems ->
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            rowItems.forEach { guide ->
                                var isExpanded by remember { mutableStateOf(false) }
                                
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(16.dp))
                                        .background(Slate900)
                                        .border(
                                            1.dp,
                                            if (isExpanded) guide.color else Color.White.copy(alpha = 0.05f),
                                            RoundedCornerShape(16.dp)
                                        )
                                        .clickable { isExpanded = !isExpanded }
                                        .padding(12.dp)
                                ) {
                                    Column(
                                        verticalArrangement = Arrangement.spacedBy(4.dp),
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(36.dp)
                                                .clip(CircleShape)
                                                .background(guide.color.copy(alpha = 0.15f)),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(
                                                imageVector = guide.icon,
                                                contentDescription = null,
                                                tint = guide.color,
                                                modifier = Modifier.size(20.dp)
                                            )
                                        }
                                        Text(
                                            text = guide.title,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 13.sp,
                                            color = Color.White,
                                            textAlign = TextAlign.Center
                                        )
                                        Text(
                                            text = if (isExpanded) guide.details else guide.description,
                                            fontSize = 10.sp,
                                            color = Slate50.copy(alpha = 0.6f),
                                            textAlign = TextAlign.Center,
                                            lineHeight = 13.sp
                                        )
                                    }
                                }
                            }
                            if (rowItems.size == 1) {
                                Spacer(modifier = Modifier.weight(1f))
                            }
                        }
                    }
                }
            }

            // Manifesto
            Card(
                colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.6f)),
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(20.dp))
            ) {
                Column(
                    modifier = Modifier.padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    Column(
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            "Privacidad y seguridad de tus datos",
                            fontWeight = FontWeight.Bold,
                            fontSize = 16.sp,
                            color = Color.White
                        )
                        Text(
                            "Te contamos cómo cuidamos tu información",
                            fontSize = 12.sp,
                            color = Slate50.copy(alpha = 0.5f)
                        )
                    }

                    Column(
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        PrivacyPillar(
                            icon = Icons.Default.Lock,
                            title = "Todo pasa en tu dispositivo",
                            description = "Todo el análisis se genera localmente en tu teléfono. Los datos se guardan de forma encriptada y privada."
                        )
                        PrivacyPillar(
                            icon = Icons.Default.CloudOff,
                            title = "Sin nube comercial ni venta de datos",
                            description = "Tus movimientos y categorías no se comparten con anunciantes ni se usan para entrenar algoritmos de terceros."
                        )
                        PrivacyPillar(
                            icon = Icons.Default.Shield,
                            title = "Análisis e insights offline",
                            description = "Las metas y promedios se calculan nativamente en la app sin requerir dependencias ni APIs externas."
                        )
                    }
                }
            }

            // FAQ Accordions
            Column(
                verticalArrangement = Arrangement.spacedBy(16.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        "Preguntas Frecuentes",
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp,
                        color = Color.White
                    )
                }

                // Category chips
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    categories.forEach { (catId, catLabel) ->
                        val isActive = activeCategory == catId
                        val chipColor = if (isActive) Emerald500 else Slate900
                        val textColor = if (isActive) Color.White else Slate50.copy(alpha = 0.6f)
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(12.dp))
                                .background(chipColor)
                                .clickable { activeCategory = catId }
                                .padding(horizontal = 14.dp, vertical = 8.dp)
                        ) {
                            Text(
                                text = catLabel,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = textColor
                            )
                        }
                    }
                }

                // FAQ items list
                Column(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    filteredFaqs.forEach { faq ->
                        var isExpanded by remember { mutableStateOf(false) }
                        
                        Card(
                            colors = CardDefaults.cardColors(containerColor = Slate900),
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { isExpanded = !isExpanded }
                                .border(
                                    1.dp,
                                    if (isExpanded) Emerald500 else Color.White.copy(alpha = 0.03f),
                                    RoundedCornerShape(16.dp)
                                )
                        ) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = faq.question,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 14.sp,
                                        color = if (isExpanded) Emerald500 else Color.White,
                                        modifier = Modifier.weight(1f)
                                    )
                                    Icon(
                                        imageVector = if (isExpanded) Icons.Default.KeyboardArrowUp else Icons.Default.KeyboardArrowDown,
                                        contentDescription = null,
                                        tint = if (isExpanded) Emerald500 else Slate50.copy(alpha = 0.4f)
                                    )
                                }
                                if (isExpanded) {
                                    Text(
                                        text = faq.answer,
                                        fontSize = 13.sp,
                                        color = Slate50.copy(alpha = 0.7f),
                                        lineHeight = 18.sp
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

            // WhatsApp Support Footer
            Card(
                colors = CardDefaults.cardColors(containerColor = Slate900),
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable {
                        val intent = Intent(
                            Intent.ACTION_VIEW,
                            Uri.parse("https://wa.me/51977908954?text=Necesito%20ayuda%20con%20ControlaT")
                        )
                        try {
                            context.startActivity(intent)
                        } catch (e: Exception) {
                            Toast.makeText(context, "No se pudo abrir WhatsApp", Toast.LENGTH_SHORT).show()
                        }
                    }
                    .border(1.dp, Emerald700.copy(alpha = 0.3f), RoundedCornerShape(20.dp))
            ) {
                Row(
                    modifier = Modifier.padding(18.dp),
                    horizontalArrangement = Arrangement.spacedBy(16.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(46.dp)
                            .clip(CircleShape)
                            .background(Emerald500.copy(alpha = 0.15f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.Message,
                            contentDescription = null,
                            tint = Emerald500,
                            modifier = Modifier.size(24.dp)
                        )
                    }

                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        Text(
                            "¿Aún tienes dudas?",
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp,
                            color = Color.White
                        )
                        Text(
                            "Chatea con soporte por WhatsApp",
                            fontSize = 11.sp,
                            color = Slate50.copy(alpha = 0.5f)
                        )
                    }

                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                        contentDescription = null,
                        tint = Emerald500,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(120.dp))
        }
    }
}

@Composable
fun PrivacyPillar(
    icon: ImageVector,
    title: String,
    description: String
) {
    Row(
        horizontalArrangement = Arrangement.spacedBy(14.dp),
        verticalAlignment = Alignment.Top,
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(Slate950.copy(alpha = 0.4f))
            .border(1.dp, Color.White.copy(alpha = 0.02f), RoundedCornerShape(12.dp))
            .padding(12.dp)
    ) {
        Box(
            modifier = Modifier
                .size(34.dp)
                .clip(CircleShape)
                .background(Color.White.copy(alpha = 0.05f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = Slate50.copy(alpha = 0.7f),
                modifier = Modifier.size(18.dp)
            )
        }

        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = title,
                fontWeight = FontWeight.Bold,
                fontSize = 13.sp,
                color = Color.White
            )
            Text(
                text = description,
                fontSize = 11.sp,
                color = Slate50.copy(alpha = 0.6f),
                lineHeight = 15.sp
            )
        }
    }
}
