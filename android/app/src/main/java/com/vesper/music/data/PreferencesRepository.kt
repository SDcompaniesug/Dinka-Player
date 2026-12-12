package com.vesper.music.data

import android.content.Context
import android.net.Uri
import com.vesper.music.model.AppSettings
import com.vesper.music.model.ThemeStyle
import com.vesper.music.model.UserPlaylist
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

class PreferencesRepository(private val context: Context) {
    private val prefs = context.getSharedPreferences("vesper_music_prefs", Context.MODE_PRIVATE)

    fun hasCompletedFirstLaunchPermission(): Boolean =
        prefs.getBoolean("first_launch_permission_asked", false)

    fun markFirstLaunchPermissionAsked() {
        prefs.edit().putBoolean("first_launch_permission_asked", true).apply()
    }

    fun loadSettings(): AppSettings {
        val styleName = prefs.getString("theme_style", ThemeStyle.GLASSIC.name) ?: ThemeStyle.GLASSIC.name
        val style = runCatching { ThemeStyle.valueOf(styleName) }.getOrDefault(ThemeStyle.GLASSIC)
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
            minTrackSeconds = prefs.getInt("min_track_seconds", 10),
            resumeOnLaunch = prefs.getBoolean("resume_on_launch", true),
            pauseOnHeadsetDisconnect = prefs.getBoolean("pause_headset_disconnect", true)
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
            .putInt("min_track_seconds", settings.minTrackSeconds)
            .putBoolean("resume_on_launch", settings.resumeOnLaunch)
            .putBoolean("pause_headset_disconnect", settings.pauseOnHeadsetDisconnect)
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
}
