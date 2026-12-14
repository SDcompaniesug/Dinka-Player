package com.vesper.music.player

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.vesper.music.data.PaletteExtractor
import com.vesper.music.model.AudioTrack
import com.vesper.music.model.RepeatMode
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlin.math.cos
import kotlin.math.sin

class VesperPlayerController(
    private val context: Context,
    private val scope: CoroutineScope
) {
    private var controller: MediaController? = null
    private var progressJob: Job? = null
    private var sleepJob: Job? = null

    private val _queue = MutableStateFlow<List<AudioTrack>>(emptyList())
    val queue: StateFlow<List<AudioTrack>> = _queue.asStateFlow()

    private val _currentTrack = MutableStateFlow<AudioTrack?>(null)
    val currentTrack: StateFlow<AudioTrack?> = _currentTrack.asStateFlow()

    private val _isPlaying = MutableStateFlow(false)
    val isPlaying: StateFlow<Boolean> = _isPlaying.asStateFlow()

    private val _positionMs = MutableStateFlow(0L)
    val positionMs: StateFlow<Long> = _positionMs.asStateFlow()

    private val _durationMs = MutableStateFlow(0L)
    val durationMs: StateFlow<Long> = _durationMs.asStateFlow()

    private val _shuffleEnabled = MutableStateFlow(false)
    val shuffleEnabled: StateFlow<Boolean> = _shuffleEnabled.asStateFlow()

    private val _repeatMode = MutableStateFlow(RepeatMode.ALL)
    val repeatMode: StateFlow<RepeatMode> = _repeatMode.asStateFlow()

    private val _spectrumBars = MutableStateFlow(FloatArray(40) { 0.08f })
    val spectrumBars: StateFlow<FloatArray> = _spectrumBars.asStateFlow()

    private val _sleepRemainingMinutes = MutableStateFlow<Int?>(null)
    val sleepRemainingMinutes: StateFlow<Int?> = _sleepRemainingMinutes.asStateFlow()

    private var crossfadeSeconds = 4
    private var abStartMs: Long? = null
    private var abEndMs: Long? = null
    private var libraryTracks: List<AudioTrack> = emptyList()
    private var onTrackChangedCallback: ((AudioTrack) -> Unit)? = null

    fun syncLibrary(tracks: List<AudioTrack>) {
        libraryTracks = tracks
        val ctrl = controller ?: return
        val playingId = ctrl.currentMediaItem?.mediaId?.toLongOrNull() ?: return
        val found = _queue.value.firstOrNull { it.id == playingId }
            ?: libraryTracks.firstOrNull { it.id == playingId }
        if (found != null) {
            _currentTrack.value = found
            _durationMs.value = ctrl.duration.takeIf { it > 0 } ?: found.durationMs
            _positionMs.value = ctrl.currentPosition.coerceAtLeast(0L)
            _isPlaying.value = ctrl.isPlaying
        }
    }

    fun connect(onTrackChanged: (AudioTrack) -> Unit) {
        onTrackChangedCallback = onTrackChanged
        if (controller != null) return
        val sessionToken = SessionToken(context, ComponentName(context, VesperPlaybackService::class.java))
        val future = MediaController.Builder(context, sessionToken).buildAsync()
        future.addListener({
            runCatching {
                val ctrl = future.get()
                controller = ctrl
                if (ctrl.repeatMode == Player.REPEAT_MODE_OFF && _repeatMode.value == RepeatMode.ALL) {
                    ctrl.repeatMode = Player.REPEAT_MODE_ALL
                }
                _isPlaying.value = ctrl.isPlaying
                _shuffleEnabled.value = ctrl.shuffleModeEnabled
                _repeatMode.value = when (ctrl.repeatMode) {
                    Player.REPEAT_MODE_OFF -> RepeatMode.OFF
                    Player.REPEAT_MODE_ONE -> RepeatMode.ONE
                    else -> RepeatMode.ALL
                }
                ctrl.currentMediaItem?.mediaId?.toLongOrNull()?.let { playingId ->
                    val found = _queue.value.firstOrNull { it.id == playingId }
                        ?: libraryTracks.firstOrNull { it.id == playingId }
                    if (found != null) {
                        _currentTrack.value = found
                        _durationMs.value = ctrl.duration.takeIf { it > 0 } ?: found.durationMs
                        _positionMs.value = ctrl.currentPosition.coerceAtLeast(0L)
                    }
                }
                attachListeners(ctrl)
                startProgressLoop()
            }
        }, ContextCompat.getMainExecutor(context))
    }

    private fun attachListeners(ctrl: MediaController) {
        ctrl.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(playing: Boolean) {
                _isPlaying.value = playing
            }

            override fun onShuffleModeEnabledChanged(shuffleModeEnabled: Boolean) {
                _shuffleEnabled.value = shuffleModeEnabled
            }

            override fun onRepeatModeChanged(repeatMode: Int) {
                _repeatMode.value = when (repeatMode) {
                    Player.REPEAT_MODE_OFF -> RepeatMode.OFF
                    Player.REPEAT_MODE_ONE -> RepeatMode.ONE
                    else -> RepeatMode.ALL
                }
            }

            override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                val id = mediaItem?.mediaId?.toLongOrNull() ?: return
                val found = _queue.value.firstOrNull { it.id == id }
                    ?: libraryTracks.firstOrNull { it.id == id }
                    ?: return
                _currentTrack.value = found
                _durationMs.value = ctrl.duration.takeIf { it > 0 } ?: found.durationMs
                _positionMs.value = ctrl.currentPosition.coerceAtLeast(0L)
                abStartMs = null
                abEndMs = null
                onTrackChangedCallback?.invoke(found)
                preloadAdjacentArtwork(ctrl)
            }
        })
    }

    private fun preloadAdjacentArtwork(ctrl: MediaController) {
        val currentIdx = ctrl.currentMediaItemIndex
        val q = _queue.value
        if (q.isEmpty()) return
        scope.launch {
            listOf(currentIdx - 1, currentIdx + 1).forEach { idx ->
                if (idx in q.indices && idx != ctrl.currentMediaItemIndex) {
                    val item = ctrl.getMediaItemAt(idx)
                    if (item.mediaMetadata.artworkData == null) {
                        val track = q[idx]
                        val art = PaletteExtractor.loadAlbumArtBytes(context, track, 512)
                        if (art != null && idx != ctrl.currentMediaItemIndex && idx < ctrl.mediaItemCount) {
                            runCatching {
                                ctrl.replaceMediaItem(idx, buildMediaItem(track, art))
                            }
                        }
                    }
                }
            }
        }
    }

    private fun startProgressLoop() {
        progressJob?.cancel()
        progressJob = scope.launch(Dispatchers.Main) {
            var tick = 0L
            while (true) {
                val ctrl = controller
                if (ctrl != null) {
                    val pos = ctrl.currentPosition.coerceAtLeast(0L)
                    val dur = ctrl.duration.takeIf { it > 0 } ?: (_currentTrack.value?.durationMs ?: 0L)
                    _positionMs.value = pos
                    _durationMs.value = dur

                    val a = abStartMs
                    val b = abEndMs
                    if (a != null && b != null && b > a && pos >= b) {
                        ctrl.seekTo(a)
                    }

                    if (crossfadeSeconds > 0 && dur > 4000L && ctrl.isPlaying) {
                        val remMs = dur - pos
                        val cfMs = crossfadeSeconds * 1000L
                        if (remMs in 1..cfMs) {
                            val ratio = remMs.toFloat() / cfMs.toFloat()
                            ctrl.volume = sin(ratio * Math.PI * 0.5).toFloat().coerceIn(0.05f, 1f)
                        } else if (pos < 1200L) {
                            val inRatio = (pos / 1200f).coerceIn(0f, 1f)
                            ctrl.volume = cos((1f - inRatio) * Math.PI * 0.5).toFloat().coerceIn(0.2f, 1f)
                        } else {
                            ctrl.volume = 1f
                        }
                    } else {
                        ctrl.volume = 1f
                    }

                    if (ctrl.isPlaying) {
                        tick++
                        updateReactiveSpectrum(tick)
                    } else {
                        _spectrumBars.value = FloatArray(40) { 0.06f }
                    }
                }
                delay(36L)
            }
        }
    }

    private fun updateReactiveSpectrum(tick: Long) {
        val t = tick * 0.085
        val center = 19.5
        val beatPulse = (0.72 + 0.28 * sin(t * 1.9) * cos(t * 0.7)).toFloat()
        val next = FloatArray(40) { idx ->
            val normDist = kotlin.math.abs(idx - center) / 20.0
            val envelope = (1.0 - normDist * normDist * 0.62).toFloat()
            val h1 = (sin(t * 2.3 + idx * 0.47) * 0.5 + 0.5).toFloat()
            val h2 = (cos(t * 3.7 - idx * 0.73) * 0.5 + 0.5).toFloat()
            val h3 = (sin(t * 5.9 + idx * 1.19) * 0.5 + 0.5).toFloat()
            val raw = (h1 * 0.45f + h2 * 0.35f + h3 * 0.20f) * beatPulse
            (0.10f + raw * 0.88f * envelope).coerceIn(0.08f, 1.0f)
        }
        _spectrumBars.value = next
    }

    private fun buildMediaItem(track: AudioTrack, artworkBytes: ByteArray? = null): MediaItem {
        val metaBuilder = MediaMetadata.Builder()
            .setTitle(track.title)
            .setArtist(track.artist)
            .setAlbumTitle(track.album)
            .setArtworkUri(track.albumArtUri)
        if (artworkBytes != null) {
            metaBuilder.setArtworkData(artworkBytes, MediaMetadata.PICTURE_TYPE_FRONT_COVER)
        }
        return MediaItem.Builder()
            .setMediaId(track.id.toString())
            .setUri(track.contentUri)
            .setMediaMetadata(metaBuilder.build())
            .build()
    }

    fun playTracks(tracks: List<AudioTrack>, startIndex: Int = 0, speed: Float = 1.0f) {
        if (tracks.isEmpty()) return
        val ctrl = controller ?: return
        val safeIndex = startIndex.coerceIn(0, tracks.lastIndex)
        libraryTracks = tracks
        _queue.value = tracks
        val chosen = tracks[safeIndex]
        _currentTrack.value = chosen
        _durationMs.value = chosen.durationMs
        abStartMs = null
        abEndMs = null

        runCatching {
            context.startService(Intent(context, VesperPlaybackService::class.java))
        }

        scope.launch {
            val prevIdx = (safeIndex - 1).takeIf { it >= 0 }
            val nextIdx = (safeIndex + 1).takeIf { it <= tracks.lastIndex }
            val artMap = mutableMapOf<Int, ByteArray?>()
            artMap[safeIndex] = PaletteExtractor.loadAlbumArtBytes(context, chosen, 512)
            if (prevIdx != null) {
                artMap[prevIdx] = PaletteExtractor.loadAlbumArtBytes(context, tracks[prevIdx], 512)
            }
            if (nextIdx != null) {
                artMap[nextIdx] = PaletteExtractor.loadAlbumArtBytes(context, tracks[nextIdx], 512)
            }

            val items = tracks.mapIndexed { index, track ->
                buildMediaItem(track, artMap[index])
            }
            ctrl.setMediaItems(items, safeIndex, 0L)
            ctrl.setPlaybackSpeed(speed)
            ctrl.prepare()
            ctrl.play()
            onTrackChangedCallback?.invoke(chosen)
        }
    }

    fun playNext(track: AudioTrack) {
        val ctrl = controller ?: return
        val currentQueue = _queue.value.toMutableList()
        if (currentQueue.isEmpty()) {
            playTracks(listOf(track), 0)
            return
        }
        val insertIndex = (ctrl.currentMediaItemIndex + 1).coerceIn(0, currentQueue.size)
        currentQueue.add(insertIndex, track)
        _queue.value = currentQueue
        scope.launch {
            val artBytes = PaletteExtractor.loadAlbumArtBytes(context, track, 512)
            ctrl.addMediaItem(insertIndex, buildMediaItem(track, artBytes))
        }
    }

    fun addToQueue(track: AudioTrack) {
        val ctrl = controller ?: return
        val currentQueue = _queue.value.toMutableList()
        if (currentQueue.isEmpty()) {
            playTracks(listOf(track), 0)
            return
        }
        currentQueue.add(track)
        _queue.value = currentQueue
        scope.launch {
            val artBytes = PaletteExtractor.loadAlbumArtBytes(context, track, 512)
            ctrl.addMediaItem(buildMediaItem(track, artBytes))
        }
    }

    fun updateTrackInQueue(updated: AudioTrack) {
        _queue.value = _queue.value.map { if (it.id == updated.id) updated else it }
        libraryTracks = libraryTracks.map { if (it.id == updated.id) updated else it }
        if (_currentTrack.value?.id == updated.id) {
            _currentTrack.value = updated
        }
    }

    fun togglePlayPause() {
        val ctrl = controller ?: return
        if (ctrl.isPlaying) ctrl.pause() else ctrl.play()
    }

    fun pause() {
        controller?.pause()
    }

    fun seekTo(ms: Long) {
        controller?.seekTo(ms.coerceAtLeast(0L))
        _positionMs.value = ms.coerceAtLeast(0L)
    }

    fun skipNext() {
        controller?.seekToNextMediaItem()
    }

    fun skipPrevious() {
        val ctrl = controller ?: return
        if (ctrl.currentPosition > 3500L) {
            ctrl.seekTo(0L)
        } else {
            ctrl.seekToPreviousMediaItem()
        }
    }

    fun toggleShuffle() {
        val next = !_shuffleEnabled.value
        _shuffleEnabled.value = next
        controller?.shuffleModeEnabled = next
    }

    fun cycleRepeat() {
        val next = when (_repeatMode.value) {
            RepeatMode.OFF -> RepeatMode.ALL
            RepeatMode.ALL -> RepeatMode.ONE
            RepeatMode.ONE -> RepeatMode.OFF
        }
        _repeatMode.value = next
        controller?.repeatMode = when (next) {
            RepeatMode.OFF -> Player.REPEAT_MODE_OFF
            RepeatMode.ALL -> Player.REPEAT_MODE_ALL
            RepeatMode.ONE -> Player.REPEAT_MODE_ONE
        }
    }

    fun setPlaybackSpeed(speed: Float) {
        controller?.setPlaybackSpeed(speed.coerceIn(0.5f, 2.0f))
    }

    fun setCrossfadeSeconds(seconds: Int) {
        crossfadeSeconds = seconds.coerceIn(0, 12)
    }

    fun setAbLoop(start: Long?, end: Long?) {
        abStartMs = start
        abEndMs = end
    }

    fun setSleepTimer(minutes: Int?) {
        sleepJob?.cancel()
        if (minutes == null || minutes <= 0) {
            _sleepRemainingMinutes.value = null
            return
        }
        _sleepRemainingMinutes.value = minutes
        sleepJob = scope.launch {
            var remaining = minutes * 60
            while (remaining > 0) {
                delay(1000L)
                remaining--
                _sleepRemainingMinutes.value = (remaining + 59) / 60
            }
            controller?.pause()
            _sleepRemainingMinutes.value = null
        }
    }

    fun release() {
        progressJob?.cancel()
        sleepJob?.cancel()
        controller?.release()
        controller = null
    }
}
