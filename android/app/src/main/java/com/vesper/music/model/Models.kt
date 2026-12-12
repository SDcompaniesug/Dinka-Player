package com.vesper.music.model

import android.net.Uri

enum class HomeTab(val label: String) {
    HOME("Home"),
    SONGS("Songs"),
    PLAYLISTS("Playlists"),
    FOLDERS("Folders"),
    ARTISTS("Artists"),
    ALBUMS("Albums")
}

enum class ThemeStyle(val label: String, val subtitle: String) {
    OBSIDIAN("Obsidian Dark", "Deep matte studio dark"),
    GLASSIC("Pure Glassic", "Real frosted translucent glass"),
    MIDNIGHT_AURORA("Midnight Aurora", "Indigo & violet gradient"),
    SUNSET_EMBER("Sunset Ember", "Warm amber & burgundy gradient"),
    EMERALD_ABYSS("Emerald Abyss", "Deep teal & slate gradient"),
    DYNAMIC_ARTWORK("Dynamic Colors", "Adapts live to cover & wallpaper")
}

enum class RepeatMode {
    OFF, ALL, ONE
}

data class AudioTrack(
    val id: Long,
    val title: String,
    val artist: String,
    val album: String,
    val albumId: Long,
    val folder: String,
    val filePath: String?,
    val durationMs: Long,
    val mimeType: String,
    val formatLabel: String,
    val isLossless: Boolean,
    val sizeBytes: Long,
    val contentUri: Uri,
    val albumArtUri: Uri,
    val year: Int = 0
)

data class UserPlaylist(
    val id: String,
    val name: String,
    val trackIds: List<Long>
)

data class LyricLine(
    val timeMs: Long,
    val text: String
)

data class AppSettings(
    val themeStyle: ThemeStyle = ThemeStyle.GLASSIC,
    val dynamicColorsEnabled: Boolean = true,
    val customWallpaperPath: String? = null,
    val wallpaperBlurRadius: Float = 24f,
    val wallpaperDimAlpha: Float = 0.55f,
    val crossfadeSeconds: Int = 4,
    val gaplessEnabled: Boolean = true,
    val playbackSpeed: Float = 1.0f,
    val visualizerEnabled: Boolean = true,
    val minTrackSeconds: Int = 10,
    val resumeOnLaunch: Boolean = true,
    val pauseOnHeadsetDisconnect: Boolean = true
)

data class DynamicColors(
    val primaryHex: Int,
    val secondaryHex: Int,
    val surfaceTintHex: Int
)
