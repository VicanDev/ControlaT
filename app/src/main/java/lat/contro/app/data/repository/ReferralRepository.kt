package lat.contro.app.data.repository

import io.github.jan.supabase.postgrest.postgrest
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.ClaimReferralRewardResult
import lat.contro.app.domain.model.ReferralRow
import lat.contro.app.domain.model.ReferralSummary
import lat.contro.app.domain.model.RewardClaimRow
import lat.contro.app.domain.model.UserProfileDto
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class ReferralRepository @Inject constructor() {

    suspend fun getUserReferralCode(userId: String): String? {
        return try {
            val profile = SupabaseClient.client.postgrest["profiles"]
                .select {
                    filter {
                        eq("id", userId)
                    }
                }.decodeSingleOrNull<UserProfileDto>()
            profile?.ref_code
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    suspend fun getReferralSummary(userId: String): ReferralSummary {
        return try {
            val list = SupabaseClient.client.postgrest["referrals"]
                .select {
                    filter {
                        eq("referrer_id", userId)
                    }
                }.decodeList<ReferralRow>()

            val claims = try {
                SupabaseClient.client.postgrest["referral_reward_claims"]
                    .select {
                        filter {
                            eq("user_id", userId)
                        }
                    }.decodeList<RewardClaimRow>()
            } catch (e: Exception) {
                emptyList()
            }
            
            val total = list.size
            val qualified = list.count { it.status == "qualified" }
            val hasClaimed = claims.isNotEmpty()

            ReferralSummary(total = total, qualified = qualified, has_claimed = hasClaimed)
        } catch (e: Exception) {
            e.printStackTrace()
            ReferralSummary(total = 0, qualified = 0, has_claimed = false)
        }
    }

    suspend fun claimReferralReward(userId: String): ClaimReferralRewardResult {
        return try {
            val params = buildJsonObject {
                put("p_user_id", userId)
            }
            SupabaseClient.client.postgrest.rpc(
                function = "claim_referral_reward",
                parameters = params
            ).decodeAs<ClaimReferralRewardResult>()
        } catch (e: Exception) {
            e.printStackTrace()
            ClaimReferralRewardResult(
                months_added = 0,
                message = e.localizedMessage ?: "Error al conectar con el servidor"
            )
        }
    }
}
