package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.model.DebtPayment

@Entity(tableName = "debt_payments")
data class DebtPaymentEntity(
    @PrimaryKey
    val id: String,
    val debtId: String,
    val amount: Double,
    val paymentDate: String,
    val notes: String?,
    val accountId: String?,
    val linkedTransactionId: String?,
    val createdAt: String,
    val createdBy: String?,
    val isSynced: Boolean = true
) {
    fun toDomainModel() = DebtPayment(
        id = id,
        debtId = debtId,
        amount = amount,
        paymentDate = paymentDate,
        notes = notes,
        accountId = accountId,
        linkedTransactionId = linkedTransactionId,
        createdAt = createdAt,
        createdBy = createdBy,
        isSynced = isSynced
    )
}

fun DebtPayment.toEntity() = DebtPaymentEntity(
    id = id,
    debtId = debtId,
    amount = amount,
    paymentDate = paymentDate,
    notes = notes,
    accountId = accountId,
    linkedTransactionId = linkedTransactionId,
    createdAt = createdAt,
    createdBy = createdBy,
    isSynced = isSynced
)
