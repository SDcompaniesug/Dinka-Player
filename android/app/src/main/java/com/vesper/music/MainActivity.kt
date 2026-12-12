package com.vesper.music

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.vesper.music.data.MediaStoreScanner
import com.vesper.music.data.PaletteExtractor
import com.vesper.music.data.PreferencesRepository
import com.vesper.music.model.AudioTrack
import com.vesper.music.model.DynamicColors
import com.vesper.music.model.HomeTab
import com.vesper.music.model.LyricLine
import com.vesper.music.model.UserPlaylist
import com.vesper.music.player.VesperPlayerController
import com.vesper.music.ui.components.BottomMiniPlayer
import com.vesper.music.ui.components.CategoryTabStrip
import com.vesper.music.ui.components.FirstLaunchPermissionDialog
import com.vesper.music.ui.components.TopBarHeader
import com.vesper.music.ui.components.VesperSplashOverlay
import com.vesper.music.ui.screens.GroupedLibraryScreen
import com.vesper.music.ui.screens.HomeScreen
import com.vesper.music.ui.screens.NowPlayingScreen
import com.vesper.music.ui.screens.PlaylistsScreen
import com.vesper.music.ui.screens.SettingsScreen
import com.vesper.music.ui.screens.SongsScreen
import com.vesper.music.ui.theme.VesperBackdrop
import com.vesper.music.ui.theme.VesperMusicTheme
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        runCatching { installSplashScreen() }
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            VesperMusicAppRoot()
        }
    }
}

private enum class ActiveScreen {
    LIBRARY, NOW_PLAYING, SETTINGS
}

@Composable
private fun VesperMusicAppRoot() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val repo = remember { PreferencesRepository(context) }
    val playerController = remember { VesperPlayerController(context, scope) }

    var showSplash by remember { mutableStateOf(true) }
    var settings by remember { mutableStateOf(repo.loadSettings()) }
    var tracks by remember { mutableStateOf<List<AudioTrack>>(emptyList()) }
    var playlists by remember { mutableStateOf(repo.loadPlaylists()) }
    var recentIds by remember { mutableStateOf(repo.loadRecentTrackIds()) }

    var selectedTab by remember { mutableStateOf(HomeTab.HOME) }
    var activeScreen by remember { mutableStateOf(ActiveScreen.LIBRARY) }
    var searchActive by remember { mutableStateOf(false) }
    var searchQuery by remember { mutableStateOf("") }

    var showPermissionDialog by remember { mutableStateOf(false) }
    var wallpaperBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var dynamicColors by remember {
        mutableStateOf(DynamicColors(0xFFE5A478.toInt(), 0xFF9C7BEA.toInt(), 0xFF1A1E2B.toInt()))
    }
    var activeLyrics by remember { mutableStateOf<List<LyricLine>>(emptyList()) }
    var playlistTargetTrack by remember { mutableStateOf<AudioTrack?>(null) }

    val currentTrack by playerController.currentTrack.collectAsState()
    val isPlaying by playerController.isPlaying.collectAsState()
    val positionMs by playerController.positionMs.collectAsState()
    val durationMs by playerController.durationMs.collectAsState()
    val shuffleEnabled by playerController.shuffleEnabled.collectAsState()
    val repeatMode by playerController.repeatMode.collectAsState()
    val spectrumBars by playerController.spectrumBars.collectAsState()
    val sleepRemaining by playerController.sleepRemainingMinutes.collectAsState()

    fun hasAudioPermission(): Boolean {
        val perm = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            Manifest.permission.READ_MEDIA_AUDIO
        } else {
            Manifest.permission.READ_EXTERNAL_STORAGE
        }
        return ContextCompat.checkSelfPermission(context, perm) == PackageManager.PERMISSION_GRANTED
    }

    fun scanLibrary() {
        if (!hasAudioPermission()) return
        scope.launch {
            tracks = MediaStoreScanner.scanDeviceAudio(context, settings.minTrackSeconds)
        }
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        repo.markFirstLaunchPermissionAsked()
        showPermissionDialog = false
        val audioGranted = results.entries.any {
            (it.key == Manifest.permission.READ_MEDIA_AUDIO || it.key == Manifest.permission.READ_EXTERNAL_STORAGE) && it.value
        }
        if (audioGranted || hasAudioPermission()) {
            scanLibrary()
        }
    }

    val galleryPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri != null) {
            val savedPath = repo.copyWallpaperFromGallery(uri)
            if (savedPath != null) {
                val updated = settings.copy(customWallpaperPath = savedPath)
                settings = updated
                repo.saveSettings(updated)
            }
        }
    }

    // Connect Media3 controller & check 1st launch permission dialog
    LaunchedEffect(Unit) {
        playerController.connect { newTrack ->
            repo.pushRecentTrackId(newTrack.id)
            recentIds = repo.loadRecentTrackIds()
        }
        playerController.setCrossfadeSeconds(settings.crossfadeSeconds)

        delay(1200L)
        showSplash = false

        if (hasAudioPermission()) {
            scanLibrary()
        } else if (!repo.hasCompletedFirstLaunchPermission()) {
            showPermissionDialog = true
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            currentTrack?.let { repo.saveLastTrack(it.id, positionMs) }
            playerController.release()
        }
    }

    // Load custom wallpaper bitmap & extract dynamic colors live
    LaunchedEffect(settings.customWallpaperPath, currentTrack?.albumId, settings.dynamicColorsEnabled) {
        val wpBmp = PaletteExtractor.loadWallpaperBitmap(context, settings.customWallpaperPath)
        wallpaperBitmap = wpBmp
        if (settings.dynamicColorsEnabled) {
            val sourceBmp = currentTrack?.let {
                PaletteExtractor.loadAlbumArtBitmap(context, it.albumArtUri)
            } ?: wpBmp
            dynamicColors = PaletteExtractor.extractColors(sourceBmp)
        }
    }

    // Load synced lyrics for current track
    LaunchedEffect(currentTrack?.id) {
        val track = currentTrack
        activeLyrics = if (track != null) {
            MediaStoreScanner.loadLyricsForTrack(context, track)
        } else {
            emptyList()
        }
    }

    BackHandler(enabled = activeScreen != ActiveScreen.LIBRARY) {
        activeScreen = ActiveScreen.LIBRARY
    }

    val filteredTracks = remember(tracks, searchQuery) {
        val q = searchQuery.trim().lowercase()
        if (q.isEmpty()) tracks
        else tracks.filter {
            it.title.lowercase().contains(q) ||
                it.artist.lowercase().contains(q) ||
                it.album.lowercase().contains(q) ||
                it.folder.lowercase().contains(q)
        }
    }

    VesperMusicTheme(settings = settings, dynamicColors = dynamicColors) {
        VesperBackdrop(settings = settings, wallpaperBitmap = wallpaperBitmap) {
            when (activeScreen) {
                ActiveScreen.SETTINGS -> {
                    SettingsScreen(
                        settings = settings,
                        onUpdateSettings = { next ->
                            settings = next
                            repo.saveSettings(next)
                            playerController.setCrossfadeSeconds(next.crossfadeSeconds)
                        },
                        onPickWallpaper = { galleryPickerLauncher.launch("image/*") },
                        onClearWallpaper = {
                            repo.clearCustomWallpaper()
                            val next = settings.copy(customWallpaperPath = null)
                            settings = next
                            repo.saveSettings(next)
                        },
                        onRescanLibrary = { scanLibrary() },
                        onBack = { activeScreen = ActiveScreen.LIBRARY }
                    )
                }

                ActiveScreen.NOW_PLAYING -> {
                    val active = currentTrack
                    if (active != null) {
                        NowPlayingScreen(
                            track = active,
                            isPlaying = isPlaying,
                            positionMs = positionMs,
                            durationMs = durationMs,
                            shuffleEnabled = shuffleEnabled,
                            repeatMode = repeatMode,
                            lyrics = activeLyrics,
                            playbackSpeed = settings.playbackSpeed,
                            sleepRemainingMinutes = sleepRemaining,
                            onBack = { activeScreen = ActiveScreen.LIBRARY },
                            onTogglePlay = { playerController.togglePlayPause() },
                            onSeekTo = { playerController.seekTo(it) },
                            onPrev = { playerController.skipPrevious() },
                            onNext = { playerController.skipNext() },
                            onToggleShuffle = { playerController.toggleShuffle() },
                            onCycleRepeat = { playerController.cycleRepeat() },
                            onSpeedChange = { spd ->
                                val next = settings.copy(playbackSpeed = spd)
                                settings = next
                                repo.saveSettings(next)
                                playerController.setPlaybackSpeed(spd)
                            },
                            onSleepTimerSelect = { mins -> playerController.setSleepTimer(mins) },
                            onAddToPlaylistClick = { playlistTargetTrack = active }
                        )
                    } else {
                        activeScreen = ActiveScreen.LIBRARY
                    }
                }

                ActiveScreen.LIBRARY -> {
                    Box(modifier = Modifier.fillMaxSize()) {
                        Column(modifier = Modifier.fillMaxSize()) {
                            TopBarHeader(
                                searchActive = searchActive,
                                searchQuery = searchQuery,
                                onToggleSearch = {
                                    searchActive = !searchActive
                                    if (!searchActive) searchQuery = ""
                                },
                                onSearchQueryChange = { searchQuery = it },
                                onOpenSettings = { activeScreen = ActiveScreen.SETTINGS }
                            )

                            CategoryTabStrip(
                                selectedTab = selectedTab,
                                onSelectTab = { selectedTab = it }
                            )

                            Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                                when (selectedTab) {
                                    HomeTab.HOME -> HomeScreen(
                                        tracks = filteredTracks,
                                        recentIds = recentIds,
                                        currentTrackId = currentTrack?.id,
                                        spectrumBars = spectrumBars,
                                        visualizerEnabled = settings.visualizerEnabled,
                                        isPlaying = isPlaying,
                                        onPlayTracks = { list, idx ->
                                            playerController.playTracks(list, idx, settings.playbackSpeed)
                                        }
                                    )

                                    HomeTab.SONGS -> SongsScreen(
                                        tracks = filteredTracks,
                                        currentTrackId = currentTrack?.id,
                                        onPlayTracks = { list, idx ->
                                            playerController.playTracks(list, idx, settings.playbackSpeed)
                                        },
                                        onAddToPlaylistRequest = { playlistTargetTrack = it }
                                    )

                                    HomeTab.PLAYLISTS -> PlaylistsScreen(
                                        tracks = tracks,
                                        playlists = playlists,
                                        currentTrackId = currentTrack?.id,
                                        onCreatePlaylist = { name ->
                                            val next = playlists + UserPlaylist(
                                                id = "pl_${System.currentTimeMillis()}",
                                                name = name,
                                                trackIds = emptyList()
                                            )
                                            playlists = next
                                            repo.savePlaylists(next)
                                        },
                                        onDeletePlaylist = { id ->
                                            val next = playlists.filterNot { it.id == id }
                                            playlists = next
                                            repo.savePlaylists(next)
                                        },
                                        onPlayTracks = { list, idx ->
                                            playerController.playTracks(list, idx, settings.playbackSpeed)
                                        }
                                    )

                                    HomeTab.FOLDERS -> GroupedLibraryScreen(
                                        tracks = filteredTracks,
                                        groupBy = "folder",
                                        currentTrackId = currentTrack?.id,
                                        onPlayTracks = { list, idx ->
                                            playerController.playTracks(list, idx, settings.playbackSpeed)
                                        }
                                    )

                                    HomeTab.ARTISTS -> GroupedLibraryScreen(
                                        tracks = filteredTracks,
                                        groupBy = "artist",
                                        currentTrackId = currentTrack?.id,
                                        onPlayTracks = { list, idx ->
                                            playerController.playTracks(list, idx, settings.playbackSpeed)
                                        }
                                    )

                                    HomeTab.ALBUMS -> GroupedLibraryScreen(
                                        tracks = filteredTracks,
                                        groupBy = "album",
                                        currentTrackId = currentTrack?.id,
                                        onPlayTracks = { list, idx ->
                                            playerController.playTracks(list, idx, settings.playbackSpeed)
                                        }
                                    )
                                }
                            }
                        }

                        // Bottom Mini Player (no bottom navigation bar)
                        val active = currentTrack
                        if (active != null) {
                            Box(modifier = Modifier.align(Alignment.BottomCenter)) {
                                BottomMiniPlayer(
                                    track = active,
                                    isPlaying = isPlaying,
                                    onOpenNowPlaying = { activeScreen = ActiveScreen.NOW_PLAYING },
                                    onTogglePlay = { playerController.togglePlayPause() },
                                    onNext = { playerController.skipNext() }
                                )
                            }
                        }
                    }
                }
            }

            if (showPermissionDialog) {
                FirstLaunchPermissionDialog(
                    onGrantClick = {
                        val perms = buildList {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                add(Manifest.permission.READ_MEDIA_AUDIO)
                                add(Manifest.permission.POST_NOTIFICATIONS)
                            } else {
                                add(Manifest.permission.READ_EXTERNAL_STORAGE)
                            }
                        }.toTypedArray()
                        permissionLauncher.launch(perms)
                    },
                    onDismissClick = {
                        repo.markFirstLaunchPermissionAsked()
                        showPermissionDialog = false
                    }
                )
            }

            val targetTrack = playlistTargetTrack
            if (targetTrack != null) {
                AlertDialog(
                    onDismissRequest = { playlistTargetTrack = null },
                    title = { Text("Add to Playlist") },
                    text = {
                        Column {
                            if (playlists.isEmpty()) {
                                Text("Create a playlist in the Playlists tab first.")
                            } else {
                                playlists.forEach { pl ->
                                    TextButton(
                                        onClick = {
                                            val updated = playlists.map {
                                                if (it.id == pl.id && !it.trackIds.contains(targetTrack.id)) {
                                                    it.copy(trackIds = it.trackIds + targetTrack.id)
                                                } else it
                                            }
                                            playlists = updated
                                            repo.savePlaylists(updated)
                                            playlistTargetTrack = null
                                        },
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Text(pl.name)
                                    }
                                }
                            }
                        }
                    },
                    confirmButton = {
                        TextButton(onClick = { playlistTargetTrack = null }) { Text("Close") }
                    }
                )
            }

            VesperSplashOverlay(visible = showSplash)
        }
    }
}
