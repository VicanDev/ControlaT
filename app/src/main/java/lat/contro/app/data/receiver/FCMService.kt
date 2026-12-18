package lat.contro.app.data.receiver

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import lat.contro.app.BuildConfig
import lat.contro.app.MainActivity
import android.util.Log

class FCMService : FirebaseMessagingService() {

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        if (BuildConfig.DEBUG) {
            Log.d("FCMService", "Refreshed token: $token")
        }
        // Aquí podrías enviar el token al backend de Supabase si quisieras hacer envíos de notificaciones
        // de usuario a usuario o muy dirigidos, pero para campañas desde la consola de Firebase,
        // Firebase ya lo maneja por detrás automáticamente.
    }

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        super.onMessageReceived(remoteMessage)
        
        if (BuildConfig.DEBUG) {
            Log.d("FCMService", "From: ${remoteMessage.from}")
        }

        // Check if message contains a notification payload.
        remoteMessage.notification?.let {
            if (BuildConfig.DEBUG) {
                Log.d("FCMService", "Message Notification Body: ${it.body}")
            }
            sendNotification(it.title ?: "ControlaT", it.body ?: "")
        }
    }

    private fun sendNotification(title: String, messageBody: String) {
        val intent = Intent(this, MainActivity::class.java)
        intent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP)
        val pendingIntent = PendingIntent.getActivity(
            this, 0, intent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_ONE_SHOT
        )

        val channelId = "controlat_fcm_channel"
        val largeIcon = try {
            android.graphics.BitmapFactory.decodeResource(resources, lat.contro.app.R.drawable.logo_controlat_img)
        } catch (_: Exception) { null }

        val notificationBuilder = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(lat.contro.app.R.drawable.ic_notification)
            .setColor(androidx.core.content.ContextCompat.getColor(this, lat.contro.app.R.color.emerald_500))
            .setContentTitle(title)
            .setContentText(messageBody)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(pendingIntent)

        if (largeIcon != null) {
            notificationBuilder.setLargeIcon(largeIcon)
        }

        val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        val channel = NotificationChannel(
            channelId,
            "Notificaciones de la Comunidad",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Novedades, promociones y avisos de ControlaT"
        }
        notificationManager.createNotificationChannel(channel)

        val notificationId = (System.currentTimeMillis() and 0xFFFFFFF).toInt()
        notificationManager.notify(notificationId, notificationBuilder.build())
    }
}
