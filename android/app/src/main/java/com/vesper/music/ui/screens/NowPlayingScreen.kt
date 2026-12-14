package com.vesper.music.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vesper.music.R
import com.vesper.music.model.AudioTrack
import com.vesper.music.model.LyricLine
import com.vesper.music.model.RepeatMode
import com.vesper.music.ui.components.AlbumArtImage
import com.vesper.music.ui.components.ContinuousSlideText
import com.vesper.music.ui.components.WaveProgressSlider
import com.vesper.music.ui.components.formatDurationMs
import com.vesper.music.ui.components.rememberArtworkRotationAngle
import com.vesper.music.ui.theme.LocalVesperPalette
import com.vesper.music.ui.theme.vesperGlassCard

@Composable
fun NowPlayingScreen(
    track: AudioTrack,
    isPlaying: Boolean,
    isFavorite: Boolean,
    positionMs: Long,
    durationMs: Long,
    shuffleEnabled: Boolean,
    repeatMode: RepeatMode,
    lyrics: List<LyricLine>,
    playbackSpeed: Float,
    sleepRemainingMinutes: Int?,
    waveProgressEnabled: Boolean,
    artworkRotationEnabled: Boolean,
    onBack: () -> Unit,
    onToggleFavorite: () -> Unit,
    onTogglePlay: () -> Unit,
    onSeekTo: (Long) -> Unit,
    onPrev: () -> Unit,
    onNext: () -> Unit,
    onToggleShuffle: () -> Unit,
    onCycleRepeat: () -> Unit,
    onSpeedChange: (Float) -> Unit,
    onSleepTimerSelect: (Int?) -> Unit,
    onAddToPlaylistClick: () -> Unit,
    onEditSongClick: () -> Unit
) {
    val palette = LocalVesperPalette.current
    var showOverflow by remember { mutableStateOf(false) }
    var showLyricsOverlay by remember { mutableStateOf(false) }
    var showDetailsDialog by remember { mutableStateOf(false) }
    var showSpeedDialog by remember { mutableStateOf(false) }
    var showSleepDialog by remember { mutableStateOf(false) }

    val safeDuration = durationMs.coerceAtLeast(1L)
    val sliderFraction = (positionMs.toFloat() / safeDuration.toFloat()).coerceIn(0f, 1f)
    val artworkRotation = rememberArtworkRotationAngle(
        enabled = artworkRotationEnabled,
        isPlaying = isPlaying,
        trackId = track.id
    )
    val menuSurfaceColor = if (palette.isGlass) Color(0xCC182034) else palette.solidSurface
    val dialogSurfaceColor = if (palette.isGlass) Color(0xE6182034) else palette.solidSurface

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(horizontal = 20.dp, vertical = 4.dp)
    ) {
        // Top Bar: small down chevron on left, overflow menu on right
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            IconButton(onClick = onBack) {
                Icon(
                    painter = painterResource(id = R.drawable.ic_chevron_down),
                    contentDescription = "Collapse player",
                    tint = palette.textPrimary,
                    modifier = Modifier.size(24.dp)
                )
            }

            Box {
                IconButton(onClick = { showOverflow = true }) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_more_vert),
                        contentDescription = "More options",
                        tint = palette.textPrimary
                    )
                }
                DropdownMenu(
                    expanded = showOverflow,
                    onDismissRequest = { showOverflow = false },
                    modifier = Modifier.background(menuSurfaceColor)
                ) {
                    DropdownMenuItem(
                        text = {
                            Text(
                                text = if (showLyricsOverlay) "Show Artwork" else "View Lyrics",
                                color = palette.textPrimary
                            )
                        },
                        onClick = {
                            showOverflow = false
                            showLyricsOverlay = !showLyricsOverlay
                        }
                    )
                    DropdownMenuItem(
                        text = { Text("Edit Song Info", color = palette.textPrimary) },
                        onClick = {
                            showOverflow = false
                            onEditSongClick()
                        }
                    )
                    DropdownMenuItem(
                        text = { Text("Add to Playlist", color = palette.textPrimary) },
                        onClick = {
                            showOverflow = false
                            onAddToPlaylistClick()
                        }
                    )
                    DropdownMenuItem(
                        text = { Text("Playback Speed (${playbackSpeed}x)", color = palette.textPrimary) },
                        onClick = {
                            showOverflow = false
                            showSpeedDialog = true
                        }
                    )
                    DropdownMenuItem(
                        text = {
                            Text(
                                text = if (sleepRemainingMinutes != null) {
                                    "Sleep Timer (${sleepRemainingMinutes}m)"
                                } else {
                                    "Sleep Timer"
                                },
                                color = palette.textPrimary
                            )
                        },
                        onClick = {
                            showOverflow = false
                            showSleepDialog = true
                        }
                    )
                    DropdownMenuItem(
                        text = { Text("Audio Details", color = palette.textPrimary) },
                        onClick = {
                            showOverflow = false
                            showDetailsDialog = true
                        }
                    )
                }
            }
        }

        BoxWithConstraints(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
        ) {
            val controlsEst = 212.dp
            val slack = (maxHeight - maxWidth - controlsEst).coerceAtLeast(16.dp)
            val topGap = minOf(24.dp, slack * 0.20f)
            val minSpaceForMidAndBottom = minOf(72.dp, slack * 0.65f).coerceAtLeast(28.dp)
            val squareSize = minOf(
                maxWidth,
                (maxHeight - controlsEst - topGap - minSpaceForMidAndBottom).coerceAtLeast(180.dp)
            )

            Column(
                modifier = Modifier.fillMaxSize(),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Spacer(modifier = Modifier.height(topGap))

                Box(
                    modifier = Modifier.fillMaxWidth(),
                    contentAlignment = Alignment.Center
                ) {
                    if (showLyricsOverlay) {
                        Box(
                            modifier = Modifier
                                .size(squareSize)
                                .vesperGlassCard(24.dp)
                                .padding(18.dp)
                        ) {
                            if (lyrics.isEmpty()) {
                                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                    Text(
                                        text = "No .lrc lyrics file found alongside this track.",
                                        color = palette.textSecondary,
                                        fontSize = 14.sp
                                    )
                                }
                            } else {
                                val activeIdx = lyrics.indexOfLast { it.timeMs in 0..positionMs }
                                LazyColumn(
                                    modifier = Modifier.fillMaxSize(),
                                    verticalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    itemsIndexed(lyrics) { idx, line ->
                                        val active = idx == activeIdx
                                        Text(
                                            text = line.text,
                                            color = if (active) palette.accent else palette.textSecondary,
                                            fontSize = if (active) 17.sp else 15.sp,
                                            fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal,
                                            modifier = Modifier.clickable(enabled = line.timeMs >= 0) {
                                                onSeekTo(line.timeMs)
                                            }
                                        )
                                    }
                                }
                            }
                        }
                    } else {
                        AlbumArtImage(
                            track = track,
                            size = squareSize,
                            cornerRadius = if (artworkRotationEnabled) (squareSize / 2f) else 22.dp,
                            maxDecodeSize = 720,
                            rotationDegrees = artworkRotation,
                            modifier = Modifier.size(squareSize)
                        )
                    }
                }

                Spacer(modifier = Modifier.weight(0.38f))

                // Bottom Metadata (Song name & favorite icon on exact same row; artist fixed below), Seek Bar & Transport
                Column(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clipToBounds()
                            ) {
                                ContinuousSlideText(
                                    text = track.title,
                                    color = palette.textPrimary,
                                    fontSize = 22.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    speedDpPerSec = 34f
                                )
                            }

                            Spacer(modifier = Modifier.width(10.dp))

                            IconButton(
                                onClick = onToggleFavorite,
                                modifier = Modifier.size(36.dp)
                            ) {
                                Icon(
                                    painter = painterResource(
                                        id = if (isFavorite) R.drawable.ic_heart_filled else R.drawable.ic_heart
                                    ),
                                    contentDescription = if (isFavorite) "Remove favorite" else "Favorite",
                                    tint = if (isFavorite) palette.accent else Color.White.copy(alpha = 0.85f),
                                    modifier = Modifier.size(24.dp)
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(2.dp))

                        Text(
                            text = track.artist,
                            color = palette.textSecondary,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Normal,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }

                    Spacer(modifier = Modifier.height(10.dp))

                    if (waveProgressEnabled) {
                        WaveProgressSlider(
                            progress = sliderFraction,
                            isPlaying = isPlaying,
                            activeColor = Color.White,
                            inactiveColor = Color.White.copy(alpha = 0.28f),
                            onProgressChange = { frac -> onSeekTo((frac * safeDuration).toLong()) },
                            modifier = Modifier.fillMaxWidth()
                        )
                    } else {
                        Slider(
                            value = sliderFraction,
                            onValueChange = { frac -> onSeekTo((frac * safeDuration).toLong()) },
                            colors = SliderDefaults.colors(
                                thumbColor = Color.White,
                                activeTrackColor = Color.White,
                                inactiveTrackColor = Color.White.copy(alpha = 0.28f)
                            ),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = formatDurationMs(positionMs),
                            color = palette.textSecondary,
                            fontSize = 12.sp
                        )
                        Text(
                            text = formatDurationMs(durationMs),
                            color = palette.textSecondary,
                            fontSize = 12.sp
                        )
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceEvenly,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        IconButton(onClick = onToggleShuffle) {
                            Icon(
                                painter = painterResource(id = R.drawable.ic_shuffle),
                                contentDescription = "Shuffle",
                                tint = if (shuffleEnabled) palette.accent else Color.White.copy(alpha = 0.85f),
                                modifier = Modifier.size(26.dp)
                            )
                        }

                        IconButton(onClick = onPrev) {
                            Icon(
                                painter = painterResource(id = R.drawable.ic_skip_prev),
                                contentDescription = "Previous",
                                tint = Color.White,
                                modifier = Modifier.size(30.dp)
                            )
                        }

                        Box(
                            modifier = Modifier
                                .size(68.dp)
                                .clip(CircleShape)
                                .background(Color.White.copy(alpha = 0.92f))
                                .clickable(onClick = onTogglePlay),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                painter = painterResource(
                                    id = if (isPlaying) R.drawable.ic_pause else R.drawable.ic_play
                                ),
                                contentDescription = if (isPlaying) "Pause" else "Play",
                                tint = Color(0xFF1A1E2B),
                                modifier = Modifier.size(32.dp)
                            )
                        }

                        IconButton(onClick = onNext) {
                            Icon(
                                painter = painterResource(id = R.drawable.ic_skip_next),
                                contentDescription = "Next",
                                tint = Color.White,
                                modifier = Modifier.size(30.dp)
                            )
                        }

                        IconButton(onClick = onCycleRepeat) {
                            Icon(
                                painter = painterResource(
                                    id = if (repeatMode == RepeatMode.ONE) R.drawable.ic_repeat_one else R.drawable.ic_repeat
                                ),
                                contentDescription = "Repeat",
                                tint = if (repeatMode != RepeatMode.OFF) palette.accent else Color.White.copy(alpha = 0.85f),
                                modifier = Modifier.size(26.dp)
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.weight(0.62f))
            }
        }
    }

    if (showDetailsDialog) {
        AlertDialog(
            onDismissRequest = { showDetailsDialog = false },
            shape = RoundedCornerShape(28.dp),
            containerColor = dialogSurfaceColor,
            titleContentColor = Color.White,
            textContentColor = Color(0xFFD4D4D8),
            title = { Text("Track Information") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("Title: ${track.title}")
                    Text("Artist: ${track.artist}")
                    Text("Album: ${track.album}")
                    Text("Format: ${track.formatLabel} (${if (track.isLossless) "Lossless" else "Compressed"})")
                    Text("Duration: ${formatDurationMs(track.durationMs)}")
                    Text("Folder: ${track.folder}")
                }
            },
            confirmButton = {
                TextButton(onClick = { showDetailsDialog = false }) {
                    Text("Close", color = palette.accent, fontWeight = FontWeight.SemiBold)
                }
            }
        )
    }

    if (showSpeedDialog) {
        AlertDialog(
            onDismissRequest = { showSpeedDialog = false },
            shape = RoundedCornerShape(28.dp),
            containerColor = dialogSurfaceColor,
            titleContentColor = Color.White,
            title = { Text("Playback Speed") },
            text = {
                Column {
                    listOf(0.75f, 0.9f, 1.0f, 1.15f, 1.25f, 1.5f, 2.0f).forEach { spd ->
                        TextButton(
                            onClick = {
                                onSpeedChange(spd)
                                showSpeedDialog = false
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = if (spd == 1.0f) "1.0x (Normal)" else "${spd}x",
                                color = if (spd == playbackSpeed) palette.accent else Color.White
                            )
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showSpeedDialog = false }) {
                    Text("Close", color = palette.accent, fontWeight = FontWeight.SemiBold)
                }
            }
        )
    }

    if (showSleepDialog) {
        AlertDialog(
            onDismissRequest = { showSleepDialog = false },
            shape = RoundedCornerShape(28.dp),
            containerColor = dialogSurfaceColor,
            titleContentColor = Color.White,
            title = { Text("Sleep Timer") },
            text = {
                Column {
                    listOf(null to "Off", 15 to "15 Minutes", 30 to "30 Minutes", 45 to "45 Minutes", 60 to "60 Minutes")
                        .forEach { (mins, label) ->
                            TextButton(
                                onClick = {
                                    onSleepTimerSelect(mins)
                                    showSleepDialog = false
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(label, color = Color.White)
                            }
                        }
                }
            },
            confirmButton = {
                TextButton(onClick = { showSleepDialog = false }) {
                    Text("Close", color = palette.accent, fontWeight = FontWeight.SemiBold)
                }
            }
        )
    }
}
