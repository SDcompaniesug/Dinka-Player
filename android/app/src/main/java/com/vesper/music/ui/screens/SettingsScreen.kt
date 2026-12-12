package com.vesper.music.ui.screens

import android.content.Intent
import android.net.Uri
import android.widget.Toast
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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vesper.music.R
import com.vesper.music.model.AppSettings
import com.vesper.music.model.ThemeStyle
import com.vesper.music.ui.theme.LocalVesperPalette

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
    var activeInfoDialog by remember { mutableStateOf<String?>(null) }
    var showThemeDialog by remember { mutableStateOf(false) }

    val dialogBgColor = if (palette.isGlass) Color(0xE6182034) else palette.solidSurface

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

        // Borderless, unboxed Android-native Settings layout with clear spacing and real vector icons
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 6.dp, bottom = 44.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            // Themes & Appearance
            item {
                SettingsSectionHeader(title = "Themes & Appearance")
            }
            item {
                SettingsValueActionRow(
                    iconRes = R.drawable.ic_palette,
                    title = "Theme",
                    trailingValue = settings.themeStyle.label,
                    onClick = { showThemeDialog = true }
                )
            }
            item {
                SettingsToggleRow(
                    iconRes = R.drawable.ic_palette,
                    title = "Dynamic Wallpaper & Art Colors",
                    checked = settings.dynamicColorsEnabled,
                    onCheckedChange = {
                        onUpdateSettings(settings.copy(dynamicColorsEnabled = it))
                    }
                )
            }

            item { SectionSpacerDivider() }

            // Custom Gallery Wallpaper
            item {
                SettingsSectionHeader(title = "Custom Gallery Wallpaper")
            }
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Button(
                        onClick = onPickWallpaper,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = palette.accent,
                            contentColor = Color(0xFF09090B)
                        ),
                        shape = RoundedCornerShape(14.dp),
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
                        OutlinedButton(
                            onClick = onClearWallpaper,
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Text("Reset", color = palette.textPrimary, fontSize = 13.sp)
                        }
                    }
                }

                if (settings.customWallpaperPath != null) {
                    Spacer(modifier = Modifier.height(10.dp))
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

            item { SectionSpacerDivider() }

            // Playback & Player Style
            item {
                SettingsSectionHeader(title = "Playback & Player")
            }
            item {
                Column(modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_crossfade),
                            contentDescription = null,
                            tint = palette.accent,
                            modifier = Modifier.size(20.dp)
                        )
                        Spacer(modifier = Modifier.width(14.dp))
                        Text(
                            text = if (settings.crossfadeSeconds == 0) "Seamless Crossfade: Off"
                            else "Seamless Crossfade: ${settings.crossfadeSeconds}s",
                            color = palette.textPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }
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
                }
            }
            item {
                SettingsToggleRow(
                    iconRes = R.drawable.ic_visualizer,
                    title = "Live Audio Visualizer",
                    checked = settings.visualizerEnabled,
                    onCheckedChange = {
                        onUpdateSettings(settings.copy(visualizerEnabled = it))
                    }
                )
            }
            item {
                SettingsToggleRow(
                    iconRes = R.drawable.ic_wave,
                    title = "Wave Progress Bar",
                    checked = settings.waveProgressEnabled,
                    onCheckedChange = {
                        onUpdateSettings(settings.copy(waveProgressEnabled = it))
                    }
                )
            }
            item {
                SettingsToggleRow(
                    iconRes = R.drawable.ic_disc_rotate,
                    title = "Rotating Artwork",
                    checked = settings.artworkRotationEnabled,
                    onCheckedChange = {
                        onUpdateSettings(settings.copy(artworkRotationEnabled = it))
                    }
                )
            }
            item {
                SettingsToggleRow(
                    iconRes = R.drawable.ic_gapless,
                    title = "Gapless Transitions",
                    checked = settings.gaplessEnabled,
                    onCheckedChange = {
                        onUpdateSettings(settings.copy(gaplessEnabled = it))
                    }
                )
            }
            item {
                SettingsToggleRow(
                    iconRes = R.drawable.ic_history,
                    title = "Resume Last Track on Launch",
                    checked = settings.resumeOnLaunch,
                    onCheckedChange = {
                        onUpdateSettings(settings.copy(resumeOnLaunch = it))
                    }
                )
            }

            item { SectionSpacerDivider() }

            // Library & Storage (No progress line, no subtext)
            item {
                SettingsSectionHeader(title = "Library & Storage")
            }
            item {
                SettingsActionRow(
                    iconRes = R.drawable.ic_refresh,
                    label = "Rescan Device Audio Library",
                    onClick = onRescanLibrary
                )
            }

            item { SectionSpacerDivider() }

            // App & Info with right chevrons + centered Android dialogs
            item {
                SettingsSectionHeader(title = "App & Info")
            }
            item {
                SettingsActionRow(
                    iconRes = R.drawable.ic_info,
                    label = "About",
                    onClick = { activeInfoDialog = "about" }
                )
            }
            item {
                SettingsActionRow(
                    iconRes = R.drawable.ic_shield,
                    label = "Privacy & Policy",
                    onClick = { activeInfoDialog = "privacy" }
                )
            }
            item {
                SettingsActionRow(
                    iconRes = R.drawable.ic_star,
                    label = "Rate App",
                    onClick = { activeInfoDialog = "rate" }
                )
            }
            item {
                SettingsActionRow(
                    iconRes = R.drawable.ic_share,
                    label = "Share App",
                    onClick = { activeInfoDialog = "share" }
                )
            }

            item { SectionSpacerDivider() }

            // Developer Credits
            item {
                SettingsSectionHeader(title = "Developer Credits")
            }
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .background(Color(0xFF229ED9).copy(alpha = 0.22f))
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

    // Centered Theme Picker AlertDialog with check circle
    if (showThemeDialog) {
        AlertDialog(
            onDismissRequest = { showThemeDialog = false },
            shape = RoundedCornerShape(28.dp),
            containerColor = dialogBgColor,
            titleContentColor = Color.White,
            title = {
                Text(
                    text = "Theme & Appearance",
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Medium
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    ThemeStyle.entries.forEach { style ->
                        val selected = settings.themeStyle == style
                        val previewColors = themePreviewColors(style, palette.accent)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(
                                    if (selected) palette.accent.copy(alpha = 0.16f)
                                    else Color.Transparent
                                )
                                .clickable {
                                    onUpdateSettings(settings.copy(themeStyle = style))
                                    showThemeDialog = false
                                }
                                .padding(horizontal = 10.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(26.dp)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(Brush.linearGradient(previewColors))
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Text(
                                text = style.label,
                                color = if (selected) palette.accent else Color.White,
                                fontSize = 14.sp,
                                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                                modifier = Modifier.weight(1f)
                            )
                            if (selected) {
                                Icon(
                                    painter = painterResource(id = R.drawable.ic_check_circle),
                                    contentDescription = "Selected",
                                    tint = palette.accent,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showThemeDialog = false }) {
                    Text("Close", color = palette.accent, fontWeight = FontWeight.SemiBold)
                }
            }
        )
    }

    when (activeInfoDialog) {
        "about" -> {
            AlertDialog(
                onDismissRequest = { activeInfoDialog = null },
                shape = RoundedCornerShape(28.dp),
                containerColor = dialogBgColor,
                titleContentColor = Color.White,
                textContentColor = Color(0xFFD4D4D8),
                title = {
                    Text(
                        text = "About Vesper Music",
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Normal
                    )
                },
                text = {
                    Text(
                        text = "Vesper Music v2.0 is an offline lossless music player supporting FLAC, ALAC, WAV, AIFF, OPUS, M4A, AAC, and MP3 with seamless crossfade, synced lyrics, dynamic themes, and background playback. Developed by AndroidCus.",
                        fontSize = 14.sp,
                        lineHeight = 20.sp
                    )
                },
                confirmButton = {
                    TextButton(onClick = { activeInfoDialog = null }) {
                        Text(
                            text = "Close",
                            color = palette.accent,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            )
        }

        "privacy" -> {
            AlertDialog(
                onDismissRequest = { activeInfoDialog = null },
                shape = RoundedCornerShape(28.dp),
                containerColor = dialogBgColor,
                titleContentColor = Color.White,
                textContentColor = Color(0xFFD4D4D8),
                title = {
                    Text(
                        text = "Privacy & Policy",
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Normal
                    )
                },
                text = {
                    Text(
                        text = "Vesper Music runs 100% offline on your device. Your audio files and playlists never leave your phone. Storage permission reads local songs and artwork, and notification permission powers background playback controls with zero analytics or ads.",
                        fontSize = 14.sp,
                        lineHeight = 20.sp
                    )
                },
                confirmButton = {
                    TextButton(onClick = { activeInfoDialog = null }) {
                        Text(
                            text = "Close",
                            color = palette.accent,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            )
        }

        "rate" -> {
            AlertDialog(
                onDismissRequest = { activeInfoDialog = null },
                shape = RoundedCornerShape(28.dp),
                containerColor = dialogBgColor,
                titleContentColor = Color.White,
                textContentColor = Color(0xFFD4D4D8),
                title = {
                    Text(
                        text = "Rate Vesper Music",
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Normal
                    )
                },
                text = {
                    Text(
                        text = "Enjoying Vesper Music? Rate the app to support future offline lossless audio improvements and new dynamic themes.",
                        fontSize = 14.sp,
                        lineHeight = 20.sp
                    )
                },
                dismissButton = {
                    TextButton(onClick = { activeInfoDialog = null }) {
                        Text(
                            text = "Cancel",
                            color = palette.accent,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                },
                confirmButton = {
                    TextButton(
                        onClick = {
                            activeInfoDialog = null
                            val marketIntent = Intent(
                                Intent.ACTION_VIEW,
                                Uri.parse("market://details?id=${context.packageName}")
                            )
                            val webIntent = Intent(
                                Intent.ACTION_VIEW,
                                Uri.parse("https://play.google.com/store/apps/details?id=${context.packageName}")
                            )
                            val opened = runCatching { context.startActivity(marketIntent); true }
                                .getOrElse {
                                    runCatching { context.startActivity(webIntent); true }.getOrDefault(false)
                                }
                            if (!opened) {
                                Toast.makeText(context, "Thanks for supporting Vesper Music!", Toast.LENGTH_SHORT).show()
                            }
                        }
                    ) {
                        Text(
                            text = "Rate",
                            color = palette.accent,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            )
        }

        "share" -> {
            AlertDialog(
                onDismissRequest = { activeInfoDialog = null },
                shape = RoundedCornerShape(28.dp),
                containerColor = dialogBgColor,
                titleContentColor = Color.White,
                textContentColor = Color(0xFFD4D4D8),
                title = {
                    Text(
                        text = "Share Vesper Music",
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Normal
                    )
                },
                text = {
                    Text(
                        text = "Share Vesper Music with friends so they can enjoy local lossless audio playback, custom wallpapers, and synced lyrics.",
                        fontSize = 14.sp,
                        lineHeight = 20.sp
                    )
                },
                dismissButton = {
                    TextButton(onClick = { activeInfoDialog = null }) {
                        Text(
                            text = "Cancel",
                            color = palette.accent,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                },
                confirmButton = {
                    TextButton(
                        onClick = {
                            activeInfoDialog = null
                            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                                type = "text/plain"
                                putExtra(
                                    Intent.EXTRA_TEXT,
                                    "Listen to lossless offline audio with Vesper Music! Contact developer: https://t.me/androidcus"
                                )
                            }
                            context.startActivity(Intent.createChooser(sendIntent, "Share Vesper Music"))
                        }
                    ) {
                        Text(
                            text = "Share",
                            color = palette.accent,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            )
        }
    }
}

private fun themePreviewColors(style: ThemeStyle, accent: Color): List<Color> {
    return when (style) {
        ThemeStyle.OBSIDIAN -> listOf(Color(0xFF0E111A), Color(0xFF06070B))
        ThemeStyle.GLASSIC -> listOf(Color(0xFF28375E), Color(0xFF090D18))
        ThemeStyle.MIDNIGHT_AURORA -> listOf(Color(0xFF21184B), Color(0xFF06070D))
        ThemeStyle.SUNSET_EMBER -> listOf(Color(0xFF3E1720), Color(0xFF070609))
        ThemeStyle.EMERALD_ABYSS -> listOf(Color(0xFF0E3431), Color(0xFF05090B))
        ThemeStyle.CRIMSON_HORIZON -> listOf(Color(0xFF72162C), Color(0xFF07080C))
        ThemeStyle.COBALT_HORIZON -> listOf(Color(0xFF0E417C), Color(0xFF06080D))
        ThemeStyle.DYNAMIC_ARTWORK -> listOf(accent.copy(alpha = 0.65f), Color(0xFF07080C))
    }
}

@Composable
private fun SettingsSectionHeader(title: String) {
    val palette = LocalVesperPalette.current
    Text(
        text = title,
        color = palette.accent,
        fontSize = 13.sp,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier.padding(top = 6.dp, bottom = 2.dp)
    )
}

@Composable
private fun SectionSpacerDivider() {
    HorizontalDivider(
        color = Color.White.copy(alpha = 0.08f),
        modifier = Modifier.padding(vertical = 8.dp)
    )
}

@Composable
private fun SettingsToggleRow(
    iconRes: Int,
    title: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    val palette = LocalVesperPalette.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .clickable { onCheckedChange(!checked) }
            .padding(vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Icon(
            painter = painterResource(id = iconRes),
            contentDescription = null,
            tint = palette.accent,
            modifier = Modifier.size(20.dp)
        )
        Spacer(modifier = Modifier.width(14.dp))
        Text(
            text = title,
            color = palette.textPrimary,
            fontSize = 14.sp,
            fontWeight = FontWeight.Medium,
            modifier = Modifier
                .weight(1f)
                .padding(end = 12.dp)
        )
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

@Composable
private fun SettingsValueActionRow(
    iconRes: Int,
    title: String,
    trailingValue: String,
    onClick: () -> Unit
) {
    val palette = LocalVesperPalette.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            painter = painterResource(id = iconRes),
            contentDescription = null,
            tint = palette.accent,
            modifier = Modifier.size(20.dp)
        )
        Spacer(modifier = Modifier.width(14.dp))
        Text(
            text = title,
            color = palette.textPrimary,
            fontSize = 14.sp,
            fontWeight = FontWeight.Medium,
            modifier = Modifier.weight(1f)
        )
        Text(
            text = trailingValue,
            color = palette.textSecondary,
            fontSize = 13.sp,
            modifier = Modifier.padding(end = 6.dp)
        )
        Icon(
            painter = painterResource(id = R.drawable.ic_chevron_right),
            contentDescription = null,
            tint = palette.textSecondary,
            modifier = Modifier.size(18.dp)
        )
    }
}

@Composable
private fun SettingsActionRow(
    iconRes: Int,
    label: String,
    onClick: () -> Unit
) {
    val palette = LocalVesperPalette.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            painter = painterResource(id = iconRes),
            contentDescription = null,
            tint = palette.accent,
            modifier = Modifier.size(20.dp)
        )
        Spacer(modifier = Modifier.width(14.dp))
        Text(
            text = label,
            color = palette.textPrimary,
            fontSize = 14.sp,
            fontWeight = FontWeight.Medium,
            modifier = Modifier.weight(1f)
        )
        Icon(
            painter = painterResource(id = R.drawable.ic_chevron_right),
            contentDescription = null,
            tint = palette.textSecondary,
            modifier = Modifier.size(18.dp)
        )
    }
}
