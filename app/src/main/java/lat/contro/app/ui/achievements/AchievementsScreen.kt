package lat.contro.app.ui.achievements

import android.widget.Toast
import androidx.compose.animation.*
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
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
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import kotlinx.coroutines.delay
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.domain.model.Mission
import lat.contro.app.ui.auth.AuroraBackground
import lat.contro.app.ui.auth.BrandMediumFont
import lat.contro.app.ui.auth.BrandNormalFont
import lat.contro.app.ui.components.ConfettiCelebrationAnimation
import lat.contro.app.ui.theme.*
import java.util.Locale

data class ShareCardData(
    val title: String,
    val subtitle: String,
    val emoji: String
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AchievementsScreen(
    onNavigateBack: () -> Unit,
    viewModel: AchievementsViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    val isLoading by viewModel.isLoading.collectAsState()
    val gameState by viewModel.gameState.collectAsState()
    val stats by viewModel.stats.collectAsState()
    val achievements by viewModel.achievements.collectAsState()
    val currentMissions by viewModel.currentMissions.collectAsState()
    val totalXP by viewModel.totalXP.collectAsState()
    val levelProgress by viewModel.levelProgress.collectAsState()
    val currentLevel by viewModel.currentLevel.collectAsState()
    val nextLevelXP by viewModel.nextLevelXP.collectAsState()
    val availableAP by viewModel.availableAP.collectAsState()
    val userBaseCurrency by viewModel.userBaseCurrency.collectAsState()

    var activeTab by remember { mutableStateOf("achievements") }
    var showIntroDialog by remember { mutableStateOf(false) }
    var showConfetti by remember { mutableStateOf(false) }
    var shareDataToDisplay by remember { mutableStateOf<ShareCardData?>(null) }

    // Trigger intro dialog if user hasn't seen it
    LaunchedEffect(gameState) {
        if (gameState != null && !gameState!!.hasSeenIntro) {
            showIntroDialog = true
        }
    }

    Scaffold(
        containerColor = Color.Transparent,
        topBar = {
            TopAppBar(
                title = { 
                    Text(
                        "Logros y Niveles", 
                        fontFamily = BrandMediumFont,
                        color = Color.White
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
                    containerColor = Slate950.copy(alpha = 0.5f)
                )
            )
        }
    ) { paddingValues ->
        AuroraBackground {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(paddingValues)
            ) {
            if (showConfetti) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Black.copy(alpha = 0.4f))
                        .clickable(enabled = false) {},
                    contentAlignment = Alignment.Center
                ) {
                    ConfettiCelebrationAnimation(
                        modifier = Modifier.size(280.dp),
                        onAnimationEnd = { showConfetti = false }
                    )
                }
            }

            if (isLoading) {
                LinearProgressIndicator(
                    modifier = Modifier.fillMaxWidth().align(Alignment.TopCenter),
                    color = Emerald500
                )
            }

            gameState?.let { state ->
                Column(modifier = Modifier.fillMaxSize()) {
                    // 1. Progress Header Card
                    ProgressHeaderCard(
                        level = currentLevel,
                        totalXP = totalXP,
                        levelProgress = levelProgress,
                        availableAP = availableAP,
                        activeTab = activeTab,
                        onTabChange = { activeTab = it }
                    )

                    Spacer(modifier = Modifier.height(8.dp))

                    // Tab contents
                    AnimatedContent(
                        targetState = activeTab,
                        transitionSpec = {
                            fadeIn() togetherWith fadeOut()
                        },
                        label = "tab_transition",
                        modifier = Modifier.weight(1f).fillMaxWidth()
                    ) { tab ->
                        when (tab) {
                            "achievements" -> {
                                AchievementsTab(
                                    state = state,
                                    stats = stats,
                                    level = currentLevel,
                                    achievements = achievements,
                                    missions = currentMissions,
                                    currency = userBaseCurrency,
                                    onClaimMissionXP = { 
                                        viewModel.claimMissionXP(it)
                                        showConfetti = true
                                    },
                                    onShareAchievement = { ach ->
                                        val emoji = when (ach.id) {
                                            "first_blood" -> "🧾"
                                            "saver_novice" -> "🐷"
                                            "habit_builder" -> "⚡"
                                            "category_explorer" -> "🧭"
                                            "week_active" -> "📅"
                                            "master_saver" -> "🌟"
                                            "big_spender" -> "🚀"
                                            "streak_master" -> "🔥"
                                            "wealth_tycoon" -> "🎖️"
                                            else -> "🏆"
                                        }
                                        shareDataToDisplay = ShareCardData(
                                            title = "¡Logré: ${ach.title}!",
                                            subtitle = ach.description,
                                            emoji = emoji
                                        )
                                        showConfetti = true
                                    },
                                    onShareStatus = {
                                        val (stageName, stageEmoji) = when {
                                            currentLevel < 2 -> Pair("Huevo Financiero", "🥚")
                                            currentLevel in 2..4 -> Pair("Bebé Ahorrador", "💖")
                                            currentLevel in 5..9 -> Pair("Guardián del Saldo", "🛡️")
                                            currentLevel in 10..14 -> Pair("Cazador de Ofertas", "🏹")
                                            currentLevel in 15..19 -> Pair("Monje de la Frugalidad", "🧘")
                                            currentLevel in 20..29 -> Pair("Titán de Inversión", "📈")
                                            currentLevel in 30..39 -> Pair("Alquimista del Interés", "⚗️")
                                            currentLevel in 40..49 -> Pair("Comandante del Presupuesto", "👨‍✈️")
                                            currentLevel in 50..74 -> Pair("Fénix del Ahorro", "🦅")
                                            currentLevel in 75..99 -> Pair("Rey Midas de las Finanzas", "👑")
                                            else -> Pair("Dragón Dorado Ancestral", "🐲")
                                        }
                                        shareDataToDisplay = ShareCardData(
                                            title = "Nivel $currentLevel: $stageName",
                                            subtitle = "¡He acumulado $totalXP XP con mi disciplina financiera en ControlaT!",
                                            emoji = stageEmoji
                                        )
                                        showConfetti = true
                                    }
                                )
                            }
                            "vault" -> {
                                VaultTab(
                                    availableAP = availableAP,
                                    unlockedItems = state.unlockedItems,
                                    onEquip = { itemId ->
                                        Toast.makeText(context, "Equipado: $itemId 🎨", Toast.LENGTH_SHORT).show()
                                    },
                                    onPurchase = { itemId, cost ->
                                        viewModel.unlockVaultItem(itemId, cost)
                                        showConfetti = true
                                        Toast.makeText(context, "¡Artículo desbloqueado! 🎉", Toast.LENGTH_SHORT).show()
                                    }
                                )
                            }
                        }
                    }
                }
            }

            if (showIntroDialog) {
                GamificationIntroDialog(
                    onDismiss = {
                        viewModel.markIntroSeen()
                        showIntroDialog = false
                    }
                )
            }

            if (showConfetti) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(top = 40.dp),
                    contentAlignment = Alignment.TopCenter
                ) {
                    ConfettiCelebrationAnimation(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(320.dp),
                        onAnimationEnd = {
                            showConfetti = false
                        }
                    )
                }
            }

            if (shareDataToDisplay != null) {
                val data = shareDataToDisplay!!
                ShareAchievementDialog(
                    title = data.title,
                    subtitle = data.subtitle,
                    emoji = data.emoji,
                    onDismiss = { shareDataToDisplay = null }
                )
            }
        }
        }
    }
}

@Composable
fun ProgressHeaderCard(
    level: Int,
    totalXP: Int,
    levelProgress: Float,
    availableAP: Long,
    activeTab: String,
    onTabChange: (String) -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 8.dp)
            .clip(RoundedCornerShape(24.dp))
            .background(Color(0xFF0F172A).copy(alpha = 0.82f))
            .border(1.2.dp, Color.White.copy(alpha = 0.15f), RoundedCornerShape(24.dp))
            .padding(16.dp)
    ) {
        Column {
            Text(
                "Tu Progreso",
                fontSize = 12.sp,
                fontFamily = BrandMediumFont,
                color = Color.White.copy(alpha = 0.7f),
                modifier = Modifier.padding(bottom = 8.dp)
            )

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column {
                    Text(
                        "Nivel $level",
                        fontSize = 28.sp,
                        fontFamily = BrandMediumFont,
                        color = Color.White
                    )
                    Text(
                        "$totalXP XP totales  ·  ${availableAP.toInt()} AP",
                        fontSize = 13.sp,
                        fontFamily = BrandNormalFont,
                        color = Color.White.copy(alpha = 0.6f)
                    )
                }

                // AP Gem counter badge
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color(0xFFFBBF24).copy(alpha = 0.2f))
                        .border(1.dp, Color(0xFFFBBF24).copy(alpha = 0.3f), RoundedCornerShape(12.dp))
                        .padding(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Default.Diamond,
                            contentDescription = "AP",
                            tint = Color(0xFFFCD34D),
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "${availableAP.toInt()} AP",
                            color = Color(0xFFFDE68A),
                            fontFamily = BrandMediumFont,
                            fontSize = 13.sp
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Level Progress Bar
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(10.dp)
                    .clip(RoundedCornerShape(5.dp))
                    .background(Color.White.copy(alpha = 0.1f))
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth(fraction = levelProgress.coerceIn(0f, 1f))
                        .fillMaxHeight()
                        .clip(RoundedCornerShape(5.dp))
                        .background(
                            Brush.horizontalGradient(
                                colors = listOf(Emerald500, Color(0xFF34D399))
                            )
                        )
                )
            }

            Spacer(modifier = Modifier.height(20.dp))

            // Custom Tabs
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(Slate950.copy(alpha = 0.5f))
                    .padding(4.dp)
            ) {
                TabButton(
                    title = "Logros y Misiones",
                    icon = Icons.Default.Star,
                    selected = activeTab == "achievements",
                    modifier = Modifier.weight(1f),
                    onClick = { onTabChange("achievements") }
                )
                TabButton(
                    title = "Bóveda",
                    icon = Icons.Default.Lock,
                    selected = activeTab == "vault",
                    modifier = Modifier.weight(1f),
                    onClick = { onTabChange("vault") }
                )
            }
        }
    }
}

@Composable
fun TabButton(
    title: String,
    icon: ImageVector,
    selected: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(if (selected) Slate900.copy(alpha = 0.6f) else Color.Transparent)
            .clickable { onClick() }
            .padding(vertical = 8.dp),
        contentAlignment = Alignment.Center
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(
                imageVector = icon,
                contentDescription = title,
                tint = if (selected) Emerald500 else Color.White.copy(alpha = 0.5f),
                modifier = Modifier.size(16.dp)
            )
            Spacer(modifier = Modifier.width(6.dp))
            Text(
                text = title,
                fontSize = 12.sp,
                fontFamily = BrandMediumFont,
                color = if (selected) Color.White else Color.White.copy(alpha = 0.5f)
            )
        }
    }
}

@Composable
fun AchievementsTab(
    state: lat.contro.app.domain.model.GamificationState,
    stats: AchievementsStats,
    level: Int,
    achievements: List<Achievement>,
    missions: List<Mission>,
    currency: String = "PEN",
    onClaimMissionXP: (String) -> Unit,
    onShareAchievement: (Achievement) -> Unit,
    onShareStatus: () -> Unit
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // 1. Financial Avatar Section
        item {
            FinancialAvatarCard(stats = stats, level = level, currency = currency, onShareStatus = onShareStatus)
        }

        // 2. Daily Quests Section
        if (missions.isNotEmpty()) {
            item {
                Text(
                    "Misiones Activas",
                    fontFamily = BrandMediumFont,
                    fontSize = 15.sp,
                    color = Color.White.copy(alpha = 0.8f)
                )
            }
            items(missions, key = { it.id }) { mission ->
                DailyQuestItem(mission = mission, onClaimXP = { onClaimMissionXP(mission.id) })
            }
        } else {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(Slate900.copy(alpha = 0.3f))
                        .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(16.dp))
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Icon(
                            imageVector = Icons.Default.CheckCircle,
                            contentDescription = "Completado",
                            tint = Emerald500,
                            modifier = Modifier.size(32.dp)
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            "¡Misiones de Aprendizaje Completadas! 🎓",
                            fontFamily = BrandMediumFont,
                            fontSize = 13.sp,
                            color = Emerald500
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            "Has completado todas las misiones introductorias. ¡Sigue acumulando XP y AP ganando las insignias de la parte inferior!",
                            fontSize = 12.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.6f),
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }
        }

        // 4. Achievements Grid-like section (we write cards in column/rows dynamically)
        item {
            Text(
                "Insignias y Logros",
                fontFamily = BrandMediumFont,
                fontSize = 15.sp,
                color = Color.White.copy(alpha = 0.8f)
            )
        }

        // Chunk achievements into list for easier rendering
        val visibleAchievements = achievements.filter { !it.isSecret || it.isUnlocked }
        items(visibleAchievements) { achievement ->
            AchievementRow(
                achievement = achievement,
                onShareClick = { onShareAchievement(achievement) }
            )
        }
    }
}

@Composable
fun MascotBadge(
    level: Int,
    modifier: Modifier = Modifier
) {
    // Choose rendering style based on level
    when {
        level < 2 -> { // Huevo Financiero
            Box(
                modifier = modifier
                    .size(100.dp),
                contentAlignment = Alignment.Center
            ) {
                // Outer soft slate glow
                Box(
                    modifier = Modifier
                        .size(100.dp)
                        .clip(CircleShape)
                        .background(Brush.radialGradient(listOf(Color(0xFF94A3B8).copy(alpha = 0.3f), Color.Transparent)))
                )
                // Outer ring
                Box(
                    modifier = Modifier
                        .size(86.dp)
                        .clip(CircleShape)
                        .background(Brush.linearGradient(listOf(Color(0xFFE2E8F0), Color(0xFF94A3B8))))
                        .padding(3.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .clip(CircleShape)
                            .background(Color(0xFF334155)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Egg,
                            contentDescription = "Huevo",
                            tint = Color(0xFFF1F5F9),
                            modifier = Modifier.size(44.dp)
                        )
                    }
                }
            }
        }
        level in 2..4 -> { // Bebé Ahorrador
            Box(
                modifier = modifier
                    .size(100.dp),
                contentAlignment = Alignment.Center
            ) {
                // Glow
                Box(
                    modifier = Modifier
                        .size(100.dp)
                        .clip(CircleShape)
                        .background(Brush.radialGradient(listOf(Color(0xFFF43F5E).copy(alpha = 0.3f), Color.Transparent)))
                )
                // Heart shape / outer ring
                Box(
                    modifier = Modifier
                        .size(86.dp)
                        .clip(CircleShape)
                        .background(Brush.sweepGradient(listOf(Color(0xFFFDA4AF), Color(0xFFF43F5E), Color(0xFFFDA4AF))))
                        .padding(3.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .clip(CircleShape)
                            .background(Color(0xFF881337)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Favorite,
                            contentDescription = "Corazón",
                            tint = Color(0xFFF43F5E),
                            modifier = Modifier.size(44.dp)
                        )
                        Icon(
                            imageVector = Icons.Default.AutoAwesome,
                            contentDescription = null,
                            tint = Color(0xFFFDE047),
                            modifier = Modifier.size(16.dp).offset(x = 12.dp, y = (-12).dp)
                        )
                    }
                }
            }
        }
        level in 5..9 -> { // Guardián del Saldo
            Box(
                modifier = modifier
                    .size(100.dp),
                contentAlignment = Alignment.Center
            ) {
                // Outer sapphire blue glow
                Box(
                    modifier = Modifier
                        .size(100.dp)
                        .clip(CircleShape)
                        .background(Brush.radialGradient(listOf(Color(0xFF3B82F6).copy(alpha = 0.3f), Color.Transparent)))
                )
                // Triple-nested golden shield
                Icon(
                    imageVector = Icons.Default.Shield,
                    contentDescription = null,
                    tint = Color(0xFFD97706), // Outer gold shield
                    modifier = Modifier.size(88.dp)
                )
                Icon(
                    imageVector = Icons.Default.Shield,
                    contentDescription = null,
                    tint = Color(0xFF1E3A8A), // Inner blue backing shield
                    modifier = Modifier.size(72.dp)
                )
                Icon(
                    imageVector = Icons.Default.Lock,
                    contentDescription = "Guardián",
                    tint = Color(0xFFFBBF24), // Center gold padlock
                    modifier = Modifier.size(30.dp)
                )
            }
        }
        level in 10..14 -> { // Cazador de Ofertas
            Box(
                modifier = modifier
                    .size(100.dp),
                contentAlignment = Alignment.Center
            ) {
                // Emerald glow
                Box(
                    modifier = Modifier
                        .size(100.dp)
                        .clip(CircleShape)
                        .background(Brush.radialGradient(listOf(Color(0xFF10B981).copy(alpha = 0.3f), Color.Transparent)))
                )
                // Explorer / Archer compass plate
                Box(
                    modifier = Modifier
                        .size(86.dp)
                        .clip(CircleShape)
                        .background(Brush.sweepGradient(listOf(Color(0xFF34D399), Color(0xFF047857), Color(0xFF34D399))))
                        .padding(3.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .clip(CircleShape)
                            .background(Color(0xFF064E3B)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Explore,
                            contentDescription = "Explore",
                            tint = Color(0xFF10B981),
                            modifier = Modifier.size(46.dp)
                        )
                        Icon(
                            imageVector = Icons.Default.Star,
                            contentDescription = null,
                            tint = Color(0xFFFBBF24),
                            modifier = Modifier.size(16.dp).offset(x = 10.dp, y = (-10).dp)
                        )
                    }
                }
            }
        }
        level in 15..19 -> { // Monje de la Frugalidad
            Box(
                modifier = modifier
                    .size(100.dp),
                contentAlignment = Alignment.Center
            ) {
                // Teal/turquoise zen glow
                Box(
                    modifier = Modifier
                        .size(100.dp)
                        .clip(CircleShape)
                        .background(Brush.radialGradient(listOf(Color(0xFF14B8A6).copy(alpha = 0.3f), Color.Transparent)))
                )
                // Concentric circles
                Box(
                    modifier = Modifier
                        .size(86.dp)
                        .clip(CircleShape)
                        .border(3.dp, Color(0xFF14B8A6), CircleShape)
                        .padding(6.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .clip(CircleShape)
                            .background(Color(0xFF0F172A)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.OfflineBolt,
                            contentDescription = "Zen",
                            tint = Color(0xFF2DD4BF),
                            modifier = Modifier.size(42.dp)
                        )
                    }
                }
                Icon(
                    imageVector = Icons.Default.AutoAwesome,
                    contentDescription = null,
                    tint = Color(0xFFFBBF24),
                    modifier = Modifier.size(16.dp).offset(y = (-36).dp)
                )
            }
        }
        level in 20..29 -> { // Titán de Inversión
            Box(
                modifier = modifier
                    .size(100.dp),
                contentAlignment = Alignment.Center
            ) {
                Box(
                    modifier = Modifier
                        .size(100.dp)
                        .clip(CircleShape)
                        .background(Brush.radialGradient(listOf(Color(0xFF8B5CF6).copy(alpha = 0.3f), Color.Transparent)))
                )
                // Heavy diamond star badge
                Box(
                    modifier = Modifier
                        .size(86.dp)
                        .scale(1f)
                        .clip(RoundedCornerShape(20.dp))
                        .background(Brush.linearGradient(listOf(Color(0xFF8B5CF6), Color(0xFF6366F1)))),
                    contentAlignment = Alignment.Center
                ) {
                    Box(
                        modifier = Modifier
                            .size(76.dp)
                            .clip(RoundedCornerShape(16.dp))
                            .background(Color(0xFF1E1B4B)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.TrendingUp,
                            contentDescription = "Titán",
                            tint = Color(0xFFA78BFA),
                            modifier = Modifier.size(46.dp)
                        )
                        Icon(
                            imageVector = Icons.Default.Star,
                            contentDescription = null,
                            tint = Color(0xFFFBBF24),
                            modifier = Modifier.size(14.dp).offset(x = 16.dp, y = (-16).dp)
                        )
                    }
                }
            }
        }
        level in 30..39 -> { // Alquimista del Interés
            Box(
                modifier = modifier
                    .size(100.dp),
                contentAlignment = Alignment.Center
            ) {
                Box(
                    modifier = Modifier
                        .size(100.dp)
                        .clip(CircleShape)
                        .background(Brush.radialGradient(listOf(Color(0xFF6366F1).copy(alpha = 0.3f), Color.Transparent)))
                )
                // Magic circle container
                Box(
                    modifier = Modifier
                        .size(86.dp)
                        .clip(CircleShape)
                        .background(Brush.sweepGradient(listOf(Color(0xFF818CF8), Color(0xFF4F46E5), Color(0xFF818CF8))))
                        .padding(4.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .clip(CircleShape)
                            .background(Color(0xFF311042)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.AutoAwesome,
                            contentDescription = "Alquimista",
                            tint = Color(0xFFF59E0B),
                            modifier = Modifier.size(44.dp)
                        )
                        Icon(
                            imageVector = Icons.Default.Diamond,
                            contentDescription = null,
                            tint = Color(0xFF818CF8),
                            modifier = Modifier.size(16.dp).offset(x = (-12).dp, y = 12.dp)
                        )
                    }
                }
            }
        }
        level in 40..49 -> { // Comandante del Presupuesto
            Box(
                modifier = modifier
                    .size(100.dp),
                contentAlignment = Alignment.Center
            ) {
                Box(
                    modifier = Modifier
                        .size(100.dp)
                        .clip(CircleShape)
                        .background(Brush.radialGradient(listOf(Color(0xFF0EA5E9).copy(alpha = 0.3f), Color.Transparent)))
                )
                Icon(
                    imageVector = Icons.Default.Shield,
                    contentDescription = null,
                    tint = Color(0xFF0EA5E9),
                    modifier = Modifier.size(88.dp)
                )
                Icon(
                    imageVector = Icons.Default.Shield,
                    contentDescription = null,
                    tint = Color(0xFF0C4A6E),
                    modifier = Modifier.size(76.dp)
                )
                Icon(
                    imageVector = Icons.Default.Star,
                    contentDescription = "Comandante",
                    tint = Color(0xFFFBBF24),
                    modifier = Modifier.size(36.dp)
                )
            }
        }
        level in 50..74 -> { // Fénix del Ahorro
            Box(
                modifier = modifier
                    .size(100.dp),
                contentAlignment = Alignment.Center
            ) {
                Box(
                    modifier = Modifier
                        .size(100.dp)
                        .clip(CircleShape)
                        .background(Brush.radialGradient(listOf(Color(0xFFF97316).copy(alpha = 0.3f), Color.Transparent)))
                )
                Box(
                    modifier = Modifier
                        .size(86.dp)
                        .clip(CircleShape)
                        .background(Brush.verticalGradient(listOf(Color(0xFFEF4444), Color(0xFFFBBF24))))
                        .padding(3.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .clip(CircleShape)
                            .background(Color(0xFF450A0A)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.RocketLaunch,
                            contentDescription = "Fénix",
                            tint = Color(0xFFF97316),
                            modifier = Modifier.size(44.dp)
                        )
                        Icon(
                            imageVector = Icons.Default.LocalFireDepartment,
                            contentDescription = null,
                            tint = Color(0xFFFBBF24),
                            modifier = Modifier.size(20.dp).offset(y = 12.dp)
                        )
                    }
                }
            }
        }
        level in 75..99 -> { // Rey Midas
            Box(
                modifier = modifier
                    .size(100.dp),
                contentAlignment = Alignment.Center
            ) {
                Box(
                    modifier = Modifier
                        .size(100.dp)
                        .clip(CircleShape)
                        .background(Brush.radialGradient(listOf(Color(0xFFEAB308).copy(alpha = 0.3f), Color.Transparent)))
                )
                Box(
                    modifier = Modifier
                        .size(86.dp)
                        .clip(CircleShape)
                        .background(Brush.sweepGradient(listOf(Color(0xFFFDE047), Color(0xFFCA8A04), Color(0xFFFDE047))))
                        .padding(4.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .clip(CircleShape)
                            .background(Color(0xFF422006)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.WorkspacePremium,
                            contentDescription = "Midas",
                            tint = Color(0xFFFBBF24),
                            modifier = Modifier.size(52.dp)
                        )
                        Icon(
                            imageVector = Icons.Default.Diamond,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(16.dp).offset(y = 6.dp)
                        )
                    }
                }
            }
        }
        else -> { // Dragón Dorado Ancestral (100+)
            Box(
                modifier = modifier
                    .size(100.dp),
                contentAlignment = Alignment.Center
            ) {
                Box(
                    modifier = Modifier
                        .size(100.dp)
                        .clip(CircleShape)
                        .background(Brush.radialGradient(listOf(Color(0xFFEF4444).copy(alpha = 0.3f), Color.Transparent)))
                )
                Box(
                    modifier = Modifier
                        .size(90.dp)
                        .clip(CircleShape)
                        .background(Brush.sweepGradient(listOf(Color(0xFFEF4444), Color(0xFFF59E0B), Color(0xFFEF4444))))
                        .padding(4.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .clip(CircleShape)
                            .background(Color(0xFF1A0505)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.MilitaryTech,
                            contentDescription = "Dragón",
                            tint = Color(0xFFFBBF24),
                            modifier = Modifier.size(54.dp)
                        )
                        Icon(
                            imageVector = Icons.Default.AutoAwesome,
                            contentDescription = null,
                            tint = Color(0xFFEF4444),
                            modifier = Modifier.size(18.dp).offset(x = (-12).dp, y = (-12).dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun FinancialAvatarCard(
    stats: AchievementsStats,
    level: Int,
    currency: String = "PEN",
    onShareStatus: () -> Unit
) {
    // Stage logic
    val stageName = when {
        level < 2 -> "Huevo Financiero 🥚"
        level in 2..4 -> "Bebé Ahorrador 💖"
        level in 5..9 -> "Guardián del Saldo 🛡️"
        level in 10..14 -> "Cazador de Ofertas 🏹"
        level in 15..19 -> "Monje de la Frugalidad 🧘"
        level in 20..29 -> "Titán de Inversión 📈"
        level in 30..39 -> "Alquimista del Interés ⚗️"
        level in 40..49 -> "Comandante del Presupuesto 👨‍✈️"
        level in 50..74 -> "Fénix del Ahorro 🦅"
        level in 75..99 -> "Rey Midas de las Finanzas 👑"
        else -> "Dragón Dorado Ancestral 🐲"
    }

    val stageQuote = when {
        level < 2 -> "Aún estoy incubando... Registra transacciones para eclosionar."
        level in 2..4 -> "¡Necesito monedas para crecer! Ahorrar es divertido."
        level in 5..9 -> "Protejo tus activos y controlo tus presupuestos."
        level in 10..14 -> "¡Ningún descuento se escapa de mi radar!"
        level in 15..19 -> "La paz mental financiera se encuentra en el autocontrol."
        level in 20..29 -> "El interés compuesto es mi mayor fuerza."
        level in 30..39 -> "Convierto cada centavo ahorrado en valor futuro."
        level in 40..49 -> "El presupuesto está trazado. ¡Al abordaje de las metas!"
        level in 50..74 -> "He renacido de las deudas. Mi ahorro es imparable."
        level in 75..99 -> "Todo flujo de caja que toco se convierte en prosperidad."
        else -> "Nadamos en la abundancia de una excelente planificación de por vida."
    }

    val stageIcon = when {
        level < 2 -> Icons.Default.Egg
        level in 2..4 -> Icons.Default.Favorite
        level in 5..9 -> Icons.Default.Shield
        level in 10..14 -> Icons.Default.Explore
        level in 15..19 -> Icons.Default.OfflineBolt
        level in 20..29 -> Icons.Default.TrendingUp
        level in 30..39 -> Icons.Default.AutoAwesome
        level in 40..49 -> Icons.Default.Star
        level in 50..74 -> Icons.Default.RocketLaunch
        level in 75..99 -> Icons.Default.WorkspacePremium
        else -> Icons.Default.MilitaryTech
    }

    val stageColor = when {
        level < 2 -> Color(0xFF94A3B8)
        level in 2..4 -> Color(0xFFEC4899)
        level in 5..9 -> Color(0xFF3B82F6)
        level in 10..14 -> Color(0xFF10B981)
        level in 15..19 -> Color(0xFF14B8A6)
        level in 20..29 -> Color(0xFF8B5CF6)
        level in 30..39 -> Color(0xFF6366F1)
        level in 40..49 -> Color(0xFF0EA5E9)
        level in 50..74 -> Color(0xFFF97316)
        level in 75..99 -> Color(0xFFEAB308)
        else -> Color(0xFFEF4444)
    }

    val moodLabel = when {
        stats.savingsRate < 0 -> "En Peligro 💀"
        stats.savingsRate < 20 -> "Hambriento ⚡"
        else -> "Feliz ✨"
    }

    val moodColor = when {
        stats.savingsRate < 0 -> Color(0xFFEF4444)
        stats.savingsRate < 20 -> Color(0xFFF59E0B)
        else -> Emerald500
    }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(24.dp))
            .background(Color(0xFF0F172A).copy(alpha = 0.82f))
            .border(1.2.dp, Color.White.copy(alpha = 0.15f), RoundedCornerShape(24.dp))
    ) {
        Column(
            modifier = Modifier.padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                "Tu Mascota Financiera",
                fontSize = 12.sp,
                fontFamily = BrandMediumFont,
                color = Color.White.copy(alpha = 0.7f),
                modifier = Modifier.align(Alignment.Start)
            )

            Spacer(modifier = Modifier.height(16.dp))

            // Circular Avatar frame
            Box(
                modifier = Modifier
                    .size(110.dp),
                contentAlignment = Alignment.Center
            ) {
                MascotBadge(level = level)

                // Mood status badge
                Box(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .offset(y = 4.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(Slate950)
                        .border(1.dp, moodColor, RoundedCornerShape(8.dp))
                        .padding(horizontal = 8.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = moodLabel,
                        fontSize = 10.sp,
                        fontFamily = BrandMediumFont,
                        color = moodColor
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            Text(
                text = stageName,
                fontFamily = BrandMediumFont,
                fontSize = 18.sp,
                color = stageColor
            )

            Text(
                text = "\"$stageQuote\"",
                textAlign = TextAlign.Center,
                fontSize = 13.sp,
                fontFamily = BrandNormalFont,
                color = Color.White.copy(alpha = 0.6f),
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp)
            )

            Spacer(modifier = Modifier.height(16.dp))

            // Mini stats grid
            Row(
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color.White.copy(alpha = 0.03f))
                        .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(12.dp))
                ) {
                    Column(
                        modifier = Modifier.padding(12.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text("Ahorro Mensual", fontSize = 11.sp, fontFamily = BrandNormalFont, color = Color.White.copy(alpha = 0.6f))
                        Text(
                            AppCurrencies.format(stats.savings, currency),
                            fontSize = 15.sp,
                            fontFamily = BrandMediumFont,
                            color = Color.White
                        )
                    }
                }
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color.White.copy(alpha = 0.03f))
                        .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(12.dp))
                ) {
                    Column(
                        modifier = Modifier.padding(12.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text("Tasa de Ahorro", fontSize = 11.sp, fontFamily = BrandNormalFont, color = Color.White.copy(alpha = 0.6f))
                        Text(
                            "${String.format("%.1f", stats.savingsRate)}%",
                            fontSize = 15.sp,
                            fontFamily = BrandMediumFont,
                            color = moodColor
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Compartir Estatus button
            Button(
                onClick = onShareStatus,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(44.dp),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Color.Transparent),
                contentPadding = PaddingValues(0.dp)
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.horizontalGradient(
                                listOf(
                                    Color(0xFF4F46E5), // Indigo 600
                                    Color(0xFF9333EA)  // Purple 600
                                )
                            ),
                            shape = RoundedCornerShape(12.dp)
                        )
                        .border(1.dp, Color.White.copy(alpha = 0.2f), RoundedCornerShape(12.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Share,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "COMPARTIR ESTATUS",
                            color = Color.White,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = BrandMediumFont,
                            letterSpacing = 1.sp
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun DailyQuestItem(
    mission: Mission,
    onClaimXP: () -> Unit
) {
    val isReadyToClaim = mission.isCompleted && !mission.isClaimed

    val containerBg = if (mission.isClaimed) Color(0xFF0F172A).copy(alpha = 0.5f)
                      else if (isReadyToClaim) Emerald500.copy(alpha = 0.15f)
                      else Color(0xFF0F172A).copy(alpha = 0.82f)
    val borderColor = if (isReadyToClaim) Emerald500.copy(alpha = 0.6f) else Color.White.copy(alpha = 0.15f)

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(containerBg)
            .border(1.2.dp, borderColor, RoundedCornerShape(18.dp))
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    val statusIcon = if (mission.isClaimed) {
                        Icons.Default.CheckCircle
                    } else {
                        Icons.Default.Circle
                    }
                    val statusColor = if (mission.isClaimed) {
                        Emerald500.copy(alpha = 0.6f)
                    } else if (isReadyToClaim) {
                        Emerald500
                    } else {
                        Color.White.copy(alpha = 0.3f)
                    }

                    Icon(
                        imageVector = statusIcon,
                        contentDescription = null,
                        tint = statusColor,
                        modifier = Modifier.size(24.dp)
                    )

                    Spacer(modifier = Modifier.width(12.dp))

                    Column {
                        Text(
                            text = mission.title,
                            fontFamily = BrandMediumFont,
                            fontSize = 14.sp,
                            color = if (mission.isClaimed) Color.White.copy(alpha = 0.4f) else Color.White,
                            textDecoration = if (mission.isClaimed) TextDecoration.LineThrough else TextDecoration.None
                        )
                        Text(
                            text = mission.description,
                            fontSize = 12.sp,
                            fontFamily = BrandNormalFont,
                            color = Color.White.copy(alpha = 0.6f)
                        )
                    }
                }

                Text(
                    "+${mission.xp} XP",
                    fontFamily = BrandMediumFont,
                    fontSize = 13.sp,
                    color = if (mission.isClaimed) Color.White.copy(alpha = 0.3f) else Color(0xFFFBBF24)
                )
            }

            if (!mission.isClaimed) {
                Spacer(modifier = Modifier.height(12.dp))

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    val progressRatio = (mission.progress.toFloat() / mission.countRequired.toFloat()).coerceIn(0f, 1f)
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(6.dp)
                            .clip(RoundedCornerShape(3.dp))
                            .background(Color.White.copy(alpha = 0.05f))
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth(fraction = progressRatio)
                                .fillMaxHeight()
                                .clip(RoundedCornerShape(3.dp))
                                .background(if (isReadyToClaim) Emerald500 else Color.White.copy(alpha = 0.3f))
                        )
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        "${mission.progress} / ${mission.countRequired}",
                        fontSize = 11.sp,
                        fontFamily = BrandMediumFont,
                        color = Color.White.copy(alpha = 0.6f)
                    )
                }

                if (isReadyToClaim) {
                    Spacer(modifier = Modifier.height(12.dp))
                    Button(
                        onClick = onClaimXP,
                        colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Reclamar Recompensa", fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    }
                }
            }
        }
    }
}

@Composable
fun AchievementRow(
    achievement: Achievement,
    onShareClick: (() -> Unit)? = null
) {
    val styleColors = when (achievement.rarity) {
        "common" -> Pair(Color(0xFF64748B), Color(0xFFF1F5F9))
        "rare" -> Pair(Color(0xFF2563EB), Color(0xFFEFF6FF))
        "epic" -> Pair(Color(0xFF7C3AED), Color(0xFFF5F3FF))
        else -> Pair(Color(0xFFD97706), Color(0xFFFEF3C7))
    }

    val iconVector = when (achievement.id) {
        "first_blood" -> Icons.Default.Receipt
        "saver_novice" -> Icons.Default.Savings
        "habit_builder" -> Icons.Default.OfflineBolt
        "category_explorer" -> Icons.Default.Explore
        "week_active" -> Icons.Default.CalendarMonth
        "master_saver" -> Icons.Default.Star
        "big_spender" -> Icons.Default.RocketLaunch
        "streak_master" -> Icons.Default.LocalFireDepartment
        "wealth_tycoon" -> Icons.Default.MilitaryTech
        else -> Icons.Default.AccessTime
    }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .scale(if (achievement.isUnlocked) 1f else 0.98f)
            .clip(RoundedCornerShape(18.dp))
            .background(if (achievement.isUnlocked) Color(0xFF0F172A).copy(alpha = 0.82f) else Color(0xFF0F172A).copy(alpha = 0.5f))
            .border(
                1.2.dp, 
                if (achievement.isUnlocked) styleColors.first.copy(alpha = 0.5f) else Color.White.copy(alpha = 0.15f), 
                RoundedCornerShape(18.dp)
            )
    ) {
        Row(
            modifier = Modifier
                .padding(16.dp)
                .fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            // Icon Badge
            Box(
                modifier = Modifier
                    .size(56.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(
                        if (achievement.isUnlocked) {
                            when (achievement.rarity) {
                                "common" -> Brush.linearGradient(listOf(Color(0xFFF1F5F9), Color(0xFFCBD5E1)))
                                "rare" -> Brush.linearGradient(listOf(Color(0xFFEFF6FF), Color(0xFF93C5FD)))
                                "epic" -> Brush.linearGradient(listOf(Color(0xFFF5F3FF), Color(0xFFC084FC)))
                                else -> Brush.linearGradient(listOf(Color(0xFFFEF3C7), Color(0xFFFDE047))) // legendary
                            }
                        } else {
                            Brush.verticalGradient(listOf(MaterialTheme.colorScheme.onSurface.copy(alpha = 0.03f), MaterialTheme.colorScheme.onSurface.copy(alpha = 0.08f)))
                        }
                    )
                    .border(
                        width = 1.5.dp,
                        brush = if (achievement.isUnlocked) {
                            when (achievement.rarity) {
                                "common" -> Brush.linearGradient(listOf(Color(0xFF94A3B8), Color(0xFF64748B)))
                                "rare" -> Brush.linearGradient(listOf(Color(0xFF3B82F6), Color(0xFF1D4ED8)))
                                "epic" -> Brush.linearGradient(listOf(Color(0xFF8B5CF6), Color(0xFF6D28D9)))
                                else -> Brush.linearGradient(listOf(Color(0xFFF59E0B), Color(0xFFB45309))) // legendary
                            }
                        } else {
                            Brush.verticalGradient(listOf(MaterialTheme.colorScheme.onSurface.copy(alpha = 0.1f), MaterialTheme.colorScheme.onSurface.copy(alpha = 0.1f)))
                        },
                        shape = RoundedCornerShape(14.dp)
                    ),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = iconVector,
                    contentDescription = achievement.title,
                    tint = if (achievement.isUnlocked) {
                        when (achievement.rarity) {
                            "common" -> Color(0xFF334155)
                            "rare" -> Color(0xFF1E3A8A)
                            "epic" -> Color(0xFF4C1D95)
                            else -> Color(0xFF78350F)
                        }
                    } else {
                        MaterialTheme.colorScheme.onSurface.copy(alpha = 0.25f)
                    },
                    modifier = Modifier.size(28.dp)
                )

                if (!achievement.isUnlocked) {
                    // Small lock badge in corner
                    Box(
                        modifier = Modifier
                            .size(16.dp)
                            .clip(CircleShape)
                            .background(MaterialTheme.colorScheme.surface)
                            .align(Alignment.BottomEnd)
                            .border(1.dp, MaterialTheme.colorScheme.onSurface.copy(alpha = 0.2f), CircleShape),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Lock,
                            contentDescription = "Locked",
                            tint = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.5f),
                            modifier = Modifier.size(10.dp)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.width(16.dp))

            // Description
            Column(modifier = Modifier.weight(1f)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = achievement.rarity.uppercase(Locale.getDefault()),
                        fontSize = 10.sp,
                        fontFamily = BrandMediumFont,
                        color = styleColors.first
                    )
                    
                    if (achievement.isUnlocked && onShareClick != null) {
                        IconButton(
                            onClick = onShareClick,
                            modifier = Modifier.size(24.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Share,
                                contentDescription = "Compartir",
                                tint = Emerald500
                            )
                        }
                    }
                }
                
                if (achievement.isUnlocked) {
                    Text(
                        text = achievement.title,
                        fontFamily = BrandMediumFont,
                        fontSize = 15.sp,
                        color = Color.White
                    )
                } else {
                    Text(
                        text = "Misterio",
                        fontFamily = BrandMediumFont,
                        fontSize = 15.sp,
                        color = Color.White.copy(alpha = 0.4f)
                    )
                }
                
                Text(
                    text = if (achievement.isUnlocked) achievement.description else "Sigue usando la app para descubrirlo",
                    fontSize = 12.sp,
                    fontFamily = BrandNormalFont,
                    color = Color.White.copy(alpha = 0.6f)
                )

                if (achievement.isUnlocked) {
                    Text(
                        text = "+${achievement.xp} XP",
                        fontFamily = BrandMediumFont,
                        fontSize = 12.sp,
                        color = Color(0xFFFBBF24)
                    )
                }

                Spacer(modifier = Modifier.height(8.dp))

                // Small progress bar
                val ratio = (achievement.progress / achievement.target).toFloat().coerceIn(0f, 1f)
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(4.dp)
                        .clip(RoundedCornerShape(2.dp))
                        .background(Color.White.copy(alpha = 0.05f))
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth(fraction = ratio)
                            .fillMaxHeight()
                            .clip(RoundedCornerShape(2.dp))
                            .background(styleColors.first)
                    )
                }
            }
        }
    }
}

@Composable
fun VaultTab(
    availableAP: Long,
    unlockedItems: List<String>,
    onEquip: (String) -> Unit,
    onPurchase: (String, Long) -> Unit
) {
    val itemsList = listOf(
        VaultShopItem("theme_cyberpunk", "Modo Cyberpunk", "Luces de neón y contrastes altos.", 500L, Icons.Default.OfflineBolt, Color(0xFF22D3EE), Color(0xFF083344)),
        VaultShopItem("theme_gold", "Modo Magnate", "Tema dorado brillante premium.", 1000L, Icons.Default.WorkspacePremium, Color(0xFFFBBF24), Color(0xFF451A03)),
        VaultShopItem("icon_neon", "Icono Neon", "Brilla en tu pantalla de inicio.", 300L, Icons.Default.AutoAwesome, Color(0xFFC084FC), Color(0xFF3B0764)),
        VaultShopItem("icon_black", "Icono Stealth", "Elegancia absoluta en negro.", 300L, Icons.Default.Smartphone, Color(0xFF94A3B8), Color(0xFF0F172A))
    )

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(bottom = 8.dp)
            ) {
                Icon(Icons.Default.ShoppingBag, contentDescription = null, tint = Emerald500)
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    "La Bóveda", 
                    fontFamily = BrandMediumFont, 
                    fontSize = 16.sp,
                    color = Color.White
                )
            }
        }

        items(itemsList) { item ->
            val isUnlocked = unlockedItems.contains(item.id)
            val canAfford = availableAP >= item.price

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(Slate900.copy(alpha = 0.4f))
                    .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(16.dp))
            ) {
                Row(
                    modifier = Modifier.padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(52.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(Brush.radialGradient(listOf(item.iconBg, item.iconBg.copy(alpha = 0.7f))))
                            .border(1.5.dp, item.iconColor.copy(alpha = 0.4f), RoundedCornerShape(14.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = item.icon,
                            contentDescription = item.name,
                            tint = item.iconColor,
                            modifier = Modifier.size(26.dp)
                        )
                    }

                    Spacer(modifier = Modifier.width(16.dp))

                    Column(modifier = Modifier.weight(1f)) {
                        Text(item.name, fontFamily = BrandMediumFont, fontSize = 15.sp, color = Color.White)
                        Text(item.desc, fontSize = 12.sp, fontFamily = BrandNormalFont, color = Color.White.copy(alpha = 0.6f))
                        
                        Spacer(modifier = Modifier.height(4.dp))

                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Diamond, contentDescription = null, tint = Color(0xFFFBBF24), modifier = Modifier.size(12.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("${item.price.toInt()} AP", fontSize = 12.sp, color = Color(0xFFFBBF24), fontFamily = BrandMediumFont)
                        }
                    }

                    if (isUnlocked) {
                        Button(
                            onClick = { onEquip(item.name) },
                            colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Text("Equipar", fontFamily = BrandMediumFont, fontSize = 12.sp)
                        }
                    } else {
                        Button(
                            onClick = { onPurchase(item.id, item.price) },
                            enabled = canAfford,
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF7C3AED)),
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Text("Comprar", fontFamily = BrandMediumFont, fontSize = 12.sp)
                        }
                    }
                }
            }
        }
    }
}

data class VaultShopItem(
    val id: String,
    val name: String,
    val desc: String,
    val price: Long,
    val icon: ImageVector,
    val iconColor: Color,
    val iconBg: Color
)

@Composable
fun GamificationIntroDialog(onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("🏆 Misiones de ControlaT", fontWeight = FontWeight.Bold) },
        text = {
            Text(
                "Completa las misiones diarias para familiarizarte con ControlaT, ganar puntos de experiencia (XP) y obtener Puntos de Bóveda (AP) para desbloquear nuevos temas de personalización. ¡Comienza a mejorar tu salud financiera hoy! 📈",
                fontSize = 14.sp
            )
        },
        confirmButton = {
            Button(
                onClick = onDismiss,
                colors = ButtonDefaults.buttonColors(containerColor = Emerald500),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text("¡Comenzar!", fontWeight = FontWeight.Bold)
            }
        }
    )
}

// Utility function since border modifier in Compose is simple but border stroke requires package import helper
private fun borderStroke(width: androidx.compose.ui.unit.Dp, color: Color) = 
    androidx.compose.foundation.BorderStroke(width, color)
