package lat.contro.app.ui.shopping

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.CategoryRepository
import lat.contro.app.data.repository.JointAccountRepository
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.data.repository.ShoppingRepository
import lat.contro.app.data.repository.TransactionRepository
import lat.contro.app.domain.model.*
import lat.contro.app.ui.dashboard.PartnerState
import java.time.Instant
import java.time.LocalDate
import java.util.Locale
import java.util.UUID
import javax.inject.Inject

@HiltViewModel
class ShoppingViewModel @Inject constructor(
    private val shoppingRepository: ShoppingRepository,
    private val accountRepository: AccountRepository,
    private val categoryRepository: CategoryRepository,
    private val transactionRepository: TransactionRepository,
    private val profileRepository: ProfileRepository,
    private val jointAccountRepository: JointAccountRepository
) : ViewModel() {

    private val _isLoading = MutableStateFlow(false)
    val isLoading = _isLoading.asStateFlow()

    private val _partnerState = MutableStateFlow(PartnerState())
    val partnerState: StateFlow<PartnerState> = _partnerState.asStateFlow()

    private val _identityFilter = MutableStateFlow("all")
    val identityFilter: StateFlow<String> = _identityFilter.asStateFlow()

    // 1. All shopping lists
    private val _rawLists: StateFlow<List<ShoppingList>> = shoppingRepository.getAllListsFlow()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Filtered lists combining partnerState and identityFilter
    val lists: StateFlow<List<ShoppingList>> = combine(
        _rawLists,
        _partnerState,
        _identityFilter
    ) { rawLists, partnerState, identity ->
        val currentUserId = partnerState.userId
        val partnerId = partnerState.partnerId

        rawLists.filter { list ->
            if (partnerId == null) {
                true
            } else {
                when (identity) {
                    "mine" -> (list.userId == currentUserId || list.userId.isBlank()) && !list.world.equals("joint", ignoreCase = true)
                    "partner" -> list.userId == partnerId && !list.world.equals("joint", ignoreCase = true)
                    "joint" -> list.world.equals("joint", ignoreCase = true)
                    else -> true // "all"
                }
            }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // 2. Selected shopping list ID for shopping mode
    private val _selectedListId = MutableStateFlow<String?>(null)
    val selectedListId = _selectedListId.asStateFlow()

    // 3. Selected shopping list object
    val selectedList: StateFlow<ShoppingList?> = combine(_rawLists, selectedListId) { list, id ->
        list.find { it.id == id }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    // 4. Reactive list of items of the selected list
    @OptIn(ExperimentalCoroutinesApi::class)
    val items: StateFlow<List<ShoppingItem>> = selectedListId.flatMapLatest { id ->
        if (id == null) flowOf(emptyList())
        else shoppingRepository.getItemsFlow(id)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // 5. Active accounts for finalizing purchase or adding individual item transaction
    @OptIn(ExperimentalCoroutinesApi::class)
    val accounts: StateFlow<List<Account>> = accountRepository.getActiveAccounts()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val userCurrencies: StateFlow<List<String>> = accountRepository.getActiveAccounts()
        .map { list ->
            list.mapNotNull { it.currency }
                .filter { it.isNotBlank() }
                .map { it.uppercase() }
                .distinct()
                .sorted()
                .ifEmpty { listOf("PEN", "USD") }
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), listOf("PEN", "USD"))

    // 6. Categories for adding new items
    val categories: StateFlow<List<Category>> = categoryRepository.getAllCategories()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    init {
        fetchInitialData()
    }

    fun setIdentityFilter(newFilter: String) {
        _identityFilter.value = newFilter
    }

    fun fetchInitialData() {
        viewModelScope.launch {
            val currentUserId = try {
                SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: ""
            } catch (e: Exception) { "" }

            _isLoading.value = true
            try {
                if (currentUserId.isNotBlank()) {
                    val userProfile = profileRepository.getProfile(currentUserId)
                    val myName = userProfile?.fullName?.split(" ")?.firstOrNull() ?: "Tú"
                    val partnerInfo = jointAccountRepository.getPartnerInfo(currentUserId)

                    _partnerState.value = PartnerState(
                        userId = currentUserId,
                        userName = myName,
                        partnerId = partnerInfo?.id,
                        partnerName = partnerInfo?.name
                    )
                    shoppingRepository.fetchAndCacheRemoteShopping(partnerInfo?.id)
                } else {
                    shoppingRepository.fetchAndCacheRemoteShopping(null)
                }
                accountRepository.fetchAndCacheRemoteAccounts()
                categoryRepository.fetchAndCacheRemoteCategories(_partnerState.value.partnerId)
            } catch (e: Exception) {
                e.printStackTrace()
            } finally {
                _isLoading.value = false
            }
        }
    }

    fun selectList(listId: String?) {
        _selectedListId.value = listId
    }

    fun createList(name: String, currency: String = "PEN", scheduledDate: String? = null, world: String = "personal") {
        viewModelScope.launch {
            try {
                val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return@launch
                val id = UUID.randomUUID().toString()
                val nowString = Instant.now().toString()
                val listWorld = if (_partnerState.value.partnerId == null) "personal" else world
                val newList = ShoppingList(
                    id = id,
                    userId = userId,
                    name = name,
                    status = ShoppingListStatus.ACTIVE,
                    totalEstimated = 0.0,
                    totalReal = 0.0,
                    currency = currency,
                    scheduledDate = scheduledDate,
                    world = listWorld,
                    createdAt = nowString
                )
                shoppingRepository.createList(newList)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun updateList(list: ShoppingList, name: String, currency: String, scheduledDate: String?, world: String) {
        viewModelScope.launch {
            try {
                val listWorld = if (_partnerState.value.partnerId == null) "personal" else world
                val updated = list.copy(
                    name = name,
                    currency = currency,
                    scheduledDate = scheduledDate,
                    world = listWorld
                )
                shoppingRepository.updateList(updated)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun deleteList(list: ShoppingList) {
        viewModelScope.launch {
            try {
                shoppingRepository.deleteList(list)
                if (_selectedListId.value == list.id) {
                    _selectedListId.value = null
                }
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun addItem(name: String, categoryId: String?, quantity: Double, estimatedPrice: Double, unit: String = "un") {
        val listId = _selectedListId.value ?: return
        viewModelScope.launch {
            try {
                val id = UUID.randomUUID().toString()
                val nowString = Instant.now().toString()
                val newItem = ShoppingItem(
                    id = id,
                    listId = listId,
                    name = name,
                    categoryId = categoryId,
                    quantity = quantity,
                    estimatedPrice = estimatedPrice,
                    realPrice = 0.0,
                    unit = unit,
                    isChecked = false,
                    createdAt = nowString
                )
                shoppingRepository.addItem(newItem)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun updateItem(item: ShoppingItem) {
        viewModelScope.launch {
            try {
                shoppingRepository.updateItem(item)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun deleteItem(item: ShoppingItem) {
        viewModelScope.launch {
            try {
                shoppingRepository.deleteItem(item)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun toggleItemChecked(item: ShoppingItem, isChecked: Boolean) {
        val updated = item.copy(
            isChecked = isChecked,
            realPrice = if (isChecked && item.realPrice == 0.0) item.estimatedPrice else item.realPrice
        )
        updateItem(updated)
    }

    fun updateItemRealPrice(item: ShoppingItem, realPrice: Double) {
        val updated = item.copy(
            realPrice = realPrice,
            isChecked = if (realPrice > 0.0) true else item.isChecked
        )
        updateItem(updated)
    }

    fun updateItemQuantity(item: ShoppingItem, quantity: Double) {
        if (quantity <= 0) return
        val updated = item.copy(quantity = quantity)
        updateItem(updated)
    }

    fun finalizeShopping(list: ShoppingList, accountId: String?) {
        viewModelScope.launch {
            _isLoading.value = true
            try {
                shoppingRepository.finalizeShopping(list, accountId)
                _selectedListId.value = null
            } catch (e: Exception) {
                e.printStackTrace()
            } finally {
                _isLoading.value = false
            }
        }
    }

    fun duplicateList(sourceList: ShoppingList, onComplete: (ShoppingList) -> Unit = {}) {
        viewModelScope.launch {
            _isLoading.value = true
            try {
                val duplicated = shoppingRepository.duplicateList(sourceList)
                _selectedListId.value = duplicated.id
                onComplete(duplicated)
            } catch (e: Exception) {
                e.printStackTrace()
            } finally {
                _isLoading.value = false
            }
        }
    }

    // Convert individual checked item into an independent expense transaction
    fun convertItemToTransaction(item: ShoppingItem, accountId: String) {
        viewModelScope.launch {
            try {
                val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return@launch
                val price = if (item.realPrice > 0.0) item.realPrice else item.estimatedPrice
                val totalAmount = price * item.quantity

                val account = accountRepository.getAccountById(accountId)
                val check = lat.contro.app.util.BalanceValidator.validateSufficientBalance(
                    account = account,
                    amount = totalAmount,
                    transactionCurrency = account?.currency ?: "PEN"
                )
                if (!check.isValid) {
                    return@launch
                }
                
                val newTx = Transaction(
                    id = UUID.randomUUID().toString(),
                    createdAt = Instant.now().toString(),
                    description = "Compra ind.: ${item.name}",
                    amount = totalAmount,
                    date = LocalDate.now().toString(),
                    type = TransactionType.EXPENSE,
                    categoryId = item.categoryId,
                    userId = userId,
                    accountId = accountId,
                    currency = "PEN",
                    exchangeRate = 1.0,
                    world = WorldType.PERSONAL
                )
                
                // Add transaction
                transactionRepository.addTransaction(newTx)
                // Deduct from balance
                accountRepository.updateAccountBalance(accountId, -totalAmount)
                
                // Mark item as checked and real price set
                val updatedItem = item.copy(isChecked = true, realPrice = price)
                shoppingRepository.updateItem(updatedItem)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    // Auto-categorization based on product name keywords
    fun guessCategoryForName(name: String): Category? {
        val nameLower = name.lowercase(Locale.getDefault())
        val availableCategories = categories.value
        
        val mapping = mapOf(
            "alimentos" to listOf(
                "leche", "queso", "yogurt", "pan", "huevo", "arroz", "fideo", "aceite", "carne", 
                "pollo", "verdura", "fruta", "comida", "harina", "azucar", "sal", "agua", "gaseosa", 
                "snack", "galleta", "milk", "cheese", "bread", "egg", "rice", "meat", "fruit", 
                "food", "cereal", "mermelada", "atun", "fideos", "manzana", "platano", "papa"
            ),
            "servicios" to listOf("agua", "luz", "internet", "gas", "telefono", "cable", "netflix", "spotify"),
            "transporte" to listOf("pasaje", "gasolina", "taxi", "bus", "metro", "fuel", "gas", "peaje", "uber", "cabify"),
            "salud" to listOf("medicina", "pastilla", "jarabe", "droga", "venda", "medicine", "pill", "doctor", "clinica", "farmacia"),
            "entretenimiento" to listOf("cine", "pelicula", "juego", "cine", "concierto", "movie", "game", "entrada", "diversion", "fiesta"),
            "hogar" to listOf(
                "jabón", "shampoo", "crema", "cepillo", "pasta", "detergente", "limpiador", 
                "cloro", "esponja", "papel", "servilleta", "soap", "clean", "paper", "suavizante", "lavavajilla"
            )
        )
        
        for ((catSlug, keywords) in mapping) {
            if (keywords.any { nameLower.contains(it) }) {
                val matchingCategory = availableCategories.find { 
                    it.slug?.lowercase(Locale.getDefault()) == catSlug || 
                    it.name.lowercase(Locale.getDefault()).contains(catSlug) 
                }
                if (matchingCategory != null) return matchingCategory
            }
        }
        return null
    }
}
