package lat.contro.app.data.repository

import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import lat.contro.app.data.local.dao.CategoryDao
import lat.contro.app.data.local.dao.ShoppingItemDao
import lat.contro.app.data.local.dao.ShoppingListDao
import lat.contro.app.data.local.entity.toEntity
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.ShoppingItem
import lat.contro.app.domain.model.ShoppingList
import lat.contro.app.domain.model.ShoppingListStatus
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import lat.contro.app.domain.model.WorldType
import java.time.LocalDate
import java.util.UUID

class ShoppingRepository(
    private val shoppingListDao: ShoppingListDao,
    private val shoppingItemDao: ShoppingItemDao,
    private val categoryDao: CategoryDao,
    private val transactionRepository: TransactionRepository,
    private val accountRepository: AccountRepository
) {

    // 1. Obtener listas de compras
    fun getAllListsFlow(): Flow<List<ShoppingList>> {
        return shoppingListDao.getAllListsFlow().map { entities ->
            entities.map { it.toDomainModel() }
        }
    }

    // 2. Obtener productos de una lista mapeados con categorías
    fun getItemsFlow(listId: String): Flow<List<ShoppingItem>> {
        val itemsFlow = shoppingItemDao.getItemsForListFlow(listId)
        val categoriesFlow = categoryDao.getAllCategories()

        return combine(itemsFlow, categoriesFlow) { items, categories ->
            val catMap = categories.associateBy { it.id }
            items.map { entity ->
                val category = catMap[entity.categoryId]?.toDomainModel()
                entity.toDomainModel().copy(category = category)
            }
        }
    }

    // 3. Crear lista de compras (Offline-first)
    suspend fun createList(list: ShoppingList) {
        val localEntity = list.copy(status = ShoppingListStatus.ACTIVE).toEntity(isSynced = false)
        shoppingListDao.insertLists(listOf(localEntity))

        try {
            SupabaseClient.client.postgrest["shopping_lists"].insert(list)
            shoppingListDao.insertLists(listOf(localEntity.copy(isSynced = true)))
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 3.1. Actualizar lista de compras (Offline-first)
    suspend fun updateList(list: ShoppingList) {
        val localEntity = list.toEntity(isSynced = false)
        shoppingListDao.updateList(localEntity)

        try {
            SupabaseClient.client.postgrest["shopping_lists"].update(list) {
                filter {
                    eq("id", list.id)
                }
            }
            shoppingListDao.updateList(localEntity.copy(isSynced = true))
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 4. Agregar ítem a la lista (Offline-first)
    suspend fun addItem(item: ShoppingItem) {
        val localEntity = item.toEntity(isSynced = false)
        shoppingItemDao.insertItems(listOf(localEntity))

        // Al agregar un ítem, recalculamos los totales de la lista
        recalculateListTotals(item.listId)

        try {
            SupabaseClient.client.postgrest["shopping_items"].insert(item)
            shoppingItemDao.insertItems(listOf(localEntity.copy(isSynced = true)))
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 5. Actualizar ítem (Offline-first)
    suspend fun updateItem(item: ShoppingItem) {
        val localEntity = item.toEntity(isSynced = false)
        shoppingItemDao.updateItem(localEntity)

        // Recalculamos los totales de la lista
        recalculateListTotals(item.listId)

        try {
            SupabaseClient.client.postgrest["shopping_items"].update(item) {
                filter {
                    eq("id", item.id)
                }
            }
            shoppingItemDao.updateItem(localEntity.copy(isSynced = true))
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 6. Eliminar ítem (Offline-first)
    suspend fun deleteItem(item: ShoppingItem) {
        shoppingItemDao.deleteItemById(item.id)

        // Recalculamos los totales de la lista
        recalculateListTotals(item.listId)

        try {
            SupabaseClient.client.postgrest["shopping_items"].delete {
                filter {
                    eq("id", item.id)
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 7. Eliminar lista completa
    suspend fun deleteList(list: ShoppingList) {
        shoppingListDao.deleteListById(list.id)
        shoppingItemDao.deleteItemsForList(list.id)

        try {
            SupabaseClient.client.postgrest["shopping_lists"].delete {
                filter {
                    eq("id", list.id)
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 8. Finalizar compra (Registra la compra completa transaccionalmente)
    suspend fun finalizeShopping(list: ShoppingList, accountId: String?) {
        val updatedList = list.copy(status = ShoppingListStatus.COMPLETED)
        val localEntity = updatedList.toEntity(isSynced = false)
        shoppingListDao.updateList(localEntity)

        // Registrar la transacción de cargo a la cuenta bancaria si fue especificada
        if (accountId != null && list.totalReal > 0) {
            val newTx = Transaction(
                id = UUID.randomUUID().toString(),
                createdAt = LocalDate.now().toString() + "T12:00:00.000Z",
                description = "Compra: ${list.name}",
                amount = list.totalReal,
                date = LocalDate.now().toString(),
                type = TransactionType.EXPENSE,
                categoryId = null, // Sin categoría fija
                userId = list.userId,
                accountId = accountId,
                currency = list.currency,
                exchangeRate = 1.0,
                world = if (list.world == "joint") WorldType.JOINT else WorldType.PERSONAL
            )

            // Guardar transacción (offline-first, atomic con balance)
            transactionRepository.addTransaction(newTx)
        }

        try {
            SupabaseClient.client.postgrest["shopping_lists"].update(updatedList) {
                filter {
                    eq("id", list.id)
                }
            }
            shoppingListDao.updateList(localEntity.copy(isSynced = true))
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 9. Descargar listas e ítems del servidor de Supabase
    suspend fun fetchAndCacheRemoteShopping(partnerId: String? = null) {
        try {
            val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
            val userIds = listOfNotNull(userId, partnerId)

            // A. Listas de compras
            val remoteLists = SupabaseClient.client.postgrest["shopping_lists"]
                .select {
                    filter {
                        isIn("user_id", userIds)
                    }
                }.decodeList<ShoppingList>()

            // 🛡️ Si es soltero/individual (partnerId == null), normalizamos cualquier lista a "personal"
            val normalizedLists = if (partnerId == null) {
                remoteLists.map { if (it.world.equals("joint", ignoreCase = true)) it.copy(world = "personal") else it }
            } else {
                remoteLists
            }

            val listEntities = normalizedLists.map { it.toEntity(isSynced = true) }
            shoppingListDao.clearAll()
            if (listEntities.isNotEmpty()) {
                shoppingListDao.insertLists(listEntities)
            }

            // 🛡️ Auto-sanación en background: Si el usuario es soltero y tenía listas marcadas como joint en Supabase
            if (partnerId == null && remoteLists.any { it.world.equals("joint", ignoreCase = true) }) {
                try {
                    SupabaseClient.client.postgrest["shopping_lists"].update(mapOf("world" to "personal")) {
                        filter {
                            eq("user_id", userId)
                            eq("world", "joint")
                        }
                    }
                } catch (syncErr: Exception) {
                    syncErr.printStackTrace()
                }
            }

            // B. Ítems de compras
            val listIds = remoteLists.map { it.id }
            if (listIds.isNotEmpty()) {
                val remoteItems = SupabaseClient.client.postgrest["shopping_items"]
                    .select {
                        filter {
                            isIn("list_id", listIds)
                        }
                    }.decodeList<ShoppingItem>()

                val itemEntities = remoteItems.map { it.toEntity(isSynced = true) }
                shoppingItemDao.clearAll()
                if (itemEntities.isNotEmpty()) {
                    shoppingItemDao.insertItems(itemEntities)
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 10. Duplicar una lista de compras (Crea una nueva lista activa con los mismos ítems sin marcar y precios reales en 0)
    suspend fun duplicateList(sourceList: ShoppingList, newName: String? = null): ShoppingList {
        val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: sourceList.userId
        val newId = UUID.randomUUID().toString()
        val nowString = java.time.Instant.now().toString()
        val name = newName ?: "${sourceList.name} (Copia)"

        val existingItems = shoppingItemDao.getItemsForList(sourceList.id)

        val newList = ShoppingList(
            id = newId,
            userId = currentUserId,
            name = name,
            status = ShoppingListStatus.ACTIVE,
            totalEstimated = sourceList.totalEstimated,
            totalReal = 0.0,
            currency = sourceList.currency,
            scheduledDate = LocalDate.now().toString(),
            world = sourceList.world,
            createdAt = nowString
        )

        val newItems = existingItems.map { item ->
            ShoppingItem(
                id = UUID.randomUUID().toString(),
                listId = newId,
                name = item.name,
                categoryId = item.categoryId,
                quantity = item.quantity,
                estimatedPrice = item.estimatedPrice,
                realPrice = 0.0,
                unit = item.unit,
                isChecked = false,
                createdAt = nowString
            )
        }

        val localListEntity = newList.toEntity(isSynced = false)
        val localItemEntities = newItems.map { it.toEntity(isSynced = false) }

        shoppingListDao.insertLists(listOf(localListEntity))
        if (localItemEntities.isNotEmpty()) {
            shoppingItemDao.insertItems(localItemEntities)
        }

        try {
            SupabaseClient.client.postgrest["shopping_lists"].insert(newList)
            shoppingListDao.insertLists(listOf(localListEntity.copy(isSynced = true)))

            if (newItems.isNotEmpty()) {
                SupabaseClient.client.postgrest["shopping_items"].insert(newItems)
                shoppingItemDao.insertItems(localItemEntities.map { it.copy(isSynced = true) })
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }

        return newList
    }

    // Helper: Recalcula y actualiza los montos estimados/reales consolidados de la lista
    private suspend fun recalculateListTotals(listId: String) {
        val items = shoppingItemDao.getItemsForList(listId)
        val listEntity = shoppingListDao.getListById(listId) ?: return

        val totalEstimated = items.sumOf { it.estimatedPrice * it.quantity }
        val totalReal = items.sumOf { it.realPrice * it.quantity }

        val updatedEntity = listEntity.copy(
            totalEstimated = totalEstimated,
            totalReal = totalReal,
            isSynced = false
        )
        shoppingListDao.updateList(updatedEntity)

        try {
            SupabaseClient.client.postgrest["shopping_lists"].update(
                mapOf(
                    "total_estimated" to totalEstimated,
                    "total_real" to totalReal
                )
            ) {
                filter {
                    eq("id", listId)
                }
            }
            shoppingListDao.updateList(updatedEntity.copy(isSynced = true))
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }
}
