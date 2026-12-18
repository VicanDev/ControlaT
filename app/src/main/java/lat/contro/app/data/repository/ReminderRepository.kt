package lat.contro.app.data.repository

import android.content.Context
import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import lat.contro.app.data.local.dao.ReminderDao
import lat.contro.app.data.local.entity.toEntity
import lat.contro.app.data.receiver.ReminderScheduler
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.Reminder

class ReminderRepository(
    private val reminderDao: ReminderDao,
    private val context: Context
) {
    fun getRemindersFlow(): Flow<List<Reminder>> {
        val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: ""
        return reminderDao.getRemindersFlowByUser(userId).map { list ->
            list.map { it.toDomainModel() }
        }
    }

    suspend fun getReminderById(id: String): Reminder? {
        return reminderDao.getReminderById(id)?.toDomainModel()
    }

    suspend fun upsertReminder(reminder: Reminder) {
        val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: reminder.userId
        val finalReminder = if (reminder.userId.isBlank()) reminder.copy(userId = currentUserId) else reminder
        val entity = finalReminder.toEntity(isSynced = false)
        reminderDao.insertReminders(listOf(entity))

        if (finalReminder.isActive) {
            ReminderScheduler.scheduleReminder(context, finalReminder)
        } else {
            ReminderScheduler.cancelReminder(context, finalReminder.id)
        }

        try {
            if (currentUserId.isNotBlank()) {
                SupabaseClient.client.postgrest["reminders"].upsert(finalReminder)
                reminderDao.insertReminders(listOf(finalReminder.toEntity(isSynced = true)))
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    suspend fun deleteReminder(reminderId: String) {
        ReminderScheduler.cancelReminder(context, reminderId)
        reminderDao.deleteReminderById(reminderId)

        try {
            SupabaseClient.client.postgrest["reminders"].delete {
                filter { eq("id", reminderId) }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    suspend fun syncReminders() {
        try {
            val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
            val remoteReminders = SupabaseClient.client.postgrest["reminders"]
                .select {
                    filter { eq("user_id", userId) }
                }
                .decodeList<Reminder>()

            reminderDao.insertReminders(remoteReminders.map { it.toEntity(isSynced = true) })

            for (reminder in remoteReminders) {
                if (reminder.isActive) {
                    ReminderScheduler.scheduleReminder(context, reminder)
                } else {
                    ReminderScheduler.cancelReminder(context, reminder.id)
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }
}
