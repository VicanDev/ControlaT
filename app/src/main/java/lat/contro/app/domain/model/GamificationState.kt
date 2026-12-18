package lat.contro.app.domain.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerialName

@Serializable
data class GamificationState(
    @SerialName("user_id") val userId: String,
    @SerialName("current_day") val currentDay: Int = 1,
    @SerialName("spent_ap") val spentAP: Long = 0L,
    @SerialName("unlocked_items") val unlockedItems: List<String> = emptyList(),
    @SerialName("completed_missions") val completedMissions: List<String> = emptyList(),
    @SerialName("claimed_missions") val claimedMissions: List<String> = emptyList(),
    @SerialName("mission_progress") val missionProgress: Map<String, Int> = emptyMap(),
    @SerialName("has_seen_intro") val hasSeenIntro: Boolean = false,
    @SerialName("has_claimed_prize") val hasClaimedPrize: Boolean = false
)

@Serializable
data class Mission(
    val id: String,
    val day: Int,
    val title: String,
    val description: String,
    @SerialName("target_action") val targetAction: String,
    @SerialName("count_required") val countRequired: Int,
    val xp: Int,
    @SerialName("is_completed") val isCompleted: Boolean = false,
    @SerialName("is_claimed") val isClaimed: Boolean = false,
    val progress: Int = 0
)
