package lat.contro.app.domain.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerialName

@Serializable
data class Goal(
    val id: String,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("user_id") val userId: String,
    val name: String,
    @SerialName("target_amount") val targetAmount: Double,
    @SerialName("current_amount") val currentAmount: Double,
    val deadline: String? = null,
    @SerialName("icon") val emoji: String? = null,
    val currency: String = "PEN",
    val world: String = "personal",
    @SerialName("is_auto_save") val isAutoSave: Boolean = false,
    @SerialName("auto_save_amount") val autoSaveAmount: Double? = null,
    @SerialName("auto_save_frequency") val autoSaveFrequency: String? = "monthly",
    @SerialName("auto_save_day") val autoSaveDay: Int? = 1,
    @SerialName("auto_save_account_id") val autoSaveAccountId: String? = null,
    @SerialName("auto_save_last_executed") val autoSaveLastExecuted: String? = null,
    @SerialName("partner_is_auto_save") val partnerIsAutoSave: Boolean = false,
    @SerialName("partner_auto_save_amount") val partnerAutoSaveAmount: Double? = null,
    @SerialName("partner_auto_save_frequency") val partnerAutoSaveFrequency: String? = "monthly",
    @SerialName("partner_auto_save_day") val partnerAutoSaveDay: Int? = 1,
    @SerialName("partner_auto_save_account_id") val partnerAutoSaveAccountId: String? = null,
    @SerialName("partner_auto_save_last_executed") val partnerAutoSaveLastExecuted: String? = null
)
