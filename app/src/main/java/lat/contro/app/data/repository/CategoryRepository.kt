package lat.contro.app.data.repository

import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.postgrest.query.filter.FilterOperator
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import lat.contro.app.data.local.dao.CategoryDao
import lat.contro.app.data.local.entity.toEntity
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.TransactionType

data class StandardCategoryDefinition(
    val name: String,
    val type: TransactionType,
    val icon: String,
    val color: String,
    val slug: String
)

val STANDARD_CANONICAL_CATEGORIES = listOf(
    // Gastos oficiales canónicos
    StandardCategoryDefinition(name = "Alimentación", type = TransactionType.EXPENSE, icon = "🍽️", color = "#10B981", slug = "food"),
    StandardCategoryDefinition(name = "Transporte", type = TransactionType.EXPENSE, icon = "🚗", color = "#3B82F6", slug = "transport"),
    StandardCategoryDefinition(name = "Compras", type = TransactionType.EXPENSE, icon = "🛒", color = "#8B5CF6", slug = "shopping"),
    StandardCategoryDefinition(name = "Servicios", type = TransactionType.EXPENSE, icon = "💡", color = "#F59E0B", slug = "utilities"),
    StandardCategoryDefinition(name = "Salud", type = TransactionType.EXPENSE, icon = "🏥", color = "#EF4444", slug = "health"),
    StandardCategoryDefinition(name = "Entretenimiento", type = TransactionType.EXPENSE, icon = "🎬", color = "#EC4899", slug = "entertainment"),
    StandardCategoryDefinition(name = "Educación", type = TransactionType.EXPENSE, icon = "📚", color = "#06B6D4", slug = "education"),
    StandardCategoryDefinition(name = "Hogar", type = TransactionType.EXPENSE, icon = "🏠", color = "#84CC16", slug = "home"),
    StandardCategoryDefinition(name = "Cuidado Personal", type = TransactionType.EXPENSE, icon = "💆", color = "#F97316", slug = "personal_care"),
    StandardCategoryDefinition(name = "Otros", type = TransactionType.EXPENSE, icon = "📦", color = "#64748B", slug = "other"),
    // Ingresos oficiales canónicos
    StandardCategoryDefinition(name = "Salario", type = TransactionType.INCOME, icon = "💰", color = "#10B981", slug = "salary"),
    StandardCategoryDefinition(name = "Inversiones", type = TransactionType.INCOME, icon = "📈", color = "#3B82F6", slug = "investment"),
    StandardCategoryDefinition(name = "Premios y Regalos", type = TransactionType.INCOME, icon = "🎁", color = "#8B5CF6", slug = "gifts"),
    StandardCategoryDefinition(name = "Ventas", type = TransactionType.INCOME, icon = "🏷️", color = "#F59E0B", slug = "sales"),
    StandardCategoryDefinition(name = "Otros Ingresos", type = TransactionType.INCOME, icon = "💵", color = "#64748B", slug = "other_income")
)

class CategoryRepository(
    private val categoryDao: CategoryDao
) {
    // 1. Obtener todas las categorías locales de Room
    fun getAllCategories(): Flow<List<Category>> {
        return categoryDao.getAllCategories().map { entities ->
            entities.map { it.toDomainModel() }
        }
    }

    suspend fun getAllCategoriesOnce(): List<Category> {
        return categoryDao.getAllCategoriesOnce().map { it.toDomainModel() }
    }

    suspend fun getCategoryById(id: String): Category? {
        return categoryDao.getCategoryById(id)?.toDomainModel()
    }

    // 2. Descargar categorías de Supabase y guardarlas localmente (100% en sintonía con la web y Room)
    suspend fun fetchAndCacheRemoteCategories(partnerId: String? = null) {
        try {
            val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
            val userIds = listOfNotNull(userId, partnerId)

            // A) Categorías del usuario y de su pareja (si está en cuenta compartida)
            val userCategories = runCatching {
                SupabaseClient.client.postgrest["categories"]
                    .select {
                        filter {
                            isIn("user_id", userIds)
                        }
                    }.decodeList<Category>()
            }.getOrDefault(emptyList())

            // B) Categorías globales del sistema (user_id IS NULL)
            val globalCategories = runCatching {
                SupabaseClient.client.postgrest["categories"]
                    .select {
                        filter {
                            filter("user_id", FilterOperator.IS, "null")
                        }
                    }.decodeList<Category>()
            }.getOrDefault(emptyList())

            val combined = (globalCategories + userCategories).distinctBy { it.id }

            if (combined.isNotEmpty()) {
                // Deduplicar por nombre normalizado (sin tildes, minúsculas) y tipo
                val deduplicated = combined.groupBy {
                    "${removeAccents(it.name.trim().lowercase())}|${it.type.name.lowercase()}"
                }.map { (key, list) ->
                    // Si coincide con alguna categoría oficial estándar, estandarizar su icono, color y nombre canónico
                    val standard = STANDARD_CANONICAL_CATEGORIES.find { s ->
                        "${removeAccents(s.name.trim().lowercase())}|${s.type.name.lowercase()}" == key
                    }

                    // Priorizar: 1) Propia del usuario, 2) De la pareja, 3) Global
                    val chosen = list.firstOrNull { it.userId == userId }
                        ?: list.firstOrNull { it.userId != null }
                        ?: list.first()

                    if (standard != null) {
                        chosen.copy(
                            name = standard.name,
                            icon = standard.icon,
                            color = standard.color,
                            slug = standard.slug
                        )
                    } else {
                        chosen
                    }
                }

                val entities = deduplicated.map { it.toEntity() }
                categoryDao.clearAll()
                categoryDao.insertCategories(entities)
            } else {
                ensureDefaultCategories(userId)
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 3. Crear categorías por defecto (Gastos e Ingresos oficiales canónicos)
    suspend fun ensureDefaultCategories(userId: String) {
        val defaults = STANDARD_CANONICAL_CATEGORIES.map { s ->
            Category(
                id = java.util.UUID.randomUUID().toString(),
                createdAt = java.time.Instant.now().toString(),
                name = s.name,
                type = s.type,
                color = s.color,
                icon = s.icon,
                userId = userId,
                slug = s.slug
            )
        }

        // Guardamos en Room local
        categoryDao.insertCategories(defaults.map { it.toEntity() })

        // Intentamos subir a Supabase
        for (cat in defaults) {
            try {
                SupabaseClient.client.postgrest["categories"].insert(cat)
            } catch (e: Exception) {
                // Si la categoría ya existe, lo ignoramos
                e.printStackTrace()
            }
        }
    }

    // 4. Crear categorías extra por ocupación (Smart Onboarding)
    suspend fun createOccupationCategories(userId: String, occupation: String?) {
        if (occupation == null) return
        val normalized = when {
            occupation.contains("estudiante", ignoreCase = true) || 
            occupation.contains("universidad", ignoreCase = true) || 
            occupation.contains("alumno", ignoreCase = true) -> "estudiante"
            
            occupation.contains("empleado", ignoreCase = true) || 
            occupation.contains("trabajador", ignoreCase = true) || 
            occupation.contains("empleo", ignoreCase = true) -> "empleado"
            
            occupation.contains("emprendedor", ignoreCase = true) || 
            occupation.contains("negocio", ignoreCase = true) || 
            occupation.contains("freelance", ignoreCase = true) -> "emprendedor"
            
            else -> ""
        }
        
        val extra = when (normalized) {
            "estudiante" -> listOf(
                Category(id = java.util.UUID.randomUUID().toString(), createdAt = java.time.Instant.now().toString(), name = "Material de estudio", type = lat.contro.app.domain.model.TransactionType.EXPENSE, color = "#06B6D4", icon = "📚", userId = userId, slug = "study_materials"),
                Category(id = java.util.UUID.randomUUID().toString(), createdAt = java.time.Instant.now().toString(), name = "Cuota o colegiatura", type = lat.contro.app.domain.model.TransactionType.EXPENSE, color = "#8B5CF6", icon = "🎓", userId = userId, slug = "tuition"),
                Category(id = java.util.UUID.randomUUID().toString(), createdAt = java.time.Instant.now().toString(), name = "Copias e impresiones", type = lat.contro.app.domain.model.TransactionType.EXPENSE, color = "#64748B", icon = "🖨️", userId = userId, slug = "printing")
            )
            "empleado" -> listOf(
                Category(id = java.util.UUID.randomUUID().toString(), createdAt = java.time.Instant.now().toString(), name = "Almuerzo fuera", type = lat.contro.app.domain.model.TransactionType.EXPENSE, color = "#F59E0B", icon = "🍽️", userId = userId, slug = "lunch_out"),
                Category(id = java.util.UUID.randomUUID().toString(), createdAt = java.time.Instant.now().toString(), name = "Estacionamiento", type = lat.contro.app.domain.model.TransactionType.EXPENSE, color = "#3B82F6", icon = "🅿️", userId = userId, slug = "parking"),
                Category(id = java.util.UUID.randomUUID().toString(), createdAt = java.time.Instant.now().toString(), name = "Café / snacks", type = lat.contro.app.domain.model.TransactionType.EXPENSE, color = "#84CC16", icon = "☕", userId = userId, slug = "coffee_snacks")
            )
            "emprendedor" -> listOf(
                Category(id = java.util.UUID.randomUUID().toString(), createdAt = java.time.Instant.now().toString(), name = "Insumos / oficina", type = lat.contro.app.domain.model.TransactionType.EXPENSE, color = "#8B5CF6", icon = "📦", userId = userId, slug = "supplies"),
                Category(id = java.util.UUID.randomUUID().toString(), createdAt = java.time.Instant.now().toString(), name = "Marketing", type = lat.contro.app.domain.model.TransactionType.EXPENSE, color = "#EC4899", icon = "📢", userId = userId, slug = "marketing")
            )
            else -> emptyList()
        }
        
        if (extra.isNotEmpty()) {
            categoryDao.insertCategories(extra.map { it.toEntity() })
            for (cat in extra) {
                try {
                    SupabaseClient.client.postgrest["categories"].insert(cat)
                } catch (e: Exception) {
                    e.printStackTrace()
                }
            }
        }
    }

    // 5. Crear categoría personalizada
    suspend fun addCustomCategory(name: String, icon: String, userId: String) {
        val allLocal = categoryDao.getAllCategoriesOnce()
        
        // Remove accents and lowercase to compare
        val normalizedName = removeAccents(name.trim().lowercase())
        
        val exists = allLocal.any { 
            removeAccents(it.name.trim().lowercase()) == normalizedName 
        }
        
        if (exists) {
            throw Exception("Ya existe una categoría con ese nombre.")
        }

        val catId = java.util.UUID.randomUUID().toString()
        val colors = listOf("#10B981", "#3B82F6", "#8B5CF6", "#F59E0B", "#EF4444", "#EC4899", "#06B6D4", "#84CC16", "#F97316")
        val randomColor = colors.random()

        val newCategory = Category(
            id = catId,
            createdAt = java.time.Instant.now().toString(),
            name = name.trim(),
            type = lat.contro.app.domain.model.TransactionType.EXPENSE,
            color = randomColor,
            icon = icon.trim(),
            userId = userId,
            slug = "custom_${catId.take(6)}"
        )

        categoryDao.insertCategories(listOf(newCategory.toEntity()))
        
        try {
            SupabaseClient.client.postgrest["categories"].insert(newCategory)
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    private fun removeAccents(text: String): String {
        val regex = "\\p{InCombiningDiacriticalMarks}+".toRegex()
        val temp = java.text.Normalizer.normalize(text, java.text.Normalizer.Form.NFD)
        return regex.replace(temp, "")
    }
}
