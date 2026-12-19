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
    const val EXTRA_OPEN_SETTINGS = "vesper_open_settings"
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
        val repo = PreferencesRepository(context)
        val seenIds = repo.loadSeenAnnouncementIds()
        var changedAny = false
        val activeIds = LinkedHashSet<String>()

        announcements.forEach { ann ->
            activeIds.add(ann.id)
            val normalizedType = when {
                ann.type.equals("update", ignoreCase = true) ||
                    ann.title.startsWith("New Update", ignoreCase = true) -> "update"
                ann.type.equals("theme", ignoreCase = true) ||
                    ann.title.startsWith("New Theme:", ignoreCase = true) -> "theme"
                else -> "announcement"
            }
            val resolvedTitle = when (normalizedType) {
                "update" -> "New Update"
                "theme" -> {
                    val raw = ann.title.trim()
                    if (raw.startsWith("New Theme", ignoreCase = true)) raw
                    else if (raw.isNotBlank()) "New Theme: $raw"
                    else "New Theme Available"
                }
                else -> ann.title.ifBlank { "Announcement" }
            }
            val resolvedCtaLabel = when (normalizedType) {
                "update" -> "Download"
                "theme" -> ann.ctaLabel.ifBlank { "Try" }
                else -> ann.ctaLabel
            }
            val item = VesperNotificationItem(
                id = ann.id,
                title = resolvedTitle,
                message = ann.message,
                severity = ann.severity,
                ctaLabel = resolvedCtaLabel,
                ctaUrl = ann.ctaUrl,
                type = normalizedType,
                receivedAt = if (ann.updatedAt > 0L) ann.updatedAt else System.currentTimeMillis(),
                isRead = false
            )
            val isNew = repo.upsertNotification(item)
            if (isNew && ann.id !in seenIds) {
                repo.markAnnouncementSeen(ann.id)
                postSystemNotification(
                    context = context,
                    notificationId = ann.id.hashCode(),
                    title = resolvedTitle,
                    message = ann.message,
                    openUpdates = normalizedType == "update",
                    openThemeSettings = normalizedType == "theme"
                )
                changedAny = true
            } else if (isNew) {
                changedAny = true
            }
        }

        if (repo.pruneNotificationsNotIn(activeIds)) {
            changedAny = true
        }

        if (changedAny) {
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
        val normalizedType = when {
            type.equals("update", ignoreCase = true) ||
                title.startsWith("New Update", ignoreCase = true) -> "update"
            type.equals("theme", ignoreCase = true) ||
                title.startsWith("New Theme:", ignoreCase = true) -> "theme"
            else -> "announcement"
        }
        val cleanTitle = when (normalizedType) {
            "update" -> "New Update"
            "theme" -> {
                val raw = title.trim()
                if (raw.startsWith("New Theme", ignoreCase = true)) raw
                else if (raw.isNotBlank()) "New Theme: $raw"
                else "New Theme Available"
            }
            else -> title.ifBlank { "Announcement" }
        }
        val cleanMessage = message.ifBlank { "Tap to view details." }
        val cleanCta = when (normalizedType) {
            "update" -> "Download"
            "theme" -> ctaLabel.ifBlank { "Try" }
            else -> ctaLabel
        }
        val repo = PreferencesRepository(context)
        repo.markAnnouncementSeen(id)
        repo.upsertNotification(
            VesperNotificationItem(
                id = id,
                title = cleanTitle,
                message = cleanMessage,
                severity = severity,
                ctaLabel = cleanCta,
                ctaUrl = ctaUrl,
                type = normalizedType,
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
            openUpdates = normalizedType == "update",
            openThemeSettings = normalizedType == "theme"
        )
    }

    fun postSystemNotification(
        context: Context,
        notificationId: Int,
        title: String,
        message: String,
        openUpdates: Boolean = false,
        openThemeSettings: Boolean = false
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
            putExtra(EXTRA_OPEN_NOTIFICATIONS, !openUpdates && !openThemeSettings)
            putExtra(EXTRA_CHECK_UPDATE, openUpdates)
            putExtra(EXTRA_OPEN_SETTINGS, openThemeSettings)
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            notificationId,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val smallIcon = if (openThemeSettings) R.drawable.ic_palette else R.drawable.ic_notifications
        val builder = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(smallIcon)
            .setContentTitle(title)
            .setContentText(message)
            .setStyle(NotificationCompat.BigTextStyle().bigText(message))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)

        runCatching {
            NotificationManagerCompat.from(context).notify(notificationId, builder.build())
        }
    }

    @Suppress("UNUSED_PARAMETER")
    fun syncUpdateAndThemesToNotifications(
        context: Context,
        update: UpdateGateInfo,
        themes: List<RemoteThemeConfig>
    ) {
        // Server announcements are now the single source of truth so deletions in Admin Panel propagate reliably.
    }
}
