package com.privateagent.private_agent

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

/**
 * Keeps the live voice session eligible to continue while the app is minimized.
 * The SpeechRecognizer remains owned by MainActivity in this project revision;
 * this service supplies the required foreground execution lifetime/notification.
 */
class LiveVoiceForegroundService : Service() {
    companion object {
        const val ACTION_START = "com.privateagent.private_agent.action.START_LIVE_VOICE"
        private const val CHANNEL_ID = "ms_zxh_live_voice"
        private const val NOTIFICATION_ID = 7401
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_START) {
            try {
                val notification = buildNotification()
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    startForeground(
                        NOTIFICATION_ID,
                        notification,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                    )
                } else {
                    startForeground(NOTIFICATION_ID, notification)
                }
            } catch (error: Exception) {
                // Never leave an apparently active service behind when Android
                // rejects microphone foreground execution (permission/state/policy).
                android.util.Log.e("MS_ZXH_VOICE", "Unable to enter microphone foreground state", error)
                stopSelf(startId)
            }
        } else {
            stopSelf(startId)
        }
        // This service does not own/reconstruct the SpeechRecognizer. Sticky
        // restart would therefore create a misleading notification-only session.
        return START_NOT_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(
            NotificationChannel(
                CHANNEL_ID,
                "Ms ZXH Live Voice",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Shows when the live voice session is active"
                setShowBadge(false)
            }
        )
    }

    private fun buildNotification(): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("Ms ZXH Live Session")
            .setContentText("Microphone session active")
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .build()
    }
}
