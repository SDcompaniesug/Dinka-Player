package com.admin.vesper.data

import com.admin.vesper.model.AdminAnnouncement
import com.admin.vesper.model.AdminAuditLogItem
import com.admin.vesper.model.AdminAuthStatus
import com.admin.vesper.model.AdminCrashReport
import com.admin.vesper.model.AdminFeedbackItem
import com.admin.vesper.model.AdminLinksConfig
import com.admin.vesper.model.AdminOverview
import com.admin.vesper.model.AdminRemoteTheme
import com.admin.vesper.model.AdminUpdateConfig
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

class UnauthorizedException(message: String) : IllegalStateException(message)

object AdminApiClient {

    private fun cleanBase(serverUrl: String): String = serverUrl.trim().trimEnd('/')

    private suspend fun requestJson(
        serverUrl: String,
        path: String,
        method: String = "GET",
        token: String? = null,
        body: JSONObject? = null
    ): JSONObject = withContext(Dispatchers.IO) {
        val url = URL("${cleanBase(serverUrl)}$path")
        val conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 10_000
            readTimeout = 15_000
            setRequestProperty("Accept", "application/json")
            if (!token.isNullOrBlank()) {
                setRequestProperty("Authorization", "Bearer $token")
            }
            if (body != null) {
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
            }
        }
        if (body != null) {
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use {
                it.write(body.toString())
                it.flush()
            }
        }
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: "{}"
        conn.disconnect()

        val parsed = runCatching { JSONObject(text) }.getOrDefault(JSONObject())
        if (code == 401) {
            throw UnauthorizedException(parsed.optString("error").ifBlank { "Session expired. Sign in again." })
        }
        if (code !in 200..299) {
            throw IllegalStateException(parsed.optString("error").ifBlank { "HTTP $code error" })
        }
        parsed
    }

    suspend fun getAuthStatus(serverUrl: String): Result<AdminAuthStatus> = runCatching {
        val o = requestJson(serverUrl, "/api/v1/admin/auth/status")
        AdminAuthStatus(
            mode = o.optString("mode", "unclaimed"),
            configured = o.optBoolean("configured", false),
            storage = o.optString("storage", "local-preview"),
            firebaseRtdbConfigured = o.optBoolean("firebaseRtdbConfigured", false),
            rtdbUrl = o.optString("rtdbUrl", "")
        )
    }

    suspend fun claimAdminPasscode(serverUrl: String, passcode: String): Result<String> = runCatching {
        val payload = JSONObject().put("passcode", passcode)
        val o = requestJson(serverUrl, "/api/v1/admin/auth/bootstrap", method = "POST", body = payload)
        o.getString("token")
    }

    suspend fun login(serverUrl: String, passcode: String): Result<String> = runCatching {
        val payload = JSONObject().put("passcode", passcode)
        val o = requestJson(serverUrl, "/api/v1/admin/auth/login", method = "POST", body = payload)
        o.getString("token")
    }

    suspend fun getOverview(serverUrl: String, token: String): Result<AdminOverview> = runCatching {
        val o = requestJson(serverUrl, "/api/v1/admin/overview", token = token)
        val u = o.optJSONObject("updateConfig") ?: JSONObject()
        val updateConfig = AdminUpdateConfig(
            updateEnabled = u.optBoolean("updateEnabled", false),
            forceUpdate = u.optBoolean("forceUpdate", false),
            latestVersionCode = u.optInt("latestVersionCode", 2),
            latestVersionName = u.optString("latestVersionName", "2.0.0"),
            minSupportedVersionCode = u.optInt("minSupportedVersionCode", 2),
            apkDownloadUrl = u.optString("apkDownloadUrl", ""),
            apkSha256 = u.optString("apkSha256", ""),
            changelog = u.optString("changelog", ""),
            updatedAt = u.optLong("updatedAt", 0L)
        )

        val themes = parseThemes(o.optJSONArray("remoteThemes") ?: JSONArray())
        val announcements = parseAnnouncements(o.optJSONArray("announcements") ?: JSONArray())

        val l = o.optJSONObject("links") ?: JSONObject()
        val links = AdminLinksConfig(
            rateAppUrl = l.optString("rateAppUrl"),
            shareAppText = l.optString("shareAppText"),
            shareAppUrl = l.optString("shareAppUrl"),
            telegramUrl = l.optString("telegramUrl"),
            whatsappUrl = l.optString("whatsappUrl"),
            updatedAt = l.optLong("updatedAt", 0L)
        )

        val crashesArr = o.optJSONArray("crashes") ?: JSONArray()
        val crashes = buildList {
            for (i in 0 until crashesArr.length()) {
                val c = crashesArr.optJSONObject(i) ?: continue
                add(
                    AdminCrashReport(
                        id = c.optString("id"),
                        appVersion = c.optString("appVersion"),
                        versionCode = c.optInt("versionCode"),
                        deviceModel = c.optString("deviceModel"),
                        androidVersion = c.optString("androidVersion"),
                        sdkInt = c.optInt("sdkInt"),
                        stackTrace = c.optString("stackTrace"),
                        resolved = c.optBoolean("resolved"),
                        createdAt = c.optLong("createdAt")
                    )
                )
            }
        }

        val fbArr = o.optJSONArray("feedback") ?: JSONArray()
        val feedback = buildList {
            for (i in 0 until fbArr.length()) {
                val f = fbArr.optJSONObject(i) ?: continue
                add(
                    AdminFeedbackItem(
                        id = f.optString("id"),
                        senderName = f.optString("senderName"),
                        contact = f.optString("contact"),
                        category = f.optString("category"),
                        message = f.optString("message"),
                        appVersion = f.optString("appVersion"),
                        deviceModel = f.optString("deviceModel"),
                        status = f.optString("status"),
                        createdAt = f.optLong("createdAt")
                    )
                )
            }
        }

        val audArr = o.optJSONArray("auditLogs") ?: JSONArray()
        val auditLogs = buildList {
            for (i in 0 until audArr.length()) {
                val a = audArr.optJSONObject(i) ?: continue
                add(
                    AdminAuditLogItem(
                        id = a.optString("id"),
                        action = a.optString("action"),
                        summary = a.optString("summary"),
                        createdAt = a.optLong("createdAt")
                    )
                )
            }
        }

        AdminOverview(
            revision = o.optLong("revision", 0L),
            storage = o.optString("storage", "local-preview"),
            firebaseRtdbConfigured = o.optBoolean("firebaseRtdbConfigured", false),
            rtdbUrl = o.optString("rtdbUrl", ""),
            updateConfig = updateConfig,
            remoteThemes = themes,
            announcements = announcements,
            links = links,
            crashes = crashes,
            feedback = feedback,
            auditLogs = auditLogs
        )
    }

    suspend fun saveUpdateConfig(
        serverUrl: String,
        token: String,
        cfg: AdminUpdateConfig
    ): Result<Boolean> = runCatching {
        val body = JSONObject().apply {
            put("updateEnabled", cfg.updateEnabled)
            put("forceUpdate", cfg.forceUpdate)
            put("latestVersionCode", cfg.latestVersionCode)
            put("latestVersionName", cfg.latestVersionName)
            put("minSupportedVersionCode", cfg.minSupportedVersionCode)
            put("apkDownloadUrl", cfg.apkDownloadUrl)
            put("apkSha256", cfg.apkSha256)
            put("changelog", cfg.changelog)
        }
        val res = requestJson(serverUrl, "/api/v1/admin/update-config", method = "PUT", token = token, body = body)
        res.optJSONObject("firebaseSync")?.optBoolean("synced", false) ?: false
    }

    suspend fun cancelUpdate(serverUrl: String, token: String): Result<Boolean> = runCatching {
        val res = requestJson(
            serverUrl,
            "/api/v1/admin/update-config/cancel",
            method = "POST",
            token = token,
            body = JSONObject()
        )
        res.optJSONObject("firebaseSync")?.optBoolean("synced", false) ?: false
    }

    suspend fun saveTheme(
        serverUrl: String,
        token: String,
        theme: AdminRemoteTheme
    ): Result<Unit> = runCatching {
        val body = JSONObject().apply {
            put("name", theme.name)
            put("slug", theme.slug)
            put("subtitle", theme.subtitle)
            put("bgTop", theme.bgTop)
            put("bgMid", theme.bgMid)
            put("bgBottom", theme.bgBottom)
            put("cardSurface", theme.cardSurface)
            put("solidSurface", theme.solidSurface)
            put("accent", theme.accent)
            put("accentSecondary", theme.accentSecondary)
            put("isFullSolid", theme.isFullSolid)
            put("enabled", theme.enabled)
            put("sortOrder", theme.sortOrder)
        }
        if (theme.id.isBlank()) {
            requestJson(serverUrl, "/api/v1/admin/themes", method = "POST", token = token, body = body)
        } else {
            requestJson(serverUrl, "/api/v1/admin/themes/${theme.id}", method = "PUT", token = token, body = body)
        }
        Unit
    }

    suspend fun deleteTheme(serverUrl: String, token: String, id: String): Result<Unit> = runCatching {
        requestJson(serverUrl, "/api/v1/admin/themes/$id", method = "DELETE", token = token)
        Unit
    }

    suspend fun saveAnnouncement(
        serverUrl: String,
        token: String,
        ann: AdminAnnouncement
    ): Result<Unit> = runCatching {
        val body = JSONObject().apply {
            put("title", ann.title)
            put("message", ann.message)
            put("severity", ann.severity)
            put("ctaLabel", ann.ctaLabel)
            put("ctaUrl", ann.ctaUrl)
            put("dismissible", ann.dismissible)
            put("active", ann.active)
        }
        if (ann.id.isBlank()) {
            requestJson(serverUrl, "/api/v1/admin/announcements", method = "POST", token = token, body = body)
        } else {
            requestJson(serverUrl, "/api/v1/admin/announcements/${ann.id}", method = "PUT", token = token, body = body)
        }
        Unit
    }

    suspend fun deleteAnnouncement(serverUrl: String, token: String, id: String): Result<Unit> = runCatching {
        requestJson(serverUrl, "/api/v1/admin/announcements/$id", method = "DELETE", token = token)
        Unit
    }

    suspend fun saveLinks(
        serverUrl: String,
        token: String,
        links: AdminLinksConfig
    ): Result<Unit> = runCatching {
        val body = JSONObject().apply {
            put("rateAppUrl", links.rateAppUrl)
            put("shareAppText", links.shareAppText)
            put("shareAppUrl", links.shareAppUrl)
            put("telegramUrl", links.telegramUrl)
            put("whatsappUrl", links.whatsappUrl)
        }
        requestJson(serverUrl, "/api/v1/admin/links", method = "PUT", token = token, body = body)
        Unit
    }

    suspend fun setCrashResolved(
        serverUrl: String,
        token: String,
        id: String,
        resolved: Boolean
    ): Result<Unit> = runCatching {
        requestJson(
            serverUrl,
            "/api/v1/admin/crashes/$id",
            method = "PATCH",
            token = token,
            body = JSONObject().put("resolved", resolved)
        )
        Unit
    }

    suspend fun deleteCrash(serverUrl: String, token: String, id: String): Result<Unit> = runCatching {
        requestJson(serverUrl, "/api/v1/admin/crashes/$id", method = "DELETE", token = token)
        Unit
    }

    suspend fun setFeedbackStatus(
        serverUrl: String,
        token: String,
        id: String,
        status: String
    ): Result<Unit> = runCatching {
        requestJson(
            serverUrl,
            "/api/v1/admin/feedback/$id",
            method = "PATCH",
            token = token,
            body = JSONObject().put("status", status)
        )
        Unit
    }

    suspend fun deleteFeedback(serverUrl: String, token: String, id: String): Result<Unit> = runCatching {
        requestJson(serverUrl, "/api/v1/admin/feedback/$id", method = "DELETE", token = token)
        Unit
    }

    suspend fun observeRealtimeSignals(
        serverUrl: String,
        rtdbUrl: String,
        onSignal: () -> Unit
    ) = withContext(Dispatchers.IO) {
        val cleanBase = cleanBase(serverUrl)
        val cleanRtdb = rtdbUrl.trim().trimEnd('/')
        val targetStream = if (cleanRtdb.startsWith("https://")) {
            "$cleanRtdb/vesper/public.json"
        } else {
            "$cleanBase/api/v1/client/stream"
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
                                line.startsWith("event:") -> currentEvent = line.removePrefix("event:").trim()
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
                // Reconnect smoothly
            } finally {
                runCatching { conn?.disconnect() }
            }
            delay(6_000L)
        }
    }

    private fun parseThemes(arr: JSONArray): List<AdminRemoteTheme> = buildList {
        for (i in 0 until arr.length()) {
            val t = arr.optJSONObject(i) ?: continue
            add(
                AdminRemoteTheme(
                    id = t.optString("id"),
                    slug = t.optString("slug"),
                    name = t.optString("name"),
                    subtitle = t.optString("subtitle"),
                    bgTop = t.optString("bgTop", "#121829"),
                    bgMid = t.optString("bgMid", "#090C14"),
                    bgBottom = t.optString("bgBottom", "#05060A"),
                    cardSurface = t.optString("cardSurface", "#192033"),
                    solidSurface = t.optString("solidSurface", "#161C2C"),
                    accent = t.optString("accent", "#E5A478"),
                    accentSecondary = t.optString("accentSecondary", "#60A5FA"),
                    isFullSolid = t.optBoolean("isFullSolid", false),
                    enabled = t.optBoolean("enabled", true),
                    sortOrder = t.optInt("sortOrder", 0),
                    updatedAt = t.optLong("updatedAt", 0L)
                )
            )
        }
    }

    private fun parseAnnouncements(arr: JSONArray): List<AdminAnnouncement> = buildList {
        for (i in 0 until arr.length()) {
            val a = arr.optJSONObject(i) ?: continue
            add(
                AdminAnnouncement(
                    id = a.optString("id"),
                    title = a.optString("title"),
                    message = a.optString("message"),
                    severity = a.optString("severity", "info"),
                    ctaLabel = a.optString("ctaLabel", ""),
                    ctaUrl = a.optString("ctaUrl", ""),
                    dismissible = a.optBoolean("dismissible", true),
                    active = a.optBoolean("active", true),
                    createdAt = a.optLong("createdAt", 0L),
                    updatedAt = a.optLong("updatedAt", 0L)
                )
            )
        }
    }
}
