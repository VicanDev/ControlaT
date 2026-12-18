package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.model.GamificationState

@Entity(tableName = "user_gamification")
data class UserGamificationEntity(
    @PrimaryKey val userId: String,
    val currentDay: Int,
    val spentAP: Long,
    val unlockedItems: List<String>,
    val completedMissions: List<String>,
    val claimedMissions: List<String>,
    val missionProgress: Map<String, Int>,
    val hasSeenIntro: Boolean,
    val hasClaimedPrize: Boolean
) {
    fun toDomainModel() = GamificationState(
        userId = userId,
        currentDay = currentDay,
        spentAP = spentAP,
        unlockedItems = unlockedItems,
        completedMissions = completedMissions,
        claimedMissions = claimedMissions,
        missionProgress = missionProgress,
        hasSeenIntro = hasSeenIntro,
        hasClaimedPrize = hasClaimedPrize
    )
}

fun GamificationState.toEntity() = UserGamificationEntity(
    userId = userId,
    currentDay = currentDay,
    spentAP = spentAP,
    unlockedItems = unlockedItems,
    completedMissions = completedMissions,
    claimedMissions = claimedMissions,
    missionProgress = missionProgress,
    hasSeenIntro = hasSeenIntro,
    hasClaimedPrize = hasClaimedPrize
)
