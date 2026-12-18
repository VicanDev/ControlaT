package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.model.Subscription

@Entity(tableName = "subscriptions")
data class SubscriptionEntity(
    @PrimaryKey
    val id: String,
    val createdAt: String?,
    val userId: String,
    val categoryId: String?,
    val description: String,
    val amount: Double,
    val billingDay: Int,
    val billingMonth: Int?,
    val active: Boolean,
    val frequency: String,
    val nextPaymentDate: String?,
    val lastPaymentDate: String?,
    val currency: String,
    val world: String,
    val isSynced: Boolean = true
) {
    fun toDomainModel() = Subscription(
        id = id,
        createdAt = createdAt,
        userId = userId,
        categoryId = categoryId,
        description = description,
        amount = amount,
        billingDay = billingDay,
        billingMonth = billingMonth,
        active = active,
        frequency = frequency,
        nextPaymentDate = nextPaymentDate,
        lastPaymentDate = lastPaymentDate,
        currency = currency,
        world = world
    )
}

fun Subscription.toEntity(isSynced: Boolean = true) = SubscriptionEntity(
    id = id,
    createdAt = createdAt,
    userId = userId,
    categoryId = categoryId,
    description = description,
    amount = amount,
    billingDay = billingDay,
    billingMonth = billingMonth,
    active = active,
    frequency = frequency,
    nextPaymentDate = nextPaymentDate,
    lastPaymentDate = lastPaymentDate,
    currency = currency,
    world = world,
    isSynced = isSynced
)
