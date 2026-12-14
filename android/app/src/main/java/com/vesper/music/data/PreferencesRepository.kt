package com.vesper.music.data

import android.content.Context
import android.net.Uri
import com.vesper.music.model.AppSettings
import com.vesper.music.model.SongMetadataOverride
import com.vesper.music.model.SortOrder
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
            albumsGridView = prefs.getBoolean("albums_grid_view", true)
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
}
