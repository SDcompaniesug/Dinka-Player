package com.vesper.music.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vesper.music.R
import com.vesper.music.model.AudioTrack
import com.vesper.music.model.ServerAnnouncement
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
    announcements: List<ServerAnnouncement> = emptyList(),
    onDismissAnnouncement: (String) -> Unit = {},
    onOpenAnnouncementUrl: (String) -> Unit = {},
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
        // Frameless pro-grade mirrored live frequency spectrum (no card/box container)
        if (visualizerEnabled && isPlaying) {
            item {
                val barCount = 40
                val smoothed = remember { FloatArray(barCount) { 0.12f } }
                var frameTick by remember { mutableLongStateOf(0L) }

                LaunchedEffect(isPlaying, spectrumBars) {
                    if (!isPlaying) return@LaunchedEffect
                    while (true) {
                        withFrameNanos { now ->
                            for (i in 0 until barCount) {
                                val srcIdx = (i * spectrumBars.size) / barCount
                                val target = spectrumBars.getOrElse(srcIdx) { 0.1f }.coerceIn(0.08f, 1f)
                                val current = smoothed[i]
                                val rate = if (target > current) 0.34f else 0.18f
                                smoothed[i] = current + (target - current) * rate
                            }
                            frameTick = now
                        }
                    }
                }

                Canvas(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(36.dp)
                        .padding(top = 2.dp)
                ) {
                    @Suppress("UNUSED_EXPRESSION")
                    frameTick
                    val w = size.width
                    val h = size.height
                    val centerY = h / 2f
                    val slotWidth = w / barCount.toFloat()
                    val barWidth = (slotWidth * 0.46f).coerceIn(2.dp.toPx(), 4.dp.toPx())
                    val corner = CornerRadius(barWidth / 2f, barWidth / 2f)

                    // Subtle horizon centerline
                    drawLine(
                        color = palette.accent.copy(alpha = 0.14f),
                        start = Offset(0f, centerY),
                        end = Offset(w, centerY),
                        strokeWidth = 1.dp.toPx()
                    )

                    for (i in 0 until barCount) {
                        val tNorm = i.toFloat() / (barCount - 1).coerceAtLeast(1)
                        val edgeTaper = 1f - kotlin.math.abs(tNorm - 0.5f) * 1.15f
                        val alpha = (0.32f + edgeTaper.coerceIn(0f, 1f) * 0.68f)
                        val barColor = lerp(palette.accentSecondary, palette.accent, edgeTaper.coerceIn(0f, 1f))
                            .copy(alpha = alpha)

                        val barHeight = (smoothed[i] * h * 0.90f).coerceAtLeast(3.dp.toPx())
                        val x = i * slotWidth + (slotWidth - barWidth) / 2f
                        val y = centerY - barHeight / 2f

                        drawRoundRect(
                            color = barColor,
                            topLeft = Offset(x, y),
                            size = Size(barWidth, barHeight),
                            cornerRadius = corner
                        )
                    }
                }
            }
        }

        if (announcements.isNotEmpty()) {
            val topNotice = announcements.first()
            item(key = "announcement_${topNotice.id}") {
                val badgeColor = when (topNotice.severity) {
                    "warning" -> Color(0xFFF59E0B)
                    "release" -> Color(0xFF4ADE80)
                    else -> palette.accent
                }
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .vesperGlassCard(16.dp)
                        .border(
                            width = 1.dp,
                            color = badgeColor.copy(alpha = 0.35f),
                            shape = RoundedCornerShape(16.dp)
                        )
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_campaign),
                            contentDescription = null,
                            tint = badgeColor,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = topNotice.title,
                            color = palette.textPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.weight(1f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (topNotice.dismissible) {
                            IconButton(
                                onClick = { onDismissAnnouncement(topNotice.id) },
                                modifier = Modifier.size(26.dp)
                            ) {
                                Icon(
                                    painter = painterResource(id = R.drawable.ic_close),
                                    contentDescription = "Dismiss",
                                    tint = palette.textSecondary,
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                        }
                    }
                    Text(
                        text = topNotice.message,
                        color = palette.textSecondary,
                        fontSize = 12.5.sp,
                        lineHeight = 18.sp
                    )
                    if (topNotice.ctaLabel.isNotBlank() && topNotice.ctaUrl.isNotBlank()) {
                        Text(
                            text = topNotice.ctaLabel,
                            color = badgeColor,
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(badgeColor.copy(alpha = 0.14f))
                                .clickable { onOpenAnnouncementUrl(topNotice.ctaUrl) }
                                .padding(horizontal = 10.dp, vertical = 6.dp)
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
                            .vesperGlassCard(10.dp)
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
