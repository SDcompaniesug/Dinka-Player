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
    val albumsGridView: Boolean = true,
    val remoteThemeId: String? = null
)

data class DynamicColors(
    val primaryHex: Int,
    val secondaryHex: Int,
    val surfaceTintHex: Int
)

data class RemoteThemeConfig(
    val id: String,
    val slug: String,
    val name: String,
    val subtitle: String,
    val bgTopHex: String,
    val bgMidHex: String,
    val bgBottomHex: String,
    val cardSurfaceHex: String,
    val solidSurfaceHex: String,
    val accentHex: String,
    val accentSecondaryHex: String,
    val isFullSolid: Boolean,
    val isGlass: Boolean = false,
    val showTopSheen: Boolean = true,
    val isDynamic: Boolean = false,
    val enabled: Boolean = true
)

data class UpdateGateInfo(
    val updateEnabled: Boolean = false,
    val forceUpdate: Boolean = false,
    val latestVersionCode: Int = 2,
    val latestVersionName: String = "2.0.0",
    val minSupportedVersionCode: Int = 1,
    val apkDownloadUrl: String = "",
    val apkSha256: String = "",
    val expectedSignerSha256: String = "",
    val changelog: String = "",
    val updateDialogTitle: String = "A new release of Vesper Music is ready to download & install.",
    val updateDialogMessage: String = "An updated version is available. Download it to get the latest improvements.",
    val updatedAt: Long = 0L
)

data class ServerAnnouncement(
    val id: String,
    val title: String,
    val message: String,
    val severity: String = "info",
    val type: String = "announcement",
    val ctaLabel: String = "",
    val ctaUrl: String = "",
    val dismissible: Boolean = true,
    val updatedAt: Long = 0L
)

data class VesperNotificationItem(
    val id: String,
    val title: String,
    val message: String,
    val severity: String = "info",
    val ctaLabel: String = "",
    val ctaUrl: String = "",
    val type: String = "announcement",
    val receivedAt: Long = System.currentTimeMillis(),
    val isRead: Boolean = false
)

data class RemoteLinksConfig(
    val rateAppUrl: String = "https://play.google.com/store/apps/details?id=com.vesper.music",
    val shareAppText: String = "Listen to lossless offline music with Vesper Music!",
    val shareAppUrl: String = "https://t.me/androidcus",
    val telegramUrl: String = "https://t.me/androidcus",
    val whatsappUrl: String = "https://wa.me/+256708562567"
)

data class ServerBootstrapResult(
    val allowed: Boolean,
    val blocked: Boolean,
    val updateAvailable: Boolean,
    val sessionGrant: String?,
    val revision: Long,
    val rtdbUrl: String,
    val updateConfig: UpdateGateInfo,
    val remoteThemes: List<RemoteThemeConfig>,
    val announcements: List<ServerAnnouncement>,
    val links: RemoteLinksConfig
)
