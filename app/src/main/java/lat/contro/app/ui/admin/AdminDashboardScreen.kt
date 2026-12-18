package lat.contro.app.ui.admin

import android.widget.Toast
import androidx.compose.animation.*
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import lat.contro.app.domain.model.*
import lat.contro.app.ui.theme.*
import java.time.Instant
import java.time.temporal.ChronoUnit

enum class MembershipFilter {
    ALL, CONTROLATODO, PRO, BASIC, EXPIRING_SOON
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminDashboardScreen(
    onNavigateBack: () -> Unit,
    viewModel: AdminDashboardViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    val uiState by viewModel.uiState.collectAsState()
    val announcements by viewModel.announcements.collectAsState()
    val isBroadcasting by viewModel.isBroadcasting.collectAsState()

    var selectedTab by remember { mutableStateOf(0) } // 0: Membresías, 1: Métricas & Sistema, 2: Difusión
    var searchQuery by remember { mutableStateOf("") }
    var selectedFilter by remember { mutableStateOf(MembershipFilter.ALL) }

    var showConfirmDialog by remember { mutableStateOf(false) }
    var deleteUserTarget by remember { mutableStateOf<UserProfile?>(null) }
    var membershipTargetUser by remember { mutableStateOf<UserProfile?>(null) }
    var isUpdatingMembership by remember { mutableStateOf(false) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            "Panel de Administración",
                            fontWeight = FontWeight.Bold,
                            fontSize = 18.sp,
                            color = Color.White
                        )
                        Text(
                            "Control de usuarios, planes y mantenimiento",
                            fontSize = 11.sp,
                            color = Slate50.copy(alpha = 0.5f)
                        )
                    }
                },
                navigationIcon = {
                    IconButton(onClick = onNavigateBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Atrás",
                            tint = Color.White
                        )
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
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Slate950)
                .padding(paddingValues)
        ) {
            when (val state = uiState) {
                is AdminUiState.Idle -> {
                    LaunchedEffect(Unit) {
                        viewModel.loadAdminData()
                    }
                }
                is AdminUiState.Loading -> {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = Emerald500)
                    }
                }
                is AdminUiState.Error -> {
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(24.dp),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Icon(
                            imageVector = Icons.Default.Warning,
                            contentDescription = null,
                            tint = Color.Red,
                            modifier = Modifier.size(64.dp)
                        )
                        Spacer(modifier = Modifier.height(16.dp))
                        Text(
                            text = state.message,
                            color = Color.White,
                            textAlign = TextAlign.Center,
                            fontWeight = FontWeight.SemiBold
                        )
                        Spacer(modifier = Modifier.height(24.dp))
                        Button(
                            onClick = { viewModel.loadAdminData() },
                            colors = ButtonDefaults.buttonColors(containerColor = Emerald500)
                        ) {
                            Text("Reintentar", color = Color.White)
                        }
                    }
                }
                is AdminUiState.Success -> {
                    Column(modifier = Modifier.fillMaxSize()) {
                        // BARRA DE PESTAÑAS (TABS)
                        AdminTabsRow(
                            selectedTab = selectedTab,
                            onTabSelected = { selectedTab = it }
                        )

                        // CONTENIDO POR PESTAÑA
                        when (selectedTab) {
                            0 -> {
                                // PESTAÑA 1: GESTOR DE MEMBRESÍAS
                                MembershipsTabContent(
                                    profilesList = state.profilesList,
                                    searchQuery = searchQuery,
                                    onSearchQueryChange = { searchQuery = it },
                                    selectedFilter = selectedFilter,
                                    onFilterSelected = { selectedFilter = it },
                                    onManageMembership = { membershipTargetUser = it },
                                    onDeleteUser = { deleteUserTarget = it }
                                )
                            }
                            1 -> {
                                // PESTAÑA 2: MÉTRICAS & SISTEMA
                                MetricsAndSystemTabContent(
                                    state = state,
                                    onClearCache = { showConfirmDialog = true },
                                    onTriggerSnapshot = {
                                        Toast.makeText(context, "Generando Snapshot...", Toast.LENGTH_SHORT).show()
                                        viewModel.triggerManualSnapshot { success ->
                                            if (success) {
                                                Toast.makeText(context, "Snapshot generado con éxito", Toast.LENGTH_LONG).show()
                                            } else {
                                                Toast.makeText(context, "Error al generar snapshot", Toast.LENGTH_LONG).show()
                                            }
                                        }
                                    }
                                )
                            }
                            2 -> {
                                // PESTAÑA 3: DIFUSIÓN (ANUNCIOS GLOBALES)
                                BroadcastTabContent(
                                    announcements = announcements,
                                    isBroadcasting = isBroadcasting,
                                    onCreateAnnouncement = { msg, type ->
                                        viewModel.createAnnouncement(msg, type) { success, errorMsg ->
                                            if (success) {
                                                Toast.makeText(context, "Difusión publicada con éxito", Toast.LENGTH_SHORT).show()
                                            } else {
                                                Toast.makeText(context, errorMsg ?: "Error al publicar", Toast.LENGTH_SHORT).show()
                                            }
                                        }
                                    },
                                    onToggleAnnouncement = { id, active ->
                                        viewModel.toggleAnnouncement(id, active) { success, errorMsg ->
                                            if (success) {
                                                Toast.makeText(context, if (active) "Anuncio desactivado" else "Anuncio activado", Toast.LENGTH_SHORT).show()
                                            } else {
                                                Toast.makeText(context, errorMsg ?: "Error al actualizar", Toast.LENGTH_SHORT).show()
                                            }
                                        }
                                    },
                                    onDeleteAnnouncement = { id ->
                                        viewModel.deleteAnnouncement(id) { success, errorMsg ->
                                            if (success) {
                                                Toast.makeText(context, "Anuncio eliminado", Toast.LENGTH_SHORT).show()
                                            } else {
                                                Toast.makeText(context, errorMsg ?: "Error al eliminar", Toast.LENGTH_SHORT).show()
                                            }
                                        }
                                    }
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    // Modal de Gestión de Membresías
    membershipTargetUser?.let { targetUser ->
        MembershipManagerDialog(
            user = targetUser,
            isLoading = isUpdatingMembership,
            onDismiss = { membershipTargetUser = null },
            onApply = { tier, duration ->
                isUpdatingMembership = true
                viewModel.updateUserSubscription(targetUser, tier, duration) { success, errorMsg ->
                    isUpdatingMembership = false
                    if (success) {
                        val tierName = when (tier) {
                            "controlatodo" -> "ControlaTodo 💎"
                            "pro" -> "Plan Pro ⚡"
                            else -> "Plan Básico ⚪"
                        }
                        Toast.makeText(context, "Membresía actualizada a $tierName", Toast.LENGTH_SHORT).show()
                        membershipTargetUser = null
                    } else {
                        Toast.makeText(context, "Error: $errorMsg", Toast.LENGTH_LONG).show()
                    }
                }
            }
        )
    }

    // Diálogo de Confirmación para Limpieza de Caché
    if (showConfirmDialog) {
        AlertDialog(
            onDismissRequest = { showConfirmDialog = false },
            title = {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Icon(Icons.Default.Warning, contentDescription = null, tint = Color(0xFFEF4444))
                    Text("¿Confirmar Mantenimiento?", fontWeight = FontWeight.Bold, color = Color.White)
                }
            },
            text = {
                Text(
                    "Esta acción vaciará la base de datos temporal local y volverá a descargar todos tus datos frescos desde Supabase. ¿Deseas continuar?",
                    color = Color.White.copy(alpha = 0.8f)
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showConfirmDialog = false
                        viewModel.clearLocalCache {
                            Toast.makeText(context, "Caché de datos reparada con éxito", Toast.LENGTH_SHORT).show()
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444))
                ) {
                    Text("Proceder", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showConfirmDialog = false }) {
                    Text("Cancelar", color = Color.White.copy(alpha = 0.6f))
                }
            },
            containerColor = Slate900
        )
    }

    // Diálogo de confirmación para eliminar usuario
    deleteUserTarget?.let { targetUser ->
        AlertDialog(
            onDismissRequest = { deleteUserTarget = null },
            title = {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Icon(Icons.Default.DeleteForever, contentDescription = null, tint = Color(0xFFEF4444))
                    Text("¿Eliminar Usuario?", fontWeight = FontWeight.Bold, color = Color.White)
                }
            },
            text = {
                Text(
                    "Esta acción eliminará PERMANENTEMENTE la cuenta de ${targetUser.fullName ?: targetUser.email} junto con todos sus registros financieros. Esta operación no se puede revertir.",
                    color = Color.White.copy(alpha = 0.8f)
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        val userId = targetUser.id
                        deleteUserTarget = null
                        viewModel.deleteUser(userId) { success, errorMsg ->
                            if (success) {
                                Toast.makeText(context, "Usuario eliminado correctamente", Toast.LENGTH_LONG).show()
                            } else {
                                Toast.makeText(context, "Error: $errorMsg", Toast.LENGTH_LONG).show()
                            }
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444))
                ) {
                    Text("Sí, Eliminar", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { deleteUserTarget = null }) {
                    Text("Cancelar", color = Color.White.copy(alpha = 0.6f))
                }
            },
            containerColor = Slate900
        )
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENTES PRINCIPALES DE NAVEGACIÓN
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun AdminTabsRow(
    selectedTab: Int,
    onTabSelected: (Int) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(Slate950)
            .padding(horizontal = 20.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        // Tab 0: Membresías
        AdminTabButton(
            title = "Membresías",
            icon = Icons.Default.Stars,
            isSelected = selectedTab == 0,
            activeColor = Emerald500,
            onClick = { onTabSelected(0) },
            modifier = Modifier.weight(1f)
        )

        // Tab 1: Métricas
        AdminTabButton(
            title = "Métricas",
            icon = Icons.Default.Tune,
            isSelected = selectedTab == 1,
            activeColor = Color(0xFF06B6D4),
            onClick = { onTabSelected(1) },
            modifier = Modifier.weight(1f)
        )

        // Tab 2: Difusión
        AdminTabButton(
            title = "Difusión",
            icon = Icons.Default.Campaign,
            isSelected = selectedTab == 2,
            activeColor = Color(0xFF8B5CF6),
            onClick = { onTabSelected(2) },
            modifier = Modifier.weight(1f)
        )
    }
}

@Composable
fun AdminTabButton(
    title: String,
    icon: ImageVector,
    isSelected: Boolean,
    activeColor: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(14.dp),
        color = if (isSelected) activeColor.copy(alpha = 0.15f) else Slate900,
        border = BorderStroke(
            1.dp,
            if (isSelected) activeColor else Color.White.copy(alpha = 0.05f)
        ),
        modifier = modifier.height(44.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxSize(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = if (isSelected) activeColor else Slate50.copy(alpha = 0.5f),
                modifier = Modifier.size(18.dp)
            )
            Spacer(modifier = Modifier.width(6.dp))
            Text(
                text = title,
                fontSize = 12.sp,
                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                color = if (isSelected) Color.White else Slate50.copy(alpha = 0.6f)
            )
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// PESTAÑA 1: MEMBRESÍAS (FILTROS, BUSCADOR Y LISTA)
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun MembershipsTabContent(
    profilesList: List<UserProfile>,
    searchQuery: String,
    onSearchQueryChange: (String) -> Unit,
    selectedFilter: MembershipFilter,
    onFilterSelected: (MembershipFilter) -> Unit,
    onManageMembership: (UserProfile) -> Unit,
    onDeleteUser: (UserProfile) -> Unit
) {
    // Conteos rápidos
    val totalCount = profilesList.size
    val controlaTodoCount = profilesList.count { it.getEffectivePlanTier() == "controlatodo" }
    val proCount = profilesList.count { it.getEffectivePlanTier() == "pro" }
    val basicCount = profilesList.count { it.getEffectivePlanTier() == "basic" }
    val expiringSoonCount = profilesList.count {
        val days = it.getDaysLeft()
        days != null && days in 0..7 && it.planType != "ETERNO" && it.isAdmin != true
    }

    // Filtrado de usuarios
    val filteredList = remember(profilesList, searchQuery, selectedFilter) {
        profilesList.filter { user ->
            val matchesSearch = searchQuery.isBlank() ||
                    (user.fullName?.contains(searchQuery, ignoreCase = true) == true) ||
                    (user.email?.contains(searchQuery, ignoreCase = true) == true)

            val matchesFilter = when (selectedFilter) {
                MembershipFilter.ALL -> true
                MembershipFilter.CONTROLATODO -> user.getEffectivePlanTier() == "controlatodo"
                MembershipFilter.PRO -> user.getEffectivePlanTier() == "pro"
                MembershipFilter.BASIC -> user.getEffectivePlanTier() == "basic"
                MembershipFilter.EXPIRING_SOON -> {
                    val days = user.getDaysLeft()
                    days != null && days in 0..7 && user.planType != "ETERNO" && user.isAdmin != true
                }
            }
            matchesSearch && matchesFilter
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        contentPadding = PaddingValues(top = 8.dp, bottom = 32.dp)
    ) {
        // 1. Buscador
        item {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = onSearchQueryChange,
                placeholder = {
                    Text(
                        "Buscar por nombre o correo...",
                        color = Color.White.copy(alpha = 0.35f),
                        fontSize = 13.sp
                    )
                },
                leadingIcon = {
                    Icon(
                        imageVector = Icons.Default.Search,
                        contentDescription = null,
                        tint = Emerald500
                    )
                },
                trailingIcon = {
                    if (searchQuery.isNotEmpty()) {
                        IconButton(onClick = { onSearchQueryChange("") }) {
                            Icon(Icons.Default.Close, contentDescription = "Limpiar", tint = Color.White.copy(alpha = 0.5f))
                        }
                    }
                },
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = Color.White,
                    unfocusedTextColor = Color.White,
                    focusedBorderColor = Emerald500,
                    unfocusedBorderColor = Color.White.copy(alpha = 0.1f),
                    focusedContainerColor = Slate900,
                    unfocusedContainerColor = Slate900
                ),
                singleLine = true,
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth()
            )
        }

        // 2. Filtros Rápidos (Chips Horizontales)
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FilterChipItem(
                    label = "Todos ($totalCount)",
                    isSelected = selectedFilter == MembershipFilter.ALL,
                    onClick = { onFilterSelected(MembershipFilter.ALL) }
                )
                FilterChipItem(
                    label = "ControlaTodo 💎 ($controlaTodoCount)",
                    isSelected = selectedFilter == MembershipFilter.CONTROLATODO,
                    activeColor = Color(0xFF06B6D4),
                    onClick = { onFilterSelected(MembershipFilter.CONTROLATODO) }
                )
                FilterChipItem(
                    label = "Plan Pro ⚡ ($proCount)",
                    isSelected = selectedFilter == MembershipFilter.PRO,
                    activeColor = Color(0xFFF59E0B),
                    onClick = { onFilterSelected(MembershipFilter.PRO) }
                )
                FilterChipItem(
                    label = "Básico ⚪ ($basicCount)",
                    isSelected = selectedFilter == MembershipFilter.BASIC,
                    activeColor = Color(0xFF94A3B8),
                    onClick = { onFilterSelected(MembershipFilter.BASIC) }
                )
                FilterChipItem(
                    label = "Vencen Pronto ⏳ ($expiringSoonCount)",
                    isSelected = selectedFilter == MembershipFilter.EXPIRING_SOON,
                    activeColor = Color(0xFFEF4444),
                    onClick = { onFilterSelected(MembershipFilter.EXPIRING_SOON) }
                )
            }
        }

        // 3. Resumen de resultados
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Mostrando ${filteredList.size} suscriptores",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = Slate50.copy(alpha = 0.45f)
                )
            }
        }

        // 4. Lista de usuarios
        if (filteredList.isEmpty()) {
            item {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 24.dp),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.5f))
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.SearchOff,
                            contentDescription = null,
                            tint = Slate50.copy(alpha = 0.3f),
                            modifier = Modifier.size(36.dp)
                        )
                        Text(
                            text = "No se encontraron usuarios",
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp,
                            color = Slate50.copy(alpha = 0.7f)
                        )
                        Text(
                            text = "Prueba modificando la búsqueda o el filtro de plan.",
                            fontSize = 12.sp,
                            color = Slate50.copy(alpha = 0.4f)
                        )
                    }
                }
            }
        } else {
            items(filteredList, key = { it.id }) { user ->
                EnhancedUserMembershipCard(
                    user = user,
                    onManageMembership = { onManageMembership(user) },
                    onDeleteUser = { onDeleteUser(user) }
                )
            }
        }
    }
}

@Composable
fun FilterChipItem(
    label: String,
    isSelected: Boolean,
    activeColor: Color = Emerald500,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = if (isSelected) activeColor.copy(alpha = 0.18f) else Slate900,
        border = BorderStroke(
            1.dp,
            if (isSelected) activeColor else Color.White.copy(alpha = 0.06f)
        )
    ) {
        Text(
            text = label,
            fontSize = 11.sp,
            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
            color = if (isSelected) Color.White else Slate50.copy(alpha = 0.7f),
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
        )
    }
}

@Composable
fun EnhancedUserMembershipCard(
    user: UserProfile,
    onManageMembership: () -> Unit,
    onDeleteUser: () -> Unit
) {
    val tier = user.getEffectivePlanTier()
    val daysLeft = user.getDaysLeft()
    val isExpired = user.subscriptionEndDate != null && !user.isPremiumActive() && user.planType != "ETERNO" && user.isAdmin != true

    val planColor = when (tier) {
        "controlatodo" -> Color(0xFF06B6D4) // Cyan
        "pro" -> Color(0xFFF59E0B) // Ámbar
        else -> Color(0xFF94A3B8) // Slate
    }

    val planBadgeName = when {
        user.planType == "ETERNO" || user.isAdmin == true -> "ControlaTodo (Eterno) 👑"
        tier == "controlatodo" -> "ControlaTodo 💎"
        tier == "pro" -> if (user.isTrialActive()) "Pro (Prueba) ⚡" else "Plan Pro ⚡"
        else -> "Plan Básico ⚪"
    }

    Card(
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = Slate900),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.05f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // Cabecera: Avatar + Nombre + Email
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                // Avatar Inicial
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(CircleShape)
                        .background(planColor.copy(alpha = 0.15f)),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = (user.fullName?.take(1)?.ifBlank { null } ?: user.email?.take(1) ?: "U").uppercase(),
                        fontWeight = FontWeight.Black,
                        fontSize = 16.sp,
                        color = planColor
                    )
                }

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = user.fullName?.ifBlank { null } ?: "Sin nombre registrado",
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = Color.White
                    )
                    Text(
                        text = user.email ?: "Sin correo",
                        fontSize = 11.sp,
                        color = Slate50.copy(alpha = 0.6f)
                    )
                }
            }

            // Fila de Badges: Nivel de Plan + Origen de Pago
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                // Badge 1: Nivel de Plan
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = planColor.copy(alpha = 0.15f),
                    border = BorderStroke(0.5.dp, planColor.copy(alpha = 0.5f))
                ) {
                    Text(
                        text = planBadgeName,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = planColor,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                    )
                }

                // Badge 2: Origen de Pago
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = Slate950,
                    border = BorderStroke(0.5.dp, Color.White.copy(alpha = 0.1f))
                ) {
                    Text(
                        text = user.getSubscriptionSourceDisplayName(),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Medium,
                        color = Slate50.copy(alpha = 0.8f),
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                    )
                }
            }

            // Información de Vigencia
            if (user.planType == "ETERNO" || user.isAdmin == true) {
                Text(
                    text = "👑 Acceso de por vida sin vencimiento",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Medium,
                    color = Color(0xFFFDE68A)
                )
            } else if (user.subscriptionEndDate != null && tier != "basic") {
                val cleanDate = user.subscriptionEndDate.take(10)
                val (vigenciaText, vigenciaColor) = when {
                    isExpired -> "⚠️ Venció el $cleanDate" to Color(0xFFEF4444)
                    daysLeft != null && daysLeft <= 7 -> "⏳ Vence pronto: $cleanDate ($daysLeft días restantes)" to Color(0xFFF59E0B)
                    daysLeft != null -> "✅ Vence: $cleanDate ($daysLeft días restantes)" to Emerald500
                    else -> "Vence: $cleanDate" to Slate50.copy(alpha = 0.6f)
                }
                Text(
                    text = vigenciaText,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Medium,
                    color = vigenciaColor
                )
            }

            // Acciones: Botón Gestionar + Botón Eliminar
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Button(
                    onClick = onManageMembership,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Emerald500)
                ) {
                    Icon(
                        imageVector = Icons.Default.Stars,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp),
                        tint = Color.White
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "Gestionar Membresía",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                }

                OutlinedButton(
                    onClick = onDeleteUser,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, Color(0xFFEF4444).copy(alpha = 0.3f)),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFFEF4444))
                ) {
                    Icon(
                        imageVector = Icons.Default.DeleteForever,
                        contentDescription = "Eliminar",
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// PESTAÑA 2: MÉTRICAS Y MANTENIMIENTO DEL SISTEMA
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun MetricsAndSystemTabContent(
    state: AdminUiState.Success,
    onClearCache: () -> Unit,
    onTriggerSnapshot: () -> Unit
) {
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
        contentPadding = PaddingValues(top = 8.dp, bottom = 32.dp)
    ) {
        // 1. Métricas Globales
        item {
            Text(
                "Métricas de la Plataforma",
                fontWeight = FontWeight.Bold,
                fontSize = 16.sp,
                color = Color.White
            )
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                KpiCard(
                    title = "Usuarios Registrados",
                    value = state.usersCount.toString(),
                    icon = Icons.Default.People,
                    iconColor = Emerald500,
                    modifier = Modifier.weight(1f)
                )
                KpiCard(
                    title = "Billeteras Creadas",
                    value = state.accountsCount.toString(),
                    icon = Icons.Default.AccountBalanceWallet,
                    iconColor = Color(0xFF06B6D4),
                    modifier = Modifier.weight(1f)
                )
                KpiCard(
                    title = "Transacciones",
                    value = state.transactionsCount.toString(),
                    icon = Icons.Default.TrendingUp,
                    iconColor = Color(0xFF8B5CF6),
                    modifier = Modifier.weight(1f)
                )
            }
        }

        // 2. Snapshots Mensuales
        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = Slate900),
                shape = RoundedCornerShape(18.dp),
                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.05f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .clip(CircleShape)
                                .background(Emerald500.copy(alpha = 0.15f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.CameraAlt,
                                contentDescription = null,
                                tint = Emerald500,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                        Column {
                            Text(
                                "Snapshots Mensuales de Saldos",
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp,
                                color = Color.White
                            )
                            Text(
                                "Genera la instantánea histórica de saldos de todos los usuarios",
                                fontSize = 11.sp,
                                color = Slate50.copy(alpha = 0.5f)
                            )
                        }
                    }

                    Button(
                        onClick = onTriggerSnapshot,
                        colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.CameraAlt, contentDescription = null, tint = Color.White)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Generar Snapshot Manual Ahora", fontWeight = FontWeight.Bold, color = Color.White)
                    }
                }
            }
        }

        // 3. Mantenimiento y Caché Local
        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = Slate900),
                shape = RoundedCornerShape(18.dp),
                border = BorderStroke(1.dp, Color(0xFFEF4444).copy(alpha = 0.15f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .clip(CircleShape)
                                .background(Color(0xFFEF4444).copy(alpha = 0.15f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.Refresh,
                                contentDescription = null,
                                tint = Color(0xFFEF4444),
                                modifier = Modifier.size(20.dp)
                            )
                        }
                        Column {
                            Text(
                                "Reparación de Caché Local SQLite",
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp,
                                color = Color.White
                            )
                            Text(
                                "Vacía tablas locales de Room y re-sincroniza desde Supabase",
                                fontSize = 11.sp,
                                color = Slate50.copy(alpha = 0.5f)
                            )
                        }
                    }

                    Button(
                        onClick = onClearCache,
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444)),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.Refresh, contentDescription = null, tint = Color.White)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Vaciar Caché Local y Sincronizar", fontWeight = FontWeight.Bold, color = Color.White)
                    }
                }
            }
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// DIÁLOGO DE GESTIÓN DE MEMBRESÍAS
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun MembershipManagerDialog(
    user: UserProfile,
    isLoading: Boolean,
    onDismiss: () -> Unit,
    onApply: (tier: String, duration: String) -> Unit
) {
    val currentTier = user.getEffectivePlanTier()
    var selectedTier by remember { mutableStateOf(if (currentTier == "basic") "controlatodo" else currentTier) }
    var selectedDuration by remember { mutableStateOf("1m") }

    val hasFutureDate = user.subscriptionEndDate != null && (user.getDaysLeft() ?: 0L) > 0L

    AlertDialog(
        onDismissRequest = { if (!isLoading) onDismiss() },
        containerColor = Slate900,
        shape = RoundedCornerShape(24.dp),
        title = {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(Icons.Default.Stars, contentDescription = null, tint = Emerald500)
                    Text(
                        "Gestionar Membresía",
                        fontWeight = FontWeight.Bold,
                        fontSize = 17.sp,
                        color = Color.White
                    )
                }
                Text(
                    text = "${user.fullName ?: "Usuario"} • ${user.email ?: ""}",
                    fontSize = 11.sp,
                    color = Slate50.copy(alpha = 0.6f)
                )
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // Paso 1: Seleccionar Plan
                Text(
                    "1. SELECCIONA EL PLAN",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Black,
                    color = Emerald500,
                    letterSpacing = 0.8.sp
                )

                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    TierOptionCard(
                        title = "Plan ControlaTodo 💎",
                        subtitle = "WhatsApp IA + Parejas + Ilimitado",
                        selected = selectedTier == "controlatodo",
                        activeColor = Color(0xFF06B6D4),
                        onClick = { selectedTier = "controlatodo" }
                    )

                    TierOptionCard(
                        title = "Plan Pro ⚡",
                        subtitle = "Suite Contable Individual + Ilimitado",
                        selected = selectedTier == "pro",
                        activeColor = Color(0xFFF59E0B),
                        onClick = { selectedTier = "pro" }
                    )

                    TierOptionCard(
                        title = "Plan Básico (Degradar) ⚪",
                        subtitle = "Gratuito • Vuelve a límites base",
                        selected = selectedTier == "basic",
                        activeColor = Color(0xFF94A3B8),
                        onClick = { selectedTier = "basic" }
                    )
                }

                // Paso 2: Vigencia (solo si no es Básico)
                if (selectedTier != "basic") {
                    Text(
                        "2. VIGENCIA A AGREGAR",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Black,
                        color = Emerald500,
                        letterSpacing = 0.8.sp
                    )

                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (hasFutureDate) {
                            DurationOptionCard(
                                title = "Mantener fecha actual",
                                subtitle = "No extender (${user.subscriptionEndDate?.take(10)})",
                                selected = selectedDuration == "keep",
                                onClick = { selectedDuration = "keep" }
                            )
                        }

                        DurationOptionCard(
                            title = "+1 Mes (30 días)",
                            subtitle = "Extiende 30 días a partir de hoy o fecha actual",
                            selected = selectedDuration == "1m",
                            onClick = { selectedDuration = "1m" }
                        )

                        DurationOptionCard(
                            title = "+3 Meses (90 días)",
                            subtitle = "Extiende 90 días a partir de hoy o fecha actual",
                            selected = selectedDuration == "3m",
                            onClick = { selectedDuration = "3m" }
                        )

                        DurationOptionCard(
                            title = "+6 Meses (180 días)",
                            subtitle = "Extiende 180 días",
                            selected = selectedDuration == "6m",
                            onClick = { selectedDuration = "6m" }
                        )

                        DurationOptionCard(
                            title = "+1 Año (365 días)",
                            subtitle = "Extiende 365 días",
                            selected = selectedDuration == "12m",
                            onClick = { selectedDuration = "12m" }
                        )
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = { onApply(selectedTier, selectedDuration) },
                enabled = !isLoading,
                colors = ButtonDefaults.buttonColors(
                    containerColor = when (selectedTier) {
                        "controlatodo" -> Color(0xFF06B6D4)
                        "pro" -> Color(0xFFF59E0B)
                        else -> Color(0xFFEF4444)
                    }
                ),
                shape = RoundedCornerShape(12.dp)
            ) {
                if (isLoading) {
                    CircularProgressIndicator(color = Color.White, modifier = Modifier.size(16.dp))
                } else {
                    Text(
                        text = when (selectedTier) {
                            "controlatodo" -> "Aplicar ControlaTodo 💎"
                            "pro" -> "Aplicar Plan Pro ⚡"
                            else -> "Degradar a Básico ⚪"
                        },
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                }
            }
        },
        dismissButton = {
            TextButton(
                onClick = onDismiss,
                enabled = !isLoading
            ) {
                Text("Cancelar", color = Color.White.copy(alpha = 0.6f))
            }
        }
    )
}

@Composable
fun TierOptionCard(
    title: String,
    subtitle: String,
    selected: Boolean,
    activeColor: Color,
    onClick: () -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .border(
                width = if (selected) 2.dp else 1.dp,
                color = if (selected) activeColor else Color.White.copy(alpha = 0.08f),
                shape = RoundedCornerShape(14.dp)
            ),
        colors = CardDefaults.cardColors(
            containerColor = if (selected) activeColor.copy(alpha = 0.12f) else Slate950
        ),
        shape = RoundedCornerShape(14.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    fontWeight = FontWeight.Bold,
                    fontSize = 13.sp,
                    color = if (selected) Color.White else Slate50.copy(alpha = 0.85f)
                )
                Text(
                    text = subtitle,
                    fontSize = 11.sp,
                    color = Slate50.copy(alpha = 0.5f)
                )
            }
            RadioButton(
                selected = selected,
                onClick = onClick,
                colors = RadioButtonDefaults.colors(
                    selectedColor = activeColor,
                    unselectedColor = Slate50.copy(alpha = 0.3f)
                )
            )
        }
    }
}

@Composable
fun DurationOptionCard(
    title: String,
    subtitle: String,
    selected: Boolean,
    onClick: () -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .border(
                width = if (selected) 2.dp else 1.dp,
                color = if (selected) Emerald500 else Color.White.copy(alpha = 0.06f),
                shape = RoundedCornerShape(12.dp)
            ),
        colors = CardDefaults.cardColors(
            containerColor = if (selected) Emerald500.copy(alpha = 0.1f) else Slate950
        ),
        shape = RoundedCornerShape(12.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 12.sp,
                    color = if (selected) Color.White else Slate50.copy(alpha = 0.85f)
                )
                Text(
                    text = subtitle,
                    fontSize = 10.sp,
                    color = Slate50.copy(alpha = 0.45f)
                )
            }
            RadioButton(
                selected = selected,
                onClick = onClick,
                colors = RadioButtonDefaults.colors(
                    selectedColor = Emerald500,
                    unselectedColor = Slate50.copy(alpha = 0.3f)
                )
            )
        }
    }
}

@Composable
fun KpiCard(
    title: String,
    value: String,
    icon: ImageVector,
    iconColor: Color,
    modifier: Modifier = Modifier
) {
    Card(
        colors = CardDefaults.cardColors(containerColor = Slate900),
        shape = RoundedCornerShape(16.dp),
        modifier = modifier.border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(16.dp))
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(CircleShape)
                    .background(iconColor.copy(alpha = 0.1f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = iconColor,
                    modifier = Modifier.size(18.dp)
                )
            }
            Text(
                text = value,
                fontWeight = FontWeight.Black,
                fontSize = 18.sp,
                color = Color.White
            )
            Text(
                text = title,
                fontSize = 10.sp,
                color = Slate50.copy(alpha = 0.4f),
                textAlign = TextAlign.Center
            )
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// PESTAÑA 3: DIFUSIÓN (CREACIÓN Y GESTIÓN DE ANUNCIOS GLOBALES)
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun BroadcastTabContent(
    announcements: List<Announcement>,
    isBroadcasting: Boolean,
    onCreateAnnouncement: (String, String) -> Unit,
    onToggleAnnouncement: (String, Boolean) -> Unit,
    onDeleteAnnouncement: (String) -> Unit
) {
    var messageText by remember { mutableStateOf("") }
    var selectedType by remember { mutableStateOf("info") }
    var deleteConfirmTarget by remember { mutableStateOf<Announcement?>(null) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
        contentPadding = PaddingValues(top = 12.dp, bottom = 40.dp)
    ) {
        // TARJETA DE CREACIÓN DE NUEVO ANUNCIO
        item {
            Card(
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.85f)),
                border = BorderStroke(1.dp, Color(0xFF8B5CF6).copy(alpha = 0.25f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(32.dp)
                                .clip(CircleShape)
                                .background(Color(0xFF8B5CF6).copy(alpha = 0.2f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.Campaign,
                                contentDescription = null,
                                tint = Color(0xFF8B5CF6),
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        Text(
                            text = "Crear Nuevo Anuncio Global",
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp,
                            color = Color.White
                        )
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    Text(
                        text = "MENSAJE",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.sp,
                        color = Slate50.copy(alpha = 0.5f)
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = messageText,
                        onValueChange = { messageText = it },
                        placeholder = {
                            Text(
                                "Ej: Mantenimiento programado hoy a las 11 PM...",
                                color = Color.White.copy(alpha = 0.3f),
                                fontSize = 13.sp
                            )
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = Color(0xFF8B5CF6),
                            unfocusedBorderColor = Color.White.copy(alpha = 0.1f),
                            focusedContainerColor = Slate950,
                            unfocusedContainerColor = Slate950,
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White
                        ),
                        maxLines = 3
                    )

                    Spacer(modifier = Modifier.height(14.dp))

                    Text(
                        text = "TIPO DE ANUNCIO",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.sp,
                        color = Slate50.copy(alpha = 0.5f)
                    )
                    Spacer(modifier = Modifier.height(8.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        BroadcastTypeChip(
                            label = "Info ℹ️",
                            isSelected = selectedType == "info",
                            activeColor = Color(0xFF3B82F6),
                            onClick = { selectedType = "info" },
                            modifier = Modifier.weight(1f)
                        )
                        BroadcastTypeChip(
                            label = "Alerta ⚠️",
                            isSelected = selectedType == "warning",
                            activeColor = Color(0xFFF59E0B),
                            onClick = { selectedType = "warning" },
                            modifier = Modifier.weight(1f)
                        )
                        BroadcastTypeChip(
                            label = "Éxito ✅",
                            isSelected = selectedType == "success",
                            activeColor = Emerald500,
                            onClick = { selectedType = "success" },
                            modifier = Modifier.weight(1f)
                        )
                    }

                    Spacer(modifier = Modifier.height(18.dp))

                    Button(
                        onClick = {
                            if (messageText.isNotBlank()) {
                                onCreateAnnouncement(messageText.trim(), selectedType)
                                messageText = ""
                            }
                        },
                        enabled = messageText.isNotBlank() && !isBroadcasting,
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = Color(0xFF8B5CF6),
                            disabledContainerColor = Color(0xFF8B5CF6).copy(alpha = 0.3f)
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(44.dp)
                    ) {
                        if (isBroadcasting) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(20.dp),
                                color = Color.White,
                                strokeWidth = 2.dp
                            )
                        } else {
                            Icon(
                                imageVector = Icons.Default.Add,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp),
                                tint = Color.White
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "Publicar Difusión",
                                fontWeight = FontWeight.Bold,
                                color = Color.White,
                                fontSize = 13.sp
                            )
                        }
                    }
                }
            }
        }

        // HISTORIAL DE ANUNCIOS
        item {
            Text(
                text = "HISTORIAL DE DIFUSIONES (${announcements.size})",
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 1.sp,
                color = Slate50.copy(alpha = 0.5f),
                modifier = Modifier.padding(top = 8.dp)
            )
        }

        if (announcements.isEmpty()) {
            item {
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = Slate900.copy(alpha = 0.5f)),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.05f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 32.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Icon(
                                imageVector = Icons.Default.Campaign,
                                contentDescription = null,
                                tint = Color.White.copy(alpha = 0.2f),
                                modifier = Modifier.size(40.dp)
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(
                                text = "No hay difusiones registradas",
                                color = Color.White.copy(alpha = 0.4f),
                                fontSize = 13.sp
                            )
                        }
                    }
                }
            }
        } else {
            items(announcements, key = { it.id }) { ann ->
                AnnouncementItemCard(
                    announcement = ann,
                    onToggle = { onToggleAnnouncement(ann.id, ann.active) },
                    onDelete = { deleteConfirmTarget = ann }
                )
            }
        }
    }

    // Modal de confirmación de eliminación
    deleteConfirmTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { deleteConfirmTarget = null },
            title = {
                Text(
                    text = "¿Eliminar este anuncio?",
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
            },
            text = {
                Text(
                    text = "\"${target.message}\"\n\nEsta acción es irreversible.",
                    color = Slate50.copy(alpha = 0.8f),
                    fontSize = 13.sp
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        onDeleteAnnouncement(target.id)
                        deleteConfirmTarget = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color.Red)
                ) {
                    Text("Eliminar", color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { deleteConfirmTarget = null }) {
                    Text("Cancelar", color = Color.White.copy(alpha = 0.7f))
                }
            },
            containerColor = Slate900,
            shape = RoundedCornerShape(20.dp)
        )
    }
}

@Composable
fun BroadcastTypeChip(
    label: String,
    isSelected: Boolean,
    activeColor: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = if (isSelected) activeColor.copy(alpha = 0.2f) else Slate950,
        border = BorderStroke(1.dp, if (isSelected) activeColor else Color.White.copy(alpha = 0.08f)),
        modifier = modifier.height(38.dp)
    ) {
        Box(
            modifier = Modifier.fillMaxSize(),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = label,
                fontSize = 12.sp,
                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                color = if (isSelected) Color.White else Slate50.copy(alpha = 0.6f)
            )
        }
    }
}

@Composable
fun AnnouncementItemCard(
    announcement: Announcement,
    onToggle: () -> Unit,
    onDelete: () -> Unit
) {
    val isWarning = announcement.type.lowercase() == "warning"
    val isSuccess = announcement.type.lowercase() == "success"

    val iconColor = when {
        isWarning -> Color(0xFFF59E0B)
        isSuccess -> Emerald500
        else -> Color(0xFF3B82F6)
    }

    val iconVector = when {
        isWarning -> Icons.Default.Warning
        isSuccess -> Icons.Default.CheckCircle
        else -> Icons.Default.Info
    }

    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(
            containerColor = if (announcement.active) Slate900 else Slate900.copy(alpha = 0.5f)
        ),
        border = BorderStroke(
            1.dp,
            if (announcement.active) iconColor.copy(alpha = 0.3f) else Color.White.copy(alpha = 0.05f)
        ),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                modifier = Modifier.weight(1f),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(CircleShape)
                        .background(iconColor.copy(alpha = 0.15f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = iconVector,
                        contentDescription = null,
                        tint = iconColor,
                        modifier = Modifier.size(18.dp)
                    )
                }

                Spacer(modifier = Modifier.width(12.dp))

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = announcement.message,
                        fontWeight = FontWeight.Medium,
                        fontSize = 13.sp,
                        color = Color.White
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = if (announcement.active) "🟢 Activo en app" else "⏸️ Pausado",
                        fontSize = 11.sp,
                        color = if (announcement.active) Emerald500 else Color.White.copy(alpha = 0.4f)
                    )
                }
            }

            Spacer(modifier = Modifier.width(8.dp))

            Row(verticalAlignment = Alignment.CenterVertically) {
                Switch(
                    checked = announcement.active,
                    onCheckedChange = { onToggle() },
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = Color.White,
                        checkedTrackColor = Emerald500,
                        uncheckedThumbColor = Color.White.copy(alpha = 0.6f),
                        uncheckedTrackColor = Slate950
                    )
                )

                IconButton(onClick = onDelete) {
                    Icon(
                        imageVector = Icons.Default.DeleteOutline,
                        contentDescription = "Eliminar",
                        tint = Color.Red.copy(alpha = 0.7f),
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
        }
    }
}
