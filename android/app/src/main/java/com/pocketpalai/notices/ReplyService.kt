package com.pocketpal.notices

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.annotation.RequiresApi
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import com.pocketpal.R

/**
 * Lets a familiar finish the reply it is writing after Aster leaves the
 * screen. Android allows such a short service about three minutes.
 */
class ReplyService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        try {
            ServiceCompat.startForeground(
                this, NOTIFICATION_ID, notification(intent?.getStringExtra(TITLE).orEmpty()),
                if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE else 0,
            )
        } catch (e: Exception) {
            Log.w(TAG, "startForeground refused", e)
            stopSelf()
            return START_NOT_STICKY
        }
        running = this
        // The reply may have ended while this service was still starting.
        if (!wanted) finish()
        return START_NOT_STICKY
    }

    @RequiresApi(34)
    override fun onTimeout(startId: Int) = finish()

    override fun onTaskRemoved(rootIntent: Intent?) = finish()

    override fun onDestroy() {
        if (running === this) running = null
        super.onDestroy()
    }

    private fun finish() {
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun notification(title: String): Notification {
        if (Build.VERSION.SDK_INT >= 26) {
            getSystemService(NotificationManager::class.java).createNotificationChannel(
                NotificationChannel(
                    CHANNEL, getString(R.string.notice_channel_writing), NotificationManager.IMPORTANCE_LOW,
                ),
            )
        }
        return NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_notice)
            .setContentTitle(title)
            .setContentIntent(Notices.opensAster(this, CHANNEL))
            .setOngoing(true)
            .setSilent(true)
            .setShowWhen(false)
            .setProgress(0, 0, true)
            .build()
    }

    companion object {
        private const val TAG = "ReplyService"
        private const val CHANNEL = "aster_writing"
        private const val TITLE = "title"
        private const val NOTIFICATION_ID = 21

        private var wanted = false
        private var running: ReplyService? = null

        /** Call while Aster is still on the screen, or Android refuses it. */
        fun start(context: Context, title: String) {
            wanted = true
            try {
                context.startService(Intent(context, ReplyService::class.java).putExtra(TITLE, title))
            } catch (e: IllegalStateException) {
                Log.w(TAG, "start refused", e)
            }
        }

        fun stop() {
            wanted = false
            running?.finish()
        }
    }
}
