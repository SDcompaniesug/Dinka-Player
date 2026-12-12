package com.vesper.music.ui.screens

import android.content.Intent
import android.net.Uri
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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vesper.music.R
import com.vesper.music.model.AppSettings
import com.vesper.music.model.ThemeStyle
import com.vesper.music.ui.theme.LocalVesperPalette
import com.vesper.music.ui.theme.vesperGlassCard

@Composable
fun SettingsScreen(
    settings: AppSettings,
    onUpdateSettings: (AppSettings) -> Unit,
    onPickWallpaper: () -> Unit,
    onClearWallpaper: () -> Unit,
    onRescanLibrary: () -> Unit,
    onBack: () -> Unit
) {
    val palette = LocalVesperPalette.current
    val context = LocalContext.current

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(
                    painter = painterResource(id = R.drawable.ic_back),
                    contentDescription = "Back",
                    tint = palette.textPrimary
                )
            }
            Text(
                text = "Settings",
                color = palette.textPrimary,
                fontSize = 20.sp,
                fontWeight = FontWeight.SemiBold
            )
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 36.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Themes & Glassmorphism (Live instant change)
            item {
                SectionCard(title = "Themes & Appearance") {
                    Text(
                        text = "Applies instantly without restarting",
                        color = palette.textSecondary,
                        fontSize = 12.sp
                    )
                    Spacer(modifier = Modifier.height(10.dp))

                    LazyRow(
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        items(ThemeStyle.entries) { style ->
                            val selected = settings.themeStyle == style
                            val previewColors = when (style) {
                                ThemeStyle.OBSIDIAN -> listOf(Color(0xFF0B0D14), Color(0xFF141722))
                                ThemeStyle.GLASSIC -> listOf(Color(0xFF2B344D), Color(0xFF101522))
                                ThemeStyle.MIDNIGHT_AURORA -> listOf(Color(0xFF312A6E), Color(0xFF0E1124))
                                ThemeStyle.SUNSET_EMBER -> listOf(Color(0xFF6B242B), Color(0xFF180C12))
                                ThemeStyle.EMERALD_ABYSS -> listOf(Color(0xFF14524C), Color(0xFF081416))
                                ThemeStyle.DYNAMIC_ARTWORK -> listOf(palette.accent.copy(alpha = 0.6f), Color(0xFF141724))
                            }
                            Column(
                                modifier = Modifier
                                    .width(156.dp)
                                    .clip(RoundedCornerShape(16.dp))
                                    .background(
                                        if (selected) palette.accent.copy(alpha = 0.18f)
                                        else Color.Black.copy(alpha = 0.24f)
                                    )
                                    .border(
                                        1.dp,
                                        if (selected) palette.accent else palette.cardBorder,
                                        RoundedCornerShape(16.dp)
                                    )
                                    .clickable {
                                        onUpdateSettings(settings.copy(themeStyle = style))
                                    }
                                    .padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(30.dp)
                                            .clip(RoundedCornerShape(9.dp))
                                            .background(Brush.linearGradient(previewColors))
                                            .border(1.dp, Color.White.copy(alpha = 0.2f), RoundedCornerShape(9.dp))
                                    )
                                    if (selected) {
                                        Icon(
                                            painter = painterResource(id = R.drawable.ic_check),
                                            contentDescription = "Selected",
                                            tint = palette.accent,
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }
                                }
                                Column {
                                    Text(
                                        text = style.label,
                                        color = palette.textPrimary,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1
                                    )
                                    Text(
                                        text = style.subtitle,
                                        color = palette.textSecondary,
                                        fontSize = 11.sp,
                                        maxLines = 2
                                    )
                                }
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(14.dp))
                    SettingsToggleRow(
                        title = "Dynamic Wallpaper & Art Colors",
                        subtitle = "Tint accents & surfaces from active artwork or wallpaper",
                        checked = settings.dynamicColorsEnabled,
                        onCheckedChange = {
                            onUpdateSettings(settings.copy(dynamicColorsEnabled = it))
                        }
                    )
                }
            }

            // Custom Gallery Wallpaper
            item {
                SectionCard(title = "Custom Gallery Wallpaper") {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Button(
                            onClick = onPickWallpaper,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = palette.accent,
                                contentColor = Color(0xFF09090B)
                            ),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                painter = painterResource(id = R.drawable.ic_wallpaper),
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Choose from Gallery", fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                        }
                        if (settings.customWallpaperPath != null) {
                            OutlinedButton(onClick = onClearWallpaper) {
                                Text("Reset", color = palette.textPrimary, fontSize = 13.sp)
                            }
                        }
                    }

                    if (settings.customWallpaperPath != null) {
                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = "Wallpaper Blur (${settings.wallpaperBlurRadius.toInt()} dp)",
                            color = palette.textSecondary,
                            fontSize = 12.sp
                        )
                        Slider(
                            value = settings.wallpaperBlurRadius,
                            onValueChange = {
                                onUpdateSettings(settings.copy(wallpaperBlurRadius = it))
                            },
                            valueRange = 0f..40f,
                            colors = SliderDefaults.colors(
                                thumbColor = palette.accent,
                                activeTrackColor = palette.accent
                            )
                        )

                        Text(
                            text = "Background Dim (${(settings.wallpaperDimAlpha * 100).toInt()}%)",
                            color = palette.textSecondary,
                            fontSize = 12.sp
                        )
                        Slider(
                            value = settings.wallpaperDimAlpha,
                            onValueChange = {
                                onUpdateSettings(settings.copy(wallpaperDimAlpha = it))
                            },
                            valueRange = 0.2f..0.85f,
                            colors = SliderDefaults.colors(
                                thumbColor = palette.accent,
                                activeTrackColor = palette.accent
                            )
                        )
                    }
                }
            }

            // Playback & Audio Settings
            item {
                SectionCard(title = "Playback & Audio") {
                    Text(
                        text = if (settings.crossfadeSeconds == 0) "Seamless Crossfade: Off (Gapless)"
                        else "Seamless Crossfade: ${settings.crossfadeSeconds}s",
                        color = palette.textPrimary,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Medium
                    )
                    Slider(
                        value = settings.crossfadeSeconds.toFloat(),
                        onValueChange = {
                            onUpdateSettings(settings.copy(crossfadeSeconds = it.toInt()))
                        },
                        valueRange = 0f..12f,
                        steps = 11,
                        colors = SliderDefaults.colors(
                            thumbColor = palette.accent,
                            activeTrackColor = palette.accent
                        )
                    )

                    SettingsToggleRow(
                        title = "Live Audio Visualizer",
                        subtitle = "Show real-time reactive bars on Home",
                        checked = settings.visualizerEnabled,
                        onCheckedChange = {
                            onUpdateSettings(settings.copy(visualizerEnabled = it))
                        }
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    SettingsToggleRow(
                        title = "Gapless Transitions",
                        subtitle = "Eliminate silence gaps between consecutive tracks",
                        checked = settings.gaplessEnabled,
                        onCheckedChange = {
                            onUpdateSettings(settings.copy(gaplessEnabled = it))
                        }
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    SettingsToggleRow(
                        title = "Resume Last Track on Launch",
                        subtitle = "Remember queue and position across restarts",
                        checked = settings.resumeOnLaunch,
                        onCheckedChange = {
                            onUpdateSettings(settings.copy(resumeOnLaunch = it))
                        }
                    )
                }
            }

            // Library Management
            item {
                SectionCard(title = "Library & Storage") {
                    Text(
                        text = "Minimum Track Duration: ${settings.minTrackSeconds}s",
                        color = palette.textPrimary,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Medium
                    )
                    Text(
                        text = "Filter out short notification or voice clips",
                        color = palette.textSecondary,
                        fontSize = 12.sp
                    )
                    Slider(
                        value = settings.minTrackSeconds.toFloat(),
                        onValueChange = {
                            onUpdateSettings(settings.copy(minTrackSeconds = it.toInt()))
                        },
                        valueRange = 0f..60f,
                        colors = SliderDefaults.colors(
                            thumbColor = palette.accent,
                            activeTrackColor = palette.accent
                        )
                    )
                    Button(
                        onClick = onRescanLibrary,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = palette.cardSurface,
                            contentColor = palette.textPrimary
                        ),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Rescan Device Audio Library")
                    }
                }
            }

            // Developer Credits with Real Vector Drawable Icons
            item {
                SectionCard(title = "Developer Credits") {
                    Text(
                        text = "Built with precision by AndroidCus",
                        color = palette.textSecondary,
                        fontSize = 13.sp
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(14.dp))
                                .background(Color(0xFF229ED9).copy(alpha = 0.22f))
                                .border(1.dp, Color(0xFF229ED9).copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                                .clickable {
                                    context.startActivity(
                                        Intent(Intent.ACTION_VIEW, Uri.parse("https://t.me/androidcus"))
                                    )
                                }
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.Center
                        ) {
                            Icon(
                                painter = painterResource(id = R.drawable.ic_telegram),
                                contentDescription = "Telegram",
                                tint = Color(0xFF38BDF8),
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "Telegram",
                                color = Color.White,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Medium
                            )
                        }

                        Row(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(14.dp))
                                .background(Color(0xFF25D366).copy(alpha = 0.20f))
                                .border(1.dp, Color(0xFF25D366).copy(alpha = 0.45f), RoundedCornerShape(14.dp))
                                .clickable {
                                    context.startActivity(
                                        Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/+256708562567"))
                                    )
                                }
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.Center
                        ) {
                            Icon(
                                painter = painterResource(id = R.drawable.ic_whatsapp),
                                contentDescription = "WhatsApp",
                                tint = Color(0xFF4ADE80),
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "WhatsApp",
                                color = Color.White,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Medium
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SectionCard(
    title: String,
    content: @Composable () -> Unit
) {
    val palette = LocalVesperPalette.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .vesperGlassCard(20.dp)
            .padding(16.dp)
    ) {
        Text(
            text = title,
            color = palette.textPrimary,
            fontSize = 16.sp,
            fontWeight = FontWeight.SemiBold
        )
        Spacer(modifier = Modifier.height(10.dp))
        content()
    }
}

@Composable
private fun SettingsToggleRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    val palette = LocalVesperPalette.current
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
            Text(
                text = title,
                color = palette.textPrimary,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium
            )
            Text(
                text = subtitle,
                color = palette.textSecondary,
                fontSize = 12.sp
            )
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color(0xFF09090B),
                checkedTrackColor = palette.accent
            )
        )
    }
}
