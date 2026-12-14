package com.vesper.music.model

import android.net.Uri

enum class HomeTab(val label: String) {
    HOME("Home"),
    SONGS("Songs"),
    PLAYLISTS("Playlists"),
    FAVORITES("Favorites"),
    FOLDERS("Folders"),
    ARTISTS("Artists"),
    ALBUMS("Albums")
}

enum class SortOrder(val label: String) {
    DATE_DESC("Newest"),
    DATE_ASC("Oldest"),
    TITLE_ASC("Title A–Z")
}

enum class ThemeStyle(val label: String) {
    OBSIDIAN("Obsidian Dark"),
    GLASSIC("Pure Glassic"),
    MIDNIGHT_AURORA("Midnight Aurora"),
    SUNSET_EMBER("Sunset Ember"),
    EMERALD_ABYSS("Emerald Abyss"),
    CRIMSON_HORIZON("Crimson Horizon"),
    COBALT_HORIZON("Cobalt Horizon"),
    SOLID_PITCH("Pitch Black"),
    SOLID_SLATE("Graphite Slate"),
    SOLID_ESPRESSO("Espresso Cocoa"),
    DYNAMIC_ARTWORK("Dynamic Colors")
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
    val year: Int = 0,
    val dateAdded: Long = 0L
)

data class SongMetadataOverride(
    val title: String,
    val artist: String,
    val album: String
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
    val themeStyle: ThemeStyle = ThemeStyle.SOLID_PITCH,
    val dynamicColorsEnabled: Boolean = true,
    val customWallpaperPath: String? = null,
    val wallpaperBlurRadius: Float = 24f,
    val wallpaperDimAlpha: Float = 0.55f,
    val crossfadeSeconds: Int = 4,
    val gaplessEnabled: Boolean = true,
    val playbackSpeed: Float = 1.0f,
    val visualizerEnabled: Boolean = true,
    val waveProgressEnabled: Boolean = false,
    val artworkRotationEnabled: Boolean = false,
    val miniPlayerEnabled: Boolean = true,
    val resumeOnLaunch: Boolean = true,
    val pauseOnHeadsetDisconnect: Boolean = true,
    val librarySort: SortOrder = SortOrder.DATE_DESC,
    val foldersGridView: Boolean = true,
    val artistsGridView: Boolean = true,
    val albumsGridView: Boolean = true
)

data class DynamicColors(
    val primaryHex: Int,
    val secondaryHex: Int,
    val surfaceTintHex: Int
)
