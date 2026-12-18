package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.AccountType
import lat.contro.app.domain.model.WorldType

@Entity(tableName = "accounts")
data class AccountEntity(
    @PrimaryKey
    val id: String,
    val userId: String,
    val name: String,
    val type: String, // debit, credit, cash, savings
    val currency: String,
    val balance: Double,
    val initialBalance: Double,
    val creditLimit: Double,
    val cutoffDay: Int?,
    val paymentDay: Int?,
    val color: String?,
    val icon: String?,
    val isActive: Boolean,
    val isDefault: Boolean = false,
    val world: String, // personal or joint
    val isShared: Boolean,
    val createdAt: String,
    val isSynced: Boolean = true
) {
    fun toDomainModel() = Account(
        id = id,
        userId = userId,
        name = name,
        type = try { AccountType.valueOf(type.uppercase()) } catch (e: Exception) { AccountType.DEBIT },
        currency = currency,
        balance = balance,
        initialBalance = initialBalance,
        creditLimit = creditLimit,
        cutoffDay = cutoffDay,
        paymentDay = paymentDay,
        color = color,
        icon = icon,
        isActive = isActive,
        isDefault = isDefault,
        world = try { WorldType.valueOf(world.uppercase()) } catch (e: Exception) { WorldType.PERSONAL },
        isShared = isShared,
        createdAt = createdAt,
        isSynced = isSynced
    )
}

fun Account.toEntity() = AccountEntity(
    id = id,
    userId = userId,
    name = name,
    type = type.name.lowercase(),
    currency = currency ?: "PEN",
    balance = balance ?: 0.0,
    initialBalance = initialBalance ?: 0.0,
    creditLimit = creditLimit ?: 0.0,
    cutoffDay = cutoffDay,
    paymentDay = paymentDay,
    color = color,
    icon = icon,
    isActive = isActive ?: true,
    isDefault = isDefault ?: false,
    world = world.name.lowercase(),
    isShared = isShared ?: false,
    createdAt = createdAt,
    isSynced = isSynced
)
