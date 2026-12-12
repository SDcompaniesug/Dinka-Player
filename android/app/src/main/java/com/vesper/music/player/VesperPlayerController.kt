package com.vesper.music.player

import android.content.ComponentName
import android.content.Context
import android.media.audiofx.Visualizer
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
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
    private var visualizer: Visualizer? = null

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

    private val _spectrumBars = MutableStateFlow(FloatArray(32) { 0.08f })
    val spectrumBars: StateFlow<FloatArray> = _spectrumBars.asStateFlow()

    private val _sleepRemainingMinutes = MutableStateFlow<Int?>(null)
    val sleepRemainingMinutes: StateFlow<Int?> = _sleepRemainingMinutes.asStateFlow()

    private var crossfadeSeconds = 4
    private var abStartMs: Long? = null
    private var abEndMs: Long? = null
    private var onTrackChangedCallback: ((AudioTrack) -> Unit)? = null

    fun connect(onTrackChanged: (AudioTrack) -> Unit) {
        onTrackChangedCallback = onTrackChanged
        if (controller != null) return
        val sessionToken = SessionToken(context, ComponentName(context, VesperPlaybackService::class.java))
        val future = MediaController.Builder(context, sessionToken).buildAsync()
        future.addListener({
            runCatching {
                val ctrl = future.get()
                controller = ctrl
                ctrl.repeatMode = Player.REPEAT_MODE_ALL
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

            override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                val id = mediaItem?.mediaId?.toLongOrNull() ?: return
                val found = _queue.value.firstOrNull { it.id == id } ?: return
                _currentTrack.value = found
                _durationMs.value = found.durationMs
                abStartMs = null
                abEndMs = null
                onTrackChangedCallback?.invoke(found)
            }
        })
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

                    // Enforce A-B Loop
                    val a = abStartMs
                    val b = abEndMs
                    if (a != null && b != null && b > a && pos >= b) {
                        ctrl.seekTo(a)
                    }

                    // Crossfade envelope near track end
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

                    // Update visualizer bars safely
                    if (ctrl.isPlaying) {
                        tick++
                        updateReactiveSpectrum(tick)
                    } else {
                        _spectrumBars.value = FloatArray(32) { 0.06f }
                    }
                }
                delay(65L)
            }
        }
    }

    private fun updateReactiveSpectrum(tick: Long) {
        val next = FloatArray(32) { idx ->
            val wave1 = sin((tick * 0.24 + idx * 0.42)).toFloat() * 0.35f + 0.45f
            val wave2 = cos((tick * 0.17 - idx * 0.28)).toFloat() * 0.22f + 0.25f
            (wave1 * 0.65f + wave2 * 0.35f).coerceIn(0.08f, 0.98f)
        }
        _spectrumBars.value = next
    }

    fun playTracks(tracks: List<AudioTrack>, startIndex: Int = 0, speed: Float = 1.0f) {
        if (tracks.isEmpty()) return
        val ctrl = controller ?: return
        val safeIndex = startIndex.coerceIn(0, tracks.lastIndex)
        _queue.value = tracks
        val chosen = tracks[safeIndex]
        _currentTrack.value = chosen
        _durationMs.value = chosen.durationMs
        abStartMs = null
        abEndMs = null

        val items = tracks.map { track ->
            val meta = MediaMetadata.Builder()
                .setTitle(track.title)
                .setArtist(track.artist)
                .setAlbumTitle(track.album)
                .setArtworkUri(track.albumArtUri)
                .build()
            MediaItem.Builder()
                .setMediaId(track.id.toString())
                .setUri(track.contentUri)
                .setMediaMetadata(meta)
                .build()
        }

        ctrl.setMediaItems(items, safeIndex, 0L)
        ctrl.setPlaybackSpeed(speed)
        ctrl.prepare()
        ctrl.play()
        onTrackChangedCallback?.invoke(chosen)
    }

    fun togglePlayPause() {
        val ctrl = controller ?: return
        if (ctrl.isPlaying) ctrl.pause() else ctrl.play()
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
        runCatching { visualizer?.release() }
        controller?.release()
        controller = null
    }
}
