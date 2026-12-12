package com.vesper.music.ui.theme

import android.graphics.Bitmap
import android.os.Build
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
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
            backgroundTop = Color(0xFF0D1018),
            backgroundBottom = Color(0xFF06070B),
            cardSurface = Color(0xFF151822),
            cardBorder = Color.Transparent,
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFFE5A478),
            accentSecondary = if (settings.dynamicColorsEnabled) dynSecondary else Color(0xFFC9785C),
            textPrimary = Color(0xFFF4F4F5),
            textSecondary = Color(0xFFA1A1AA),
            isGlass = false
        )
        ThemeStyle.GLASSIC -> VesperPalette(
            backgroundTop = if (settings.dynamicColorsEnabled) dynSurface.copy(alpha = 0.94f) else Color(0xFF161D2E),
            backgroundBottom = Color(0xFF070910),
            cardSurface = Color(0x22FFFFFF),
            cardBorder = Color.Transparent,
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFFF0B48A),
            accentSecondary = if (settings.dynamicColorsEnabled) dynSecondary else Color(0xFFA5B4FC),
            textPrimary = Color(0xFFFFFFFF),
            textSecondary = Color(0xFFD4D4D8),
            isGlass = true
        )
        ThemeStyle.MIDNIGHT_AURORA -> VesperPalette(
            backgroundTop = Color(0xFF1C1740),
            backgroundBottom = Color(0xFF070912),
            cardSurface = Color(0x34292356),
            cardBorder = Color.Transparent,
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFFA78BFA),
            accentSecondary = Color(0xFF60A5FA),
            textPrimary = Color(0xFFF8FAFC),
            textSecondary = Color(0xFFCBD5E1),
            isGlass = true
        )
        ThemeStyle.SUNSET_EMBER -> VesperPalette(
            backgroundTop = Color(0xFF3A161D),
            backgroundBottom = Color(0xFF09070B),
            cardSurface = Color(0x32462025),
            cardBorder = Color.Transparent,
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFFF59E0B),
            accentSecondary = Color(0xFFFB7185),
            textPrimary = Color(0xFFFFFBEB),
            textSecondary = Color(0xFFD6D3D1),
            isGlass = true
        )
        ThemeStyle.EMERALD_ABYSS -> VesperPalette(
            backgroundTop = Color(0xFF0D3330),
            backgroundBottom = Color(0xFF060B0C),
            cardSurface = Color(0x30163E3A),
            cardBorder = Color.Transparent,
            accent = if (settings.dynamicColorsEnabled) dynPrimary else Color(0xFF34D399),
            accentSecondary = Color(0xFF2DD4BF),
            textPrimary = Color(0xFFF0FDF4),
            textSecondary = Color(0xFFA7F3D0),
            isGlass = true
        )
        ThemeStyle.DYNAMIC_ARTWORK -> VesperPalette(
            backgroundTop = dynSurface,
            backgroundBottom = Color(0xFF08090D),
            cardSurface = dynSurface.copy(alpha = 0.44f),
            cardBorder = Color.Transparent,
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
    val accent by animateColorAsState(target.accent, tween(420), label = "accent")
    val accentSec by animateColorAsState(target.accentSecondary, tween(420), label = "accentSec")

    val animatedPalette = target.copy(
        backgroundTop = bgTop,
        backgroundBottom = bgBottom,
        cardSurface = cardSurf,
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

        // Subtle small top theme accent gradient
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(170.dp)
                .align(Alignment.TopCenter)
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            palette.accent.copy(alpha = 0.14f),
                            Color.Transparent
                        )
                    )
                )
        )

        // Smooth bottom theme depth gradient
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(230.dp)
                .align(Alignment.BottomCenter)
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color.Transparent,
                            palette.accentSecondary.copy(alpha = 0.12f),
                            palette.backgroundBottom.copy(alpha = 0.92f)
                        )
                    )
                )
        )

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
}
