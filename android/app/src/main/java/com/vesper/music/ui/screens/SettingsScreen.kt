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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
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
import androidx.compose.ui.text.style.TextOverflow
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
    var showAboutDialog by remember { mutableStateOf(false) }
    var showPrivacyDialog by remember { mutableStateOf(false) }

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
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 40.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp)
        ) {
            // Themes & Appearance — uniform compact horizontal tiles, no subtext clutter
            item {
                SectionCard(title = "Themes & Appearance") {
                    LazyRow(
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        items(ThemeStyle.entries) { style ->
                            val selected = settings.themeStyle == style
                            val previewColors = when (style) {
                                ThemeStyle.OBSIDIAN -> listOf(Color(0xFF0D1018), Color(0xFF151822))
                                ThemeStyle.GLASSIC -> listOf(Color(0xFF2B344D), Color(0xFF101522))
                                ThemeStyle.MIDNIGHT_AURORA -> listOf(Color(0xFF312A6E), Color(0xFF0E1124))
                                ThemeStyle.SUNSET_EMBER -> listOf(Color(0xFF6B242B), Color(0xFF180C12))
                                ThemeStyle.EMERALD_ABYSS -> listOf(Color(0xFF14524C), Color(0xFF081416))
                                ThemeStyle.DYNAMIC_ARTWORK -> listOf(palette.accent.copy(alpha = 0.6f), Color(0xFF141724))
                            }
                            Column(
                                modifier = Modifier
                                    .width(114.dp)
                                    .height(74.dp)
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(
                                        if (selected) palette.accent.copy(alpha = 0.22f)
                                        else Color.Black.copy(alpha = 0.26f)
                                    )
                                    .clickable {
                                        onUpdateSettings(settings.copy(themeStyle = style))
                                    }
                                    .padding(10.dp),
                                verticalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(24.dp)
                                            .clip(RoundedCornerShape(7.dp))
                                            .background(Brush.linearGradient(previewColors))
                                    )
                                    if (selected) {
                                        Icon(
                                            painter = painterResource(id = R.drawable.ic_check),
                                            contentDescription = "Selected",
                                            tint = palette.accent,
                                            modifier = Modifier.size(16.dp)
                                        )
                                    }
                                }
                                Text(
                                    text = style.label,
                                    color = if (selected) palette.accent else palette.textPrimary,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Medium,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(14.dp))
                    SettingsToggleRow(
                        title = "Dynamic Wallpaper & Art Colors",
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
                        text = if (settings.crossfadeSeconds == 0) "Seamless Crossfade: Off"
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

                    Spacer(modifier = Modifier.height(6.dp))
                    SettingsToggleRow(
                        title = "Live Audio Visualizer",
                        checked = settings.visualizerEnabled,
                        onCheckedChange = {
                            onUpdateSettings(settings.copy(visualizerEnabled = it))
                        }
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    SettingsToggleRow(
                        title = "Gapless Transitions",
                        checked = settings.gaplessEnabled,
                        onCheckedChange = {
                            onUpdateSettings(settings.copy(gaplessEnabled = it))
                        }
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    SettingsToggleRow(
                        title = "Resume Last Track on Launch",
                        checked = settings.resumeOnLaunch,
                        onCheckedChange = {
                            onUpdateSettings(settings.copy(resumeOnLaunch = it))
                        }
                    )
                }
            }

            // Library & Storage (No slider/progress line, no subtext)
            item {
                SectionCard(title = "Library & Storage") {
                    Button(
                        onClick = onRescanLibrary,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = Color.Black.copy(alpha = 0.26f),
                            contentColor = palette.textPrimary
                        ),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Rescan Device Audio Library", fontWeight = FontWeight.Medium)
                    }
                }
            }

            // About, Privacy & Policy, Rate App, Share App
            item {
                SectionCard(title = "App & Info") {
                    SettingsActionRow(
                        iconRes = R.drawable.ic_info,
                        label = "About",
                        onClick = { showAboutDialog = true }
                    )
                    SettingsActionRow(
                        iconRes = R.drawable.ic_shield,
                        label = "Privacy & Policy",
                        onClick = { showPrivacyDialog = true }
                    )
                    SettingsActionRow(
                        iconRes = R.drawable.ic_star,
                        label = "Rate App",
                        onClick = {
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
                    )
                    SettingsActionRow(
                        iconRes = R.drawable.ic_share,
                        label = "Share App",
                        onClick = {
                            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                                type = "text/plain"
                                putExtra(
                                    Intent.EXTRA_TEXT,
                                    "Listen to lossless offline audio with Vesper Music! Contact developer: https://t.me/androidcus"
                                )
                            }
                            context.startActivity(Intent.createChooser(sendIntent, "Share Vesper Music"))
                        }
                    )
                }
            }

            // Developer Credits
            item {
                SectionCard(title = "Developer Credits") {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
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
    }

    if (showAboutDialog) {
        AlertDialog(
            onDismissRequest = { showAboutDialog = false },
            containerColor = Color(0xFF151822),
            titleContentColor = Color.White,
            textContentColor = Color(0xFFD4D4D8),
            title = { Text("About Vesper Music", fontWeight = FontWeight.SemiBold) },
            text = {
                Text(
                    "Vesper Music v2.0\n\nOffline local lossless music player supporting FLAC, ALAC, WAV, AIFF, OPUS, M4A, AAC, and MP3 with seamless crossfade, synced lyrics, dynamic themes, and background playback.\n\nDeveloped by AndroidCus.",
                    fontSize = 14.sp,
                    lineHeight = 20.sp
                )
            },
            confirmButton = {
                TextButton(onClick = { showAboutDialog = false }) { Text("Close") }
            }
        )
    }

    if (showPrivacyDialog) {
        AlertDialog(
            onDismissRequest = { showPrivacyDialog = false },
            containerColor = Color(0xFF151822),
            titleContentColor = Color.White,
            textContentColor = Color(0xFFD4D4D8),
            title = { Text("Privacy & Policy", fontWeight = FontWeight.SemiBold) },
            text = {
                Text(
                    "Vesper Music operates 100% offline on your device.\n\n• Audio files and playlists never leave your phone.\n• Storage permission is used strictly to read local audio metadata and cover art.\n• Notification permission is used strictly to display media playback controls.\n• Zero analytics, zero ads, and zero personal data collection.",
                    fontSize = 14.sp,
                    lineHeight = 20.sp
                )
            },
            confirmButton = {
                TextButton(onClick = { showPrivacyDialog = false }) { Text("Close") }
            }
        )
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
            .padding(18.dp)
    ) {
        Text(
            text = title,
            color = palette.textPrimary,
            fontSize = 16.sp,
            fontWeight = FontWeight.SemiBold
        )
        Spacer(modifier = Modifier.height(14.dp))
        content()
    }
}

@Composable
private fun SettingsToggleRow(
    title: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    val palette = LocalVesperPalette.current
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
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
            .padding(horizontal = 4.dp, vertical = 12.dp),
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
            fontWeight = FontWeight.Medium
        )
    }
}
