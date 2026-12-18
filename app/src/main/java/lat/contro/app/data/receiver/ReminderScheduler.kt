package lat.contro.app.data.receiver

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import lat.contro.app.domain.model.Reminder
import java.util.Calendar

object ReminderScheduler {
    private const val TAG = "ReminderScheduler"

    fun scheduleReminder(context: Context, reminder: Reminder) {
        if (!reminder.isActive) {
            cancelReminder(context, reminder.id)
            return
        }

        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, ReminderReceiver::class.java).apply {
            putExtra("reminder_id", reminder.id)
            putExtra("reminder_title", reminder.title)
            putExtra("reminder_message", reminder.message)
            putExtra("reminder_type", reminder.type)
        }

        val requestCode = reminder.id.hashCode()
        val pendingIntent = PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val parts = reminder.time.split(":")
        if (parts.size != 2) return
        val hour = parts[0].toIntOrNull() ?: return
        val minute = parts[1].toIntOrNull() ?: return

        val triggerTime = calculateNextTriggerMillis(hour, minute, reminder.daysOfWeek)

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                alarmManager.setExactAndAllowWhileIdle(
                    AlarmManager.RTC_WAKEUP,
                    triggerTime,
                    pendingIntent
                )
            } else {
                alarmManager.setExact(
                    AlarmManager.RTC_WAKEUP,
                    triggerTime,
                    pendingIntent
                )
            }
            if (lat.contro.app.BuildConfig.DEBUG) {
                Log.d(TAG, "Programada alarma para recordatorio ${reminder.id} en timestamp: $triggerTime")
            }
        } catch (e: SecurityException) {
            alarmManager.set(
                AlarmManager.RTC_WAKEUP,
                triggerTime,
                pendingIntent
            )
            if (lat.contro.app.BuildConfig.DEBUG) {
                Log.w(TAG, "Permiso exacto denegado, programado de forma inexacta.", e)
            }
        }
    }

    fun cancelReminder(context: Context, reminderId: String) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, ReminderReceiver::class.java)
        val requestCode = reminderId.hashCode()
        val pendingIntent = PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
        )
        if (pendingIntent != null) {
            alarmManager.cancel(pendingIntent)
            pendingIntent.cancel()
            if (lat.contro.app.BuildConfig.DEBUG) {
                Log.d(TAG, "Cancelada alarma para recordatorio $reminderId")
            }
        }
    }

    private fun calculateNextTriggerMillis(hour: Int, minute: Int, daysOfWeekStr: String): Long {
        val now = Calendar.getInstance()
        val trigger = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour)
            set(Calendar.MINUTE, minute)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }

        val daysOfWeek = daysOfWeekStr.split(",")
            .filter { it.isNotEmpty() }
            .map { it.toIntOrNull() }
            .filterNotNull()

        if (daysOfWeek.isEmpty()) {
            if (trigger.before(now)) {
                trigger.add(Calendar.DAY_OF_YEAR, 1)
            }
            return trigger.timeInMillis
        }

        val calendarDays = daysOfWeek.map {
            when (it) {
                1 -> Calendar.MONDAY
                2 -> Calendar.TUESDAY
                3 -> Calendar.WEDNESDAY
                4 -> Calendar.THURSDAY
                5 -> Calendar.FRIDAY
                6 -> Calendar.SATURDAY
                else -> Calendar.SUNDAY
            }
        }

        var minTriggerTime = Long.MAX_VALUE
        for (day in calendarDays) {
            val candidate = Calendar.getInstance().apply {
                set(Calendar.HOUR_OF_DAY, hour)
                set(Calendar.MINUTE, minute)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            val currentDayOfWeek = candidate.get(Calendar.DAY_OF_WEEK)
            var daysUntil = day - currentDayOfWeek
            if (daysUntil < 0 || (daysUntil == 0 && candidate.before(now))) {
                daysUntil += 7
            }
            candidate.add(Calendar.DAY_OF_YEAR, daysUntil)
            if (candidate.timeInMillis < minTriggerTime) {
                minTriggerTime = candidate.timeInMillis
            }
        }

        return minTriggerTime
    }
}
