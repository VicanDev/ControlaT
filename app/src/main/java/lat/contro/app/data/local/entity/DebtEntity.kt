package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.model.Debt
import lat.contro.app.domain.model.DebtType
import lat.contro.app.domain.model.DebtStatus
import lat.contro.app.domain.model.InterestType
import lat.contro.app.domain.model.WorldType

@Entity(tableName = "debts")
data class DebtEntity(
    @PrimaryKey
    val id: String,
    val userId: String,
    val person: String,
    val totalAmount: Double,
    val paidAmount: Double,
    val type: String, // payable or receivable
    val status: String, // active, paid, pending
    val dueDate: String?,
    val paidAt: String?,
    val description: String?,
    val linkedTransactionId: String?,
    val interestRate: Double,
    val interestType: String, // none, simple, compound
    val currency: String,
    val exchangeRate: Double,
    val purpose: String?,
    val accountId: String?,
    val isBankDebt: Boolean,
    val startDate: String?,
    val installmentCount: Int,
    val installmentFrequency: String?,
    val world: String, // personal or joint
    val createdAt: String,
    val isSynced: Boolean = true
) {
    fun toDomainModel() = Debt(
        id = id,
        userId = userId,
        person = person,
        totalAmount = totalAmount,
        paidAmount = paidAmount,
        type = DebtType.valueOf(type.uppercase()),
        status = DebtStatus.valueOf(status.uppercase()),
        dueDate = dueDate,
        paidAt = paidAt,
        description = description,
        linkedTransactionId = linkedTransactionId,
        interestRate = interestRate,
        interestType = InterestType.valueOf(interestType.uppercase()),
        currency = currency,
        exchangeRate = exchangeRate,
        purpose = purpose,
        accountId = accountId,
        isBankDebt = isBankDebt,
        startDate = startDate,
        installmentCount = installmentCount,
        installmentFrequency = installmentFrequency,
        world = WorldType.valueOf(world.uppercase()),
        createdAt = createdAt,
        isSynced = isSynced
    )
}

fun Debt.toEntity() = DebtEntity(
    id = id,
    userId = userId,
    person = person,
    totalAmount = totalAmount,
    paidAmount = paidAmount,
    type = type.name.lowercase(),
    status = status.name.lowercase(),
    dueDate = dueDate,
    paidAt = paidAt,
    description = description,
    linkedTransactionId = linkedTransactionId,
    interestRate = interestRate ?: 0.0,
    interestType = (interestType ?: InterestType.NONE).name.lowercase(),
    currency = currency ?: "PEN",
    exchangeRate = exchangeRate ?: 1.0,
    purpose = purpose,
    accountId = accountId,
    isBankDebt = isBankDebt ?: false,
    startDate = startDate,
    installmentCount = installmentCount ?: 1,
    installmentFrequency = installmentFrequency,
    world = world.name.lowercase(),
    createdAt = createdAt,
    isSynced = isSynced
)
