package lat.contro.app.ui.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.BudgetRepository
import lat.contro.app.data.repository.CategoryRepository
import lat.contro.app.data.repository.DebtRepository
import lat.contro.app.data.repository.SubscriptionRepository
import lat.contro.app.data.repository.TransactionRepository
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.data.repository.JointAccountRepository
import lat.contro.app.domain.usecase.RunAgentsUseCase
import lat.contro.app.domain.model.WorldType
import lat.contro.app.domain.agents.AgentSeverity
import lat.contro.app.domain.model.isPremiumActive
import lat.contro.app.domain.model.AccountType
import lat.contro.app.domain.model.Debt
import lat.contro.app.domain.model.DebtPayment
import lat.contro.app.domain.model.DebtStatus
import lat.contro.app.domain.model.DebtType
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import lat.contro.app.utils.NlpDateParser
import lat.contro.app.utils.NlpUtils
import io.github.jan.supabase.auth.auth
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.util.UUID
import javax.inject.Inject

enum class SenderType {
    USER, BOT
}

enum class ActionType {
    NONE, NAVIGATE, TOGGLE_THEME
}

data class ChatMessage(
    val id: String,
    val text: String,
    val sender: SenderType,
    val timestamp: java.time.LocalDateTime = java.time.LocalDateTime.now(),
    val action: ActionType = ActionType.NONE,
    val actionLabel: String? = null,
    val actionPath: String? = null
)

@HiltViewModel
class ChatAssistantViewModel @Inject constructor(
    private val transactionRepository: TransactionRepository,
    private val debtRepository: DebtRepository,
    private val budgetRepository: BudgetRepository,
    private val subscriptionRepository: SubscriptionRepository,
    private val categoryRepository: CategoryRepository,
    private val accountRepository: AccountRepository,
    private val profileRepository: ProfileRepository,
    private val jointAccountRepository: JointAccountRepository,
    private val runAgentsUseCase: RunAgentsUseCase
) : ViewModel() {

    private val _messages = MutableStateFlow<List<ChatMessage>>(emptyList())
    val messages: StateFlow<List<ChatMessage>> = _messages.asStateFlow()

    private val _isTyping = MutableStateFlow(false)
    val isTyping: StateFlow<Boolean> = _isTyping.asStateFlow()

    // Cache local flow states
    val transactions = transactionRepository.getAllTransactions().stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        initialValue = emptyList()
    )

    val debts = debtRepository.getAllDebts().stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        initialValue = emptyList()
    )

    val budgets = budgetRepository.getBudgetsWithSpent(
        LocalDate.now().withDayOfMonth(1).toString(),
        "personal"
    ).stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        initialValue = emptyList()
    )

    val subscriptions = subscriptionRepository.getAllSubscriptionsFlow().stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        initialValue = emptyList()
    )

    val categories = categoryRepository.getAllCategories().stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        initialValue = emptyList()
    )

    val accounts = accountRepository.getActiveAccounts().stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        initialValue = emptyList()
    )

    init {
        val greeting = "¡Hola! Soy tu asistente financiero personal con IA. 🤖 Pregúntame sobre tus saldos, presupuestos, suscripciones o pídeme registrar gastos y préstamos (ej. \"Gasto 15 taxi hoy\", \"Le presté 50 a Juan\"). ¿En qué te ayudo hoy? ✨"
        _messages.value = listOf(
            ChatMessage(
                id = "1",
                text = greeting,
                sender = SenderType.BOT
            )
        )
        // Refresh local cache silently
        viewModelScope.launch {
            try {
                transactionRepository.fetchAndCacheRemoteTransactions()
                debtRepository.fetchAndCacheRemoteDebts()
                budgetRepository.fetchAndCacheRemoteBudgets()
                subscriptionRepository.fetchAndCacheRemoteSubscriptions()
                categoryRepository.fetchAndCacheRemoteCategories()
                accountRepository.fetchAndCacheRemoteAccounts()
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun sendMessage(text: String) {
        if (text.isBlank()) return
        val userMsg = ChatMessage(
            id = UUID.randomUUID().toString(),
            text = text,
            sender = SenderType.USER
        )
        _messages.value = _messages.value + userMsg
        _isTyping.value = true

        viewModelScope.launch {
            kotlinx.coroutines.delay(600)
            val reply = try {
                processQuery(text)
            } catch (e: Exception) {
                e.printStackTrace()
                ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "Tuve un inconveniente procesando tu solicitud. Intenta de nuevo.",
                    sender = SenderType.BOT
                )
            }
            _messages.value = _messages.value + reply
            _isTyping.value = false
        }
    }

    private suspend fun processQuery(query: String): ChatMessage {
        val q = NlpUtils.normalizeText(query.lowercase(Locale.getDefault()))
        val originalQuery = query

        val user = SupabaseClient.client.auth.currentSessionOrNull()?.user
            ?: return ChatMessage(
                id = UUID.randomUUID().toString(),
                text = "Error: No se pudo identificar tu sesión de usuario. Por favor, vuelve a iniciar sesión.",
                sender = SenderType.BOT
            )

        val profile = runCatching { profileRepository.getProfile(user.id) }.getOrNull()
        val partnerInfo = jointAccountRepository.getPartnerInfo(user.id)
        val isFreeTier = profile?.isPremiumActive() != true && profile?.isAdmin != true && partnerInfo?.isPremium != true
        val defaultAccount = accounts.value.find { it.type != AccountType.CREDIT } ?: accounts.value.firstOrNull()
        val defaultAccountId = defaultAccount?.id
        val currencySymbol = defaultAccount?.currency ?: "PEN"

        // ── 1. NAVEGACIÓN Y ACCESOS RÁPIDOS A MÓDULOS ──
        if (q.startsWith("ir ") || q.startsWith("ver ") || q.startsWith("abrir ") || 
            q.startsWith("mostrar ") || q.startsWith("lleva") || q.startsWith("voy ") ||
            q.contains("ir a") || q.contains("abrir ") || q.contains("ver mis") || q.contains("ver mi")) {
            
            val (route, label) = when {
                q.contains("inicio") || q.contains("dashboard") || q.contains("home") -> Pair("dashboard", "Inicio")
                q.contains("mi cuenta") || q.contains("seguridad") || q.contains("clave") || q.contains("contraseña") || q.contains("huella") || q.contains("biometria") || q.contains("biometría") -> Pair("account_settings", "Mi Cuenta y Seguridad")
                q.contains("cuenta compartida") || q.contains("mancomunada") || q.contains("pareja") || q.contains("socio") -> Pair("joint_accounts", "Cuentas Compartidas")
                q.contains("deuda") || q.contains("prestamo") || q.contains("préstamo") || q.contains("cobro") -> Pair("debts", "Deudas y Préstamos")
                q.contains("presupuesto") || q.contains("tope") || q.contains("limite") -> Pair("budgets", "Presupuestos")
                q.contains("suscripcion") || q.contains("recurrentes") || q.contains("fijo") -> Pair("subscriptions", "Suscripciones")
                q.contains("meta") || q.contains("ahorro") || q.contains("alcancia") || q.contains("alcancía") -> Pair("goals", "Metas de Ahorro")
                q.contains("calendario") || q.contains("agenda") -> Pair("calendar", "Calendario Financiero")
                q.contains("compra") || q.contains("supermercado") || q.contains("lista") -> Pair("shopping_list", "Lista de Compras")
                q.contains("logro") || q.contains("nivel") || q.contains("xp") || q.contains("medalla") -> Pair("achievements", "Logros y Niveles")
                q.contains("evento") || q.contains("viaje") || q.contains("proyecto") -> Pair("events", "Eventos y Proyectos")
                q.contains("recordatorio") || q.contains("alerta") || q.contains("alarma") -> Pair("reminders", "Recordatorios y Alertas")
                q.contains("impuesto") || q.contains("sunat") || q.contains("igv") || q.contains("tributo") -> Pair("tax_center", "Centro de Impuestos")
                q.contains("invita") || q.contains("gana") || q.contains("referido") -> Pair("referrals", "Invita y Gana")
                q.contains("whatsapp") -> Pair("whatsapp_link", "Asistente de WhatsApp")
                q.contains("cuenta") || q.contains("tarjeta") || q.contains("banco") || q.contains("billetera") -> Pair("accounts", "Cuentas y Tarjetas")
                q.contains("menu") || q.contains("menú") || q.contains("ajustes") || q.contains("herramientas") || q.contains("perfil") -> Pair("profile", "Menú Principal")
                q.contains("historial") || q.contains("transaccion") || q.contains("movimiento") -> Pair("transaction_history", "Historial de Transacciones")
                q.contains("ayuda") || q.contains("faq") || q.contains("tutorial") || q.contains("soporte") -> Pair("help_center", "Centro de Ayuda")
                q.contains("acerca de") || q.contains("version") || q.contains("versión") -> Pair("about", "Acerca de la App")
                else -> Pair(null, null)
            }

            if (route != null && label != null) {
                return ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "Te estoy llevando a: **$label**... 🚀",
                    sender = SenderType.BOT,
                    action = ActionType.NAVIGATE,
                    actionLabel = label,
                    actionPath = route
                )
            }
        }

        // ── 2. BASE DE CONOCIMIENTO (KNOWLEDGE BASE: ¿QUÉ ES / CÓMO FUNCIONA?) ──
        if (q.contains("que es") || q.contains("qué es") || q.contains("como funciona") || q.contains("cómo funciona") || q.contains("para que sirve") || q.contains("para qué sirve")) {
            return when {
                q.contains("presupuesto") -> ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "📊 **Presupuestos Mensuales:** Te permite definir límites de gasto por categoría (ej. Comida, Salidas, Transporte). La app te avisará si estás cerca del tope para evitar que gastes de más.",
                    sender = SenderType.BOT,
                    action = ActionType.NAVIGATE,
                    actionLabel = "Ver Presupuestos",
                    actionPath = "budgets"
                )
                q.contains("deuda") || q.contains("prestamo") || q.contains("préstamo") -> ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "💳 **Deudas y Cobros:** Lleva el control de lo que debes a personas o bancos y de lo que te deben a ti. Puedes registrar pagos parciales y agendar la fecha en tu Google Calendar.",
                    sender = SenderType.BOT,
                    action = ActionType.NAVIGATE,
                    actionLabel = "Ver Deudas",
                    actionPath = "debts"
                )
                q.contains("suscripcion") || q.contains("recurrente") -> ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "🔄 **Suscripciones:** Registra tus pagos fijos (Netflix, Spotify, Luz, Agua, Internet). Te calcula tu gasto mensual consolidado y te recuerda cuándo toca renovar.",
                    sender = SenderType.BOT,
                    action = ActionType.NAVIGATE,
                    actionLabel = "Ver Suscripciones",
                    actionPath = "subscriptions"
                )
                q.contains("calendario") -> ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "📅 **Calendario Financiero:** Muestra tus vencimientos de facturas, cuotas de préstamos y suscripciones organizados día por día en el mes para que nunca te sorprendan los cobros.",
                    sender = SenderType.BOT,
                    action = ActionType.NAVIGATE,
                    actionLabel = "Ver Calendario",
                    actionPath = "calendar"
                )
                q.contains("mancomunada") || q.contains("compartida") || q.contains("pareja") -> ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "👫 **Cuentas Compartidas:** Diseñado para parejas o familias. Vincula hasta 2 personas para ver finanzas consolidadas manteniendo cada uno la privacidad de sus cuentas privadas.",
                    sender = SenderType.BOT,
                    action = ActionType.NAVIGATE,
                    actionLabel = "Ver Cuentas Compartidas",
                    actionPath = "joint_accounts"
                )
                q.contains("impuesto") || q.contains("sunat") || q.contains("igv") -> ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "🏛️ **Centro de Impuestos:** Diseñado para Perú. Calcula automáticamente el IGV (18%) de tus ventas y compras con boleta o factura para proyectar tu declaración mensual.",
                    sender = SenderType.BOT,
                    action = ActionType.NAVIGATE,
                    actionLabel = "Ver Impuestos",
                    actionPath = "tax_center"
                )
                q.contains("meta") || q.contains("ahorro") -> ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "🎯 **Metas de Ahorro:** Crea alcancías virtuales para tus objetivos (viajes, fondo de emergencia, compras) y aporta dinero poco a poco viendo tu barra de progreso.",
                    sender = SenderType.BOT,
                    action = ActionType.NAVIGATE,
                    actionLabel = "Ver Metas",
                    actionPath = "goals"
                )
                q.contains("lista") || q.contains("compra") -> ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "🛒 **Lista de Compras:** Arma la lista del supermercado con precios estimados. Conforme vas comprando, marcas los items y descuenta automáticamente el total de tu cuenta bancaria.",
                    sender = SenderType.BOT,
                    action = ActionType.NAVIGATE,
                    actionLabel = "Ver Lista de Compras",
                    actionPath = "shopping_list"
                )
                else -> ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "ControlaT es tu plataforma integral para dominar tus finanzas: puedes registrar gastos, presupuestos, deudas, suscripciones, metas y proyectar tu dinero sin complicaciones. ¿De qué módulo te gustaría saber más?",
                    sender = SenderType.BOT
                )
            }
        }

        // ── 3. IDENTIDAD DEL USUARIO ──
        if (q.contains("quien soy") || q.contains("quién soy") || q.contains("mi nombre") || q.contains("sabes mi nombre")) {
            val name = profile?.fullName?.takeIf { it.isNotBlank() } ?: user.email?.substringBefore("@") ?: "Usuario"
            return ChatMessage(
                id = UUID.randomUUID().toString(),
                text = "¡Claro! Eres **$name** (${user.email}). El dueño de este panel financiero. 👑",
                sender = SenderType.BOT
            )
        }

        if (q.contains("quien eres") || q.contains("quién eres")) {
            return ChatMessage(
                id = UUID.randomUUID().toString(),
                text = "Soy **ControlaT AI**, tu asistente financiero inteligente integrado en la app. 🤖💪 Puedo registrar tus gastos, mover dinero entre cuentas, calcular tus deudas y avisarte cuando estés gastando de más.",
                sender = SenderType.BOT
            )
        }

        // ── 4. COMANDO DE TRANSFERENCIAS ENTRE CUENTAS ──
        val transferRegex = Regex("""(?:transfer[íi]|pas[ée]|saqu[ée])\s+([\d.,]+)\s+(?:de|desde|del)\s+(.+?)(?:\s+(?:a|hacia|al|para)\s+(.+))?""", RegexOption.IGNORE_CASE)
        val transferMatch = transferRegex.find(q)
        if (transferMatch != null && (q.contains("transfer") || q.contains("pas") || q.contains("saqu"))) {
            val amount = transferMatch.groupValues[1].replace(",", ".").toDoubleOrNull() ?: 0.0
            val sourceQuery = transferMatch.groupValues[2].trim()
            val destQuery = transferMatch.groupValues[3].trim()

            if (amount > 0) {
                val sourceAccount = accounts.value.find { it.name.lowercase().contains(sourceQuery) }
                var destAccount: lat.contro.app.domain.model.Account? = null
                if (destQuery.isNotBlank()) {
                    destAccount = accounts.value.find { it.name.lowercase().contains(destQuery) }
                } else if (q.contains("saqu")) {
                    destAccount = accounts.value.find { it.type == lat.contro.app.domain.model.AccountType.CASH } ?: accounts.value.find { it.name.lowercase().contains("efectivo") }
                }

                if (sourceAccount != null && destAccount != null && sourceAccount.id != destAccount.id) {
                    val outId = UUID.randomUUID().toString()
                    val inId = UUID.randomUUID().toString()
                    val nowString = java.time.format.DateTimeFormatter.ISO_INSTANT.format(java.time.Instant.now())
                    val targetDate = LocalDate.now().toString()

                    val outTx = Transaction(
                        id = outId,
                        createdAt = nowString,
                        description = "Transferencia enviada a ${destAccount.name}",
                        amount = amount,
                        date = targetDate,
                        type = TransactionType.EXPENSE,
                        userId = user.id,
                        accountId = sourceAccount.id,
                        world = sourceAccount.world,
                        currency = sourceAccount.currency ?: currencySymbol,
                        mirrorOf = inId
                    )

                    val inTx = Transaction(
                        id = inId,
                        createdAt = nowString,
                        description = "Transferencia recibida de ${sourceAccount.name}",
                        amount = amount,
                        date = targetDate,
                        type = TransactionType.INCOME,
                        userId = user.id,
                        accountId = destAccount.id,
                        world = destAccount.world,
                        currency = destAccount.currency ?: currencySymbol,
                        mirrorOf = outId
                    )

                    transactionRepository.addTransaction(outTx)
                    transactionRepository.addTransaction(inTx)

                    return ChatMessage(
                        id = UUID.randomUUID().toString(),
                        text = "✅ 🔄 ¡Listo! Registré una transferencia de ${sourceAccount.currency ?: currencySymbol} ${"%,.2f".format(amount)} desde ${sourceAccount.name} hacia ${destAccount.name}.",
                        sender = SenderType.BOT
                    )
                } else {
                    return ChatMessage(
                        id = UUID.randomUUID().toString(),
                        text = "No pude identificar las cuentas de origen y destino. Intenta con los nombres exactos de tus cuentas (ej. \"Pasé 50 de BCP a Efectivo\").",
                        sender = SenderType.BOT
                    )
                }
            }
        }

        // ── 5. COMANDOS DE DEUDAS Y PRÉSTAMOS ──
        val loanRegex = Regex("""(?:le\s+)?prest[ée]\s+(\d+(?:[.,]\d+)?)\s+(?:a|de)\s+(.+)""", RegexOption.IGNORE_CASE)
        val loanMatch = loanRegex.find(q)
        if (loanMatch != null) {
            val amount = loanMatch.groupValues[1].replace(",", ".").toDoubleOrNull() ?: 0.0
            val person = loanMatch.groupValues[2].trim()

            if (defaultAccountId == null) {
                return ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "No tienes una cuenta de origen configurada. Crea una cuenta primero en Cuentas y Tarjetas. 💳",
                    sender = SenderType.BOT
                )
            }

            val newDebt = Debt(
                id = UUID.randomUUID().toString(),
                userId = user.id,
                person = person,
                totalAmount = amount,
                type = DebtType.RECEIVABLE,
                status = DebtStatus.PENDING,
                createdAt = java.time.format.DateTimeFormatter.ISO_INSTANT.format(java.time.Instant.now()),
                accountId = defaultAccountId,
                currency = currencySymbol,
                startDate = LocalDate.now().toString()
            )
            debtRepository.addDebt(newDebt, autoCreateTransaction = true)
            return ChatMessage(
                id = UUID.randomUUID().toString(),
                text = "✅ 💰 Registré préstamo de $currencySymbol ${"%,.2f".format(amount)} a $person. Se creó la deuda por cobrar y se debitó de tu cuenta.",
                sender = SenderType.BOT
            )
        }

        val owesRegex = Regex("""(?:(.+?)\s+)?me\s+debe\s+(\d+(?:[.,]\d+)?)(?:\s+(.+))?""", RegexOption.IGNORE_CASE)
        val owesMatch = owesRegex.find(q)
        if (owesMatch != null) {
            val amount = owesMatch.groupValues[2].replace(",", ".").toDoubleOrNull() ?: 0.0
            val person = (owesMatch.groupValues[1].takeIf { it.isNotBlank() }
                ?: owesMatch.groupValues[3].takeIf { it.isNotBlank() }
                ?: "Persona").trim()

            if (defaultAccountId != null) {
                val newDebt = Debt(
                    id = UUID.randomUUID().toString(),
                    userId = user.id,
                    person = person,
                    totalAmount = amount,
                    type = DebtType.RECEIVABLE,
                    status = DebtStatus.PENDING,
                    createdAt = java.time.format.DateTimeFormatter.ISO_INSTANT.format(java.time.Instant.now()),
                    accountId = defaultAccountId,
                    currency = currencySymbol,
                    startDate = LocalDate.now().toString()
                )
                debtRepository.addDebt(newDebt, autoCreateTransaction = true)
                return ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "✅ 💰 Registré que $person te debe $currencySymbol ${"%,.2f".format(amount)}. El balance ha sido actualizado.",
                    sender = SenderType.BOT
                )
            }
        }

        val paidMeRegex = Regex("""(?:(.+?)\s+)?(?:me\s+pag[óo]|cobr[ée])\s+(\d+(?:[.,]\d+)?)(?:\s+(?:de\s+)?(.+))?""", RegexOption.IGNORE_CASE)
        val paidMeMatch = paidMeRegex.find(q)
        if (paidMeMatch != null && !q.contains("sueldo") && !q.contains("ingreso")) {
            val amount = paidMeMatch.groupValues[2].replace(",", ".").toDoubleOrNull() ?: 0.0
            val person = (paidMeMatch.groupValues[1].takeIf { it.isNotBlank() }
                ?: paidMeMatch.groupValues[3].takeIf { it.isNotBlank() }
                ?: "").trim()

            if (person.isNotBlank()) {
                val activeDebt = debts.value.find {
                    it.person.lowercase(Locale.getDefault()).contains(person.lowercase(Locale.getDefault())) &&
                            it.type == DebtType.RECEIVABLE &&
                            it.status == DebtStatus.PENDING
                }

                if (activeDebt != null) {
                    val payment = DebtPayment(
                        id = UUID.randomUUID().toString(),
                        debtId = activeDebt.id,
                        amount = amount,
                        paymentDate = LocalDate.now().toString(),
                        createdAt = java.time.format.DateTimeFormatter.ISO_INSTANT.format(java.time.Instant.now()),
                        accountId = defaultAccountId
                    )
                    debtRepository.recordPayment(payment, defaultAccountId)
                    val remaining = (activeDebt.totalAmount - activeDebt.paidAmount) - amount
                    val replyText = if (remaining <= 0) {
                        "✅ 💰 Registré pago de $currencySymbol ${"%,.2f".format(amount)} de $person. ¡Deuda saldada! Se actualizó tu saldo."
                    } else {
                        "✅ 💰 Registré pago de $currencySymbol ${"%,.2f".format(amount)} de $person. Resta: $currencySymbol ${"%,.2f".format(remaining)}. Se actualizó tu saldo."
                    }
                    return ChatMessage(UUID.randomUUID().toString(), replyText, SenderType.BOT)
                } else {
                    return ChatMessage(
                        id = UUID.randomUUID().toString(),
                        text = "No encontré una deuda activa por cobrar de $person. ¿Quieres registrarlo como un ingreso normal? Dime \"ingreso $amount de $person\"",
                        sender = SenderType.BOT
                    )
                }
            }
        }

        val ownDebtRegex = Regex("""(?:le\s+)?debo\s+(\d+(?:[.,]\d+)?)\s+(?:a|de)\s+(.+)""", RegexOption.IGNORE_CASE)
        val ownDebtMatch = ownDebtRegex.find(q)
        if (ownDebtMatch != null) {
            val amount = ownDebtMatch.groupValues[1].replace(",", ".").toDoubleOrNull() ?: 0.0
            val person = ownDebtMatch.groupValues[2].trim()

            val newDebt = Debt(
                id = UUID.randomUUID().toString(),
                userId = user.id,
                person = person,
                totalAmount = amount,
                type = DebtType.PAYABLE,
                status = DebtStatus.PENDING,
                createdAt = java.time.format.DateTimeFormatter.ISO_INSTANT.format(java.time.Instant.now()),
                accountId = defaultAccountId,
                currency = currencySymbol,
                startDate = LocalDate.now().toString()
            )
            debtRepository.addDebt(newDebt, autoCreateTransaction = false)
            return ChatMessage(
                id = UUID.randomUUID().toString(),
                text = "✅ 📝 Registré que debes $currencySymbol ${"%,.2f".format(amount)} a $person. Cuando realices el pago, dime \"Pagué $amount a $person\" para actualizar tu saldo.",
                sender = SenderType.BOT
            )
        }

        val paidThemRegex = Regex("""pagu[ée]\s+(\d+(?:[.,]\d+)?)\s+(?:a|de)\s+(.+)""", RegexOption.IGNORE_CASE)
        val paidThemMatch = paidThemRegex.find(q)
        if (paidThemMatch != null && !q.contains("en") && !q.contains("por")) {
            val amount = paidThemMatch.groupValues[1].replace(",", ".").toDoubleOrNull() ?: 0.0
            val person = paidThemMatch.groupValues[2].trim()

            val activeDebt = debts.value.find {
                it.person.lowercase(Locale.getDefault()).contains(person.lowercase(Locale.getDefault())) &&
                        it.type == DebtType.PAYABLE &&
                        it.status == DebtStatus.PENDING
            }

            if (activeDebt != null && defaultAccountId != null) {
                val payment = DebtPayment(
                    id = UUID.randomUUID().toString(),
                    debtId = activeDebt.id,
                    amount = amount,
                    paymentDate = LocalDate.now().toString(),
                    createdAt = java.time.format.DateTimeFormatter.ISO_INSTANT.format(java.time.Instant.now()),
                    accountId = defaultAccountId
                )
                debtRepository.recordPayment(payment, defaultAccountId)
                val remaining = (activeDebt.totalAmount - activeDebt.paidAmount) - amount
                val replyText = if (remaining <= 0) {
                    "✅ 💸 Registré pago de $currencySymbol ${"%,.2f".format(amount)} a $person. ¡Deuda saldada! Se actualizó tu balance."
                } else {
                    "✅ 💸 Registré pago de $currencySymbol ${"%,.2f".format(amount)} a $person. Aún debes: $currencySymbol ${"%,.2f".format(remaining)}. Se actualizó tu balance."
                }
                return ChatMessage(UUID.randomUUID().toString(), replyText, SenderType.BOT)
            }
        }

        // ── 6. REGISTRO DE GASTOS / INGRESOS (NLP ESCRIBIR) ──
        val extracted = NlpUtils.extractAmount(originalQuery)
        var amount = extracted.amount
        var rawDescription = extracted.cleanedText

        if (amount == null) {
            val writeRegex1 = Regex("""(?:gasto|pago|pagué|compré|gasté|pagó|ingreso|cobré|cobre|recibí|recibi)\s+([\d.,]+)\s+(.+)""", RegexOption.IGNORE_CASE)
            val writeMatch1 = writeRegex1.find(q)
            if (writeMatch1 != null) {
                amount = writeMatch1.groupValues[1].replace(",", ".").toDoubleOrNull()
                rawDescription = writeMatch1.groupValues[2].trim()
            } else {
                val writeRegex2 = Regex("""^(.+?)\s+([\d.,]+)(?:\s+(.*))?$""", RegexOption.IGNORE_CASE)
                val writeMatch2 = writeRegex2.find(q)
                if (writeMatch2 != null) {
                    val potentialAmt = writeMatch2.groupValues[2].replace(",", ".").toDoubleOrNull()
                    if (potentialAmt != null && potentialAmt > 0 && potentialAmt < 100000) {
                        amount = potentialAmt
                        rawDescription = (writeMatch2.groupValues[1] + " " + writeMatch2.groupValues[3]).trim()
                    }
                }
            }
        }

        if (amount != null && amount > 0 && rawDescription.isNotBlank()) {
            val extractedDate = NlpDateParser.extractDateFromText(rawDescription)
            val targetDate = extractedDate.date
            val cleanDescription = extractedDate.cleanedText.replace(Regex("""\s+"""), " ").trim()
            val finalDescription = cleanDescription.replaceFirstChar { if (it.isLowerCase()) it.titlecase(Locale.getDefault()) else it.toString() }

            if (defaultAccountId == null) {
                return ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "Debes tener al menos una cuenta configurada para registrar transacciones. 💳",
                    sender = SenderType.BOT
                )
            }

            try {
                var categoryId: String? = NlpUtils.matchCategory(originalQuery, categories.value)?.id

                if (categoryId == null) {
                    val cleanNorm = NlpUtils.normalize(cleanDescription)
                    categoryId = categories.value.find { NlpUtils.normalize(it.name).contains(cleanNorm) }?.id
                }

                if (categoryId == null) {
                    val similarTx = transactions.value.find {
                        val descNorm = NlpUtils.normalize(it.description)
                        val cleanNorm = NlpUtils.normalize(cleanDescription)
                        descNorm.contains(cleanNorm) || cleanNorm.contains(descNorm)
                    }
                    if (similarTx != null) {
                        categoryId = similarTx.categoryId
                    }
                }

                if (categoryId == null) {
                    categoryId = categories.value.find { 
                        val n = NlpUtils.normalize(it.name)
                        n == "otros" || n == "general" || n == "varios"
                    }?.id ?: categories.value.firstOrNull()?.id
                }

                val transactionType = NlpUtils.detectTransactionType(originalQuery)
                val nowString = java.time.format.DateTimeFormatter.ISO_INSTANT.format(java.time.Instant.now())
                val newTx = Transaction(
                    id = UUID.randomUUID().toString(),
                    createdAt = nowString,
                    description = finalDescription,
                    amount = amount,
                    date = targetDate.toString(),
                    type = transactionType,
                    categoryId = categoryId,
                    userId = user.id,
                    currency = extracted.currency ?: currencySymbol,
                    accountId = defaultAccountId
                )

                transactionRepository.addTransaction(newTx)
                val balanceCorrection = if (transactionType == TransactionType.INCOME) amount else -amount
                accountRepository.updateAccountBalance(defaultAccountId, balanceCorrection)

                val dateStr = targetDate.format(DateTimeFormatter.ofPattern("EEEE d 'de' MMMM", Locale.forLanguageTag("es-ES")))
                val typeEmoji = if (transactionType == TransactionType.INCOME) "💰" else "💸"
                val typeText = if (transactionType == TransactionType.INCOME) "ingreso" else "gasto"

                return ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "✅ $typeEmoji ¡Listo! Registré $currencySymbol ${"%,.2f".format(amount)} como $typeText en \"$finalDescription\" ($dateStr).",
                    sender = SenderType.BOT
                )
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }

        // ── 7. CONSULTAS DE BALANCE, SALDOS Y GASTOS ──
        if (q.contains("saldo") || q.contains("balance") || q.contains("cuanto tengo") || q.contains("cuánto tengo")) {
            val income = transactions.value.filter { it.type == TransactionType.INCOME }.sumOf { it.amount * (it.exchangeRate ?: 1.0) }
            val expense = transactions.value.filter { it.type == TransactionType.EXPENSE }.sumOf { it.amount * (it.exchangeRate ?: 1.0) }
            val total = income - expense
            return ChatMessage(
                id = UUID.randomUUID().toString(),
                text = "💵 Tu saldo actual neto consolidado es **$currencySymbol ${"%,.2f".format(total)}**.",
                sender = SenderType.BOT
            )
        }

        if (q.contains("gasto") || q.contains("gasté") || q.contains("gaste") || q.contains("egresos") || q.contains("cuanto gaste") || q.contains("cuánto gasté") || q.contains("he gastado") || q.contains("llevo gastando")) {
            val expenses = transactions.value.filter { it.type == TransactionType.EXPENSE }
            if (q.contains("total") || q.contains("mes") || q.contains("todo") || q == "cuanto gaste" || q == "mis gastos") {
                val total = expenses.sumOf { it.amount * (it.exchangeRate ?: 1.0) }
                return ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "💸 El total de tus gastos registrados es **$currencySymbol ${"%,.2f".format(total)}**.",
                    sender = SenderType.BOT
                )
            }

            val detectedCategoryName = NlpUtils.detectCategory(originalQuery)
            val cleanWords = q.replace("gastos", " ")
                .replace("gasté", " ")
                .replace("gaste", " ")
                .replace("gasto", " ")
                .replace("egresos", " ")
                .replace("cuanto", " ")
                .replace("cuánto", " ")
                .replace("he", " ")
                .replace("gastado", " ")
                .replace("en", " ")
                .replace("de", " ")
                .replace("mi", " ")
                .replace("mis", " ")
                .replace("el", " ")
                .replace("la", " ")
                .replace("los", " ")
                .replace("las", " ")
                .replace("¿", " ")
                .replace("?", " ")
                .replace(".", " ")
                .replace(",", " ")
                .trim()
                .split(Regex("""\s+"""))
                .filter { it.isNotBlank() }

            val searchTarget = cleanWords.firstOrNull() ?: detectedCategoryName?.lowercase(Locale.getDefault())

            if (searchTarget != null || detectedCategoryName != null) {
                val targetCat = categories.value.find { cat ->
                    val cName = NlpUtils.normalize(cat.name)
                    (detectedCategoryName != null && cName.contains(NlpUtils.normalize(detectedCategoryName))) ||
                    (searchTarget != null && (cName.contains(searchTarget) || searchTarget.contains(cName)))
                }

                val filtered = expenses.filter { tx ->
                    val descNorm = NlpUtils.normalize(tx.description)
                    (targetCat != null && tx.categoryId == targetCat.id) ||
                    (searchTarget != null && descNorm.contains(searchTarget)) ||
                    (detectedCategoryName != null && descNorm.contains(NlpUtils.normalize(detectedCategoryName)))
                }

                val displayName = targetCat?.name ?: detectedCategoryName ?: searchTarget?.replaceFirstChar { if (it.isLowerCase()) it.titlecase(Locale.getDefault()) else it.toString() } ?: "este concepto"

                if (filtered.isNotEmpty()) {
                    val sum = filtered.sumOf { it.amount * (it.exchangeRate ?: 1.0) }
                    return ChatMessage(
                        id = UUID.randomUUID().toString(),
                        text = "💸 Has gastado un total de **$currencySymbol ${"%,.2f".format(sum)}** en **$displayName** (en ${filtered.size} transacciones). 📊",
                        sender = SenderType.BOT
                    )
                } else {
                    return ChatMessage(
                        id = UUID.randomUUID().toString(),
                        text = "ℹ️ No tienes gastos registrados aún en **$displayName** (total: **$currencySymbol 0.00**). 🍽️",
                        sender = SenderType.BOT
                    )
                }
            }
        }

        // ── 8. PRESUPUESTOS ──
        if (q.contains("presupuesto") || q.contains("límite") || q.contains("tope") || q.contains("presupuestos")) {
            if (budgets.value.isEmpty()) {
                return ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "No tienes presupuestos activos para este mes. Puedes crear uno tocando en Presupuestos. 📊",
                    sender = SenderType.BOT,
                    action = ActionType.NAVIGATE,
                    actionLabel = "Crear Presupuesto",
                    actionPath = "budgets"
                )
            }
            val overBudgets = budgets.value.filter { it.spent > it.amount }
            val reply = if (overBudgets.isNotEmpty()) {
                "⚠️ **Alerta de Presupuestos excedidos:**\n" + overBudgets.joinToString("\n") {
                    "• ${it.category?.name ?: "Categoría"}: $currencySymbol ${"%,.2f".format(it.spent)} gastado de un límite de $currencySymbol ${"%,.2f".format(it.amount)}"
                }
            } else {
                "✅ Todos tus presupuestos están bajo control este mes. ¡Excelente disciplina financiera! 👏"
            }
            return ChatMessage(
                id = UUID.randomUUID().toString(),
                text = reply,
                sender = SenderType.BOT,
                action = ActionType.NAVIGATE,
                actionLabel = "Ver Presupuestos",
                actionPath = "budgets"
            )
        }

        // ── 9. SUSCRIPCIONES ──
        if (q.contains("suscripciones") || q.contains("suscripcion") || q.contains("netflix") || q.contains("spotify") || q.contains("recurrentes")) {
            val active = subscriptions.value.filter { it.active }
            if (active.isEmpty()) {
                return ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "No tienes suscripciones periódicas registradas aún.",
                    sender = SenderType.BOT,
                    action = ActionType.NAVIGATE,
                    actionLabel = "Añadir Suscripción",
                    actionPath = "subscriptions"
                )
            }
            val monthlyTotal = active.fold(0.0) { acc, sub -> acc + sub.amount }
            val listStr = active.joinToString("\n") { sub -> "• ${sub.description}: ${sub.currency} ${"%,.2f".format(sub.amount)}" }
            return ChatMessage(
                id = UUID.randomUUID().toString(),
                text = "Tienes ${active.size} suscripciones activas sumando **$currencySymbol ${"%,.2f".format(monthlyTotal)}** al mes:\n$listStr",
                sender = SenderType.BOT,
                action = ActionType.NAVIGATE,
                actionLabel = "Ver Suscripciones",
                actionPath = "subscriptions"
            )
        }

        // ── 10. RECOMENDACIONES DE AGENTES (DREAM TEAM) ──
        if (q.contains("agente") || q.contains("cerebro") || q.contains("insights") || q.contains("resumen") || q.contains("alerta") || q.contains("recomendacion") || q.contains("consejo") || q.contains("tip")) {
            val currentUserId = user.id
            val worldMode = if (partnerInfo != null) WorldType.JOINT else WorldType.PERSONAL
            val userName = profile?.fullName ?: "Tú"
            val partnerName = partnerInfo?.name ?: ""

            val insights = runCatching {
                runAgentsUseCase.invoke(
                    userId = currentUserId,
                    worldMode = worldMode,
                    currency = currencySymbol,
                    userName = userName,
                    partnerName = partnerName
                )
            }.getOrDefault(emptyList())

            val nonSuccessInsights = insights.filter { it.severity != AgentSeverity.SUCCESS }
            if (nonSuccessInsights.isNotEmpty()) {
                var alertText = "💡 **Recomendaciones de tus Agentes Financieros:**\n\n"
                nonSuccessInsights.take(3).forEach { insight ->
                    val emoji = when (insight.severity) {
                        AgentSeverity.CRITICAL -> "🔴"
                        AgentSeverity.WARNING -> "⚠️"
                        AgentSeverity.INFO -> "ℹ️"
                        AgentSeverity.SUCCESS -> "🟢"
                    }
                    alertText += "$emoji **${insight.title}**\n${insight.description}\n\n"
                }
                return ChatMessage(UUID.randomUUID().toString(), alertText, SenderType.BOT)
            } else {
                val tips = listOf(
                    "💡 **La Regla 50/30/20:** Intenta destinar 50% a tus necesidades básicas, 30% a tus gustos y 20% al ahorro o inversión.",
                    "💡 **Págate a ti primero:** En cuanto recibas tus ingresos, separa la parte de ahorro ANTES de empezar a gastar.",
                    "💡 **Controla los Gastos Hormiga:** Un café diario o compras de snacks acumuladas al año pueden sumar miles. ¡Pequeñas fugas hunden grandes barcos!",
                    "💡 **Fondo de Emergencia:** Tu prioridad inicial debe ser juntar de 3 a 6 meses de gastos fijos para imprevistos.",
                    "💡 **Regla de las 72 Horas:** Si vas a hacer una compra por impulso, espera 3 días. Si sigues queriéndolo, evalúalo con calma."
                )
                return ChatMessage(
                    id = UUID.randomUUID().toString(),
                    text = "${tips.random()}\n\n(Pregúntame de nuevo para otro consejo 😉)",
                    sender = SenderType.BOT
                )
            }
        }

        // ── 11. GASTO MÁS ALTO ──
        if (q.contains("más alto") || q.contains("mas alto") || q.contains("más caro") || q.contains("mas caro")) {
            val expenses = transactions.value.filter { it.type == TransactionType.EXPENSE }
            if (expenses.isNotEmpty()) {
                val max = expenses.maxByOrNull { it.amount }
                if (max != null) {
                    return ChatMessage(
                        id = UUID.randomUUID().toString(),
                        text = "Tu gasto más alto registrado fue de **$currencySymbol ${"%,.2f".format(max.amount)}** en \"${max.description}\" (${max.date}).",
                        sender = SenderType.BOT
                    )
                }
            }
        }

        // ── 12. SALUDO Y CORDIALIDAD ──
        if (q.contains("hola") || q.contains("buenos dias") || q.contains("buenas tardes") || q.contains("buenas noches")) {
            val name = profile?.fullName?.substringBefore(" ") ?: "Víctor"
            return ChatMessage(
                id = UUID.randomUUID().toString(),
                text = "¡Hola $name! 👋 ¿Cómo van esas finanzas hoy? Puedes preguntarme tu saldo, pedirme registrar gastos o consultar presupuestos y deudas.",
                sender = SenderType.BOT
            )
        }

        if (q.contains("gracias")) {
            return ChatMessage(
                id = UUID.randomUUID().toString(),
                text = "¡De nada! Es un gusto ayudarte a tomar el control total de tu dinero. 🛡️💰",
                sender = SenderType.BOT
            )
        }

        // ── 13. AYUDA GENERAL ──
        if (q.contains("ayuda") || q.contains("help") || q.contains("comandos")) {
            val help = """
                🤖 **Asistente IA - Comandos Disponibles:**

                📝 **Registrar Gastos o Ingresos:**
                • "Gasto 15 taxi hoy"
                • "Pagué 50 en luz"
                • "Ingreso 1500 sueldo"

                💸 **Deudas y Cobros:**
                • "Le presté 100 a Juan"
                • "Juan me debe 50"
                • "Juan me pagó 50"
                • "Debo 120 a María"

                🔄 **Transferencias:**
                • "Pasé 50 de BCP a Efectivo"

                📊 **Consultas y Estado:**
                • "¿Cuánto gasté en comida?"
                • "Mi saldo actual"
                • "Estado de mis presupuestos"
                • "Mis suscripciones"
                • "Recomendaciones financieras"

                🚀 **Navegación:**
                • "Ir a deudas" • "Abrir calendario" • "Ir a mi cuenta" • "Abrir menú"
            """.trimIndent()
            return ChatMessage(UUID.randomUUID().toString(), help, SenderType.BOT)
        }

        // ── 14. FALLBACK ──
        return ChatMessage(
            id = UUID.randomUUID().toString(),
            text = "No alcancé a comprender la instrucción con certeza. 🕵️\n\nPuedes escribir \"ayuda\" para ver ejemplos, o decir cosas como \"Gasto 20 almuerzo\" o \"¿Cuál es mi saldo?\".",
            sender = SenderType.BOT
        )
    }
}
