package com.admin.vesper.ui.theme

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

object AdminColors {
    val PitchBlack = Color(0xFF050507)
    val DeepSurface = Color(0xFF0E1017)
    val CardSurface = Color(0xFF141722)
    val ElevatedSurface = Color(0xFF1B2030)
    val CopperAccent = Color(0xFFE5A478)
    val SkyAccent = Color(0xFF38BDF8)
    val MintSuccess = Color(0xFF4ADE80)
    val AmberWarn = Color(0xFFF59E0B)
    val CrimsonDanger = Color(0xFFFB7185)
    val TextPrimary = Color(0xFFF8FAFC)
    val TextSecondary = Color(0xFF94A3B8)
    val BorderSubtle = Color(0x1FFFFFFF)
}

@Composable
fun VesperAdminTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = AdminColors.CopperAccent,
            secondary = AdminColors.SkyAccent,
            background = AdminColors.PitchBlack,
            surface = AdminColors.CardSurface,
            onPrimary = Color(0xFF09090B),
            onBackground = AdminColors.TextPrimary,
            onSurface = AdminColors.TextPrimary
        ),
        content = content
    )
}

fun Modifier.adminCard(
    cornerRadius: Dp = 18.dp,
    borderColor: Color = AdminColors.BorderSubtle
): Modifier {
    val shape = RoundedCornerShape(cornerRadius)
    return this
        .clip(shape)
        .background(AdminColors.CardSurface)
        .border(width = 1.dp, color = borderColor, shape = shape)
}
