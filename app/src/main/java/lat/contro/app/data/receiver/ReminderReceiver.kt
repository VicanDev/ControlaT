package lat.contro.app.data.receiver

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import lat.contro.app.MainActivity
import lat.contro.app.data.local.ControlaTDatabase

class ReminderReceiver : BroadcastReceiver() {
    companion object {
        private const val TAG = "ReminderReceiver"
        private const val CHANNEL_ID = "controlat_reminders_channel"
        private const val CHANNEL_NAME = "Recordatorios ControlaT"
    }

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action
        if (lat.contro.app.BuildConfig.DEBUG) {
            Log.d(TAG, "Recibido evento broadcast: $action")
        }

        if (action == Intent.ACTION_BOOT_COMPLETED || action == "android.intent.action.LOCKED_BOOT_COMPLETED") {
            rescheduleAllReminders(context)
            return
        }

        val reminderId = intent.getStringExtra("reminder_id") ?: return
        val title = intent.getStringExtra("reminder_title") ?: "ControlaT"
        val message = intent.getStringExtra("reminder_message") ?: "Es hora de registrar tus gastos."

        showNotification(context, reminderId.hashCode(), title, message)

        // Re-programar el siguiente disparo del recordatorio
        rescheduleReminderById(context, reminderId)
    }

    private fun showNotification(context: Context, notificationId: Int, title: String, message: String) {
        val notificationManager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                CHANNEL_NAME,
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply {
                description = "Recordatorios de registro de gastos y alertas de presupuesto"
            }
            notificationManager.createNotificationChannel(channel)
        }

        val mainIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            notificationId,
            mainIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val largeIcon = try {
            android.graphics.BitmapFactory.decodeResource(context.resources, lat.contro.app.R.drawable.logo_controlat_img)
        } catch (_: Exception) { null }

        val notificationBuilder = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(lat.contro.app.R.drawable.ic_notification)
            .setColor(androidx.core.content.ContextCompat.getColor(context, lat.contro.app.R.color.emerald_500))
            .setContentTitle(title)
            .setContentText(message)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)

        if (largeIcon != null) {
            notificationBuilder.setLargeIcon(largeIcon)
        }

        val notification = notificationBuilder.build()
        notificationManager.notify(notificationId, notification)
    }

    private fun rescheduleReminderById(context: Context, reminderId: String) {
        val db = ControlaTDatabase.getDatabase(context)
        CoroutineScope(Dispatchers.IO).launch {
            val entity = db.reminderDao().getReminderById(reminderId)
            if (entity != null && entity.isActive) {
                ReminderScheduler.scheduleReminder(context, entity.toDomainModel())
            }
        }
    }

    private fun rescheduleAllReminders(context: Context) {
        val db = ControlaTDatabase.getDatabase(context)
        CoroutineScope(Dispatchers.IO).launch {
            val activeEntities = db.reminderDao().getActiveReminders()
            for (entity in activeEntities) {
                ReminderScheduler.scheduleReminder(context, entity.toDomainModel())
            }
            if (lat.contro.app.BuildConfig.DEBUG) {
                Log.d(TAG, "Re-programadas ${activeEntities.size} alarmas tras reinicio de dispositivo.")
            }
        }
    }
}
