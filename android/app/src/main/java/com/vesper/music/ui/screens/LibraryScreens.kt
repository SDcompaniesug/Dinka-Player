package com.vesper.music.ui.screens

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
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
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

@Composable
fun SongsScreen(
    tracks: List<AudioTrack>,
    currentTrackId: Long?,
    onPlayTracks: (List<AudioTrack>, Int) -> Unit,
    onAddToPlaylistRequest: (AudioTrack) -> Unit
) {
    val palette = LocalVesperPalette.current
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 104.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        items(tracks, key = { it.id }) { track ->
            TrackRowItem(
                track = track,
                isCurrent = track.id == currentTrackId,
                onClick = {
                    val idx = tracks.indexOfFirst { it.id == track.id }.coerceAtLeast(0)
                    onPlayTracks(tracks, idx)
                },
                trailingAction = {
                    IconButton(onClick = { onAddToPlaylistRequest(track) }) {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_add),
                            contentDescription = "Add to playlist",
                            tint = palette.textSecondary,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
            )
        }
    }
}

@Composable
fun PlaylistsScreen(
    tracks: List<AudioTrack>,
    playlists: List<UserPlaylist>,
    currentTrackId: Long?,
    onCreatePlaylist: (String) -> Unit,
    onDeletePlaylist: (String) -> Unit,
    onPlayTracks: (List<AudioTrack>, Int) -> Unit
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
                        onClick = {
                            val idx = playlistTracks.indexOfFirst { it.id == track.id }.coerceAtLeast(0)
                            onPlayTracks(playlistTracks, idx)
                        }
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
                    OutlinedTextField(
                        value = newName,
                        onValueChange = { newName = it },
                        placeholder = { Text("New playlist name...", fontSize = 13.sp) },
                        singleLine = true,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = palette.accent,
                            unfocusedBorderColor = palette.cardBorder,
                            focusedTextColor = palette.textPrimary,
                            unfocusedTextColor = palette.textPrimary
                        ),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.weight(1f)
                    )
                    Button(
                        onClick = {
                            val trimmed = newName.trim()
                            if (trimmed.isNotEmpty()) {
                                onCreatePlaylist(trimmed)
                                newName = ""
                            }
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = palette.accent,
                            contentColor = Color(0xFF09090B)
                        )
                    ) {
                        Text("Create", fontWeight = FontWeight.SemiBold)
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
    currentTrackId: Long?,
    onPlayTracks: (List<AudioTrack>, Int) -> Unit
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
                        onClick = {
                            val idx = groupTracks.indexOfFirst { it.id == track.id }.coerceAtLeast(0)
                            onPlayTracks(groupTracks, idx)
                        }
                    )
                }
            }
        }
    } else if (groupBy == "album") {
        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 104.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            items(grouped.keys.toList(), key = { it }) { albumName ->
                val list = grouped[albumName].orEmpty()
                Column(
                    modifier = Modifier
                        .vesperGlassCard(16.dp)
                        .clickable { selectedGroup = albumName }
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
                        text = albumName,
                        color = palette.textPrimary,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Medium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "${list.firstOrNull()?.artist ?: ""} · ${list.size} tracks",
                        color = palette.textSecondary,
                        fontSize = 12.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    } else {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 104.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            items(grouped.keys.toList(), key = { it }) { key ->
                val list = grouped[key].orEmpty()
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .vesperGlassCard(16.dp)
                        .clickable { selectedGroup = key }
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (groupBy == "folder") {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_folder),
                            contentDescription = null,
                            tint = palette.accent,
                            modifier = Modifier.size(26.dp)
                        )
                    } else {
                        AlbumArtImage(track = list.firstOrNull(), size = 44.dp, cornerRadius = 22.dp)
                    }
                    Spacer(modifier = Modifier.width(12.dp))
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
                            text = "${list.size} songs",
                            color = palette.textSecondary,
                            fontSize = 12.sp
                        )
                    }
                }
            }
        }
    }
}
