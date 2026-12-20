package com.vesper.music.data

import android.content.Context
import android.os.Build
import com.vesper.music.BuildConfig
import com.vesper.music.CrashHandler
import com.vesper.music.model.RemoteLinksConfig
import com.vesper.music.model.RemoteThemeConfig
import com.vesper.music.model.ServerAnnouncement
import com.vesper.music.model.ServerBootstrapResult
import com.vesper.music.model.UpdateGateInfo
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

object VesperRemoteClient {

    suspend fun bootstrap(
        context: Context,
        deviceId: String,
        baseUrl: String
    ): Result<ServerBootstrapResult> = withContext(Dispatchers.IO) {
        runCatching {
            val cleanBase = baseUrl.trim().trimEnd('/')
            if (!BackendUrlResolver.isValidHttpsUrl(cleanBase)) {
                throw IllegalStateException("Backend URL not configured yet")
            }

            val url = URL("$cleanBase/api/v1/client/bootstrap")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 10_000
                readTimeout = 12_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Accept", "application/json")
            }

            val reqJson = JSONObject().apply {
                put("versionCode", BuildConfig.APP_VERSION_CODE)
                put("versionName", BuildConfig.APP_VERSION_NAME)
                put("deviceId", deviceId)
                put("androidSdk", Build.VERSION.SDK_INT)
            }

            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                writer.write(reqJson.toString())
                writer.flush()
            }

            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val bodyText = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: "{}"
            conn.disconnect()

            if (code !in 200..299 && code != 426) {
                throw IllegalStateException("Server returned HTTP $code")
            }

            val root = JSONObject(bodyText)
            val updObj = root.optJSONObject("updateConfig") ?: JSONObject()
            val updateInfo = UpdateGateInfo(
                updateEnabled = updObj.optBoolean("updateEnabled", false),
                forceUpdate = updObj.optBoolean("forceUpdate", false),
                latestVersionCode = updObj.optInt("latestVersionCode", BuildConfig.APP_VERSION_CODE),
                latestVersionName = updObj.optString("latestVersionName", BuildConfig.APP_VERSION_NAME),
                minSupportedVersionCode = updObj.optInt("minSupportedVersionCode", 1),
                apkDownloadUrl = updObj.optString("apkDownloadUrl", ""),
                apkSha256 = updObj.optString("apkSha256", ""),
                expectedSignerSha256 = if (updObj.has("expectedSignerSha256") && !updObj.isNull("expectedSignerSha256")) {
                    updObj.optString("expectedSignerSha256", "")
                } else {
                    BuildConfig.EXPECTED_SIGNING_SHA256
                },
                changelog = updObj.optString("changelog", ""),
                updateDialogTitle = updObj.optString("updateDialogTitle")
                    .ifBlank { "A new release of Vesper Music is ready to download & install." },
                updateDialogMessage = updObj.optString("updateDialogMessage")
                    .ifBlank { "An updated version is available. Download it to get the latest improvements." },
                updatedAt = updObj.optLong("updatedAt", 0L)
            )

            val effectiveMin = if (updateInfo.forceUpdate) {
                maxOf(updateInfo.minSupportedVersionCode, updateInfo.latestVersionCode)
            } else {
                updateInfo.minSupportedVersionCode
            }
            val normalizedUpdateInfo = updateInfo.copy(minSupportedVersionCode = effectiveMin)

            val blocked = code == 426 ||
                root.optBoolean("blocked", false) ||
                !root.optBoolean("allowed", true) ||
                (normalizedUpdateInfo.updateEnabled &&
                    normalizedUpdateInfo.forceUpdate &&
                    normalizedUpdateInfo.apkDownloadUrl.isNotBlank() &&
                    BuildConfig.APP_VERSION_CODE < effectiveMin)
            val rtdbUrl = root.optString("rtdbUrl", "")

            if (blocked) {
                return@runCatching ServerBootstrapResult(
                    allowed = false,
                    blocked = true,
                    updateAvailable = true,
                    sessionGrant = null,
                    revision = root.optLong("revision", 0L),
                    rtdbUrl = rtdbUrl,
                    updateConfig = normalizedUpdateInfo,
                    remoteThemes = emptyList(),
                    announcements = emptyList(),
                    links = RemoteLinksConfig()
                )
            }

            val themesArr = root.optJSONArray("remoteThemes") ?: JSONArray()
            val themes = buildList {
                for (i in 0 until themesArr.length()) {
                    val t = themesArr.optJSONObject(i) ?: continue
                    add(
                        RemoteThemeConfig(
                            id = t.optString("id"),
                            slug = t.optString("slug"),
                            name = t.optString("name"),
                            subtitle = t.optString("subtitle"),
                            bgTopHex = t.optString("bgTop", "#121829"),
                            bgMidHex = t.optString("bgMid", "#090C14"),
                            bgBottomHex = t.optString("bgBottom", "#05060A"),
                            cardSurfaceHex = t.optString("cardSurface", "#192033"),
                            solidSurfaceHex = t.optString("solidSurface", "#161C2C"),
                            accentHex = t.optString("accent", "#E5A478"),
                            accentSecondaryHex = t.optString("accentSecondary", "#60A5FA"),
                            isFullSolid = t.optBoolean("isFullSolid", false),
                            isGlass = t.optBoolean("isGlass", false),
                            showTopSheen = t.optBoolean("showTopSheen", true),
                            isDynamic = t.optBoolean("isDynamic", false),
                            enabled = t.optBoolean("enabled", true)
                        )
                    )
                }
            }

            val annArr = root.optJSONArray("announcements") ?: JSONArray()
            val announcements = buildList {
                for (i in 0 until annArr.length()) {
                    val a = annArr.optJSONObject(i) ?: continue
                    add(
                        ServerAnnouncement(
                            id = a.optString("id"),
                            title = a.optString("title"),
                            message = a.optString("message"),
                            severity = a.optString("severity", "info"),
                            type = a.optString("type", "announcement").ifBlank { "announcement" },
                            ctaLabel = a.optString("ctaLabel", ""),
                            ctaUrl = a.optString("ctaUrl", ""),
                            dismissible = a.optBoolean("dismissible", true),
                            updatedAt = a.optLong("updatedAt", 0L)
                        )
                    )
                }
            }

            val linksObj = root.optJSONObject("links") ?: JSONObject()
            val links = RemoteLinksConfig(
                rateAppUrl = linksObj.optString("rateAppUrl")
                    .ifBlank { "https://play.google.com/store/apps/details?id=com.vesper.music" },
                shareAppText = linksObj.optString("shareAppText")
                    .ifBlank { "Listen to lossless offline music with Vesper Music!" },
                shareAppUrl = linksObj.optString("shareAppUrl").ifBlank { "https://t.me/androidcus" },
                telegramUrl = linksObj.optString("telegramUrl").ifBlank { "https://t.me/androidcus" },
                whatsappUrl = linksObj.optString("whatsappUrl").ifBlank { "https://wa.me/+256708562567" }
            )

            ServerBootstrapResult(
                allowed = true,
                blocked = false,
                updateAvailable = root.optBoolean("updateAvailable", false),
                sessionGrant = root.optString("sessionGrant", "").ifBlank { null },
                revision = root.optLong("revision", 0L),
                rtdbUrl = rtdbUrl,
                updateConfig = updateInfo,
                remoteThemes = themes,
                announcements = announcements,
                links = links
            )
        }
    }

    suspend fun registerDeviceToken(
        deviceId: String,
        fcmToken: String,
        baseUrl: String
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val cleanBase = baseUrl.trim().trimEnd('/')
            if (!BackendUrlResolver.isValidHttpsUrl(cleanBase) || fcmToken.isBlank()) {
                return@runCatching
            }
            val url = URL("$cleanBase/api/app/devices/register")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 10_000
                readTimeout = 10_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Accept", "application/json")
            }
            val payload = JSONObject().apply {
                put("deviceId", deviceId)
                put("fcmToken", fcmToken.trim())
                put("topic", VesperNotificationHelper.TOPIC_ALL)
                put("appVersion", BuildConfig.APP_VERSION_NAME)
                put("versionCode", BuildConfig.APP_VERSION_CODE)
            }
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use {
                it.write(payload.toString())
                it.flush()
            }
            val code = conn.responseCode
            conn.disconnect()
            if (code !in 200..299) {
                throw IllegalStateException("Token registration returned HTTP $code")
            }
        }
    }

    suspend fun observeRealtimeSignals(
        baseUrl: String,
        rtdbUrl: String,
        onSignal: () -> Unit
    ) = withContext(Dispatchers.IO) {
        val cleanBase = baseUrl.trim().trimEnd('/')
        val cleanRtdb = rtdbUrl.trim().trimEnd('/')
        val targetStream = when {
            BackendUrlResolver.isValidHttpsUrl(cleanRtdb) -> "$cleanRtdb/vesper/public.json"
            BackendUrlResolver.isValidHttpsUrl(cleanBase) -> "$cleanBase/api/v1/client/stream"
            else -> return@withContext
        }

        while (currentCoroutineContext().isActive) {
            var conn: HttpURLConnection? = null
            try {
                conn = (URL(targetStream).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 12_000
                    readTimeout = 45_000
                    setRequestProperty("Accept", "text/event-stream")
                }
                if (conn.responseCode in 200..299) {
                    BufferedReader(InputStreamReader(conn.inputStream, Charsets.UTF_8)).use { reader ->
                        var currentEvent = ""
                        while (currentCoroutineContext().isActive) {
                            val line = reader.readLine() ?: break
                            when {
                                line.startsWith("event:") -> {
                                    currentEvent = line.removePrefix("event:").trim()
                                }
                                line.startsWith("data:") -> {
                                    val payload = line.removePrefix("data:").trim()
                                    if (payload.isNotEmpty() && payload != "null" &&
                                        (currentEvent == "put" || currentEvent == "patch" || currentEvent == "sync" || currentEvent.isEmpty())
                                    ) {
                                        onSignal()
                                    }
                                }
                            }
                        }
                    }
                }
            } catch (_: Throwable) {
                // Reconnect with clean backoff
            } finally {
                runCatching { conn?.disconnect() }
            }
            delay(5_000L)
        }
    }

    suspend fun uploadPendingCrashIfAny(
        context: Context,
        baseUrl: String
    ) = withContext(Dispatchers.IO) {
        val cleanBase = baseUrl.trim().trimEnd('/')
        if (!BackendUrlResolver.isValidHttpsUrl(cleanBase)) return@withContext
        val pending = CrashHandler.getPendingCrashLog(context) ?: return@withContext
        runCatching {
            val url = URL("$cleanBase/api/v1/client/crashes")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 10_000
                readTimeout = 10_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
            }
            val payload = JSONObject().apply {
                put("appVersion", BuildConfig.APP_VERSION_NAME)
                put("versionCode", BuildConfig.APP_VERSION_CODE)
                put("deviceModel", "${Build.MANUFACTURER} ${Build.MODEL}".trim())
                put("androidVersion", Build.VERSION.RELEASE ?: "?")
                put("sdkInt", Build.VERSION.SDK_INT)
                put("stackTrace", pending.take(11500))
            }
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use {
                it.write(payload.toString())
                it.flush()
            }
            if (conn.responseCode in 200..299) {
                CrashHandler.clearPendingCrashLog(context)
            }
            conn.disconnect()
        }
    }

    suspend fun submitFeedback(
        senderName: String,
        contact: String,
        category: String,
        message: String,
        baseUrl: String
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val cleanBase = baseUrl.trim().trimEnd('/')
            if (!BackendUrlResolver.isValidHttpsUrl(cleanBase)) {
                throw IllegalStateException("Backend service unavailable. Check internet connection.")
            }
            val url = URL("$cleanBase/api/v1/client/feedback")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 10_000
                readTimeout = 12_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
            }
            val payload = JSONObject().apply {
                put("senderName", senderName.ifBlank { "Vesper Listener" })
                put("contact", contact)
                put("category", category)
                put("message", message)
                put("appVersion", BuildConfig.APP_VERSION_NAME)
                put("deviceModel", "${Build.MANUFACTURER} ${Build.MODEL}".trim())
            }
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use {
                it.write(payload.toString())
                it.flush()
            }
            val code = conn.responseCode
            val err = if (code !in 200..299) {
                conn.errorStream?.bufferedReader()?.use { it.readText() } ?: "Failed ($code)"
            } else ""
            conn.disconnect()
            if (code !in 200..299) {
                val msg = runCatching { JSONObject(err).optString("error") }.getOrDefault(err)
                throw IllegalStateException(msg.ifBlank { "Failed to send feedback" })
            }
        }
    }
}
