package com.pocketpal.notices

import android.content.Context
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import com.google.android.gms.tasks.Tasks
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.install.model.UpdateAvailability
import org.json.JSONArray
import java.util.Calendar
import java.util.concurrent.TimeUnit

/** Asks Google Play, twice a day, whether a newer Aster is out. */
class UpdateNoticeWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val prefs = Notices.prefs(applicationContext)
        return try {
            val info = Tasks.await(
                AppUpdateManagerFactory.create(applicationContext).appUpdateInfo, 30, TimeUnit.SECONDS,
            )
            val version = info.availableVersionCode()
            val isNew = info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE &&
                version > prefs.getInt("toldVersion", 0)
            if (isNew && Notices.post(
                    applicationContext, Notices.UPDATES,
                    prefs.getString("updateTitle", null).orEmpty(),
                    prefs.getString("updateBody", null).orEmpty(),
                )
            ) {
                prefs.edit().putInt("toldVersion", version).apply()
            }
            Result.success()
        } catch (_: Exception) {
            // Not installed from Google Play, or the store is unreachable now.
            Result.success()
        }
    }
}

/** A short hello in the evening, on days Aster has not been opened. */
class EveningNoticeWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val prefs = Notices.prefs(applicationContext)
        val stored = JSONArray(prefs.getString("eveningLines", "[]"))
        val lines = List(stored.length()) { stored.getString(it) }
        Notices.eveningLine(lines, prefs.getLong("seenDay", -1), Notices.today())?.let {
            Notices.post(
                applicationContext, Notices.EVENING, prefs.getString("eveningTitle", null).orEmpty(), it,
            )
        }
        return Result.success()
    }
}

object NoticeSchedule {
    private const val UPDATE_WORK = "aster-update-notice"
    private const val EVENING_WORK = "aster-evening-notice"

    fun updates(context: Context, on: Boolean) {
        val work = WorkManager.getInstance(context)
        if (!on) {
            work.cancelUniqueWork(UPDATE_WORK)
            return
        }
        work.enqueueUniquePeriodicWork(
            UPDATE_WORK,
            ExistingPeriodicWorkPolicy.KEEP,
            PeriodicWorkRequestBuilder<UpdateNoticeWorker>(12, TimeUnit.HOURS)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .build(),
        )
    }

    fun evening(context: Context, on: Boolean) {
        val work = WorkManager.getInstance(context)
        if (!on) {
            work.cancelUniqueWork(EVENING_WORK)
            return
        }
        val now = Calendar.getInstance()
        // Set again each time Aster opens, so the hour follows the phone's clock.
        work.enqueueUniquePeriodicWork(
            EVENING_WORK,
            ExistingPeriodicWorkPolicy.CANCEL_AND_REENQUEUE,
            PeriodicWorkRequestBuilder<EveningNoticeWorker>(24, TimeUnit.HOURS)
                .setInitialDelay(
                    Notices.untilEvening(now[Calendar.HOUR_OF_DAY], now[Calendar.MINUTE]),
                    TimeUnit.MILLISECONDS,
                )
                .build(),
        )
    }
}
