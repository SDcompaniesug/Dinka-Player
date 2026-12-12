package com.vesper.music.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vesper.music.model.AudioTrack
import com.vesper.music.ui.components.AlbumArtImage
import com.vesper.music.ui.components.TrackRowItem
import com.vesper.music.ui.theme.LocalVesperPalette
import com.vesper.music.ui.theme.vesperGlassCard

@Composable
fun HomeScreen(
    tracks: List<AudioTrack>,
    recentIds: List<Long>,
    currentTrackId: Long?,
    spectrumBars: FloatArray,
    visualizerEnabled: Boolean,
    isPlaying: Boolean,
    onPlayTracks: (List<AudioTrack>, Int) -> Unit
) {
    val palette = LocalVesperPalette.current
    val recentTracks = recentIds.mapNotNull { id -> tracks.firstOrNull { it.id == id } }
    val losslessTracks = tracks.filter { it.isLossless }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 104.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp)
    ) {
        if (visualizerEnabled && isPlaying) {
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .vesperGlassCard(18.dp)
                        .padding(14.dp)
                ) {
                    Text(
                        text = "Live Audio Spectrum",
                        color = palette.textSecondary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(44.dp),
                        horizontalArrangement = Arrangement.spacedBy(3.dp),
                        verticalAlignment = Alignment.Bottom
                    ) {
                        spectrumBars.forEach { level ->
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .height((44f * level).dp)
                                    .clip(RoundedCornerShape(topStart = 3.dp, topEnd = 3.dp))
                                    .background(palette.accent)
                            )
                        }
                    }
                }
            }
        }

        // Quick Library Summary Row
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .vesperGlassCard(16.dp)
                        .clickable {
                            if (tracks.isNotEmpty()) onPlayTracks(tracks.shuffled(), 0)
                        }
                        .padding(14.dp)
                ) {
                    Column {
                        Text(
                            text = "${tracks.size}",
                            color = palette.accent,
                            fontSize = 22.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Shuffle All Songs",
                            color = palette.textPrimary,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .vesperGlassCard(16.dp)
                        .clickable {
                            if (losslessTracks.isNotEmpty()) onPlayTracks(losslessTracks, 0)
                        }
                        .padding(14.dp)
                ) {
                    Column {
                        Text(
                            text = "${losslessTracks.size}",
                            color = palette.accentSecondary,
                            fontSize = 22.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Lossless Audio",
                            color = palette.textPrimary,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }
            }
        }

        if (recentTracks.isNotEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Recently Played",
                        color = palette.textPrimary,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        items(recentTracks, key = { it.id }) { track ->
                            Column(
                                modifier = Modifier
                                    .width(126.dp)
                                    .vesperGlassCard(16.dp)
                                    .clickable {
                                        val idx = tracks.indexOfFirst { it.id == track.id }.coerceAtLeast(0)
                                        onPlayTracks(tracks, idx)
                                    }
                                    .padding(10.dp)
                            ) {
                                AlbumArtImage(track = track, size = 106.dp, cornerRadius = 12.dp)
                                Spacer(modifier = Modifier.height(8.dp))
                                Text(
                                    text = track.title,
                                    color = palette.textPrimary,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Medium,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = track.artist,
                                    color = palette.textSecondary,
                                    fontSize = 11.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }
        }

        item {
            Text(
                text = if (tracks.isEmpty()) "No Audio Found" else "Your Library",
                color = palette.textPrimary,
                fontSize = 16.sp,
                fontWeight = FontWeight.SemiBold
            )
        }

        if (tracks.isEmpty()) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .vesperGlassCard(18.dp)
                        .padding(24.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "No audio files detected yet. If storage access was skipped on launch, allow audio permissions in Android Settings and re-scan in Vesper Settings.",
                        color = palette.textSecondary,
                        fontSize = 13.sp,
                        lineHeight = 19.sp
                    )
                }
            }
        } else {
            items(tracks.take(25), key = { it.id }) { track ->
                TrackRowItem(
                    track = track,
                    isCurrent = track.id == currentTrackId,
                    onClick = {
                        val idx = tracks.indexOfFirst { it.id == track.id }.coerceAtLeast(0)
                        onPlayTracks(tracks, idx)
                    }
                )
            }
        }
    }
}
