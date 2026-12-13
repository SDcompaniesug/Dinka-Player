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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vesper.music.R
import com.vesper.music.model.AudioTrack
import com.vesper.music.model.UserPlaylist
import com.vesper.music.ui.components.AlbumArtImage
import com.vesper.music.ui.components.TrackRowItem
import com.vesper.music.ui.theme.LocalVesperPalette
import com.vesper.music.ui.theme.vesperGlassCard
import com.vesper.music.ui.theme.vesperSoftGridCard

@Composable
fun SongsScreen(
    tracks: List<AudioTrack>,
    favoriteIds: Set<Long>,
    currentTrackId: Long?,
    emptyMessage: String = "No songs found in your library.",
    onPlayTracks: (List<AudioTrack>, Int) -> Unit,
    onToggleFavorite: (Long) -> Unit,
    onOpenSongMenu: (AudioTrack) -> Unit
) {
    val palette = LocalVesperPalette.current
    if (tracks.isEmpty()) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = emptyMessage,
                color = palette.textSecondary,
                fontSize = 14.sp
            )
        }
    } else {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 104.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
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

@Composable
fun PlaylistsScreen(
    tracks: List<AudioTrack>,
    playlists: List<UserPlaylist>,
    favoriteIds: Set<Long>,
    currentTrackId: Long?,
    onCreatePlaylist: (String) -> Unit,
    onDeletePlaylist: (String) -> Unit,
    onPlayTracks: (List<AudioTrack>, Int) -> Unit,
    onToggleFavorite: (Long) -> Unit,
    onOpenSongMenu: (AudioTrack) -> Unit
) {
    val palette = LocalVesperPalette.current
    var selectedPlaylist by remember { mutableStateOf<UserPlaylist?>(null) }
    var newName by remember { mutableStateOf("") }

    val activePlaylist = selectedPlaylist?.let { sel ->
        playlists.firstOrNull { it.id == sel.id }
    }

    if (activePlaylist != null) {
        val playlistTracks = activePlaylist.trackIds.mapNotNull { id ->
            tracks.firstOrNull { it.id == id }
        }
        Column(modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = { selectedPlaylist = null }) {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_back),
                            contentDescription = "Back",
                            tint = palette.textPrimary
                        )
                    }
                    Text(
                        text = activePlaylist.name,
                        color = palette.textPrimary,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
                if (playlistTracks.isNotEmpty()) {
                    Button(
                        onClick = { onPlayTracks(playlistTracks, 0) },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = palette.accent,
                            contentColor = Color(0xFF09090B)
                        )
                    ) {
                        Text("Play All", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            }

            LazyColumn(
                contentPadding = PaddingValues(bottom = 104.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                items(playlistTracks, key = { it.id }) { track ->
                    TrackRowItem(
                        track = track,
                        isCurrent = track.id == currentTrackId,
                        isFavorite = track.id in favoriteIds,
                        onClick = {
                            val idx = playlistTracks.indexOfFirst { it.id == track.id }.coerceAtLeast(0)
                            onPlayTracks(playlistTracks, idx)
                        },
                        onToggleFavorite = { onToggleFavorite(track.id) },
                        onMoreClick = { onOpenSongMenu(track) }
                    )
                }
            }
        }
    } else {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 104.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(42.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(palette.cardSurface)
                            .padding(horizontal = 14.dp),
                        contentAlignment = Alignment.CenterStart
                    ) {
                        if (newName.isEmpty()) {
                            Text(
                                text = "New playlist name...",
                                color = palette.textSecondary,
                                fontSize = 13.5.sp
                            )
                        }
                        BasicTextField(
                            value = newName,
                            onValueChange = { newName = it },
                            singleLine = true,
                            textStyle = TextStyle(
                                color = palette.textPrimary,
                                fontSize = 14.sp
                            ),
                            cursorBrush = SolidColor(palette.accent),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    Button(
                        onClick = {
                            val trimmed = newName.trim()
                            if (trimmed.isNotEmpty()) {
                                onCreatePlaylist(trimmed)
                                newName = ""
                            }
                        },
                        shape = RoundedCornerShape(14.dp),
                        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 0.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = palette.accent,
                            contentColor = Color(0xFF09090B)
                        ),
                        modifier = Modifier.height(42.dp)
                    ) {
                        Text("Create", fontSize = 13.5.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            }

            items(playlists, key = { it.id }) { pl ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .vesperGlassCard(16.dp)
                        .clickable { selectedPlaylist = pl }
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_playlist),
                        contentDescription = null,
                        tint = palette.accent,
                        modifier = Modifier.size(24.dp)
                    )
                    Spacer(modifier = Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = pl.name,
                            color = palette.textPrimary,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Medium
                        )
                        Text(
                            text = "${pl.trackIds.size} songs",
                            color = palette.textSecondary,
                            fontSize = 12.sp
                        )
                    }
                    IconButton(onClick = { onDeletePlaylist(pl.id) }) {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_close),
                            contentDescription = "Delete playlist",
                            tint = palette.textSecondary,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun GroupedLibraryScreen(
    tracks: List<AudioTrack>,
    groupBy: String, // "folder" | "artist" | "album"
    favoriteIds: Set<Long>,
    currentTrackId: Long?,
    isGridView: Boolean,
    onToggleView: () -> Unit,
    onPlayTracks: (List<AudioTrack>, Int) -> Unit,
    onToggleFavorite: (Long) -> Unit,
    onOpenSongMenu: (AudioTrack) -> Unit
) {
    val palette = LocalVesperPalette.current
    var selectedGroup by remember(groupBy) { mutableStateOf<String?>(null) }

    val grouped = remember(tracks, groupBy) {
        tracks.groupBy {
            when (groupBy) {
                "folder" -> it.folder
                "artist" -> it.artist
                else -> it.album
            }
        }.toSortedMap()
    }

    val activeKey = selectedGroup
    if (activeKey != null) {
        val groupTracks = grouped[activeKey].orEmpty()
        Column(modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = { selectedGroup = null }) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_back),
                        contentDescription = "Back",
                        tint = palette.textPrimary
                    )
                }
                Text(
                    text = activeKey,
                    color = palette.textPrimary,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            LazyColumn(
                contentPadding = PaddingValues(bottom = 104.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                items(groupTracks, key = { it.id }) { track ->
                    TrackRowItem(
                        track = track,
                        isCurrent = track.id == currentTrackId,
                        isFavorite = track.id in favoriteIds,
                        onClick = {
                            val idx = groupTracks.indexOfFirst { it.id == track.id }.coerceAtLeast(0)
                            onPlayTracks(groupTracks, idx)
                        },
                        onToggleFavorite = { onToggleFavorite(track.id) },
                        onMoreClick = { onOpenSongMenu(track) }
                    )
                }
            }
        }
    } else {
        val unitLabel = when (groupBy) {
            "folder" -> if (grouped.size == 1) "folder" else "folders"
            "artist" -> if (grouped.size == 1) "artist" else "artists"
            else -> if (grouped.size == 1) "album" else "albums"
        }

        Column(modifier = Modifier.fillMaxSize()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = "${grouped.size} $unitLabel",
                    color = palette.textSecondary,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium
                )
                IconButton(
                    onClick = onToggleView,
                    modifier = Modifier.size(36.dp)
                ) {
                    Icon(
                        painter = painterResource(
                            id = if (isGridView) R.drawable.ic_list else R.drawable.ic_grid
                        ),
                        contentDescription = if (isGridView) "List view" else "Grid view",
                        tint = palette.accent,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }

            if (isGridView) {
                LazyVerticalGrid(
                    columns = GridCells.Fixed(2),
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 104.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    items(grouped.keys.toList(), key = { it }) { key ->
                        val list = grouped[key].orEmpty()
                        val countText = if (list.size == 1) "1 song" else "${list.size} songs"
                        if (groupBy == "folder") {
                            Column(
                                modifier = Modifier
                                    .vesperSoftGridCard(16.dp)
                                    .clickable { selectedGroup = key }
                                    .padding(14.dp)
                            ) {
                                Icon(
                                    painter = painterResource(id = R.drawable.ic_folder),
                                    contentDescription = null,
                                    tint = palette.accent,
                                    modifier = Modifier.size(36.dp)
                                )
                                Spacer(modifier = Modifier.height(10.dp))
                                Text(
                                    text = key,
                                    color = palette.textPrimary,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = countText,
                                    color = palette.textSecondary,
                                    fontSize = 12.sp
                                )
                            }
                        } else if (groupBy == "artist") {
                            Column(
                                modifier = Modifier
                                    .vesperSoftGridCard(16.dp)
                                    .clickable { selectedGroup = key }
                                    .padding(12.dp)
                            ) {
                                AlbumArtImage(
                                    track = list.firstOrNull(),
                                    size = 132.dp,
                                    cornerRadius = 66.dp,
                                    modifier = Modifier.align(Alignment.CenterHorizontally)
                                )
                                Spacer(modifier = Modifier.height(10.dp))
                                Text(
                                    text = key,
                                    color = palette.textPrimary,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = countText,
                                    color = palette.textSecondary,
                                    fontSize = 12.sp
                                )
                            }
                        } else {
                            Column(
                                modifier = Modifier
                                    .vesperSoftGridCard(16.dp)
                                    .clickable { selectedGroup = key }
                                    .padding(10.dp)
                            ) {
                                AlbumArtImage(
                                    track = list.firstOrNull(),
                                    size = 148.dp,
                                    cornerRadius = 12.dp,
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Spacer(modifier = Modifier.height(8.dp))
                                Text(
                                    text = key,
                                    color = palette.textPrimary,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${list.firstOrNull()?.artist ?: ""} · $countText",
                                    color = palette.textSecondary,
                                    fontSize = 12.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 104.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    items(grouped.keys.toList(), key = { it }) { key ->
                        val list = grouped[key].orEmpty()
                        val countText = if (list.size == 1) "1 song" else "${list.size} songs"
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .clickable { selectedGroup = key }
                                .padding(horizontal = 8.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            when (groupBy) {
                                "folder" -> Icon(
                                    painter = painterResource(id = R.drawable.ic_folder),
                                    contentDescription = null,
                                    tint = palette.accent,
                                    modifier = Modifier.size(30.dp)
                                )
                                "artist" -> AlbumArtImage(
                                    track = list.firstOrNull(),
                                    size = 46.dp,
                                    cornerRadius = 23.dp
                                )
                                else -> AlbumArtImage(
                                    track = list.firstOrNull(),
                                    size = 46.dp,
                                    cornerRadius = 10.dp
                                )
                            }
                            Spacer(modifier = Modifier.width(14.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = key,
                                    color = palette.textPrimary,
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Medium,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = if (groupBy == "album") {
                                        "${list.firstOrNull()?.artist ?: ""} · $countText"
                                    } else {
                                        countText
                                    },
                                    color = palette.textSecondary,
                                    fontSize = 12.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
