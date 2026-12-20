package com.vesper.music

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.ui.unit.dp
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import com.vesper.music.data.ApkDownloadState
import com.vesper.music.data.ApkUpdater
import com.vesper.music.data.BackendUrlResolver
import com.vesper.music.data.MediaStoreScanner
import com.vesper.music.data.PaletteExtractor
import com.vesper.music.data.PreferencesRepository
import com.vesper.music.data.VesperNotificationHelper
import com.vesper.music.data.VesperRemoteClient
import com.vesper.music.model.AudioTrack
import com.vesper.music.model.DynamicColors
import com.vesper.music.model.HomeTab
import com.vesper.music.model.LyricLine
import com.vesper.music.model.SongMetadataOverride
import com.vesper.music.model.SortOrder
import com.vesper.music.model.UpdateGateInfo
import com.vesper.music.model.UserPlaylist
import com.vesper.music.player.VesperPlayerController
import com.vesper.music.ui.components.BottomMiniPlayer
import com.vesper.music.ui.components.CategoryTabStrip
import com.vesper.music.ui.components.EditSongDialog
import com.vesper.music.ui.components.FirstLaunchPermissionDialog
import com.vesper.music.ui.components.SongActionsBottomSheet
import com.vesper.music.ui.components.TopBarHeader
import com.vesper.music.ui.components.UpdateGateOverlay
import com.vesper.music.ui.components.VesperSplashOverlay
import com.vesper.music.ui.components.formatDurationMs
import com.vesper.music.ui.screens.GroupedLibraryScreen
import com.vesper.music.ui.screens.HomeScreen
import com.vesper.music.ui.screens.NotificationsScreen
import com.vesper.music.ui.screens.NowPlayingScreen
import com.vesper.music.ui.screens.PlaylistsScreen
import com.vesper.music.ui.screens.SettingsScreen
import com.vesper.music.ui.screens.SongsScreen
import com.vesper.music.ui.theme.VesperBackdrop
import com.vesper.music.ui.theme.VesperMusicTheme
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private val latestIntentFlow = MutableStateFlow<Intent?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        runCatching { installSplashScreen() }
        super.onCreate(savedInstanceState)
        latestIntentFlow.value = intent
        enableEdgeToEdge()
        setContent {
            VesperMusicAppRoot(
                lifecycleOwner = this,
                latestIntentFlow = latestIntentFlow
            )
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        latestIntentFlow.value = intent
    }
}

private enum class ActiveScreen {
    LIBRARY, NOW_PLAYING, SETTINGS, NOTIFICATIONS
}

@Composable
private fun VesperMusicAppRoot(
    lifecycleOwner: LifecycleOwner,
    latestIntentFlow: MutableStateFlow<Intent?>
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val repo = remember { PreferencesRepository(context) }
    val playerController = remember { VesperPlayerController(context, scope) }

    var showSplash by remember { mutableStateOf(true) }
    var settings by remember { mutableStateOf(repo.loadSettings()) }
    var tracks by remember { mutableStateOf<List<AudioTrack>>(emptyList()) }
    var playlists by remember { mutableStateOf(repo.loadPlaylists()) }
    var recentIds by remember { mutableStateOf(repo.loadRecentTrackIds()) }
    var favoriteIds by remember { mutableStateOf(repo.loadFavoriteIds()) }
    var songOverrides by remember { mutableStateOf(repo.loadSongOverrides()) }
    var hiddenTrackIds by remember { mutableStateOf(repo.loadHiddenTrackIds()) }

    var selectedTab by remember { mutableStateOf(HomeTab.HOME) }
    var activeScreen by remember { mutableStateOf(ActiveScreen.LIBRARY) }
    var searchActive by remember { mutableStateOf(false) }
    var searchQuery by remember { mutableStateOf("") }

    var showPermissionDialog by remember { mutableStateOf(false) }
    var askedSystemPermission by remember { mutableStateOf(false) }
    var wallpaperBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var dynamicColors by remember {
        mutableStateOf(DynamicColors(0xFFE5A478.toInt(), 0xFF9C7BEA.toInt(), 0xFF1A1E2B.toInt()))
    }
    var activeLyrics by remember { mutableStateOf<List<LyricLine>>(emptyList()) }

    var playlistTargetTrack by remember { mutableStateOf<AudioTrack?>(null) }
    var bottomSheetTrack by remember { mutableStateOf<AudioTrack?>(null) }
    var editTargetTrack by remember { mutableStateOf<AudioTrack?>(null) }
    var detailsTargetTrack by remember { mutableStateOf<AudioTrack?>(null) }

    // Dynamic backend resolution from Firebase RTDB app_config/backend_base_url + cached fallback
    val deviceId = remember { repo.getOrCreateDeviceId() }
    var backendBaseUrl by remember { mutableStateOf(repo.loadCachedBackendUrl()) }
    var rtdbUrl by remember { mutableStateOf(repo.loadCachedRtdbUrl()) }
    var isUpdateBlocked by remember { mutableStateOf(repo.isServerGateLockedOffline()) }
    var serverUpdateInfo by remember { mutableStateOf(repo.loadCachedUpdateGateInfo()) }
    var optionalUpdateDismissed by remember { mutableStateOf(false) }
    var manualUpdateDialogRequested by remember { mutableStateOf(false) }
    var remoteThemes by remember { mutableStateOf(repo.loadRemoteThemes()) }
    var remoteLinks by remember { mutableStateOf(repo.loadRemoteLinks()) }

    val historyRevision by VesperNotificationHelper.historyRevision.collectAsState()
    var notificationItems by remember(historyRevision) { mutableStateOf(repo.loadNotificationItems()) }
    var hasUnreadNotifications by remember(historyRevision) { mutableStateOf(repo.hasUnreadNotifications()) }

    val apkDownloadState by ApkUpdater.state.collectAsState()
    val pendingIntent by latestIntentFlow.collectAsState()

    val currentTrack by playerController.currentTrack.collectAsState()
    val isPlaying by playerController.isPlaying.collectAsState()
    val positionMs by playerController.positionMs.collectAsState()
    val durationMs by playerController.durationMs.collectAsState()
    val shuffleEnabled by playerController.shuffleEnabled.collectAsState()
    val repeatMode by playerController.repeatMode.collectAsState()
    val spectrumBars by playerController.spectrumBars.collectAsState()
    val sleepRemaining by playerController.sleepRemainingMinutes.collectAsState()

    fun syncWithServer(overrideBaseUrl: String? = null) {
        scope.launch {
            val activeUrl = (overrideBaseUrl ?: backendBaseUrl)
                .ifBlank { BackendUrlResolver.resolveBackendUrl(context).orEmpty() }
            if (activeUrl.isNotBlank() && activeUrl != backendBaseUrl) {
                backendBaseUrl = activeUrl
            }
            if (!BackendUrlResolver.isValidHttpsUrl(activeUrl)) return@launch

            val savedToken = repo.loadFcmToken()
            if (savedToken.isNotBlank()) {
                VesperRemoteClient.registerDeviceToken(deviceId, savedToken, activeUrl)
            }

            VesperRemoteClient.uploadPendingCrashIfAny(context, activeUrl)
            VesperRemoteClient.bootstrap(context, deviceId, activeUrl).onSuccess { result ->
                if (result.rtdbUrl.isNotBlank()) {
                    rtdbUrl = result.rtdbUrl
                }
                repo.saveServerGateState(result.blocked, result.updateConfig, result.rtdbUrl)
                serverUpdateInfo = result.updateConfig

                if (result.blocked) {
                    isUpdateBlocked = true
                    optionalUpdateDismissed = false
                    playerController.pause()
                    VesperNotificationHelper.syncAnnouncementsToNotifications(context, result.announcements)
                    notificationItems = repo.loadNotificationItems()
                    hasUnreadNotifications = repo.hasUnreadNotifications()
                } else {
                    if (isUpdateBlocked) {
                        ApkUpdater.reset()
                    }
                    isUpdateBlocked = false
                    remoteThemes = result.remoteThemes
                    repo.saveRemoteThemes(result.remoteThemes)
                    remoteLinks = result.links
                    repo.saveRemoteLinks(result.links)

                    VesperNotificationHelper.syncAnnouncementsToNotifications(context, result.announcements)
                    notificationItems = repo.loadNotificationItems()
                    hasUnreadNotifications = repo.hasUnreadNotifications()

                    if (!result.updateAvailable && !manualUpdateDialogRequested) {
                        optionalUpdateDismissed = false
                    }
                    if (settings.remoteThemeId != null &&
                        result.remoteThemes.none { it.id == settings.remoteThemeId || it.slug == settings.remoteThemeId }
                    ) {
                        val reverted = settings.copy(remoteThemeId = null)
                        settings = reverted
                        repo.saveSettings(reverted)
                    }
                }
            }
        }
    }

    fun hasAudioPermission(): Boolean {
        val perm = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            Manifest.permission.READ_MEDIA_AUDIO
        } else {
            Manifest.permission.READ_EXTERNAL_STORAGE
        }
        return ContextCompat.checkSelfPermission(context, perm) == PackageManager.PERMISSION_GRANTED
    }

    fun hasNotificationPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    fun scanLibrary() {
        if (!hasAudioPermission()) return
        scope.launch {
            val scanned = MediaStoreScanner.scanDeviceAudio(
                context = context,
                overrides = songOverrides,
                hiddenIds = hiddenTrackIds
            )
            tracks = scanned
            playerController.syncLibrary(scanned)
        }
    }

    fun toggleFavorite(trackId: Long) {
        val next = if (trackId in favoriteIds) favoriteIds - trackId else favoriteIds + trackId
        favoriteIds = next
        repo.saveFavoriteIds(next)
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        val audioGranted = results.entries.any {
            (it.key == Manifest.permission.READ_MEDIA_AUDIO || it.key == Manifest.permission.READ_EXTERNAL_STORAGE) && it.value
        }
        if (audioGranted || hasAudioPermission()) {
            repo.markFirstLaunchPermissionAsked()
            showPermissionDialog = false
            scanLibrary()
        } else {
            showPermissionDialog = true
            Toast.makeText(
                context,
                "Storage permission is required to find and play your music.",
                Toast.LENGTH_SHORT
            ).show()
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

    // Handle notification tap intents (foreground & cold start)
    LaunchedEffect(pendingIntent) {
        val intent = pendingIntent ?: return@LaunchedEffect
        val openNotifs = intent.getBooleanExtra(VesperNotificationHelper.EXTRA_OPEN_NOTIFICATIONS, false)
        val openSettings = intent.getBooleanExtra(VesperNotificationHelper.EXTRA_OPEN_SETTINGS, false)
        val checkUpdate = intent.getBooleanExtra(VesperNotificationHelper.EXTRA_CHECK_UPDATE, false)
        if (openSettings) {
            activeScreen = ActiveScreen.SETTINGS
            intent.removeExtra(VesperNotificationHelper.EXTRA_OPEN_SETTINGS)
        } else if (openNotifs) {
            activeScreen = ActiveScreen.NOTIFICATIONS
            intent.removeExtra(VesperNotificationHelper.EXTRA_OPEN_NOTIFICATIONS)
        }
        if (checkUpdate) {
            optionalUpdateDismissed = false
            syncWithServer()
            intent.removeExtra(VesperNotificationHelper.EXTRA_CHECK_UPDATE)
        }
    }

    // Initialize Firebase, FCM topic, Media3 controller, permissions, and backend URL resolution
    LaunchedEffect(Unit) {
        VesperNotificationHelper.ensureChannel(context)
        runCatching {
            FirebaseApp.initializeApp(context)
            FirebaseMessaging.getInstance().subscribeToTopic(VesperNotificationHelper.TOPIC_ALL)
            FirebaseMessaging.getInstance().token.addOnSuccessListener { token ->
                if (!token.isNullOrBlank()) {
                    repo.saveFcmToken(token)
                    scope.launch {
                        val url = BackendUrlResolver.resolveBackendUrl(context)
                        if (!url.isNullOrBlank()) {
                            VesperRemoteClient.registerDeviceToken(deviceId, token, url)
                        }
                    }
                }
            }
        }

        playerController.connect { newTrack ->
            repo.pushRecentTrackId(newTrack.id)
            recentIds = repo.loadRecentTrackIds()
        }
        playerController.setCrossfadeSeconds(settings.crossfadeSeconds)

        val resolved = BackendUrlResolver.resolveBackendUrl(context)
        if (!resolved.isNullOrBlank()) {
            backendBaseUrl = resolved
            syncWithServer(resolved)
        }

        delay(1000L)
        showSplash = false

        val audioOk = hasAudioPermission()
        val notifOk = hasNotificationPermission()
        if (audioOk) {
            repo.markFirstLaunchPermissionAsked()
            showPermissionDialog = false
            scanLibrary()
        } else {
            showPermissionDialog = true
        }
        if (audioOk && !notifOk && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            permissionLauncher.launch(arrayOf(Manifest.permission.POST_NOTIFICATIONS))
        }
    }

    // Observe Firebase RTDB app_config/backend_base_url live updates
    DisposableEffect(Unit) {
        val unregisterUrlListener = BackendUrlResolver.observeBackendUrlChanges(context) { newUrl ->
            if (newUrl != backendBaseUrl) {
                backendBaseUrl = newUrl
                syncWithServer(newUrl)
            }
        }
        onDispose {
            unregisterUrlListener()
        }
    }

    // Real-time Firebase RTDB / Backend SSE connection so Force Update or Cancel Update reflects immediately
    LaunchedEffect(backendBaseUrl, rtdbUrl) {
        if (backendBaseUrl.isNotBlank() || rtdbUrl.isNotBlank()) {
            VesperRemoteClient.observeRealtimeSignals(
                baseUrl = backendBaseUrl,
                rtdbUrl = rtdbUrl
            ) {
                syncWithServer()
            }
        }
    }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                syncWithServer()
                if (showPermissionDialog && hasAudioPermission()) {
                    repo.markFirstLaunchPermissionAsked()
                    showPermissionDialog = false
                    scanLibrary()
                }
                val dlState = ApkUpdater.state.value
                if (dlState is ApkDownloadState.ReadyToInstall && dlState.needsUnknownSourcesPermission) {
                    val canInstall = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        context.packageManager.canRequestPackageInstalls()
                    } else true
                    if (canInstall) {
                        ApkUpdater.launchPackageInstaller(context, dlState.apkFile)
                    }
                }
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            currentTrack?.let { repo.saveLastTrack(it.id, positionMs) }
            playerController.release()
        }
    }

    LaunchedEffect(settings.customWallpaperPath, currentTrack?.id, settings.dynamicColorsEnabled) {
        val wpBmp = PaletteExtractor.loadWallpaperBitmap(context, settings.customWallpaperPath)
        wallpaperBitmap = wpBmp
        if (settings.dynamicColorsEnabled) {
            val sourceBmp = currentTrack?.let {
                PaletteExtractor.loadAlbumArtBitmap(context, it, 320)
            } ?: wpBmp
            dynamicColors = PaletteExtractor.extractColors(sourceBmp)
        }
    }

    LaunchedEffect(currentTrack?.id) {
        val track = currentTrack
        activeLyrics = if (track != null) {
            MediaStoreScanner.loadLyricsForTrack(context, track)
        } else {
            emptyList()
        }
    }

    BackHandler(enabled = showPermissionDialog) {
        (context as? Activity)?.finish()
    }

    BackHandler(enabled = activeScreen != ActiveScreen.LIBRARY && !showPermissionDialog) {
        activeScreen = ActiveScreen.LIBRARY
    }

    val sortedAndFilteredTracks = remember(tracks, searchQuery, settings.librarySort) {
        val q = searchQuery.trim().lowercase()
        val matched = if (q.isEmpty()) tracks
        else tracks.filter {
            it.title.lowercase().contains(q) ||
                it.artist.lowercase().contains(q) ||
                it.album.lowercase().contains(q) ||
                it.folder.lowercase().contains(q)
        }
        when (settings.librarySort) {
            SortOrder.DATE_DESC -> matched.sortedByDescending { it.dateAdded }
            SortOrder.DATE_ASC -> matched.sortedBy { it.dateAdded }
            SortOrder.TITLE_ASC -> matched.sortedBy { it.title.lowercase() }
        }
    }

    val favoriteTracks = remember(sortedAndFilteredTracks, favoriteIds) {
        sortedAndFilteredTracks.filter { it.id in favoriteIds }
    }

    VesperMusicTheme(
        settings = settings,
        dynamicColors = dynamicColors,
        remoteThemes = remoteThemes
    ) {
        VesperBackdrop(settings = settings, wallpaperBitmap = wallpaperBitmap) {
            when (activeScreen) {
                ActiveScreen.NOTIFICATIONS -> {
                    NotificationsScreen(
                        notifications = notificationItems,
                        onOpenUrl = { urlStr ->
                            runCatching {
                                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(urlStr)))
                            }
                        },
                        onMarkRead = { notifId ->
                            repo.markNotificationRead(notifId)
                            VesperNotificationHelper.notifyHistoryChanged()
                        },
                        onMarkAllRead = {
                            repo.markAllNotificationsRead()
                            VesperNotificationHelper.notifyHistoryChanged()
                        },
                        onOpenUpdateDialog = { item ->
                            repo.markNotificationRead(item.id)
                            VesperNotificationHelper.notifyHistoryChanged()
                            if (ApkUpdater.state.value is ApkDownloadState.Failed) {
                                ApkUpdater.reset()
                            }
                            if (serverUpdateInfo == null) {
                                serverUpdateInfo = UpdateGateInfo(
                                    updateEnabled = true,
                                    apkDownloadUrl = item.ctaUrl,
                                    updateDialogTitle = "New Update",
                                    updateDialogMessage = item.message
                                )
                            }
                            optionalUpdateDismissed = false
                            manualUpdateDialogRequested = true
                            syncWithServer()
                        },
                        onOpenThemeSettings = { activeScreen = ActiveScreen.SETTINGS },
                        onBack = { activeScreen = ActiveScreen.LIBRARY }
                    )
                }

                ActiveScreen.SETTINGS -> {
                    SettingsScreen(
                        settings = settings,
                        remoteThemes = remoteThemes,
                        remoteLinks = remoteLinks,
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
                        onRescanLibrary = {
                            hiddenTrackIds = emptySet()
                            repo.saveHiddenTrackIds(emptySet())
                            scanLibrary()
                            Toast.makeText(context, "Library rescanned", Toast.LENGTH_SHORT).show()
                        },
                        onSubmitFeedback = { sender, contact, cat, msg, cb ->
                            scope.launch {
                                val resolved = backendBaseUrl.ifBlank {
                                    BackendUrlResolver.resolveBackendUrl(context).orEmpty()
                                }
                                val res = VesperRemoteClient.submitFeedback(sender, contact, cat, msg, resolved)
                                cb(res.isSuccess, res.exceptionOrNull()?.message)
                            }
                        },
                        onBack = { activeScreen = ActiveScreen.LIBRARY }
                    )
                }

                ActiveScreen.NOW_PLAYING -> {
                    val active = currentTrack
                    if (active != null) {
                        NowPlayingScreen(
                            track = active,
                            isPlaying = isPlaying,
                            isFavorite = active.id in favoriteIds,
                            positionMs = positionMs,
                            durationMs = durationMs,
                            shuffleEnabled = shuffleEnabled,
                            repeatMode = repeatMode,
                            lyrics = activeLyrics,
                            playbackSpeed = settings.playbackSpeed,
                            sleepRemainingMinutes = sleepRemaining,
                            waveProgressEnabled = settings.waveProgressEnabled,
                            artworkRotationEnabled = settings.artworkRotationEnabled,
                            onBack = { activeScreen = ActiveScreen.LIBRARY },
                            onToggleFavorite = { toggleFavorite(active.id) },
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
                            onAddToPlaylistClick = { playlistTargetTrack = active },
                            onEditSongClick = { editTargetTrack = active }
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
                                hasUnreadNotifications = hasUnreadNotifications,
                                onToggleSearch = {
                                    searchActive = !searchActive
                                    if (!searchActive) searchQuery = ""
                                },
                                onSearchQueryChange = { searchQuery = it },
                                onOpenNotifications = {
                                    activeScreen = ActiveScreen.NOTIFICATIONS
                                },
                                onOpenSettings = { activeScreen = ActiveScreen.SETTINGS }
                            )

                            CategoryTabStrip(
                                selectedTab = selectedTab,
                                onSelectTab = { selectedTab = it }
                            )

                            Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                                when (selectedTab) {
                                    HomeTab.HOME -> HomeScreen(
                                        tracks = sortedAndFilteredTracks,
                                        recentIds = recentIds,
                                        favoriteIds = favoriteIds,
                                        currentTrackId = currentTrack?.id,
                                        spectrumBars = spectrumBars,
                                        visualizerEnabled = settings.visualizerEnabled,
                                        isPlaying = isPlaying,
                                        sortOrder = settings.librarySort,
                                        onSortChange = { order ->
                                            val next = settings.copy(librarySort = order)
                                            settings = next
                                            repo.saveSettings(next)
                                        },
                                        onPlayTracks = { list, idx ->
                                            playerController.playTracks(list, idx, settings.playbackSpeed)
                                        },
                                        onToggleFavorite = { toggleFavorite(it) },
                                        onOpenSongMenu = { bottomSheetTrack = it }
                                    )

                                    HomeTab.SONGS -> SongsScreen(
                                        tracks = sortedAndFilteredTracks,
                                        favoriteIds = favoriteIds,
                                        currentTrackId = currentTrack?.id,
                                        onPlayTracks = { list, idx ->
                                            playerController.playTracks(list, idx, settings.playbackSpeed)
                                        },
                                        onToggleFavorite = { toggleFavorite(it) },
                                        onOpenSongMenu = { bottomSheetTrack = it }
                                    )

                                    HomeTab.PLAYLISTS -> PlaylistsScreen(
                                        tracks = tracks,
                                        playlists = playlists,
                                        favoriteIds = favoriteIds,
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
                                        },
                                        onToggleFavorite = { toggleFavorite(it) },
                                        onOpenSongMenu = { bottomSheetTrack = it }
                                    )

                                    HomeTab.FAVORITES -> SongsScreen(
                                        tracks = favoriteTracks,
                                        favoriteIds = favoriteIds,
                                        currentTrackId = currentTrack?.id,
                                        emptyMessage = "No favorite songs yet. Tap the heart icon on any song.",
                                        onPlayTracks = { list, idx ->
                                            playerController.playTracks(list, idx, settings.playbackSpeed)
                                        },
                                        onToggleFavorite = { toggleFavorite(it) },
                                        onOpenSongMenu = { bottomSheetTrack = it }
                                    )

                                    HomeTab.FOLDERS -> GroupedLibraryScreen(
                                        tracks = sortedAndFilteredTracks,
                                        groupBy = "folder",
                                        favoriteIds = favoriteIds,
                                        currentTrackId = currentTrack?.id,
                                        isGridView = settings.foldersGridView,
                                        onToggleView = {
                                            val next = settings.copy(foldersGridView = !settings.foldersGridView)
                                            settings = next
                                            repo.saveSettings(next)
                                        },
                                        onPlayTracks = { list, idx ->
                                            playerController.playTracks(list, idx, settings.playbackSpeed)
                                        },
                                        onToggleFavorite = { toggleFavorite(it) },
                                        onOpenSongMenu = { bottomSheetTrack = it }
                                    )

                                    HomeTab.ARTISTS -> GroupedLibraryScreen(
                                        tracks = sortedAndFilteredTracks,
                                        groupBy = "artist",
                                        favoriteIds = favoriteIds,
                                        currentTrackId = currentTrack?.id,
                                        isGridView = settings.artistsGridView,
                                        onToggleView = {
                                            val next = settings.copy(artistsGridView = !settings.artistsGridView)
                                            settings = next
                                            repo.saveSettings(next)
                                        },
                                        onPlayTracks = { list, idx ->
                                            playerController.playTracks(list, idx, settings.playbackSpeed)
                                        },
                                        onToggleFavorite = { toggleFavorite(it) },
                                        onOpenSongMenu = { bottomSheetTrack = it }
                                    )

                                    HomeTab.ALBUMS -> GroupedLibraryScreen(
                                        tracks = sortedAndFilteredTracks,
                                        groupBy = "album",
                                        favoriteIds = favoriteIds,
                                        currentTrackId = currentTrack?.id,
                                        isGridView = settings.albumsGridView,
                                        onToggleView = {
                                            val next = settings.copy(albumsGridView = !settings.albumsGridView)
                                            settings = next
                                            repo.saveSettings(next)
                                        },
                                        onPlayTracks = { list, idx ->
                                            playerController.playTracks(list, idx, settings.playbackSpeed)
                                        },
                                        onToggleFavorite = { toggleFavorite(it) },
                                        onOpenSongMenu = { bottomSheetTrack = it }
                                    )
                                }
                            }
                        }

                        val active = currentTrack
                        if (active != null && settings.miniPlayerEnabled) {
                            Box(modifier = Modifier.align(Alignment.BottomCenter)) {
                                BottomMiniPlayer(
                                    track = active,
                                    isPlaying = isPlaying,
                                    artworkRotationEnabled = settings.artworkRotationEnabled,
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
                        val activity = context as? Activity
                        val audioPerm = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            Manifest.permission.READ_MEDIA_AUDIO
                        } else {
                            Manifest.permission.READ_EXTERNAL_STORAGE
                        }
                        val canShowRationale = activity != null &&
                            ActivityCompat.shouldShowRequestPermissionRationale(activity, audioPerm)
                        if (askedSystemPermission && !canShowRationale && !hasAudioPermission()) {
                            val intent = Intent(
                                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                                Uri.fromParts("package", context.packageName, null)
                            )
                            context.startActivity(intent)
                        } else {
                            askedSystemPermission = true
                            val perms = buildList {
                                add(audioPerm)
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                    add(Manifest.permission.POST_NOTIFICATIONS)
                                }
                            }.toTypedArray()
                            permissionLauncher.launch(perms)
                        }
                    }
                )
            }

            val sheetTrack = bottomSheetTrack
            if (sheetTrack != null) {
                SongActionsBottomSheet(
                    track = sheetTrack,
                    isFavorite = sheetTrack.id in favoriteIds,
                    onDismiss = { bottomSheetTrack = null },
                    onPlayNext = {
                        playerController.playNext(sheetTrack)
                        Toast.makeText(context, "Playing next", Toast.LENGTH_SHORT).show()
                    },
                    onAddToQueue = {
                        playerController.addToQueue(sheetTrack)
                        Toast.makeText(context, "Added to queue", Toast.LENGTH_SHORT).show()
                    },
                    onToggleFavorite = { toggleFavorite(sheetTrack.id) },
                    onAddToPlaylist = { playlistTargetTrack = sheetTrack },
                    onShareSong = {
                        val audioShare = Intent(Intent.ACTION_SEND).apply {
                            type = sheetTrack.mimeType.ifBlank { "audio/*" }
                            putExtra(Intent.EXTRA_STREAM, sheetTrack.contentUri)
                            putExtra(Intent.EXTRA_SUBJECT, sheetTrack.title)
                            putExtra(Intent.EXTRA_TEXT, "${sheetTrack.title} - ${sheetTrack.artist}")
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        }
                        val launched = runCatching {
                            context.startActivity(Intent.createChooser(audioShare, "Share ${sheetTrack.title}"))
                            true
                        }.getOrDefault(false)
                        if (!launched) {
                            val textShare = Intent(Intent.ACTION_SEND).apply {
                                type = "text/plain"
                                putExtra(Intent.EXTRA_SUBJECT, sheetTrack.title)
                                putExtra(Intent.EXTRA_TEXT, "${sheetTrack.title} - ${sheetTrack.artist}")
                            }
                            runCatching {
                                context.startActivity(Intent.createChooser(textShare, "Share ${sheetTrack.title}"))
                            }.onFailure {
                                Toast.makeText(context, "Unable to share this song", Toast.LENGTH_SHORT).show()
                            }
                        }
                    },
                    onEditSong = { editTargetTrack = sheetTrack },
                    onAudioDetails = { detailsTargetTrack = sheetTrack },
                    onRemoveSong = {
                        val nextHidden = hiddenTrackIds + sheetTrack.id
                        hiddenTrackIds = nextHidden
                        repo.saveHiddenTrackIds(nextHidden)
                        tracks = tracks.filterNot { it.id == sheetTrack.id }
                    }
                )
            }

            val editTrack = editTargetTrack
            if (editTrack != null) {
                EditSongDialog(
                    track = editTrack,
                    onDismiss = { editTargetTrack = null },
                    onSave = { newTitle, newArtist, newAlbum ->
                        val ov = SongMetadataOverride(newTitle, newArtist, newAlbum)
                        val nextMap = songOverrides + (editTrack.id to ov)
                        songOverrides = nextMap
                        repo.saveSongOverrides(nextMap)

                        val updatedTrack = editTrack.copy(
                            title = newTitle,
                            artist = newArtist,
                            album = newAlbum
                        )
                        tracks = tracks.map { if (it.id == editTrack.id) updatedTrack else it }
                        playerController.updateTrackInQueue(updatedTrack)
                        editTargetTrack = null
                        Toast.makeText(context, "Song updated", Toast.LENGTH_SHORT).show()
                    }
                )
            }

            val detailsTrack = detailsTargetTrack
            if (detailsTrack != null) {
                AlertDialog(
                    onDismissRequest = { detailsTargetTrack = null },
                    title = { Text("Song Details") },
                    text = {
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text("Title: ${detailsTrack.title}")
                            Text("Artist: ${detailsTrack.artist}")
                            Text("Album: ${detailsTrack.album}")
                            Text("Format: ${detailsTrack.formatLabel}")
                            Text("Duration: ${formatDurationMs(detailsTrack.durationMs)}")
                            Text("Folder: ${detailsTrack.folder}")
                        }
                    },
                    confirmButton = {
                        TextButton(onClick = { detailsTargetTrack = null }) { Text("Close") }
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

            val updateCfg = serverUpdateInfo
            val effectiveForce = isUpdateBlocked || (
                updateCfg != null &&
                    updateCfg.updateEnabled &&
                    updateCfg.forceUpdate &&
                    updateCfg.apkDownloadUrl.isNotBlank() &&
                    BuildConfig.APP_VERSION_CODE < maxOf(updateCfg.minSupportedVersionCode, updateCfg.latestVersionCode)
                )
            val showOptionalUpdate = updateCfg != null &&
                updateCfg.updateEnabled &&
                !effectiveForce &&
                (!optionalUpdateDismissed || manualUpdateDialogRequested) &&
                (BuildConfig.APP_VERSION_CODE < updateCfg.latestVersionCode || manualUpdateDialogRequested)

            val activeGateInfo = updateCfg ?: UpdateGateInfo(
                updateEnabled = effectiveForce,
                forceUpdate = effectiveForce
            )

            if (effectiveForce || showOptionalUpdate) {
                UpdateGateOverlay(
                    info = activeGateInfo,
                    isForced = effectiveForce,
                    downloadState = apkDownloadState,
                    onStartDownload = {
                        scope.launch {
                            ApkUpdater.downloadAndAutoInstall(
                                context = context,
                                downloadUrl = activeGateInfo.apkDownloadUrl,
                                expectedSha256 = activeGateInfo.apkSha256,
                                expectedSignerSha256 = activeGateInfo.expectedSignerSha256
                                    .ifBlank { BuildConfig.EXPECTED_SIGNING_SHA256 }
                            )
                        }
                    },
                    onInstallReadyApk = {
                        val ready = apkDownloadState as? ApkDownloadState.ReadyToInstall
                        if (ready != null) {
                            ApkUpdater.launchPackageInstaller(context, ready.apkFile)
                        }
                    },
                    onOpenUnknownSources = {
                        ApkUpdater.openUnknownSourcesSettings(context)
                    },
                    onDismissOptional = {
                        if (!effectiveForce) {
                            optionalUpdateDismissed = true
                            manualUpdateDialogRequested = false
                        }
                    }
                )
            }

            VesperSplashOverlay(visible = showSplash)
        }
    }
}
