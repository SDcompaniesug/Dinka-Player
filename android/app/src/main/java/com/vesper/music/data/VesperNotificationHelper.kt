package com.vesper.music.data

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.vesper.music.BuildConfig
import com.vesper.music.MainActivity
import com.vesper.music.R
import com.vesper.music.model.RemoteThemeConfig
import com.vesper.music.model.ServerAnnouncement
import com.vesper.music.model.UpdateGateInfo
import com.vesper.music.model.VesperNotificationItem
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

object VesperNotificationHelper {
    const val CHANNEL_ID = "vesper_announcements_v2"
    const val EXTRA_OPEN_NOTIFICATIONS = "vesper_open_notifications"
    const val EXTRA_CHECK_UPDATE = "vesper_check_update"
    const val TOPIC_ALL = "vesper_all"

    private val _historyRevision = MutableStateFlow(0)
    val historyRevision: StateFlow<Int> = _historyRevision.asStateFlow()

    fun notifyHistoryChanged() {
        _historyRevision.value = _historyRevision.value + 1
    }

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val existing = manager.getNotificationChannel(CHANNEL_ID)
            if (existing == null) {
                val soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
                val attrs = AudioAttributes.Builder()
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .build()
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    "Vesper Announcements & Updates",
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = "Official Vesper Music announcements and update alerts"
                    enableVibration(true)
                    vibrationPattern = longArrayOf(0, 220, 110, 220)
                    setSound(soundUri, attrs)
                    lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
                    setBypassDnd(true)
                }
                manager.createNotificationChannel(channel)
            }
        }
    }

    fun syncAnnouncementsToNotifications(
        context: Context,
        announcements: List<ServerAnnouncement>
    ) {
        if (announcements.isEmpty()) return
        val repo = PreferencesRepository(context)
        val seenIds = repo.loadSeenAnnouncementIds()
        var addedAny = false

        announcements.forEach { ann ->
            val item = VesperNotificationItem(
                id = ann.id,
                title = ann.title,
                message = ann.message,
                severity = ann.severity,
                ctaLabel = ann.ctaLabel,
                ctaUrl = ann.ctaUrl,
                type = "announcement",
                receivedAt = if (ann.updatedAt > 0L) ann.updatedAt else System.currentTimeMillis(),
                isRead = ann.id in seenIds
            )
            val isNew = repo.upsertNotification(item)
            if (isNew && ann.id !in seenIds) {
                repo.markAnnouncementSeen(ann.id)
                postSystemNotification(
                    context = context,
                    notificationId = ann.id.hashCode(),
                    title = ann.title,
                    message = ann.message,
                    openUpdates = false
                )
                addedAny = true
            } else if (isNew) {
                addedAny = true
            }
        }

        if (addedAny) {
            notifyHistoryChanged()
        }
    }

    fun handleIncomingPush(
        context: Context,
        id: String,
        type: String,
        title: String,
        message: String,
        severity: String = "info",
        ctaLabel: String = "",
        ctaUrl: String = ""
    ) {
        val cleanTitle = title.ifBlank { "Vesper Music" }
        val cleanMessage = message.ifBlank { "Tap to view details." }
        val repo = PreferencesRepository(context)
        repo.markAnnouncementSeen(id)
        repo.upsertNotification(
            VesperNotificationItem(
                id = id,
                title = cleanTitle,
                message = cleanMessage,
                severity = severity,
                ctaLabel = ctaLabel,
                ctaUrl = ctaUrl,
                type = type,
                receivedAt = System.currentTimeMillis(),
                isRead = false
            )
        )
        notifyHistoryChanged()
        postSystemNotification(
            context = context,
            notificationId = id.hashCode(),
            title = cleanTitle,
            message = cleanMessage,
            openUpdates = type == "update"
        )
    }

    fun postSystemNotification(
        context: Context,
        notificationId: Int,
        title: String,
        message: String,
        openUpdates: Boolean = false
    ) {
        ensureChannel(context)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return
        }

        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra(EXTRA_OPEN_NOTIFICATIONS, !openUpdates)
            putExtra(EXTRA_CHECK_UPDATE, openUpdates)
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            notificationId,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notifications)
            .setContentTitle(title)
            .setContentText(message)
            .setStyle(NotificationCompat.BigTextStyle().bigText(message))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(false)
            .setContentIntent(pendingIntent)

        runCatching {
            NotificationManagerCompat.from(context).notify(notificationId, builder.build())
        }
    }

    fun syncUpdateAndThemesToNotifications(
        context: Context,
        update: UpdateGateInfo,
        themes: List<RemoteThemeConfig>
    ) {
        val repo = PreferencesRepository(context)
        val seenIds = repo.loadSeenAnnouncementIds()
        var addedAny = false

        if (update.updateEnabled && update.latestVersionCode > BuildConfig.APP_VERSION_CODE) {
            val updateId = "update_ver_${update.latestVersionCode}_${update.updatedAt}"
            if (updateId !in seenIds) {
                val item = VesperNotificationItem(
                    id = updateId,
                    title = update.updateDialogTitle.ifBlank { "Vesper Music Update Available" },
                    message = update.updateDialogMessage.ifBlank { "Version ${update.latestVersionName} is available to download." },
                    severity = "release",
                    ctaLabel = "Download",
                    ctaUrl = update.apkDownloadUrl,
                    type = "update",
                    receivedAt = if (update.updatedAt > 0L) update.updatedAt else System.currentTimeMillis(),
                    isRead = false
                )
                if (repo.upsertNotification(item)) {
                    repo.markAnnouncementSeen(updateId)
                    postSystemNotification(
                        context = context,
                        notificationId = updateId.hashCode(),
                        title = item.title,
                        message = item.message,
                        openUpdates = true
                    )
                    addedAny = true
                }
            }
        }

        themes.forEach { theme ->
            val themeId = "theme_add_${theme.id}_${theme.slug}"
            if (themeId !in seenIds) {
                val item = VesperNotificationItem(
                    id = themeId,
                    title = "New Theme: ${theme.name}",
                    message = theme.subtitle.ifBlank { "Experience the new ${theme.name} horizon theme in Vesper Music." },
                    severity = "release",
                    ctaLabel = "",
                    ctaUrl = "",
                    type = "theme",
                    receivedAt = System.currentTimeMillis(),
                    isRead = false
                )
                if (repo.upsertNotification(item)) {
                    repo.markAnnouncementSeen(themeId)
                    postSystemNotification(
                        context = context,
                        notificationId = themeId.hashCode(),
                        title = item.title,
                        message = item.message,
                        openUpdates = false
                    )
                    addedAny = true
                }
            }
        }

        if (addedAny) {
            notifyHistoryChanged()
        }
    }
}
