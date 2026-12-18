package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import lat.contro.app.domain.model.WorldType

@Entity(tableName = "transactions")
data class TransactionEntity(
    @PrimaryKey
    val id: String,
    val createdAt: String,
    val updatedAt: String?,
    val description: String,
    val amount: Double,
    val date: String,
    val type: String, // income or expense
    val categoryId: String?,
    val userId: String,
    val currency: String,
    val exchangeRate: Double,
    val createdByUserId: String?,
    val sharedWith: List<String>?,
    val splitType: String?,
    val splitData: String?,
    val eventId: String?,
    val paymentMethod: String?,
    val accountId: String?,
    val documentType: String?,
    val documentNumber: String?,
    val isDeclared: Boolean,
    val documentUrl: String?,
    val ruc: String?,
    val installmentCount: Int,
    val fiscalSocialReason: String?,
    val fiscalEmissionDate: String?,
    val world: String, // personal or joint
    val mirrorOf: String?,
    val isSynced: Boolean = true
) {
    fun toDomainModel() = Transaction(
        id = id,
        createdAt = createdAt,
        updatedAt = updatedAt,
        description = description,
        amount = amount,
        date = date,
        type = TransactionType.valueOf(type.uppercase()),
        categoryId = categoryId,
        userId = userId,
        currency = currency,
        exchangeRate = exchangeRate,
        createdByUserId = createdByUserId,
        sharedWith = sharedWith,
        splitType = splitType,
        splitData = splitData?.let { kotlinx.serialization.json.Json.parseToJsonElement(it) },
        eventId = eventId,
        paymentMethod = paymentMethod,
        accountId = accountId,
        documentType = documentType,
        documentNumber = documentNumber,
        isDeclared = isDeclared,
        documentUrl = documentUrl,
        ruc = ruc,
        installmentCount = installmentCount,
        fiscalSocialReason = fiscalSocialReason,
        fiscalEmissionDate = fiscalEmissionDate,
        world = WorldType.valueOf(world.uppercase()),
        mirrorOf = mirrorOf,
        isSynced = isSynced
    )
}

fun Transaction.toEntity() = TransactionEntity(
    id = id,
    createdAt = createdAt,
    updatedAt = updatedAt,
    description = description,
    amount = amount,
    date = date,
    type = type.name.lowercase(),
    categoryId = categoryId,
    userId = userId,
    currency = currency ?: "PEN",
    exchangeRate = exchangeRate ?: 1.0,
    createdByUserId = createdByUserId,
    sharedWith = sharedWith,
    splitType = splitType,
    splitData = splitData?.toString(),
    eventId = eventId,
    paymentMethod = paymentMethod,
    accountId = accountId,
    documentType = documentType,
    documentNumber = documentNumber,
    isDeclared = isDeclared ?: false,
    documentUrl = documentUrl,
    ruc = ruc,
    installmentCount = installmentCount ?: 1,
    fiscalSocialReason = fiscalSocialReason,
    fiscalEmissionDate = fiscalEmissionDate,
    world = world.name.lowercase(),
    mirrorOf = mirrorOf,
    isSynced = isSynced
)
