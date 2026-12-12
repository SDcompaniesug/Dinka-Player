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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.staticCompositionLocalOf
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
import com.vesper.music.model.ThemeStyle

@Immutable
data class VesperPalette(
    val backgroundTop: Color,
    val backgroundBottom: Color,
    val cardSurface: Color,
    val cardBorder: Color,
    val accent: Color,
    val accentSecondary: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val isGlass: Boolean
)

val LocalVesperPalette = staticCompositionLocalOf {
    VesperPalette(
        backgroundTop = Color(0xFF0B0D14),
        backgroundBottom = Color(0xFF09090B),
        cardSurface = Color(0xFF141720),
        cardBorder = Color(0x14FFFFFF),
        accent = Color(0xFFE5A478),
        accentSecondary = Color(0xFFD97757),
        textPrimary = Color(0xFFF4F4F5),
        textSecondary = Color(0xFFA1A1AA),
        isGlass = false
    )
}

@Composable
fun VesperMusicTheme(
    settings: AppSettings,
    dynamicColors: DynamicColors,
    content: @Composable () -> Unit
) {
    val dynPrimary = Color(dynamicColors.primaryHex)
    val dynSecondary = Color(dynamicColors.secondaryHex)
    val dynSurface = Color(dynamicColors.surfaceTintHex)

    val target = when (settings.themeStyle) {
        ThemeStyle.OBSIDIAN -> VesperPalette(
            backgroundTop = Color(0xFF0B0D14),
            backgroundBottom = Color(0xFF07080C),
            cardSurface = Color(0xFF141722),
            cardBorder = Color(0x16FFFFFF),
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFFE5A478),
            accentSecondary = if (settings.dynamicColorsEnabled) dynSecondary else Color(0xFFC9785C),
            textPrimary = Color(0xFFF4F4F5),
            textSecondary = Color(0xFFA1A1AA),
            isGlass = false
        )
        ThemeStyle.GLASSIC -> VesperPalette(
            backgroundTop = if (settings.dynamicColorsEnabled) dynSurface.copy(alpha = 0.92f) else Color(0xFF141926),
            backgroundBottom = Color(0xFF080A10),
            cardSurface = Color(0x28FFFFFF),
            cardBorder = Color(0x36FFFFFF),
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFFF0B48A),
            accentSecondary = if (settings.dynamicColorsEnabled) dynSecondary else Color(0xFFA5B4FC),
            textPrimary = Color(0xFFFFFFFF),
            textSecondary = Color(0xFFD4D4D8),
            isGlass = true
        )
        ThemeStyle.MIDNIGHT_AURORA -> VesperPalette(
            backgroundTop = Color(0xFF181536),
            backgroundBottom = Color(0xFF090B14),
            cardSurface = Color(0x3026214D),
            cardBorder = Color(0x26A78BFA),
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFFA78BFA),
            accentSecondary = Color(0xFF60A5FA),
            textPrimary = Color(0xFFF8FAFC),
            textSecondary = Color(0xFFCBD5E1),
            isGlass = true
        )
        ThemeStyle.SUNSET_EMBER -> VesperPalette(
            backgroundTop = Color(0xFF33151B),
            backgroundBottom = Color(0xFF0B090D),
            cardSurface = Color(0x2E3F1E22),
            cardBorder = Color(0x2AF59E0B),
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFFF59E0B),
            accentSecondary = Color(0xFFFB7185),
            textPrimary = Color(0xFFFFFBEB),
            textSecondary = Color(0xFFD6D3D1),
            isGlass = true
        )
        ThemeStyle.EMERALD_ABYSS -> VesperPalette(
            backgroundTop = Color(0xFF0C2B29),
            backgroundBottom = Color(0xFF070C0D),
            cardSurface = Color(0x2C143835),
            cardBorder = Color(0x2634D399),
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFF34D399),
            accentSecondary = Color(0xFF2DD4BF),
            textPrimary = Color(0xFFF0FDF4),
            textSecondary = Color(0xFFA7F3D0),
            isGlass = true
        )
        ThemeStyle.DYNAMIC_ARTWORK -> VesperPalette(
            backgroundTop = dynSurface,
            backgroundBottom = Color(0xFF090A0E),
            cardSurface = dynSurface.copy(alpha = 0.42f),
            cardBorder = dynPrimary.copy(alpha = 0.28f),
            accent = dynPrimary,
            accentSecondary = dynSecondary,
            textPrimary = Color(0xFFF8FAFC),
            textSecondary = Color(0xFFCBD5E1),
            isGlass = true
        )
    }

    val bgTop by animateColorAsState(target.backgroundTop, tween(420), label = "bgTop")
    val bgBottom by animateColorAsState(target.backgroundBottom, tween(420), label = "bgBot")
    val cardSurf by animateColorAsState(target.cardSurface, tween(420), label = "cardSurf")
    val cardBord by animateColorAsState(target.cardBorder, tween(420), label = "cardBord")
    val accent by animateColorAsState(target.accent, tween(420), label = "accent")
    val accentSec by animateColorAsState(target.accentSecondary, tween(420), label = "accentSec")

    val animatedPalette = target.copy(
        backgroundTop = bgTop,
        backgroundBottom = bgBottom,
        cardSurface = cardSurf,
        cardBorder = cardBord,
        accent = accent,
        accentSecondary = accentSec
    )

    CompositionLocalProvider(LocalVesperPalette provides animatedPalette) {
        MaterialTheme(
            colorScheme = darkColorScheme(
                primary = accent,
                secondary = accentSec,
                background = bgBottom,
                surface = cardSurf,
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
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(palette.backgroundTop, palette.backgroundBottom)
                )
            )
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
        }
        content()
    }
}

@Composable
fun Modifier.vesperGlassCard(cornerRadius: Dp = 18.dp): Modifier {
    val palette = LocalVesperPalette.current
    val shape = RoundedCornerShape(cornerRadius)
    return this
        .clip(shape)
        .background(palette.cardSurface)
        .border(1.dp, palette.cardBorder, shape)
}
