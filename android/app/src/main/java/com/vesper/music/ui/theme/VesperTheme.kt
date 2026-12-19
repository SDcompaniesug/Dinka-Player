package com.vesper.music.ui.theme

import android.graphics.Bitmap
import android.os.Build
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.vesper.music.model.AppSettings
import com.vesper.music.model.DynamicColors
import com.vesper.music.model.RemoteThemeConfig
import com.vesper.music.model.ThemeStyle

@Immutable
data class VesperPalette(
    val backgroundTop: Color,
    val backgroundMid: Color,
    val backgroundBottom: Color,
    val cardSurface: Color,
    val solidSurface: Color,
    val accent: Color,
    val accentSecondary: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val isGlass: Boolean,
    val isFullSolid: Boolean = false,
    val showTopSheen: Boolean = true
)

val LocalVesperPalette = staticCompositionLocalOf {
    VesperPalette(
        backgroundTop = Color(0xFF0D1018),
        backgroundMid = Color(0xFF090B11),
        backgroundBottom = Color(0xFF06070B),
        cardSurface = Color(0xFF151822),
        solidSurface = Color(0xFF151822),
        accent = Color(0xFFE5A478),
        accentSecondary = Color(0xFFD97757),
        textPrimary = Color(0xFFF4F4F5),
        textSecondary = Color(0xFFA1A1AA),
        isGlass = false,
        isFullSolid = false,
        showTopSheen = true
    )
}

private fun parseHexColorOr(hex: String, fallback: Color): Color {
    val clean = hex.trim().removePrefix("#")
    val value = clean.toLongOrNull(16) ?: return fallback
    return when (clean.length) {
        6 -> Color((0xFF000000L or value).toInt())
        8 -> Color(value.toInt())
        else -> fallback
    }
}

private fun isLegacyCorruptedGlassHex(hex: String): Boolean {
    val clean = hex.trim().removePrefix("#").uppercase()
    return clean == "28FFFF" || clean == "CC131B" || clean == "24E0F2" || clean == "D90F1E"
}

private fun isGlassThemeConfig(theme: RemoteThemeConfig): Boolean {
    if (theme.isGlass) return true
    val slug = theme.slug.lowercase()
    val name = theme.name.lowercase()
    return slug.contains("glass") ||
        slug.contains("frost") ||
        slug.contains("crystal") ||
        slug.contains("prism") ||
        name.contains("glass") ||
        name.contains("frost")
}

private fun legacyStyleSlug(style: ThemeStyle): String {
    return when (style) {
        ThemeStyle.OBSIDIAN -> "obsidian-dark"
        ThemeStyle.GLASSIC -> "pure-glassic"
        ThemeStyle.MIDNIGHT_AURORA -> "midnight-aurora"
        ThemeStyle.SUNSET_EMBER -> "sunset-ember"
        ThemeStyle.EMERALD_ABYSS -> "emerald-abyss"
        ThemeStyle.CRIMSON_HORIZON -> "crimson-horizon"
        ThemeStyle.COBALT_HORIZON -> "cobalt-horizon"
        ThemeStyle.SOLID_PITCH -> "pitch-black"
        ThemeStyle.SOLID_SLATE -> "graphite-slate"
        ThemeStyle.SOLID_ESPRESSO -> "espresso-cocoa"
        ThemeStyle.DYNAMIC_ARTWORK -> "dynamic-colors"
    }
}

@Composable
fun VesperMusicTheme(
    settings: AppSettings,
    dynamicColors: DynamicColors,
    remoteThemes: List<RemoteThemeConfig> = emptyList(),
    content: @Composable () -> Unit
) {
    val dynPrimary = Color(dynamicColors.primaryHex)
    val dynSecondary = Color(dynamicColors.secondaryHex)
    val dynSurface = Color(dynamicColors.surfaceTintHex)

    val matchedRemote = settings.remoteThemeId?.let { rid ->
        remoteThemes.firstOrNull { it.id == rid || it.slug == rid }
    } ?: remoteThemes.firstOrNull { it.slug == legacyStyleSlug(settings.themeStyle) }

    val matchedIsGlass = matchedRemote?.let { isGlassThemeConfig(it) } == true
    val target = if (matchedRemote != null) {
        when {
            matchedRemote.isDynamic -> VesperPalette(
                backgroundTop = dynSurface,
                backgroundMid = parseHexColorOr(matchedRemote.bgMidHex, Color(0xFF0C0E16)),
                backgroundBottom = parseHexColorOr(matchedRemote.bgBottomHex, Color(0xFF07080C)),
                cardSurface = parseHexColorOr(matchedRemote.cardSurfaceHex, Color(0xFF151822)),
                solidSurface = parseHexColorOr(matchedRemote.solidSurfaceHex, Color(0xFF151822)),
                accent = dynPrimary,
                accentSecondary = dynSecondary,
                textPrimary = Color(0xFFF8FAFC),
                textSecondary = Color(0xFFCBD5E1),
                isGlass = matchedIsGlass,
                isFullSolid = matchedRemote.isFullSolid,
                showTopSheen = matchedRemote.showTopSheen
            )
            matchedIsGlass -> {
                val safeTop = parseHexColorOr(matchedRemote.bgTopHex, Color(0xFF10213F))
                val safeMid = parseHexColorOr(matchedRemote.bgMidHex, Color(0xFF0A1429))
                val safeBottom = parseHexColorOr(matchedRemote.bgBottomHex, Color(0xFF050914))
                val safeAccent = if (isLegacyCorruptedGlassHex(matchedRemote.accentHex)) {
                    Color(0xFF8EC5FF)
                } else {
                    parseHexColorOr(matchedRemote.accentHex, Color(0xFF8EC5FF))
                }
                val safeAccentSec = if (isLegacyCorruptedGlassHex(matchedRemote.accentSecondaryHex)) {
                    Color(0xFFC4B5FD)
                } else {
                    parseHexColorOr(matchedRemote.accentSecondaryHex, Color(0xFFC4B5FD))
                }
                val safeDialogTint = if (isLegacyCorruptedGlassHex(matchedRemote.solidSurfaceHex)) {
                    safeTop
                } else {
                    parseHexColorOr(matchedRemote.solidSurfaceHex, safeTop)
                }
                VesperPalette(
                    backgroundTop = if (settings.dynamicColorsEnabled) dynSurface else safeTop,
                    backgroundMid = safeMid,
                    backgroundBottom = safeBottom,
                    cardSurface = Color(0x1FFFFFFF),
                    solidSurface = safeDialogTint.copy(alpha = 0.84f),
                    accent = if (settings.dynamicColorsEnabled) dynPrimary else safeAccent,
                    accentSecondary = if (settings.dynamicColorsEnabled) dynSecondary else safeAccentSec,
                    textPrimary = Color(0xFFFFFFFF),
                    textSecondary = Color(0xFFE2E8F0),
                    isGlass = true,
                    isFullSolid = false,
                    showTopSheen = matchedRemote.showTopSheen
                )
            }
            else -> VesperPalette(
                backgroundTop = parseHexColorOr(matchedRemote.bgTopHex, Color(0xFF121829)),
                backgroundMid = parseHexColorOr(matchedRemote.bgMidHex, Color(0xFF090C14)),
                backgroundBottom = parseHexColorOr(matchedRemote.bgBottomHex, Color(0xFF05060A)),
                cardSurface = if (isLegacyCorruptedGlassHex(matchedRemote.cardSurfaceHex)) Color(0xFF192033)
                else parseHexColorOr(matchedRemote.cardSurfaceHex, Color(0xFF192033)),
                solidSurface = if (isLegacyCorruptedGlassHex(matchedRemote.solidSurfaceHex)) Color(0xFF161C2C)
                else parseHexColorOr(matchedRemote.solidSurfaceHex, Color(0xFF161C2C)),
                accent = parseHexColorOr(matchedRemote.accentHex, Color(0xFFE5A478)),
                accentSecondary = parseHexColorOr(matchedRemote.accentSecondaryHex, Color(0xFF60A5FA)),
                textPrimary = Color(0xFFF8FAFC),
                textSecondary = Color(0xFFCBD5E1),
                isGlass = false,
                isFullSolid = matchedRemote.isFullSolid,
                showTopSheen = matchedRemote.showTopSheen
            )
        }
    } else when (settings.themeStyle) {
        ThemeStyle.OBSIDIAN -> VesperPalette(
            backgroundTop = Color(0xFF0E111A),
            backgroundMid = Color(0xFF090B11),
            backgroundBottom = Color(0xFF06070B),
            cardSurface = Color(0xFF161924),
            solidSurface = Color(0xFF161924),
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFFE5A478),
            accentSecondary = if (settings.dynamicColorsEnabled) dynSecondary else Color(0xFFC9785C),
            textPrimary = Color(0xFFF4F4F5),
            textSecondary = Color(0xFFA1A1AA),
            isGlass = false
        )
        ThemeStyle.GLASSIC -> VesperPalette(
            backgroundTop = if (settings.dynamicColorsEnabled) dynSurface else Color(0xFF10213F),
            backgroundMid = Color(0xFF0A1429),
            backgroundBottom = Color(0xFF050914),
            cardSurface = Color(0x1FFFFFFF),
            solidSurface = Color(0xD612213D),
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFF8EC5FF),
            accentSecondary = if (settings.dynamicColorsEnabled) dynSecondary else Color(0xFFC4B5FD),
            textPrimary = Color(0xFFFFFFFF),
            textSecondary = Color(0xFFE2E8F0),
            isGlass = true
        )
        ThemeStyle.MIDNIGHT_AURORA -> VesperPalette(
            backgroundTop = Color(0xFF21184B),
            backgroundMid = Color(0xFF101124),
            backgroundBottom = Color(0xFF06070D),
            cardSurface = Color(0xFF181730),
            solidSurface = Color(0xFF181730),
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFFA78BFA),
            accentSecondary = Color(0xFF60A5FA),
            textPrimary = Color(0xFFF8FAFC),
            textSecondary = Color(0xFFCBD5E1),
            isGlass = false
        )
        ThemeStyle.SUNSET_EMBER -> VesperPalette(
            backgroundTop = Color(0xFF3E1720),
            backgroundMid = Color(0xFF190E15),
            backgroundBottom = Color(0xFF070609),
            cardSurface = Color(0xFF1F141A),
            solidSurface = Color(0xFF1F141A),
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFFF59E0B),
            accentSecondary = Color(0xFFFB7185),
            textPrimary = Color(0xFFFFFBEB),
            textSecondary = Color(0xFFD6D3D1),
            isGlass = false
        )
        ThemeStyle.EMERALD_ABYSS -> VesperPalette(
            backgroundTop = Color(0xFF0E3431),
            backgroundMid = Color(0xFF091A1D),
            backgroundBottom = Color(0xFF05090B),
            cardSurface = Color(0xFF102223),
            solidSurface = Color(0xFF102223),
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFF34D399),
            accentSecondary = Color(0xFF2DD4BF),
            textPrimary = Color(0xFFF0FDF4),
            textSecondary = Color(0xFFA7F3D0),
            isGlass = false
        )
        ThemeStyle.CRIMSON_HORIZON -> VesperPalette(
            backgroundTop = Color(0xFF0A070A),
            backgroundMid = Color(0xFF0A070A),
            backgroundBottom = Color(0xFF070609),
            cardSurface = Color(0xFF181116),
            solidSurface = Color(0xFF181116),
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFFFB7185),
            accentSecondary = Color(0xFFF97316),
            textPrimary = Color(0xFFFDF2F4),
            textSecondary = Color(0xFFD4C4C8),
            isGlass = false,
            isFullSolid = false,
            showTopSheen = false
        )
        ThemeStyle.COBALT_HORIZON -> VesperPalette(
            backgroundTop = Color(0xFF070910),
            backgroundMid = Color(0xFF070910),
            backgroundBottom = Color(0xFF06080D),
            cardSurface = Color(0xFF101724),
            solidSurface = Color(0xFF101724),
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFF38BDF8),
            accentSecondary = Color(0xFF818CF8),
            textPrimary = Color(0xFFF0F9FF),
            textSecondary = Color(0xFFBAC8D8),
            isGlass = false,
            isFullSolid = false,
            showTopSheen = false
        )
        ThemeStyle.SOLID_PITCH -> VesperPalette(
            backgroundTop = Color(0xFF050507),
            backgroundMid = Color(0xFF050507),
            backgroundBottom = Color(0xFF050507),
            cardSurface = Color(0xFF121318),
            solidSurface = Color(0xFF121318),
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFFE5A478),
            accentSecondary = if (settings.dynamicColorsEnabled) dynSecondary else Color(0xFF9CA3AF),
            textPrimary = Color(0xFFF4F4F5),
            textSecondary = Color(0xFFA1A1AA),
            isGlass = false,
            isFullSolid = true
        )
        ThemeStyle.SOLID_SLATE -> VesperPalette(
            backgroundTop = Color(0xFF141821),
            backgroundMid = Color(0xFF141821),
            backgroundBottom = Color(0xFF141821),
            cardSurface = Color(0xFF1E2430),
            solidSurface = Color(0xFF1E2430),
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFF60A5FA),
            accentSecondary = Color(0xFF818CF8),
            textPrimary = Color(0xFFF8FAFC),
            textSecondary = Color(0xFFCBD5E1),
            isGlass = false,
            isFullSolid = true
        )
        ThemeStyle.SOLID_ESPRESSO -> VesperPalette(
            backgroundTop = Color(0xFF16100E),
            backgroundMid = Color(0xFF16100E),
            backgroundBottom = Color(0xFF16100E),
            cardSurface = Color(0xFF221916),
            solidSurface = Color(0xFF221916),
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFFF59E0B),
            accentSecondary = Color(0xFFFB7185),
            textPrimary = Color(0xFFFFFBEB),
            textSecondary = Color(0xFFD6D3D1),
            isGlass = false,
            isFullSolid = true
        )
        ThemeStyle.DYNAMIC_ARTWORK -> VesperPalette(
            backgroundTop = dynSurface,
            backgroundMid = Color(0xFF0C0E16),
            backgroundBottom = Color(0xFF07080C),
            cardSurface = Color(0xFF151822),
            solidSurface = Color(0xFF151822),
            accent = dynPrimary,
            accentSecondary = dynSecondary,
            textPrimary = Color(0xFFF8FAFC),
            textSecondary = Color(0xFFCBD5E1),
            isGlass = false
        )
    }

    val bgTop by animateColorAsState(target.backgroundTop, tween(420), label = "bgTop")
    val bgMid by animateColorAsState(target.backgroundMid, tween(420), label = "bgMid")
    val bgBottom by animateColorAsState(target.backgroundBottom, tween(420), label = "bgBot")
    val cardSurf by animateColorAsState(target.cardSurface, tween(420), label = "cardSurf")
    val solidSurf by animateColorAsState(target.solidSurface, tween(420), label = "solidSurf")
    val accent by animateColorAsState(target.accent, tween(420), label = "accent")
    val accentSec by animateColorAsState(target.accentSecondary, tween(420), label = "accentSec")

    val animatedPalette = target.copy(
        backgroundTop = bgTop,
        backgroundMid = bgMid,
        backgroundBottom = bgBottom,
        cardSurface = cardSurf,
        solidSurface = solidSurf,
        accent = accent,
        accentSecondary = accentSec
    )

    CompositionLocalProvider(LocalVesperPalette provides animatedPalette) {
        MaterialTheme(
            colorScheme = darkColorScheme(
                primary = accent,
                secondary = accentSec,
                background = bgBottom,
                surface = solidSurf,
                onPrimary = Color(0xFF09090B),
                onBackground = animatedPalette.textPrimary,
                onSurface = animatedPalette.textPrimary
            ),
            content = content
        )
    }
}

@Composable
fun VesperBackdrop(
    settings: AppSettings,
    wallpaperBitmap: Bitmap?,
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.() -> Unit
) {
    val palette = LocalVesperPalette.current
    val backgroundBrush = when {
        palette.isFullSolid -> Brush.verticalGradient(
            colors = listOf(palette.backgroundBottom, palette.backgroundBottom)
        )
        else -> Brush.verticalGradient(
            0.0f to palette.backgroundTop,
            0.46f to palette.backgroundMid,
            1.0f to palette.backgroundBottom
        )
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(backgroundBrush)
    ) {
        if (wallpaperBitmap != null) {
            val blurMod = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && settings.wallpaperBlurRadius > 0f) {
                Modifier.blur(settings.wallpaperBlurRadius.dp)
            } else {
                Modifier
            }
            Image(
                bitmap = wallpaperBitmap.asImageBitmap(),
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxSize()
                    .then(blurMod)
            )
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black.copy(alpha = settings.wallpaperDimAlpha.coerceIn(0.15f, 0.9f)))
            )
        } else if (palette.isGlass) {
            // Layered optical bokeh light fields behind frosted glass surfaces for genuine liquid-glass depth & refraction
            val bloomBlur = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) Modifier.blur(88.dp) else Modifier
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .then(bloomBlur)
            ) {
                Box(
                    modifier = Modifier
                        .size(380.dp)
                        .offset(x = (-80).dp, y = (-50).dp)
                        .clip(CircleShape)
                        .background(
                            Brush.radialGradient(
                                colors = listOf(
                                    palette.accent.copy(alpha = 0.52f),
                                    palette.accent.copy(alpha = 0.18f),
                                    Color.Transparent
                                )
                            )
                        )
                )
                Box(
                    modifier = Modifier
                        .size(360.dp)
                        .align(Alignment.CenterEnd)
                        .offset(x = 85.dp, y = (-60).dp)
                        .clip(CircleShape)
                        .background(
                            Brush.radialGradient(
                                colors = listOf(
                                    palette.accentSecondary.copy(alpha = 0.44f),
                                    palette.accentSecondary.copy(alpha = 0.14f),
                                    Color.Transparent
                                )
                            )
                        )
                )
                Box(
                    modifier = Modifier
                        .size(290.dp)
                        .align(Alignment.CenterStart)
                        .offset(x = (-70).dp, y = 70.dp)
                        .clip(CircleShape)
                        .background(
                            Brush.radialGradient(
                                colors = listOf(
                                    Color.White.copy(alpha = 0.14f),
                                    palette.accentSecondary.copy(alpha = 0.16f),
                                    Color.Transparent
                                )
                            )
                        )
                )
                Box(
                    modifier = Modifier
                        .size(380.dp)
                        .align(Alignment.BottomCenter)
                        .offset(x = 36.dp, y = 90.dp)
                        .clip(CircleShape)
                        .background(
                            Brush.radialGradient(
                                colors = listOf(
                                    palette.accent.copy(alpha = 0.34f),
                                    palette.accentSecondary.copy(alpha = 0.18f),
                                    Color.Transparent
                                )
                            )
                        )
                )
            }
            // Subtle diagonal specular reflection veil across the glass canvas
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.linearGradient(
                            colors = listOf(
                                Color.White.copy(alpha = 0.06f),
                                Color.Transparent,
                                palette.accentSecondary.copy(alpha = 0.05f),
                                Color.Transparent
                            )
                        )
                    )
            )
        }

        if (!palette.isFullSolid) {
            if (palette.showTopSheen) {
                // Top accent atmospheric sheen
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(150.dp)
                        .align(Alignment.TopCenter)
                        .background(
                            Brush.verticalGradient(
                                colors = listOf(
                                    palette.accent.copy(alpha = 0.11f),
                                    Color.Transparent
                                )
                            )
                        )
                )
            }

            // Smooth bottom depth gradient
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(210.dp)
                    .align(Alignment.BottomCenter)
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                Color.Transparent,
                                palette.accentSecondary.copy(alpha = 0.08f),
                                palette.backgroundBottom.copy(alpha = 0.94f)
                            )
                        )
                    )
            )
        }

        content()
    }
}

@Composable
fun Modifier.vesperGlassCard(cornerRadius: Dp = 18.dp): Modifier {
    val palette = LocalVesperPalette.current
    val shape = RoundedCornerShape(cornerRadius)
    return if (palette.isGlass) {
        this
            .clip(shape)
            .background(
                Brush.linearGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.24f),
                        Color.White.copy(alpha = 0.09f),
                        palette.accent.copy(alpha = 0.08f),
                        Color.White.copy(alpha = 0.14f)
                    )
                )
            )
            .border(
                width = 1.dp,
                brush = Brush.linearGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.54f),
                        Color.White.copy(alpha = 0.16f),
                        palette.accentSecondary.copy(alpha = 0.30f)
                    )
                ),
                shape = shape
            )
    } else {
        this
            .clip(shape)
            .background(palette.cardSurface)
    }
}

@Composable
fun Modifier.vesperSoftGridCard(cornerRadius: Dp = 16.dp): Modifier {
    val palette = LocalVesperPalette.current
    val shape = RoundedCornerShape(cornerRadius)
    return if (palette.isGlass) {
        this
            .clip(shape)
            .background(
                Brush.linearGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.13f),
                        Color.White.copy(alpha = 0.04f),
                        palette.accentSecondary.copy(alpha = 0.05f)
                    )
                )
            )
            .border(
                width = 0.8.dp,
                brush = Brush.linearGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.30f),
                        Color.White.copy(alpha = 0.07f),
                        palette.accent.copy(alpha = 0.16f)
                    )
                ),
                shape = shape
            )
    } else {
        this
            .clip(shape)
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        palette.accent.copy(alpha = 0.06f),
                        palette.cardSurface.copy(alpha = 0.28f)
                    )
                )
            )
    }
}
