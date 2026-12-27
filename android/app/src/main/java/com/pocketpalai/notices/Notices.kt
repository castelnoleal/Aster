package com.pocketpal.notices

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.os.Build
import com.pocketpal.R
import java.util.TimeZone

/** Everything Aster may say outside its own window. */
object Notices {
    const val REPLIES = "aster_replies"
    const val UPDATES = "aster_updates"
    const val EVENING = "aster_evening"

    private const val PREFS = "aster_notices"
    private const val ACCENT = 0xFFEFA9AD.toInt()

    fun prefs(context: Context): SharedPreferences =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun allowed(context: Context): Boolean =
        context.getSystemService(NotificationManager::class.java).areNotificationsEnabled() &&
            (Build.VERSION.SDK_INT < 33 ||
                context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) ==
                PackageManager.PERMISSION_GRANTED)

    /** Shows one notice in its channel, replacing the last one there. */
    fun post(context: Context, channel: String, title: String, body: String): Boolean {
        if (!allowed(context)) return false
        val manager = context.getSystemService(NotificationManager::class.java)
        val builder = if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(
                NotificationChannel(
                    channel, context.getString(nameOf(channel)), NotificationManager.IMPORTANCE_DEFAULT,
                ),
            )
            Notification.Builder(context, channel)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(context)
        }
        manager.notify(
            channel.hashCode(),
            builder
                .setSmallIcon(R.drawable.ic_notice)
                .setColor(ACCENT)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(Notification.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setContentIntent(opensAster(context, channel))
                .build(),
        )
        return true
    }

    fun opensAster(context: Context, channel: String): PendingIntent? =
        context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
            PendingIntent.getActivity(
                context, channel.hashCode(), it,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
        }

    fun clear(context: Context, channel: String) =
        context.getSystemService(NotificationManager::class.java).cancel(channel.hashCode())

    /** Remembers that Aster was opened today, which keeps the evening quiet. */
    fun seen(context: Context) = prefs(context).edit().putLong("seenDay", today()).apply()

    /** Counts days by the phone's own calendar. */
    fun today(now: Long = System.currentTimeMillis(), zone: TimeZone = TimeZone.getDefault()): Long =
        Math.floorDiv(now + zone.getOffset(now), 86_400_000L)

    /** The line for this evening, or null when nothing should be said. */
    fun eveningLine(lines: List<String>, seenDay: Long, today: Long): String? =
        if (lines.isEmpty() || seenDay == today) {
            null
        } else {
            lines[Math.floorMod(today, lines.size.toLong()).toInt()]
        }

    /** Milliseconds from [hour]:[minute] to the next seven in the evening. */
    fun untilEvening(hour: Int, minute: Int): Long {
        val minutes = (19 * 60 - (hour * 60 + minute)).let { if (it <= 0) it + 24 * 60 else it }
        return minutes * 60_000L
    }

    private fun nameOf(channel: String) = when (channel) {
        REPLIES -> R.string.notice_channel_replies
        UPDATES -> R.string.notice_channel_updates
        else -> R.string.notice_channel_evening
    }
}
