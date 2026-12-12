package com.vesper.music.ui.screens

import androidx.compose.foundation.Canvas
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vesper.music.R
import com.vesper.music.model.AudioTrack
import com.vesper.music.model.SortOrder
import com.vesper.music.ui.components.AlbumArtImage
import com.vesper.music.ui.components.TrackRowItem
import com.vesper.music.ui.theme.LocalVesperPalette
import com.vesper.music.ui.theme.vesperGlassCard

@Composable
fun HomeScreen(
    tracks: List<AudioTrack>,
    recentIds: List<Long>,
    favoriteIds: Set<Long>,
    currentTrackId: Long?,
    spectrumBars: FloatArray,
    visualizerEnabled: Boolean,
    isPlaying: Boolean,
    sortOrder: SortOrder,
    onSortChange: (SortOrder) -> Unit,
    onPlayTracks: (List<AudioTrack>, Int) -> Unit,
    onToggleFavorite: (Long) -> Unit,
    onOpenSongMenu: (AudioTrack) -> Unit
) {
    val palette = LocalVesperPalette.current
    val recentTracks = recentIds.mapNotNull { id -> tracks.firstOrNull { it.id == id } }
    var showSortMenu by remember { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 104.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Slim wave-only visualizer (no label text, reduced height)
        if (visualizerEnabled && isPlaying) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .vesperGlassCard(16.dp)
                        .padding(horizontal = 12.dp, vertical = 8.dp)
                ) {
                    Canvas(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(30.dp)
                    ) {
                        val w = size.width
                        val h = size.height
                        val count = spectrumBars.size.coerceAtLeast(2)
                        val stepX = w / (count - 1).toFloat()

                        val wavePath = Path()
                        val fillPath = Path()

                        val firstY = h - (spectrumBars[0].coerceIn(0.05f, 1f) * h * 0.86f)
                        wavePath.moveTo(0f, firstY)
                        fillPath.moveTo(0f, h)
                        fillPath.lineTo(0f, firstY)

                        for (i in 1 until count) {
                            val prevX = (i - 1) * stepX
                            val prevY = h - (spectrumBars[i - 1].coerceIn(0.05f, 1f) * h * 0.86f)
                            val curX = i * stepX
                            val curY = h - (spectrumBars[i].coerceIn(0.05f, 1f) * h * 0.86f)
                            val midX = (prevX + curX) / 2f
                            wavePath.cubicTo(midX, prevY, midX, curY, curX, curY)
                            fillPath.cubicTo(midX, prevY, midX, curY, curX, curY)
                        }
                        fillPath.lineTo(w, h)
                        fillPath.close()

                        drawPath(
                            path = fillPath,
                            brush = Brush.verticalGradient(
                                colors = listOf(
                                    palette.accent.copy(alpha = 0.32f),
                                    Color.Transparent
                                )
                            )
                        )
                        drawPath(
                            path = wavePath,
                            color = palette.accent,
                            style = Stroke(width = 2.2.dp.toPx(), cap = StrokeCap.Round)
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

        // Your Library header + Date filter on the right
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = if (tracks.isEmpty()) "No Audio Found" else "Your Library (${tracks.size})",
                    color = palette.textPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.SemiBold
                )

                Box {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(palette.cardSurface)
                            .clickable { showSortMenu = true }
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_sort),
                            contentDescription = "Sort by date",
                            tint = palette.accent,
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = sortOrder.label,
                            color = palette.textSecondary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }

                    DropdownMenu(
                        expanded = showSortMenu,
                        onDismissRequest = { showSortMenu = false },
                        modifier = Modifier.background(palette.solidSurface)
                    ) {
                        SortOrder.entries.forEach { order ->
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        text = order.label,
                                        color = if (order == sortOrder) palette.accent else palette.textPrimary,
                                        fontWeight = if (order == sortOrder) FontWeight.SemiBold else FontWeight.Normal
                                    )
                                },
                                onClick = {
                                    showSortMenu = false
                                    onSortChange(order)
                                }
                            )
                        }
                    }
                }
            }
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
                        text = "No audio files detected yet. Allow audio permission or tap Rescan in Settings.",
                        color = palette.textSecondary,
                        fontSize = 13.sp,
                        lineHeight = 19.sp
                    )
                }
            }
        } else {
            items(tracks, key = { it.id }) { track ->
                TrackRowItem(
                    track = track,
                    isCurrent = track.id == currentTrackId,
                    isFavorite = track.id in favoriteIds,
                    onClick = {
                        val idx = tracks.indexOfFirst { it.id == track.id }.coerceAtLeast(0)
                        onPlayTracks(tracks, idx)
                    },
                    onToggleFavorite = { onToggleFavorite(track.id) },
                    onMoreClick = { onOpenSongMenu(track) }
                )
            }
        }
    }
}
