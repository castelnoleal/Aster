package com.pocketpal.notices

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import com.facebook.react.module.annotations.ReactModule
import com.google.android.play.core.appupdate.AppUpdateInfo
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability
import com.pocketpal.specs.NativeNoticesSpec
import org.json.JSONArray

/** Notifications, and updates that Google Play installs from inside Aster. */
@ReactModule(name = NativeNoticesSpec.NAME)
class NoticesModule(private val react: ReactApplicationContext) :
    NativeNoticesSpec(react), LifecycleEventListener {

    private val updates: AppUpdateManager by lazy { AppUpdateManagerFactory.create(react) }
    private val progress = InstallStateUpdatedListener { state ->
        val total = state.totalBytesToDownload()
        val percent = if (total > 0) (state.bytesDownloaded() * 100 / total).toInt() else 0
        when (state.installStatus()) {
            InstallStatus.DOWNLOADED -> tell("ready", 100)
            InstallStatus.FAILED, InstallStatus.CANCELED -> tell("stopped", 0)
            InstallStatus.PENDING, InstallStatus.DOWNLOADING -> tell("downloading", percent)
            else -> Unit
        }
    }
    private var listening = false
    private var writing = ""
    private var task = 0

    init {
        react.addLifecycleEventListener(this)
    }

    override fun addListener(eventName: String) = Unit

    override fun removeListeners(count: Double) = Unit

    override fun isAllowed(promise: Promise) = promise.resolve(Notices.allowed(react))

    override fun configure(settings: ReadableMap) {
        val lines = settings.getArray("eveningLines")
        Notices.prefs(react).edit()
            .putString("updateTitle", settings.getString("updateTitle"))
            .putString("updateBody", settings.getString("updateBody"))
            .putString("eveningTitle", settings.getString("eveningTitle"))
            .putString(
                "eveningLines",
                JSONArray(List(lines?.size() ?: 0) { lines?.getString(it).orEmpty() }).toString(),
            )
            .apply()
        NoticeSchedule.updates(react, settings.getBoolean("updates") && fromPlay())
        NoticeSchedule.evening(react, settings.getBoolean("evening"))
    }

    /** From here a reply is being written. An empty title says it ended. */
    override fun setWriting(title: String) {
        UiThreadUtil.runOnUiThread {
            writing = title
            if (title.isEmpty()) ReplyService.stop()
        }
    }

    override fun replyReady(title: String, body: String) {
        Notices.post(react, Notices.REPLIES, title, body)
    }

    override fun openSettings() {
        val intent = if (Build.VERSION.SDK_INT >= 26) {
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, react.packageName)
        } else {
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${react.packageName}"))
        }
        react.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    override fun checkUpdate(promise: Promise) {
        if (!fromPlay()) {
            promise.resolve(answer("noStore", 0))
            return
        }
        updates.appUpdateInfo
            .addOnSuccessListener { info -> promise.resolve(answer(statusOf(info), info.availableVersionCode())) }
            .addOnFailureListener { promise.reject("update_check_failed", it.message, it) }
    }

    /** Opens Google Play's own update window over Aster. */
    override fun startUpdate(promise: Promise) {
        updates.appUpdateInfo
            .addOnSuccessListener { info ->
                UiThreadUtil.runOnUiThread { promise.resolve(begin(info)) }
            }
            .addOnFailureListener { promise.reject("update_check_failed", it.message, it) }
    }

    override fun finishUpdate() {
        updates.completeUpdate()
    }

    override fun onHostResume() {
        ReplyService.stop()
        Notices.seen(react)
        Notices.clear(react, Notices.REPLIES)
        Notices.clear(react, Notices.EVENING)
    }

    override fun onHostPause() {
        if (writing.isEmpty()) return
        ReplyService.start(react, writing)
        // React Native pauses its timers off the screen unless a task runs,
        // and the reply waits on them. JavaScript ends the task with the reply.
        val tasks = HeadlessJsTaskContext.getInstance(react)
        if (!tasks.isTaskRunning(task)) {
            task = tasks.startTask(HeadlessJsTaskConfig("AsterWriting", Arguments.createMap(), TASK_MS, true))
        }
    }

    override fun onHostDestroy() = Unit

    override fun invalidate() {
        react.removeLifecycleEventListener(this)
        if (listening) updates.unregisterListener(progress)
        super.invalidate()
    }

    private fun begin(info: AppUpdateInfo): Boolean {
        val activity = react.currentActivity ?: return false
        // Urgent releases block; the rest download while Aster stays usable.
        val resuming =
            info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS
        val urgent = resuming || info.updatePriority() >= URGENT
        val type = if ((urgent || !info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE)) &&
            info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)
        ) {
            AppUpdateType.IMMEDIATE
        } else {
            AppUpdateType.FLEXIBLE
        }
        if (!info.isUpdateTypeAllowed(type)) return false
        if (type == AppUpdateType.FLEXIBLE && !listening) {
            updates.registerListener(progress)
            listening = true
        }
        return updates.startUpdateFlowForResult(
            info, activity, AppUpdateOptions.newBuilder(type).build(), REQUEST,
        )
    }

    private fun statusOf(info: AppUpdateInfo) = when {
        info.installStatus() == InstallStatus.DOWNLOADED -> "ready"
        info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE ||
            info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS -> "available"
        else -> "latest"
    }

    private fun answer(status: String, version: Int) = Arguments.createMap().apply {
        putString("status", status)
        putInt("version", version)
    }

    private fun tell(status: String, percent: Int) =
        react.emitDeviceEvent(
            EVENT,
            Arguments.createMap().apply {
                putString("status", status)
                putInt("percent", percent)
            },
        )

    private fun fromPlay(): Boolean = try {
        val installer = if (Build.VERSION.SDK_INT >= 30) {
            react.packageManager.getInstallSourceInfo(react.packageName).installingPackageName
        } else {
            @Suppress("DEPRECATION")
            react.packageManager.getInstallerPackageName(react.packageName)
        }
        installer == "com.android.vending"
    } catch (_: Exception) {
        false
    }

    companion object {
        const val EVENT = "AsterUpdate"
        private const val REQUEST = 7301
        private const val URGENT = 4
        // Android ends the short service after about three minutes.
        private const val TASK_MS = 185_000L
    }
}
