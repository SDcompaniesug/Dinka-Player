package com.vesper.music.data

import android.content.Context
import android.net.Uri
import com.vesper.music.BuildConfig
import com.vesper.music.model.AppSettings
import com.vesper.music.model.RemoteLinksConfig
import com.vesper.music.model.RemoteThemeConfig
import com.vesper.music.model.SongMetadataOverride
import com.vesper.music.model.SortOrder
import com.vesper.music.model.ThemeStyle
import com.vesper.music.model.UpdateGateInfo
import com.vesper.music.model.UserPlaylist
import com.vesper.music.model.VesperNotificationItem
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.UUID

class PreferencesRepository(private val context: Context) {
    private val prefs = context.getSharedPreferences("vesper_music_prefs", Context.MODE_PRIVATE)

    fun hasCompletedFirstLaunchPermission(): Boolean =
        prefs.getBoolean("first_launch_permission_asked", false)

    fun markFirstLaunchPermissionAsked() {
        prefs.edit().putBoolean("first_launch_permission_asked", true).apply()
    }

    fun loadSettings(): AppSettings {
        val styleName = prefs.getString("theme_style", ThemeStyle.SOLID_PITCH.name) ?: ThemeStyle.SOLID_PITCH.name
        val style = runCatching { ThemeStyle.valueOf(styleName) }.getOrDefault(ThemeStyle.SOLID_PITCH)
        val sortName = prefs.getString("library_sort", SortOrder.DATE_DESC.name) ?: SortOrder.DATE_DESC.name
        val sort = runCatching { SortOrder.valueOf(sortName) }.getOrDefault(SortOrder.DATE_DESC)
        return AppSettings(
            themeStyle = style,
            dynamicColorsEnabled = prefs.getBoolean("dynamic_colors", true),
            customWallpaperPath = prefs.getString("custom_wallpaper_path", null),
            wallpaperBlurRadius = prefs.getFloat("wallpaper_blur", 24f),
            wallpaperDimAlpha = prefs.getFloat("wallpaper_dim", 0.55f),
            crossfadeSeconds = prefs.getInt("crossfade_seconds", 4),
            gaplessEnabled = prefs.getBoolean("gapless_enabled", true),
            playbackSpeed = prefs.getFloat("playback_speed", 1.0f),
            visualizerEnabled = prefs.getBoolean("visualizer_enabled", true),
            waveProgressEnabled = prefs.getBoolean("wave_progress_enabled", false),
            artworkRotationEnabled = prefs.getBoolean("artwork_rotation_enabled", false),
            miniPlayerEnabled = prefs.getBoolean("mini_player_enabled", true),
            resumeOnLaunch = prefs.getBoolean("resume_on_launch", true),
            pauseOnHeadsetDisconnect = prefs.getBoolean("pause_headset_disconnect", true),
            librarySort = sort,
            foldersGridView = prefs.getBoolean("folders_grid_view", true),
            artistsGridView = prefs.getBoolean("artists_grid_view", true),
            albumsGridView = prefs.getBoolean("albums_grid_view", true),
            remoteThemeId = prefs.getString("remote_theme_id", null)
        )
    }

    fun saveSettings(settings: AppSettings) {
        prefs.edit()
            .putString("theme_style", settings.themeStyle.name)
            .putBoolean("dynamic_colors", settings.dynamicColorsEnabled)
            .putString("custom_wallpaper_path", settings.customWallpaperPath)
            .putFloat("wallpaper_blur", settings.wallpaperBlurRadius)
            .putFloat("wallpaper_dim", settings.wallpaperDimAlpha)
            .putInt("crossfade_seconds", settings.crossfadeSeconds)
            .putBoolean("gapless_enabled", settings.gaplessEnabled)
            .putFloat("playback_speed", settings.playbackSpeed)
            .putBoolean("visualizer_enabled", settings.visualizerEnabled)
            .putBoolean("wave_progress_enabled", settings.waveProgressEnabled)
            .putBoolean("artwork_rotation_enabled", settings.artworkRotationEnabled)
            .putBoolean("mini_player_enabled", settings.miniPlayerEnabled)
            .putBoolean("resume_on_launch", settings.resumeOnLaunch)
            .putBoolean("pause_headset_disconnect", settings.pauseOnHeadsetDisconnect)
            .putString("library_sort", settings.librarySort.name)
            .putBoolean("folders_grid_view", settings.foldersGridView)
            .putBoolean("artists_grid_view", settings.artistsGridView)
            .putBoolean("albums_grid_view", settings.albumsGridView)
            .putString("remote_theme_id", settings.remoteThemeId)
            .apply()
    }

    fun copyWallpaperFromGallery(sourceUri: Uri): String? {
        return runCatching {
            val outFile = File(context.filesDir, "vesper_custom_wallpaper.jpg")
            context.contentResolver.openInputStream(sourceUri)?.use { input ->
                FileOutputStream(outFile).use { output ->
                    input.copyTo(output)
                }
            }
            outFile.absolutePath
        }.getOrNull()
    }

    fun clearCustomWallpaper() {
        File(context.filesDir, "vesper_custom_wallpaper.jpg").delete()
    }

    fun loadFavoriteIds(): Set<Long> {
        val raw = prefs.getString("favorite_track_ids", "") ?: ""
        if (raw.isBlank()) return emptySet()
        return raw.split(",").mapNotNull { it.toLongOrNull() }.toSet()
    }

    fun saveFavoriteIds(ids: Set<Long>) {
        prefs.edit().putString("favorite_track_ids", ids.joinToString(",")).apply()
    }

    fun loadHiddenTrackIds(): Set<Long> {
        val raw = prefs.getString("hidden_track_ids", "") ?: ""
        if (raw.isBlank()) return emptySet()
        return raw.split(",").mapNotNull { it.toLongOrNull() }.toSet()
    }

    fun saveHiddenTrackIds(ids: Set<Long>) {
        prefs.edit().putString("hidden_track_ids", ids.joinToString(",")).apply()
    }

    fun loadSongOverrides(): Map<Long, SongMetadataOverride> {
        val raw = prefs.getString("song_overrides_json", null) ?: return emptyMap()
        return runCatching {
            val root = JSONObject(raw)
            buildMap {
                val keys = root.keys()
                while (keys.hasNext()) {
                    val key = keys.next()
                    val id = key.toLongOrNull() ?: continue
                    val obj = root.getJSONObject(key)
                    put(
                        id,
                        SongMetadataOverride(
                            title = obj.optString("title"),
                            artist = obj.optString("artist"),
                            album = obj.optString("album")
                        )
                    )
                }
            }
        }.getOrDefault(emptyMap())
    }

    fun saveSongOverrides(map: Map<Long, SongMetadataOverride>) {
        val root = JSONObject()
        map.forEach { (id, ov) ->
            val obj = JSONObject()
            obj.put("title", ov.title)
            obj.put("artist", ov.artist)
            obj.put("album", ov.album)
            root.put(id.toString(), obj)
        }
        prefs.edit().putString("song_overrides_json", root.toString()).apply()
    }

    fun loadPlaylists(): List<UserPlaylist> {
        val raw = prefs.getString("playlists_json", null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val obj = arr.getJSONObject(i)
                    val idsArr = obj.optJSONArray("trackIds") ?: JSONArray()
                    val ids = buildList {
                        for (j in 0 until idsArr.length()) {
                            add(idsArr.getLong(j))
                        }
                    }
                    add(
                        UserPlaylist(
                            id = obj.getString("id"),
                            name = obj.getString("name"),
                            trackIds = ids
                        )
                    )
                }
            }
        }.getOrDefault(emptyList())
    }

    fun savePlaylists(playlists: List<UserPlaylist>) {
        val arr = JSONArray()
        playlists.forEach { pl ->
            val obj = JSONObject()
            obj.put("id", pl.id)
            obj.put("name", pl.name)
            val idsArr = JSONArray()
            pl.trackIds.forEach { idsArr.put(it) }
            obj.put("trackIds", idsArr)
            arr.put(obj)
        }
        prefs.edit().putString("playlists_json", arr.toString()).apply()
    }

    fun loadRecentTrackIds(): List<Long> {
        val raw = prefs.getString("recent_track_ids", "") ?: ""
        if (raw.isBlank()) return emptyList()
        return raw.split(",").mapNotNull { it.toLongOrNull() }
    }

    fun pushRecentTrackId(trackId: Long) {
        val current = loadRecentTrackIds().filter { it != trackId }.toMutableList()
        current.add(0, trackId)
        val trimmed = current.take(15).joinToString(",")
        prefs.edit().putString("recent_track_ids", trimmed).apply()
    }

    fun saveLastTrack(trackId: Long, positionMs: Long) {
        prefs.edit()
            .putLong("last_track_id", trackId)
            .putLong("last_position_ms", positionMs)
            .apply()
    }

    fun loadLastTrackId(): Long = prefs.getLong("last_track_id", -1L)
    fun loadLastPositionMs(): Long = prefs.getLong("last_position_ms", 0L)

    fun getOrCreateDeviceId(): String {
        val existing = prefs.getString("vesper_device_id", null)
        if (!existing.isNullOrBlank()) return existing
        val created = "vesper_${UUID.randomUUID()}"
        prefs.edit().putString("vesper_device_id", created).apply()
        return created
    }

    fun saveResolvedBackendUrl(url: String) {
        if (url.isNotBlank()) {
            prefs.edit().putString("resolved_backend_base_url", url.trim().trimEnd('/')).apply()
        }
    }

    fun loadCachedBackendUrl(): String =
        prefs.getString("resolved_backend_base_url", "")?.trim().orEmpty()

    fun saveFcmToken(token: String) {
        prefs.edit().putString("fcm_registration_token", token).apply()
    }

    fun loadFcmToken(): String =
        prefs.getString("fcm_registration_token", "")?.trim().orEmpty()

    fun saveServerGateState(blocked: Boolean, info: UpdateGateInfo, rtdbUrl: String) {
        val obj = JSONObject().apply {
            put("updateEnabled", info.updateEnabled)
            put("forceUpdate", info.forceUpdate)
            put("latestVersionCode", info.latestVersionCode)
            put("latestVersionName", info.latestVersionName)
            put("minSupportedVersionCode", info.minSupportedVersionCode)
            put("apkDownloadUrl", info.apkDownloadUrl)
            put("apkSha256", info.apkSha256)
            put("expectedSignerSha256", info.expectedSignerSha256)
            put("changelog", info.changelog)
            put("updateDialogTitle", info.updateDialogTitle)
            put("updateDialogMessage", info.updateDialogMessage)
            put("updatedAt", info.updatedAt)
        }
        prefs.edit()
            .putBoolean("server_gate_blocked", blocked)
            .putInt("server_gate_min_version", info.minSupportedVersionCode)
            .putString("server_gate_info_json", obj.toString())
            .apply()
        if (rtdbUrl.isNotBlank()) {
            prefs.edit().putString("server_rtdb_url", rtdbUrl).apply()
        }
    }

    fun loadCachedRtdbUrl(): String =
        prefs.getString("server_rtdb_url", "")?.trim().orEmpty()

    fun isServerGateLockedOffline(): Boolean {
        val blocked = prefs.getBoolean("server_gate_blocked", false)
        val cached = loadCachedUpdateGateInfo()
        val minVer = prefs.getInt("server_gate_min_version", 1)
        val effectiveMin = if (cached?.forceUpdate == true) {
            maxOf(minVer, cached.latestVersionCode)
        } else {
            minVer
        }
        val activeForce = blocked ||
            (cached != null && cached.updateEnabled && cached.forceUpdate && cached.apkDownloadUrl.isNotBlank())
        return activeForce && BuildConfig.APP_VERSION_CODE < effectiveMin
    }

    fun loadCachedUpdateGateInfo(): UpdateGateInfo? {
        val raw = prefs.getString("server_gate_info_json", null) ?: return null
        return runCatching {
            val obj = JSONObject(raw)
            UpdateGateInfo(
                updateEnabled = obj.optBoolean("updateEnabled", false),
                forceUpdate = obj.optBoolean("forceUpdate", false),
                latestVersionCode = obj.optInt("latestVersionCode", BuildConfig.APP_VERSION_CODE),
                latestVersionName = obj.optString("latestVersionName", BuildConfig.APP_VERSION_NAME),
                minSupportedVersionCode = obj.optInt("minSupportedVersionCode", 1),
                apkDownloadUrl = obj.optString("apkDownloadUrl", ""),
                apkSha256 = obj.optString("apkSha256", ""),
                expectedSignerSha256 = if (obj.has("expectedSignerSha256") && !obj.isNull("expectedSignerSha256")) {
                    obj.optString("expectedSignerSha256", "")
                } else {
                    BuildConfig.EXPECTED_SIGNING_SHA256
                },
                changelog = obj.optString("changelog", ""),
                updateDialogTitle = obj.optString("updateDialogTitle")
                    .ifBlank { "A new release of Vesper Music is ready to download & install." },
                updateDialogMessage = obj.optString("updateDialogMessage")
                    .ifBlank { "An updated version is available. Download it to get the latest improvements." },
                updatedAt = obj.optLong("updatedAt", 0L)
            )
        }.getOrNull()
    }

    fun saveRemoteThemes(themes: List<RemoteThemeConfig>) {
        val arr = JSONArray()
        themes.forEach { t ->
            arr.put(
                JSONObject().apply {
                    put("id", t.id)
                    put("slug", t.slug)
                    put("name", t.name)
                    put("subtitle", t.subtitle)
                    put("bgTop", t.bgTopHex)
                    put("bgMid", t.bgMidHex)
                    put("bgBottom", t.bgBottomHex)
                    put("cardSurface", t.cardSurfaceHex)
                    put("solidSurface", t.solidSurfaceHex)
                    put("accent", t.accentHex)
                    put("accentSecondary", t.accentSecondaryHex)
                    put("isFullSolid", t.isFullSolid)
                    put("isGlass", t.isGlass)
                    put("showTopSheen", t.showTopSheen)
                    put("isDynamic", t.isDynamic)
                    put("enabled", t.enabled)
                }
            )
        }
        prefs.edit().putString("remote_themes_json", arr.toString()).apply()
    }

    fun loadRemoteThemes(): List<RemoteThemeConfig> {
        val raw = prefs.getString("remote_themes_json", null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        RemoteThemeConfig(
                            id = o.optString("id"),
                            slug = o.optString("slug"),
                            name = o.optString("name"),
                            subtitle = o.optString("subtitle"),
                            bgTopHex = o.optString("bgTop", "#121829"),
                            bgMidHex = o.optString("bgMid", "#090C14"),
                            bgBottomHex = o.optString("bgBottom", "#05060A"),
                            cardSurfaceHex = o.optString("cardSurface", "#192033"),
                            solidSurfaceHex = o.optString("solidSurface", "#161C2C"),
                            accentHex = o.optString("accent", "#E5A478"),
                            accentSecondaryHex = o.optString("accentSecondary", "#60A5FA"),
                            isFullSolid = o.optBoolean("isFullSolid", false),
                            isGlass = o.optBoolean("isGlass", false),
                            showTopSheen = o.optBoolean("showTopSheen", true),
                            isDynamic = o.optBoolean("isDynamic", false),
                            enabled = o.optBoolean("enabled", true)
                        )
                    )
                }
            }
        }.getOrDefault(emptyList())
    }

    fun saveRemoteLinks(links: RemoteLinksConfig) {
        val obj = JSONObject().apply {
            put("rateAppUrl", links.rateAppUrl)
            put("shareAppText", links.shareAppText)
            put("shareAppUrl", links.shareAppUrl)
            put("telegramUrl", links.telegramUrl)
            put("whatsappUrl", links.whatsappUrl)
        }
        prefs.edit().putString("remote_links_json", obj.toString()).apply()
    }

    fun loadRemoteLinks(): RemoteLinksConfig {
        val raw = prefs.getString("remote_links_json", null) ?: return RemoteLinksConfig()
        return runCatching {
            val o = JSONObject(raw)
            RemoteLinksConfig(
                rateAppUrl = o.optString("rateAppUrl").ifBlank { "https://play.google.com/store/apps/details?id=com.vesper.music" },
                shareAppText = o.optString("shareAppText").ifBlank { "Listen to lossless offline music with Vesper Music!" },
                shareAppUrl = o.optString("shareAppUrl").ifBlank { "https://t.me/androidcus" },
                telegramUrl = o.optString("telegramUrl").ifBlank { "https://t.me/androidcus" },
                whatsappUrl = o.optString("whatsappUrl").ifBlank { "https://wa.me/+256708562567" }
            )
        }.getOrDefault(RemoteLinksConfig())
    }

    fun loadNotificationItems(): List<VesperNotificationItem> {
        val raw = prefs.getString("notifications_history_json", null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        VesperNotificationItem(
                            id = o.optString("id"),
                            title = o.optString("title"),
                            message = o.optString("message"),
                            severity = o.optString("severity", "info"),
                            ctaLabel = o.optString("ctaLabel", ""),
                            ctaUrl = o.optString("ctaUrl", ""),
                            type = o.optString("type", "announcement"),
                            receivedAt = o.optLong("receivedAt", System.currentTimeMillis()),
                            isRead = o.optBoolean("isRead", false)
                        )
                    )
                }
            }
        }.getOrDefault(emptyList()).sortedByDescending { it.receivedAt }
    }

    fun saveNotificationItems(items: List<VesperNotificationItem>) {
        val arr = JSONArray()
        items.take(80).forEach { n ->
            arr.put(
                JSONObject().apply {
                    put("id", n.id)
                    put("title", n.title)
                    put("message", n.message)
                    put("severity", n.severity)
                    put("ctaLabel", n.ctaLabel)
                    put("ctaUrl", n.ctaUrl)
                    put("type", n.type)
                    put("receivedAt", n.receivedAt)
                    put("isRead", n.isRead)
                }
            )
        }
        prefs.edit().putString("notifications_history_json", arr.toString()).apply()
    }

    fun upsertNotification(item: VesperNotificationItem): Boolean {
        val current = loadNotificationItems().toMutableList()
        val existingIdx = current.indexOfFirst { it.id == item.id }
        val isNew = existingIdx < 0
        if (existingIdx >= 0) {
            val prev = current[existingIdx]
            current[existingIdx] = item.copy(isRead = prev.isRead)
        } else {
            current.add(0, item)
        }
        saveNotificationItems(current)
        return isNew
    }

    fun markNotificationRead(id: String) {
        val current = loadNotificationItems()
        val updated = current.map { if (it.id == id && !it.isRead) it.copy(isRead = true) else it }
        if (updated != current) {
            saveNotificationItems(updated)
        }
    }

    fun markAllNotificationsRead() {
        val updated = loadNotificationItems().map { if (it.isRead) it else it.copy(isRead = true) }
        saveNotificationItems(updated)
    }

    fun pruneNotificationsNotIn(activeServerIds: Set<String>): Boolean {
        val current = loadNotificationItems()
        val filtered = current.filter { it.id in activeServerIds }
        if (filtered.size != current.size) {
            saveNotificationItems(filtered)
            return true
        }
        return false
    }

    fun hasUnreadNotifications(): Boolean =
        loadNotificationItems().any { !it.isRead }

    fun loadSeenAnnouncementIds(): Set<String> {
        val raw = prefs.getString("seen_announcement_ids", "") ?: ""
        if (raw.isBlank()) return emptySet()
        return raw.split(",").filter { it.isNotBlank() }.toSet()
    }

    fun markAnnouncementSeen(id: String) {
        val next = loadSeenAnnouncementIds() + id
        prefs.edit().putString("seen_announcement_ids", next.joinToString(",")).apply()
    }

    fun loadDismissedAnnouncementIds(): Set<String> {
        val raw = prefs.getString("dismissed_announcement_ids", "") ?: ""
        if (raw.isBlank()) return emptySet()
        return raw.split(",").filter { it.isNotBlank() }.toSet()
    }

    fun dismissAnnouncement(id: String) {
        val next = loadDismissedAnnouncementIds() + id
        prefs.edit().putString("dismissed_announcement_ids", next.joinToString(",")).apply()
    }
}
