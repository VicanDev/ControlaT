package lat.contro.app.data.repository

import io.github.jan.supabase.postgrest.postgrest
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.Announcement
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class AnnouncementRepository @Inject constructor() {

    suspend fun getActiveAnnouncement(): Announcement? {
        return try {
            val list = SupabaseClient.client.postgrest["announcements"]
                .select {
                    filter {
                        eq("active", true)
                    }
                }.decodeList<Announcement>()

            list.sortedByDescending { it.createdAt ?: "" }.firstOrNull()
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    suspend fun getAllAnnouncements(): List<Announcement> {
        return try {
            val list = SupabaseClient.client.postgrest["announcements"]
                .select()
                .decodeList<Announcement>()
            list.sortedByDescending { it.createdAt ?: "" }
        } catch (e: Exception) {
            e.printStackTrace()
            emptyList()
        }
    }

    suspend fun createAnnouncement(message: String, type: String): Result<Announcement> {
        return try {
            val insertPayload = buildJsonObject {
                put("message", message)
                put("type", type)
                put("active", true)
            }
            val created = SupabaseClient.client.postgrest["announcements"]
                .insert(insertPayload) {
                    select()
                }.decodeSingle<Announcement>()
            Result.success(created)
        } catch (e: Exception) {
            e.printStackTrace()
            Result.failure(e)
        }
    }

    suspend fun toggleAnnouncement(id: String, active: Boolean): Result<Unit> {
        return try {
            val updatePayload = buildJsonObject {
                put("active", active)
            }
            SupabaseClient.client.postgrest["announcements"].update(updatePayload) {
                filter {
                    eq("id", id)
                }
            }
            Result.success(Unit)
        } catch (e: Exception) {
            e.printStackTrace()
            Result.failure(e)
        }
    }

    suspend fun deleteAnnouncement(id: String): Result<Unit> {
        return try {
            SupabaseClient.client.postgrest["announcements"].delete {
                filter {
                    eq("id", id)
                }
            }
            Result.success(Unit)
        } catch (e: Exception) {
            e.printStackTrace()
            Result.failure(e)
        }
    }
}
