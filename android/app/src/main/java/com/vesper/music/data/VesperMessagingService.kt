package com.vesper.music.data

import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class VesperMessagingService : FirebaseMessagingService() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        val repo = PreferencesRepository(applicationContext)
        repo.saveFcmToken(token)
        FirebaseMessaging.getInstance().subscribeToTopic(VesperNotificationHelper.TOPIC_ALL)
        serviceScope.launch {
            val baseUrl = BackendUrlResolver.resolveBackendUrl(applicationContext) ?: return@launch
            VesperRemoteClient.registerDeviceToken(
                deviceId = repo.getOrCreateDeviceId(),
                fcmToken = token,
                baseUrl = baseUrl
            )
        }
    }

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        super.onMessageReceived(remoteMessage)
        val data = remoteMessage.data
        val notif = remoteMessage.notification
        val type = data["type"]?.trim().orEmpty().ifBlank { "announcement" }
        val id = data["announcementId"]?.trim()
            ?: remoteMessage.messageId
            ?: "fcm_${System.currentTimeMillis()}"
        val title = data["title"]?.trim()
            ?: notif?.title?.trim()
            ?: when (type.lowercase()) {
                "update" -> "New Update"
                "theme" -> "New Theme"
                else -> "Vesper Music"
            }
        val message = data["message"]?.trim()
            ?: notif?.body?.trim()
            ?: "Tap to view details."
        val severity = data["severity"]?.trim().orEmpty().ifBlank { "info" }
        val ctaLabel = data["ctaLabel"]?.trim().orEmpty()
        val ctaUrl = data["ctaUrl"]?.trim().orEmpty()

        VesperNotificationHelper.handleIncomingPush(
            context = applicationContext,
            id = id,
            type = type,
            title = title,
            message = message,
            severity = severity,
            ctaLabel = ctaLabel,
            ctaUrl = ctaUrl
        )
    }
}
