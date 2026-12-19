package com.vesper.music.ui.components

import android.graphics.Bitmap
import android.os.Build
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vesper.music.R
import com.vesper.music.data.PaletteExtractor
import com.vesper.music.model.AudioTrack
import com.vesper.music.model.HomeTab
import com.vesper.music.ui.theme.LocalVesperPalette
import kotlin.math.PI
import kotlin.math.roundToInt
import kotlin.math.sin

@Composable
fun VesperSplashOverlay(visible: Boolean) {
    AnimatedVisibility(
        visible = visible,
        enter = fadeIn(),
        exit = fadeOut()
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color(0xFF0B0D14)),
            contentAlignment = Alignment.Center
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Image(
                    painter = painterResource(id = R.drawable.splash_icon),
                    contentDescription = "Vesper Music",
                    modifier = Modifier
                        .size(108.dp)
                        .clip(RoundedCornerShape(26.dp))
                )
                Spacer(modifier = Modifier.height(18.dp))
                Text(
                    text = "Vesper Music",
                    color = Color.White,
                    fontSize = 24.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }
    }
}

@Composable
fun FirstLaunchPermissionDialog(
    onGrantClick: () -> Unit
) {
    val palette = LocalVesperPalette.current
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(palette.backgroundTop, palette.backgroundBottom)
                )
            )
            .clickable(enabled = true, onClick = {})
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(horizontal = 24.dp, vertical = 20.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Spacer(modifier = Modifier.height(16.dp))

            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.padding(top = 12.dp)
            ) {
                Image(
                    painter = painterResource(id = R.drawable.splash_icon),
                    contentDescription = "Vesper Music",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(96.dp)
                        .clip(CircleShape)
                )
                Spacer(modifier = Modifier.height(22.dp))
                Text(
                    text = "Vesper Music",
                    color = palette.accent,
                    fontSize = 27.sp,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "Your music, beautifully organized",
                    color = palette.textSecondary,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Normal
                )
            }

            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 12.dp)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(28.dp))
                        .background(palette.solidSurface)
                        .padding(horizontal = 24.dp, vertical = 26.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(50.dp)
                            .clip(CircleShape)
                            .background(palette.accent.copy(alpha = 0.18f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_lock),
                            contentDescription = null,
                            tint = palette.accent,
                            modifier = Modifier.size(22.dp)
                        )
                    }

                    Spacer(modifier = Modifier.height(20.dp))

                    Text(
                        text = "Access your music",
                        color = palette.textPrimary,
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Bold
                    )

                    Spacer(modifier = Modifier.height(10.dp))

                    Text(
                        text = "Vesper Music needs access to your device storage and notifications to find and play the music you already have. Nothing is uploaded — everything stays on your device.",
                        color = palette.textSecondary,
                        fontSize = 14.sp,
                        lineHeight = 21.sp
                    )

                    Spacer(modifier = Modifier.height(24.dp))

                    Button(
                        onClick = onGrantClick,
                        shape = RoundedCornerShape(26.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = palette.accent,
                            contentColor = Color(0xFF09090B)
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(52.dp)
                    ) {
                        Text(
                            text = "Grant access",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun TopBarHeader(
    searchActive: Boolean,
    searchQuery: String,
    hasUnreadNotifications: Boolean = false,
    onToggleSearch: () -> Unit,
    onSearchQueryChange: (String) -> Unit,
    onOpenNotifications: () -> Unit = {},
    onOpenSettings: () -> Unit
) {
    val palette = LocalVesperPalette.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .statusBarsPadding()
            .padding(horizontal = 16.dp, vertical = 8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = "Vesper Music",
                color = palette.textPrimary,
                fontSize = 20.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f, fill = false)
            )

            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onToggleSearch) {
                    Icon(
                        painter = painterResource(
                            id = if (searchActive) R.drawable.ic_close else R.drawable.ic_search
                        ),
                        contentDescription = "Search",
                        tint = palette.textPrimary,
                        modifier = Modifier.size(21.dp)
                    )
                }
                IconButton(onClick = onOpenNotifications) {
                    Box(contentAlignment = Alignment.TopEnd) {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_notifications),
                            contentDescription = "Notifications",
                            tint = palette.textPrimary,
                            modifier = Modifier.size(21.dp)
                        )
                        if (hasUnreadNotifications) {
                            Box(
                                modifier = Modifier
                                    .size(7.dp)
                                    .clip(CircleShape)
                                    .background(palette.accent)
                            )
                        }
                    }
                }
                IconButton(onClick = onOpenSettings) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_settings),
                        contentDescription = "Settings",
                        tint = palette.textPrimary,
                        modifier = Modifier.size(21.dp)
                    )
                }
            }
        }

        AnimatedVisibility(visible = searchActive) {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = onSearchQueryChange,
                placeholder = { Text("Search songs, artists, albums...", fontSize = 14.sp) },
                singleLine = true,
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = palette.accent,
                    unfocusedBorderColor = Color.Transparent,
                    focusedTextColor = palette.textPrimary,
                    unfocusedTextColor = palette.textPrimary,
                    focusedContainerColor = palette.cardSurface,
                    unfocusedContainerColor = palette.cardSurface
                ),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 6.dp)
            )
        }
    }
}

@Composable
fun CategoryTabStrip(
    selectedTab: HomeTab,
    onSelectTab: (HomeTab) -> Unit
) {
    val palette = LocalVesperPalette.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 2.dp),
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        HomeTab.entries.forEach { tab ->
            val selected = tab == selectedTab
            val pillShape = RoundedCornerShape(10.dp)
            val bgColor = when {
                palette.isGlass && selected -> palette.accent
                palette.isGlass && !selected -> Color.White.copy(alpha = 0.15f)
                selected -> palette.accent.copy(alpha = 0.24f)
                else -> palette.cardSurface
            }
            val textColor = when {
                palette.isGlass && selected -> Color(0xFF09090B)
                palette.isGlass && !selected -> Color.White
                selected -> palette.accent
                else -> palette.textSecondary
            }
            val glassBorderMod = if (palette.isGlass) {
                Modifier.border(
                    width = 0.9.dp,
                    brush = Brush.linearGradient(
                        colors = if (selected) {
                            listOf(Color.White.copy(alpha = 0.58f), palette.accent)
                        } else {
                            listOf(Color.White.copy(alpha = 0.38f), Color.White.copy(alpha = 0.10f))
                        }
                    ),
                    shape = pillShape
                )
            } else {
                Modifier
            }
            Box(
                modifier = Modifier
                    .clip(pillShape)
                    .background(bgColor)
                    .then(glassBorderMod)
                    .clickable { onSelectTab(tab) }
                    .padding(horizontal = 11.dp, vertical = 6.dp)
            ) {
                Text(
                    text = tab.label,
                    color = textColor,
                    fontSize = 12.sp,
                    fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                    maxLines = 1
                )
            }
        }
    }
}

@Composable
fun AlbumArtImage(
    track: AudioTrack?,
    size: Dp,
    cornerRadius: Dp = 10.dp,
    maxDecodeSize: Int = 420,
    rotationDegrees: Float = 0f,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val palette = LocalVesperPalette.current
    var bitmap by remember(track?.id) { mutableStateOf<Bitmap?>(null) }

    LaunchedEffect(track?.id) {
        bitmap = if (track != null) {
            PaletteExtractor.loadAlbumArtBitmap(context, track, maxDecodeSize)
        } else {
            null
        }
    }

    Box(
        modifier = modifier
            .size(size)
            .clip(RoundedCornerShape(cornerRadius))
            .background(palette.cardSurface)
            .graphicsLayer {
                rotationZ = rotationDegrees
            },
        contentAlignment = Alignment.Center
    ) {
        val bmp = bitmap
        if (bmp != null && !bmp.isRecycled) {
            Image(
                bitmap = bmp.asImageBitmap(),
                contentDescription = track?.album,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
        } else {
            Icon(
                painter = painterResource(id = R.drawable.ic_music_note),
                contentDescription = null,
                tint = palette.accent.copy(alpha = 0.72f),
                modifier = Modifier.size(size * 0.42f)
            )
        }
    }
}

@Composable
fun rememberArtworkRotationAngle(
    enabled: Boolean,
    isPlaying: Boolean,
    trackId: Long?
): Float {
    var angle by remember(trackId) { mutableFloatStateOf(0f) }
    LaunchedEffect(enabled, isPlaying, trackId) {
        if (!enabled) {
            angle = 0f
            return@LaunchedEffect
        }
        if (!isPlaying) return@LaunchedEffect
        var lastNanos = 0L
        while (true) {
            withFrameNanos { frameNanos ->
                if (lastNanos != 0L) {
                    val dt = (frameNanos - lastNanos) / 1_000_000_000f
                    angle = (angle + dt * 26f) % 360f
                }
                lastNanos = frameNanos
            }
        }
    }
    return if (enabled) angle else 0f
}

@Composable
fun ContinuousSlideText(
    text: String,
    color: Color,
    fontSize: TextUnit,
    fontWeight: FontWeight,
    speedDpPerSec: Float = 34f,
    modifier: Modifier = Modifier
) {
    val density = LocalDensity.current
    val textMeasurer = rememberTextMeasurer()
    val style = remember(color, fontSize, fontWeight) {
        TextStyle(
            color = color,
            fontSize = fontSize,
            fontWeight = fontWeight
        )
    }
    val textWidthPx = remember(text, style) {
        textMeasurer.measure(text = text, style = style, maxLines = 1).size.width.toFloat()
    }
    val gapPx = with(density) { 48.dp.toPx() }
    val speedPxPerSec = with(density) { speedDpPerSec.dp.toPx() }

    BoxWithConstraints(
        modifier = modifier
            .fillMaxWidth()
            .clipToBounds()
    ) {
        val containerWidthPx = with(density) { maxWidth.toPx() }
        val cyclePx = maxOf(containerWidthPx, textWidthPx) + gapPx
        var offsetPx by remember(text) { mutableFloatStateOf(0f) }

        LaunchedEffect(text, cyclePx) {
            offsetPx = 0f
            var lastNanos = 0L
            while (true) {
                withFrameNanos { now ->
                    if (lastNanos != 0L) {
                        val dt = (now - lastNanos) / 1_000_000_000f
                        offsetPx -= dt * speedPxPerSec
                        if (offsetPx <= -cyclePx) {
                            offsetPx += cyclePx
                        }
                    }
                    lastNanos = now
                }
            }
        }

        Box(modifier = Modifier.fillMaxWidth()) {
            Text(
                text = text,
                style = style,
                maxLines = 1,
                softWrap = false,
                modifier = Modifier.offset { IntOffset(offsetPx.roundToInt(), 0) }
            )
            Text(
                text = text,
                style = style,
                maxLines = 1,
                softWrap = false,
                modifier = Modifier.offset { IntOffset((offsetPx + cyclePx).roundToInt(), 0) }
            )
        }
    }
}

@Composable
fun WaveProgressSlider(
    progress: Float,
    isPlaying: Boolean,
    activeColor: Color,
    inactiveColor: Color,
    onProgressChange: (Float) -> Unit,
    modifier: Modifier = Modifier
) {
    var phase by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(isPlaying) {
        if (!isPlaying) return@LaunchedEffect
        var lastNanos = 0L
        while (true) {
            withFrameNanos { now ->
                if (lastNanos != 0L) {
                    val dt = (now - lastNanos) / 1_000_000_000f
                    phase = (phase + dt * 4.5f) % (2f * PI.toFloat())
                }
                lastNanos = now
            }
        }
    }

    Canvas(
        modifier = modifier
            .fillMaxWidth()
            .height(30.dp)
            .pointerInput(Unit) {
                detectTapGestures { offset ->
                    val frac = (offset.x / size.width.toFloat().coerceAtLeast(1f)).coerceIn(0f, 1f)
                    onProgressChange(frac)
                }
            }
            .pointerInput(Unit) {
                detectHorizontalDragGestures { change, _ ->
                    change.consume()
                    val frac = (change.position.x / size.width.toFloat().coerceAtLeast(1f)).coerceIn(0f, 1f)
                    onProgressChange(frac)
                }
            }
    ) {
        val centerY = size.height / 2f
        val thumbX = (progress.coerceIn(0f, 1f) * size.width)
        val strokePx = 2.6.dp.toPx()
        val ampPx = 2.1.dp.toPx()
        val wavelengthPx = 16.dp.toPx()
        val step = 2.5f

        fun waveY(x: Float): Float =
            centerY + sin((x / wavelengthPx) * 2f * PI.toFloat() - phase) * ampPx

        // Full-line gentle wave background (unplayed track across full width)
        val fullWavePath = Path()
        var fx = 0f
        fullWavePath.moveTo(0f, waveY(0f))
        while (fx <= size.width) {
            fullWavePath.lineTo(fx, waveY(fx))
            fx += step
        }
        fullWavePath.lineTo(size.width, waveY(size.width))
        drawPath(
            path = fullWavePath,
            color = inactiveColor,
            style = Stroke(width = strokePx, cap = StrokeCap.Round)
        )

        // Active played wave up to thumb
        if (thumbX > 2f) {
            val activePath = Path()
            var ax = 0f
            activePath.moveTo(0f, waveY(0f))
            while (ax <= thumbX) {
                activePath.lineTo(ax, waveY(ax))
                ax += step
            }
            activePath.lineTo(thumbX, waveY(thumbX))
            drawPath(
                path = activePath,
                color = activeColor,
                style = Stroke(width = strokePx, cap = StrokeCap.Round)
            )
        }

        val thumbY = waveY(thumbX)
        drawCircle(
            color = activeColor,
            radius = 6.dp.toPx(),
            center = Offset(thumbX.coerceIn(6.dp.toPx(), size.width - 6.dp.toPx()), thumbY)
        )
    }
}

@Composable
fun BottomMiniPlayer(
    track: AudioTrack,
    isPlaying: Boolean,
    artworkRotationEnabled: Boolean,
    onOpenNowPlaying: () -> Unit,
    onTogglePlay: () -> Unit,
    onNext: () -> Unit
) {
    val palette = LocalVesperPalette.current
    val rotation = rememberArtworkRotationAngle(
        enabled = artworkRotationEnabled,
        isPlaying = isPlaying,
        trackId = track.id
    )
    val shape = RoundedCornerShape(18.dp)

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 12.dp, vertical = 10.dp)
    ) {
        val miniBorderMod = if (palette.isGlass) {
            Modifier.border(
                width = 1.dp,
                brush = Brush.linearGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.50f),
                        Color.White.copy(alpha = 0.15f),
                        palette.accent.copy(alpha = 0.28f)
                    )
                ),
                shape = shape
            )
        } else {
            Modifier
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(shape)
                .then(miniBorderMod)
                .clickable(onClick = onOpenNowPlaying)
        ) {
            // Background: Realistic frosted glass ONLY on Glassic theme; otherwise soft solid gradient
            if (palette.isGlass) {
                Box(
                    modifier = Modifier
                        .matchParentSize()
                        .background(palette.solidSurface.copy(alpha = 0.72f))
                        .background(
                            Brush.linearGradient(
                                colors = listOf(
                                    Color.White.copy(alpha = 0.24f),
                                    palette.accent.copy(alpha = 0.12f),
                                    palette.accentSecondary.copy(alpha = 0.10f),
                                    Color.White.copy(alpha = 0.12f)
                                )
                            )
                        )
                )
            } else {
                Box(
                    modifier = Modifier
                        .matchParentSize()
                        .background(palette.solidSurface)
                        .background(
                            Brush.horizontalGradient(
                                colors = listOf(
                                    palette.solidSurface,
                                    palette.accent.copy(alpha = 0.16f),
                                    palette.solidSurface
                                )
                            )
                        )
                )
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                AlbumArtImage(
                    track = track,
                    size = 46.dp,
                    cornerRadius = if (artworkRotationEnabled) 23.dp else 10.dp,
                    rotationDegrees = rotation
                )
                Spacer(modifier = Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = track.title,
                        color = palette.textPrimary,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "${track.artist} · ${track.formatLabel}",
                        color = palette.textSecondary,
                        fontSize = 12.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                IconButton(
                    onClick = onTogglePlay,
                    modifier = Modifier
                        .size(40.dp)
                        .clip(CircleShape)
                        .background(palette.accent)
                ) {
                    Icon(
                        painter = painterResource(
                            id = if (isPlaying) R.drawable.ic_pause else R.drawable.ic_play
                        ),
                        contentDescription = if (isPlaying) "Pause" else "Play",
                        tint = Color(0xFF09090B),
                        modifier = Modifier.size(20.dp)
                    )
                }
                Spacer(modifier = Modifier.width(4.dp))
                IconButton(onClick = onNext) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_skip_next),
                        contentDescription = "Next",
                        tint = palette.textPrimary,
                        modifier = Modifier.size(22.dp)
                    )
                }
            }
        }
    }
}

@Composable
fun TrackRowItem(
    track: AudioTrack,
    isCurrent: Boolean,
    isFavorite: Boolean,
    onClick: () -> Unit,
    onToggleFavorite: () -> Unit,
    onMoreClick: () -> Unit
) {
    val palette = LocalVesperPalette.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(if (isCurrent) palette.accent.copy(alpha = 0.14f) else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(start = 10.dp, end = 2.dp, top = 8.dp, bottom = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        AlbumArtImage(track = track, size = 48.dp, cornerRadius = 10.dp)
        Spacer(modifier = Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = track.title,
                color = if (isCurrent) palette.accent else palette.textPrimary,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = "${track.artist} · ${track.formatLabel}",
                color = palette.textSecondary,
                fontSize = 12.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        // Duration FIRST, then Favorite icon, then 3-dot menu
        Text(
            text = formatDurationMs(track.durationMs),
            color = palette.textSecondary,
            fontSize = 12.sp,
            modifier = Modifier.padding(horizontal = 4.dp)
        )
        IconButton(
            onClick = onToggleFavorite,
            modifier = Modifier.size(36.dp)
        ) {
            Icon(
                painter = painterResource(
                    id = if (isFavorite) R.drawable.ic_heart_filled else R.drawable.ic_heart
                ),
                contentDescription = if (isFavorite) "Remove favorite" else "Favorite",
                tint = if (isFavorite) palette.accent else palette.textSecondary,
                modifier = Modifier.size(18.dp)
            )
        }
        IconButton(
            onClick = onMoreClick,
            modifier = Modifier.size(36.dp)
        ) {
            Icon(
                painter = painterResource(id = R.drawable.ic_more_vert),
                contentDescription = "Song options",
                tint = palette.textSecondary,
                modifier = Modifier.size(19.dp)
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SongActionsBottomSheet(
    track: AudioTrack,
    isFavorite: Boolean,
    onDismiss: () -> Unit,
    onPlayNext: () -> Unit,
    onAddToQueue: () -> Unit,
    onToggleFavorite: () -> Unit,
    onAddToPlaylist: () -> Unit,
    onShareSong: () -> Unit = {},
    onEditSong: () -> Unit,
    onAudioDetails: () -> Unit,
    onRemoveSong: () -> Unit
) {
    val palette = LocalVesperPalette.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    // Solid opaque sheet on all non-glassic themes; glassic blurry ONLY on Glassic theme
    val sheetContainerColor = if (palette.isGlass) Color(0xA610172A) else palette.solidSurface
    val sheetShape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = sheetContainerColor,
        contentColor = Color.White,
        shape = sheetShape
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .then(
                    if (palette.isGlass) {
                        Modifier.background(
                            Brush.linearGradient(
                                colors = listOf(
                                    Color.White.copy(alpha = 0.15f),
                                    Color.White.copy(alpha = 0.04f),
                                    palette.accent.copy(alpha = 0.09f)
                                )
                            )
                        )
                    } else {
                        Modifier
                    }
                )
        ) {

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 24.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    AlbumArtImage(track = track, size = 50.dp, cornerRadius = 12.dp)
                    Spacer(modifier = Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = track.title,
                            color = Color.White,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "${track.artist} · ${formatDurationMs(track.durationMs)}",
                            color = palette.textSecondary,
                            fontSize = 12.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }

                Spacer(modifier = Modifier.height(14.dp))
                HorizontalDivider(color = Color.White.copy(alpha = 0.08f))
                Spacer(modifier = Modifier.height(6.dp))

                SheetActionItem(
                    iconRes = R.drawable.ic_play,
                    label = "Play Next",
                    tint = palette.accent,
                    onClick = {
                        onPlayNext()
                        onDismiss()
                    }
                )
                SheetActionItem(
                    iconRes = R.drawable.ic_queue,
                    label = "Add to Queue",
                    tint = Color.White,
                    onClick = {
                        onAddToQueue()
                        onDismiss()
                    }
                )
                SheetActionItem(
                    iconRes = if (isFavorite) R.drawable.ic_heart_filled else R.drawable.ic_heart,
                    label = if (isFavorite) "Remove from Favorites" else "Add to Favorites",
                    tint = if (isFavorite) palette.accent else Color.White,
                    onClick = {
                        onToggleFavorite()
                        onDismiss()
                    }
                )
                SheetActionItem(
                    iconRes = R.drawable.ic_playlist,
                    label = "Add to Playlist",
                    tint = Color.White,
                    onClick = {
                        onDismiss()
                        onAddToPlaylist()
                    }
                )
                SheetActionItem(
                    iconRes = R.drawable.ic_share,
                    label = "Share",
                    tint = Color.White,
                    onClick = {
                        onDismiss()
                        onShareSong()
                    }
                )
                SheetActionItem(
                    iconRes = R.drawable.ic_edit,
                    label = "Edit Song Info",
                    tint = Color.White,
                    onClick = {
                        onDismiss()
                        onEditSong()
                    }
                )
                SheetActionItem(
                    iconRes = R.drawable.ic_info,
                    label = "Song Details",
                    tint = Color.White,
                    onClick = {
                        onDismiss()
                        onAudioDetails()
                    }
                )
                SheetActionItem(
                    iconRes = R.drawable.ic_delete,
                    label = "Remove from Library",
                    tint = Color(0xFFFB7185),
                    onClick = {
                        onRemoveSong()
                        onDismiss()
                    }
                )
            }
        }
    }
}

@Composable
private fun SheetActionItem(
    iconRes: Int,
    label: String,
    tint: Color,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 8.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            painter = painterResource(id = iconRes),
            contentDescription = null,
            tint = tint,
            modifier = Modifier.size(20.dp)
        )
        Spacer(modifier = Modifier.width(14.dp))
        Text(
            text = label,
            color = if (tint == Color(0xFFFB7185)) tint else Color.White,
            fontSize = 14.sp,
            fontWeight = FontWeight.Medium
        )
    }
}

@Composable
fun EditSongDialog(
    track: AudioTrack,
    onDismiss: () -> Unit,
    onSave: (title: String, artist: String, album: String) -> Unit
) {
    val palette = LocalVesperPalette.current
    var title by remember(track.id) { mutableStateOf(track.title) }
    var artist by remember(track.id) { mutableStateOf(track.artist) }
    var album by remember(track.id) { mutableStateOf(track.album) }

    AlertDialog(
        onDismissRequest = onDismiss,
        shape = RoundedCornerShape(28.dp),
        containerColor = palette.solidSurface,
        titleContentColor = Color.White,
        title = {
            Text("Edit Song", fontWeight = FontWeight.SemiBold, fontSize = 18.sp)
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Title") },
                    singleLine = true,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = palette.accent,
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White
                    ),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = artist,
                    onValueChange = { artist = it },
                    label = { Text("Artist") },
                    singleLine = true,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = palette.accent,
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White
                    ),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = album,
                    onValueChange = { album = it },
                    label = { Text("Album") },
                    singleLine = true,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = palette.accent,
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White
                    ),
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    onSave(
                        title.trim().ifBlank { track.title },
                        artist.trim().ifBlank { track.artist },
                        album.trim().ifBlank { track.album }
                    )
                },
                colors = ButtonDefaults.buttonColors(
                    containerColor = palette.accent,
                    contentColor = Color(0xFF09090B)
                )
            ) {
                Text("Save", fontWeight = FontWeight.SemiBold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel", color = palette.textSecondary)
            }
        }
    )
}

fun formatDurationMs(ms: Long): String {
    val totalSec = (ms / 1000L).coerceAtLeast(0L)
    val min = totalSec / 60L
    val sec = totalSec % 60L
    return "%02d:%02d".format(min, sec)
}
