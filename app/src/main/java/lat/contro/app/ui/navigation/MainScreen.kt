package lat.contro.app.ui.navigation

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.PieChart
import androidx.compose.material.icons.filled.Wallet
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Menu
import androidx.compose.material.icons.outlined.PieChart
import androidx.compose.material.icons.outlined.Wallet
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import lat.contro.app.ui.accounts.AccountsScreen
import lat.contro.app.ui.dashboard.DashboardScreen
import lat.contro.app.ui.theme.*

import lat.contro.app.ui.transaction.TransactionsHistoryScreen
import lat.contro.app.ui.stats.StatsScreen
import lat.contro.app.ui.profile.ProfileScreen
import lat.contro.app.ui.profile.AccountSettingsScreen
import lat.contro.app.ui.profile.JointAccountScreen
import lat.contro.app.ui.profile.ChatAssistantScreen
import lat.contro.app.ui.profile.HelpCenterScreen
import lat.contro.app.ui.profile.AboutScreen
import lat.contro.app.ui.admin.AdminDashboardScreen
import lat.contro.app.ui.debts.DebtsScreen
import lat.contro.app.ui.budgets.BudgetsScreen
import lat.contro.app.ui.subscriptions.SubscriptionsScreen
import lat.contro.app.ui.goals.GoalsScreen
import lat.contro.app.ui.calendar.CalendarScreen
import lat.contro.app.ui.shopping.ShoppingScreen
import lat.contro.app.ui.achievements.AchievementsScreen
import lat.contro.app.ui.events.EventsScreen
import lat.contro.app.ui.reminders.RemindersScreen
import lat.contro.app.ui.tax.TaxCenterScreen
import lat.contro.app.ui.referral.ReferralsScreen

sealed class BottomNavItem(
    val route: String,
    val title: String,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector
) {
    object Dashboard : BottomNavItem("dashboard", "Inicio", Icons.Filled.Home, Icons.Outlined.Home)
    object Accounts : BottomNavItem("accounts", "Cuentas", Icons.Filled.Wallet, Icons.Outlined.Wallet)
    object Stats : BottomNavItem("stats", "Análisis", Icons.Filled.PieChart, Icons.Outlined.PieChart)
    object Profile : BottomNavItem("profile", "Menú", Icons.Filled.Menu, Icons.Outlined.Menu)
}

@Composable
fun MainScreen(
    initialSubRoute: String? = null,
    onNavigateToNewTransaction: (String?, String?, String?) -> Unit,
    onNavigateToNewTransactionWithParams: ((String) -> Unit)? = null,
    onEditTransaction: (String) -> Unit,
    onNavigateToOnboarding: () -> Unit,
    onLogout: () -> Unit
) {
    val navController = rememberNavController()
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = navBackStackEntry?.destination

    androidx.compose.runtime.LaunchedEffect(initialSubRoute) {
        if (!initialSubRoute.isNullOrBlank()) {
            try {
                navController.navigate(initialSubRoute)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    val items = listOf(
        BottomNavItem.Dashboard,
        BottomNavItem.Accounts,
        BottomNavItem.Stats,
        BottomNavItem.Profile
    )

    val isRootScreen = currentDestination?.route in listOf(
        null,
        BottomNavItem.Dashboard.route,
        BottomNavItem.Accounts.route,
        BottomNavItem.Stats.route,
        BottomNavItem.Profile.route
    )

    val bottomNavRoutes = remember {
        setOf(
            BottomNavItem.Dashboard.route,
            BottomNavItem.Accounts.route,
            BottomNavItem.Stats.route,
            BottomNavItem.Profile.route
        )
    }

    val navigateToDestination: (String) -> Unit = { route ->
        if (route in bottomNavRoutes) {
            navController.navigate(route) {
                popUpTo(navController.graph.findStartDestination().id) {
                    saveState = true
                }
                launchSingleTop = true
                restoreState = true
            }
        } else {
            navController.navigate(route)
        }
    }

    Scaffold(
        containerColor = Slate950,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        bottomBar = {
            if (isRootScreen) {
                Surface(
                    color = Slate950,
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, Color.White.copy(alpha = 0.05f), RoundedCornerShape(0.dp))
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .navigationBarsPadding()
                            .height(56.dp)
                            .padding(horizontal = 4.dp),
                        horizontalArrangement = Arrangement.SpaceAround,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        items.forEach { item ->
                            val selected = currentDestination?.hierarchy?.any { it.route == item.route } == true
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(12.dp))
                                    .clickable {
                                        navigateToDestination(item.route)
                                    }
                                    .padding(vertical = 4.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.Center
                            ) {
                                Icon(
                                    imageVector = if (selected) item.selectedIcon else item.unselectedIcon,
                                    contentDescription = item.title,
                                    tint = if (selected) Emerald500 else Color.White.copy(alpha = 0.4f),
                                    modifier = Modifier.size(20.dp)
                                )
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = item.title,
                                    fontSize = 10.sp,
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                    color = if (selected) Emerald500 else Color.White.copy(alpha = 0.4f)
                                )
                            }
                        }
                    }
                }
            }
        },
        floatingActionButton = {
            if (isRootScreen) {
                ExpandableAiFab(
                    onNavigateToNewTransaction = { onNavigateToNewTransaction(null, null, null) },
                    onNavigateToChatAssistant = { navController.navigate("chat_assistant") }
                )
            }
        }
    ) { _ ->
        NavHost(
            navController = navController,
            startDestination = BottomNavItem.Dashboard.route,
            modifier = Modifier.fillMaxSize()
        ) {
            composable(BottomNavItem.Dashboard.route) {
                DashboardScreen(
                    onNavigateToNewTransaction = { onNavigateToNewTransaction(null, null, null) },
                    onNavigateToHistory = { navController.navigate("transaction_history") },
                    onNavigateToReferrals = { navController.navigate("referrals") },
                    onNavigateToRoute = { route -> navigateToDestination(route) },
                    onEditTransaction = onEditTransaction
                )
            }
            composable(BottomNavItem.Accounts.route) {
                AccountsScreen(
                    onNavigateToTransfer = { destId ->
                        onNavigateToNewTransaction(null, null, destId)
                    }
                )
            }
            composable(BottomNavItem.Stats.route) {
                StatsScreen()
            }
            composable(BottomNavItem.Profile.route) {
                ProfileScreen(
                    onLogout = onLogout,
                    onNavigateToAccountSettings = { navController.navigate("account_settings") },
                    onNavigateToDebts = { navController.navigate("debts") },
                    onNavigateToBudgets = { navController.navigate("budgets") },
                    onNavigateToSubscriptions = { navController.navigate("subscriptions") },
                    onNavigateToGoals = { navController.navigate("goals") },
                    onNavigateToCalendar = { navController.navigate("calendar") },
                    onNavigateToShopping = { navController.navigate("shopping_list") },
                    onNavigateToAchievements = { navController.navigate("achievements") },
                    onNavigateToEvents = { navController.navigate("events") },
                    onNavigateToReminders = { navController.navigate("reminders") },
                    onNavigateToTaxCenter = { navController.navigate("tax_center") },
                    onNavigateToReferrals = { navController.navigate("referrals") },
                    onNavigateToJointAccounts = { navController.navigate("joint_accounts") },
                    onNavigateToWhatsAppLink = { navController.navigate("whatsapp_link") },
                    onNavigateToChatAssistant = { navController.navigate("chat_assistant") },
                    onNavigateToHelpCenter = { navController.navigate("help_center") },
                    onNavigateToAdminDashboard = { navController.navigate("admin_dashboard") },
                    onNavigateToAbout = { navController.navigate("about") }
                )
            }

            composable("account_settings") {
                AccountSettingsScreen(
                    onNavigateBack = { navController.popBackStack() },
                    onNavigateToJointAccounts = { navController.navigate("joint_accounts") },
                    onLogout = onLogout
                )
            }
            composable("debts") {
                DebtsScreen(
                    onNavigateBack = { navController.popBackStack() }
                )
            }
            composable("budgets") {
                BudgetsScreen(
                    onNavigateBack = { navController.popBackStack() }
                )
            }
            composable("subscriptions") {
                SubscriptionsScreen(
                    onNavigateBack = { navController.popBackStack() }
                )
            }
            composable("goals") {
                GoalsScreen(
                    onNavigateBack = { navController.popBackStack() }
                )
            }
            composable("calendar") {
                CalendarScreen(
                    onNavigateBack = { navController.popBackStack() },
                    onNavigateToNewTransaction = { date -> onNavigateToNewTransaction(date, null, null) }
                )
            }
            composable("shopping_list") {
                ShoppingScreen(
                    onNavigateBack = { navController.popBackStack() }
                )
            }
            composable("achievements") {
                AchievementsScreen(
                    onNavigateBack = { navController.popBackStack() }
                )
            }
            composable("events") {
                EventsScreen(
                    onNavigateBack = { navController.popBackStack() },
                    onNavigateToNewTransaction = { date, eventId -> onNavigateToNewTransaction(date, eventId, null) }
                )
            }
            composable("transaction_history") {
                TransactionsHistoryScreen(
                    onNavigateBack = { navController.popBackStack() },
                    onEditClick = onEditTransaction
                )
            }
            composable("transactions") {
                TransactionsHistoryScreen(
                    onNavigateBack = { navController.popBackStack() },
                    onEditClick = onEditTransaction
                )
            }
            composable("reminders") {
                RemindersScreen(
                    onNavigateBack = { navController.popBackStack() }
                )
            }
            composable("tax_center") {
                TaxCenterScreen(
                    onNavigateBack = { navController.popBackStack() }
                )
            }
            composable("referrals") {
                ReferralsScreen(
                    onNavigateBack = { navController.popBackStack() }
                )
            }
            composable("joint_accounts") {
                JointAccountScreen(
                    onNavigateBack = { navController.popBackStack() },
                    onInvitationAccepted = {
                        // Volver al inicio y forzar recarga completa del perfil y dashboard
                        navController.navigate("dashboard") {
                            popUpTo(navController.graph.findStartDestination().id) {
                                inclusive = false
                            }
                            launchSingleTop = true
                        }
                    }
                )
            }
            composable("whatsapp_link") {
                val profileViewModel: lat.contro.app.ui.profile.ProfileViewModel = hiltViewModel()
                lat.contro.app.ui.profile.WhatsAppLinkScreen(
                    viewModel = profileViewModel,
                    onNavigateBack = { navController.popBackStack() }
                )
            }
            composable("chat_assistant") {
                ChatAssistantScreen(
                    onNavigateBack = { navController.popBackStack() },
                    onNavigateToPath = { path ->
                        navController.navigate(path) {
                            popUpTo(navController.graph.findStartDestination().id) {
                                saveState = true
                            }
                            launchSingleTop = true
                            restoreState = true
                        }
                    }
                )
            }
            composable("help_center") {
                HelpCenterScreen(
                    onNavigateBack = { navController.popBackStack() },
                    onNavigateToOnboarding = onNavigateToOnboarding
                )
            }
            composable("admin_dashboard") {
                AdminDashboardScreen(
                    onNavigateBack = { navController.popBackStack() }
                )
            }
            composable("about") {
                AboutScreen(
                    onNavigateBack = { navController.popBackStack() }
                )
            }
        }
    }
}
