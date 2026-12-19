package com.vesper.music.ui.screens

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vesper.music.BuildConfig
import com.vesper.music.R
import com.vesper.music.model.AppSettings
import com.vesper.music.model.RemoteLinksConfig
import com.vesper.music.model.RemoteThemeConfig
import com.vesper.music.model.ThemeStyle
import com.vesper.music.ui.theme.LocalVesperPalette
import kotlin.math.roundToInt

@Composable
fun SettingsScreen(
    settings: AppSettings,
    remoteThemes: List<RemoteThemeConfig> = emptyList(),
    remoteLinks: RemoteLinksConfig = RemoteLinksConfig(),
    onUpdateSettings: (AppSettings) -> Unit,
    onPickWallpaper: () -> Unit,
    onClearWallpaper: () -> Unit,
    onRescanLibrary: () -> Unit,
    onSubmitFeedback: (String, String, String, String, (Boolean, String?) -> Unit) -> Unit = { _, _, _, _, cb ->
        cb(false, "Unavailable")
    },
    onBack: () -> Unit
) {
    val palette = LocalVesperPalette.current
    val context = LocalContext.current
    var activeInfoDialog by remember { mutableStateOf<String?>(null) }
    var showThemeDialog by remember { mutableStateOf(false) }
    var showFeedbackDialog by remember { mutableStateOf(false) }

    val activeSlug = when (settings.themeStyle) {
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
    val publishedThemes = remember(remoteThemes) { remoteThemes.filter { it.enabled } }
    val activeRemoteTheme = settings.remoteThemeId?.let { rid ->
        publishedThemes.firstOrNull { it.id == rid || it.slug == rid }
    } ?: publishedThemes.firstOrNull { it.slug == activeSlug }
    val currentThemeLabel = activeRemoteTheme?.name ?: settings.themeStyle.label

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
                    subtitle = "Choose app look and surface",
                    trailingValue = currentThemeLabel,
                    onClick = { showThemeDialog = true }
                )
            }
            item {
                SettingsToggleRow(
                    iconRes = R.drawable.ic_palette,
                    title = "Dynamic Wallpaper & Art Colors",
                    subtitle = "Match accents to album artwork",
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
                SettingsToggleRow(
                    iconRes = R.drawable.ic_wallpaper,
                    title = "Choose Wallpaper",
                    subtitle = if (settings.customWallpaperPath != null) "Custom background enabled" else "Pick image from your gallery",
                    checked = settings.customWallpaperPath != null,
                    onCheckedChange = { enabled ->
                        if (enabled) onPickWallpaper() else onClearWallpaper()
                    }
                )

                if (settings.customWallpaperPath != null) {
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "Wallpaper Blur (${settings.wallpaperBlurRadius.toInt()} dp)",
                        color = palette.textSecondary,
                        fontSize = 12.sp
                    )
                    SettingsExpressiveSlider(
                        value = settings.wallpaperBlurRadius,
                        onValueChange = {
                            onUpdateSettings(settings.copy(wallpaperBlurRadius = it))
                        },
                        valueRange = 0f..40f,
                        accentColor = palette.accent
                    )

                    Text(
                        text = "Background Dim (${(settings.wallpaperDimAlpha * 100).toInt()}%)",
                        color = palette.textSecondary,
                        fontSize = 12.sp
                    )
                    SettingsExpressiveSlider(
                        value = settings.wallpaperDimAlpha,
                        onValueChange = {
                            onUpdateSettings(settings.copy(wallpaperDimAlpha = it))
                        },
                        valueRange = 0.2f..0.85f,
                        accentColor = palette.accent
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
                    Spacer(modifier = Modifier.height(4.dp))
                    SettingsExpressiveSlider(
                        value = settings.crossfadeSeconds.toFloat(),
                        onValueChange = {
                            onUpdateSettings(settings.copy(crossfadeSeconds = it.roundToInt()))
                        },
                        valueRange = 0f..12f,
                        steps = 11,
                        accentColor = palette.accent
                    )
                }
            }
            item {
                SettingsToggleRow(
                    iconRes = R.drawable.ic_visualizer,
                    title = "Live Audio Visualizer",
                    subtitle = "Show animated spectrum on Home",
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
                    subtitle = "Animated wave seekbar in player",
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
                    subtitle = "Spin artwork disc while playing",
                    checked = settings.artworkRotationEnabled,
                    onCheckedChange = {
                        onUpdateSettings(settings.copy(artworkRotationEnabled = it))
                    }
                )
            }
            item {
                SettingsToggleRow(
                    iconRes = R.drawable.ic_music_note,
                    title = "Mini Player",
                    subtitle = "Show playback bar at bottom of library",
                    checked = settings.miniPlayerEnabled,
                    onCheckedChange = {
                        onUpdateSettings(settings.copy(miniPlayerEnabled = it))
                    }
                )
            }
            item {
                SettingsToggleRow(
                    iconRes = R.drawable.ic_gapless,
                    title = "Gapless Transitions",
                    subtitle = "Play album tracks without pauses",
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
                    subtitle = "Continue from where you stopped",
                    checked = settings.resumeOnLaunch,
                    onCheckedChange = {
                        onUpdateSettings(settings.copy(resumeOnLaunch = it))
                    }
                )
            }

            item { SectionSpacerDivider() }

            // Library & Storage (No progress line)
            item {
                SettingsSectionHeader(title = "Library & Storage")
            }
            item {
                SettingsActionRow(
                    iconRes = R.drawable.ic_refresh,
                    label = "Rescan Device Audio Library",
                    subtitle = "Refresh songs, folders, and tags",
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
                    subtitle = "Version ${BuildConfig.APP_VERSION_NAME} · Developer AndroidCus",
                    onClick = { activeInfoDialog = "about" }
                )
            }
            item {
                SettingsActionRow(
                    iconRes = R.drawable.ic_feedback,
                    label = "Send Feedback",
                    subtitle = "Report a bug or suggest a feature",
                    onClick = { showFeedbackDialog = true }
                )
            }
            item {
                SettingsActionRow(
                    iconRes = R.drawable.ic_shield,
                    label = "Privacy & Policy",
                    subtitle = "Offline playback & local data",
                    onClick = { activeInfoDialog = "privacy" }
                )
            }
            item {
                SettingsActionRow(
                    iconRes = R.drawable.ic_star,
                    label = "Rate App",
                    subtitle = "Support Vesper Music on store",
                    onClick = {
                        val marketIntent = Intent(
                            Intent.ACTION_VIEW,
                            Uri.parse("market://details?id=${context.packageName}")
                        )
                        val webIntent = Intent(
                            Intent.ACTION_VIEW,
                            Uri.parse(remoteLinks.rateAppUrl)
                        )
                        val opened = runCatching { context.startActivity(webIntent); true }
                            .getOrElse {
                                runCatching { context.startActivity(marketIntent); true }.getOrDefault(false)
                            }
                        if (!opened) {
                            Toast.makeText(context, "Thanks for supporting Vesper Music!", Toast.LENGTH_SHORT).show()
                        }
                    }
                )
            }
            item {
                SettingsActionRow(
                    iconRes = R.drawable.ic_share,
                    label = "Share App",
                    subtitle = "Send app link to friends",
                    onClick = {
                        val sendIntent = Intent(Intent.ACTION_SEND).apply {
                            type = "text/plain"
                            putExtra(
                                Intent.EXTRA_TEXT,
                                "${remoteLinks.shareAppText} ${remoteLinks.shareAppUrl}".trim()
                            )
                        }
                        context.startActivity(Intent.createChooser(sendIntent, "Share Vesper Music"))
                    }
                )
            }
        }
    }

    if (showThemeDialog) {
        val builtinSlugs = remember {
            setOf(
                "obsidian-dark",
                "pure-glassic",
                "midnight-aurora",
                "sunset-ember",
                "emerald-abyss",
                "crimson-horizon",
                "cobalt-horizon",
                "pitch-black",
                "graphite-slate",
                "espresso-cocoa",
                "dynamic-colors"
            )
        }
        val customPublishedThemes = remember(publishedThemes) {
            publishedThemes.filter { it.slug.lowercase() !in builtinSlugs }
        }
        val serverBySlug = remember(publishedThemes) {
            publishedThemes.associateBy { it.slug.lowercase() }
        }
        val totalCount = customPublishedThemes.size + ThemeStyle.entries.size

        AlertDialog(
            onDismissRequest = { showThemeDialog = false },
            shape = RoundedCornerShape(28.dp),
            containerColor = dialogBgColor,
            titleContentColor = Color.White,
            title = {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = "Theme & Appearance",
                        fontSize = 20.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = Color.White
                    )
                    Text(
                        text = "$totalCount visual styles · $currentThemeLabel",
                        fontSize = 12.sp,
                        color = palette.accent
                    )
                }
            },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 420.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    customPublishedThemes.forEach { rt ->
                        val selected = settings.remoteThemeId == rt.id ||
                            settings.remoteThemeId == rt.slug ||
                            activeRemoteTheme?.id == rt.id
                        val c1 = if (rt.isDynamic) palette.accent.copy(alpha = 0.7f)
                        else parsePreviewHex(rt.bgTopHex, Color(0xFF121829))
                        val c2 = if (rt.isDynamic) Color(0xFF07080C)
                        else parsePreviewHex(rt.accentHex, palette.accent)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(
                                    if (selected) palette.accent.copy(alpha = 0.16f)
                                    else Color.White.copy(alpha = 0.04f)
                                )
                                .clickable {
                                    onUpdateSettings(settings.copy(remoteThemeId = rt.id))
                                    showThemeDialog = false
                                }
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(28.dp)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(Brush.linearGradient(listOf(c1, c2)))
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(1.dp)
                            ) {
                                Text(
                                    text = rt.name,
                                    color = if (selected) palette.accent else Color.White,
                                    fontSize = 14.sp,
                                    fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium
                                )
                                if (rt.subtitle.isNotBlank()) {
                                    Text(
                                        text = rt.subtitle,
                                        color = Color(0xFFA1A1AA),
                                        fontSize = 11.5.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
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

                    Text(
                        text = "Built-in Themes",
                        color = palette.accent,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(top = if (customPublishedThemes.isNotEmpty()) 6.dp else 0.dp, bottom = 2.dp)
                    )

                    ThemeStyle.entries.forEach { style ->
                        val slug = when (style) {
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
                        val serverOverride = serverBySlug[slug]
                        val selected = (settings.remoteThemeId == null && settings.themeStyle == style) ||
                            (serverOverride != null && (settings.remoteThemeId == serverOverride.id || settings.remoteThemeId == serverOverride.slug))
                        val (c1, c2) = if (serverOverride != null && !serverOverride.isDynamic) {
                            parsePreviewHex(serverOverride.bgTopHex, themePreviewColors(style, palette.accent).first) to
                                parsePreviewHex(serverOverride.accentHex, themePreviewColors(style, palette.accent).second)
                        } else {
                            themePreviewColors(style, palette.accent)
                        }
                        val displayName = serverOverride?.name?.ifBlank { style.label } ?: style.label
                        val displaySubtitle = serverOverride?.subtitle?.ifBlank { themeSubtitle(style) } ?: themeSubtitle(style)

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(
                                    if (selected) palette.accent.copy(alpha = 0.16f)
                                    else Color.White.copy(alpha = 0.04f)
                                )
                                .clickable {
                                    onUpdateSettings(settings.copy(themeStyle = style, remoteThemeId = null))
                                    showThemeDialog = false
                                }
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(28.dp)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(Brush.linearGradient(listOf(c1, c2)))
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(1.dp)
                            ) {
                                Text(
                                    text = displayName,
                                    color = if (selected) palette.accent else Color.White,
                                    fontSize = 14.sp,
                                    fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium
                                )
                                Text(
                                    text = displaySubtitle,
                                    color = Color(0xFFA1A1AA),
                                    fontSize = 11.5.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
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

    if (showFeedbackDialog) {
        var senderName by remember { mutableStateOf("") }
        var contact by remember { mutableStateOf("") }
        var category by remember { mutableStateOf("general") }
        var message by remember { mutableStateOf("") }
        var sending by remember { mutableStateOf(false) }

        AlertDialog(
            onDismissRequest = { if (!sending) showFeedbackDialog = false },
            shape = RoundedCornerShape(28.dp),
            containerColor = dialogBgColor,
            titleContentColor = Color.White,
            title = {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = "Send Feedback",
                        fontSize = 20.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = Color.White
                    )
                    Text(
                        text = "Share ideas or report playback issues",
                        fontSize = 12.sp,
                        color = palette.accent
                    )
                }
            },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        listOf("general" to "General", "bug" to "Bug", "feature" to "Feature").forEach { (key, label) ->
                            val active = category == key
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(
                                        if (active) palette.accent.copy(alpha = 0.22f)
                                        else Color.White.copy(alpha = 0.06f)
                                    )
                                    .clickable { category = key }
                                    .padding(vertical = 8.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = label,
                                    color = if (active) palette.accent else Color(0xFFD4D4D8),
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }

                    OutlinedTextField(
                        value = senderName,
                        onValueChange = { senderName = it },
                        label = { Text("Your Name (optional)") },
                        singleLine = true,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = palette.accent,
                            unfocusedBorderColor = Color.White.copy(alpha = 0.16f),
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            focusedLabelColor = palette.accent,
                            unfocusedLabelColor = Color(0xFFA1A1AA)
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = contact,
                        onValueChange = { contact = it },
                        label = { Text("Telegram / Email (optional)") },
                        singleLine = true,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = palette.accent,
                            unfocusedBorderColor = Color.White.copy(alpha = 0.16f),
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            focusedLabelColor = palette.accent,
                            unfocusedLabelColor = Color(0xFFA1A1AA)
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = message,
                        onValueChange = { message = it },
                        label = { Text("Message") },
                        minLines = 3,
                        maxLines = 5,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = palette.accent,
                            unfocusedBorderColor = Color.White.copy(alpha = 0.16f),
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            focusedLabelColor = palette.accent,
                            unfocusedLabelColor = Color(0xFFA1A1AA)
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    enabled = !sending && message.trim().length >= 3,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = palette.accent,
                        contentColor = Color(0xFF09090B)
                    ),
                    onClick = {
                        sending = true
                        onSubmitFeedback(senderName, contact, category, message) { ok, err ->
                            sending = false
                            if (ok) {
                                showFeedbackDialog = false
                                Toast.makeText(context, "Feedback sent! Thank you.", Toast.LENGTH_SHORT).show()
                            } else {
                                Toast.makeText(context, err ?: "Could not send feedback", Toast.LENGTH_SHORT).show()
                            }
                        }
                    }
                ) {
                    Text(if (sending) "Sending…" else "Submit", fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(enabled = !sending, onClick = { showFeedbackDialog = false }) {
                    Text("Cancel", color = Color(0xFFA1A1AA))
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
                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = "About Vesper Music",
                            fontSize = 20.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = Color.White
                        )
                        Text(
                            text = "Version ${BuildConfig.APP_VERSION_NAME} · Developer: AndroidCus",
                            fontSize = 12.sp,
                            color = palette.accent,
                            fontWeight = FontWeight.Medium
                        )
                    }
                },
                text = {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 430.dp)
                            .verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Text(
                            text = "Vesper Music is engineered for studio-grade local audio playback directly on your device—combining bit-accurate decoding with a distraction-free listening environment.",
                            fontSize = 13.sp,
                            lineHeight = 19.sp,
                            color = Color(0xFFE4E4E7)
                        )
                        DialogInfoSection(
                            heading = "Audio Engine & Formats",
                            body = "Powered by Android Media3 with gapless playback, crossfade, speed control, and full support for FLAC, ALAC, WAV, AIFF, OPUS, OGG, M4A, AAC, and MP3.",
                            headingColor = palette.accent
                        )
                        DialogInfoSection(
                            heading = "Personalization & Lyrics",
                            body = "Includes synced .lrc lyrics, live waveform visuals, adaptive artwork colors, custom wallpapers, and Pure Glassic styling.",
                            headingColor = palette.accent
                        )
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(Color.White.copy(alpha = 0.06f))
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                text = "Developer",
                                color = palette.accent,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = "AndroidCus · @androidcus",
                                color = Color.White,
                                fontSize = 13.5.sp,
                                fontWeight = FontWeight.Medium
                            )
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Row(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(Color(0xFF229ED9).copy(alpha = 0.22f))
                                        .clickable {
                                            runCatching {
                                                context.startActivity(
                                                    Intent(Intent.ACTION_VIEW, Uri.parse(remoteLinks.telegramUrl))
                                                )
                                            }
                                        }
                                        .padding(vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.Center
                                ) {
                                    Icon(
                                        painter = painterResource(id = R.drawable.ic_telegram),
                                        contentDescription = "Telegram",
                                        tint = Color(0xFF38BDF8),
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = "Telegram",
                                        color = Color.White,
                                        fontSize = 12.5.sp,
                                        fontWeight = FontWeight.Medium
                                    )
                                }
                                Row(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(Color(0xFF25D366).copy(alpha = 0.20f))
                                        .clickable {
                                            runCatching {
                                                context.startActivity(
                                                    Intent(Intent.ACTION_VIEW, Uri.parse(remoteLinks.whatsappUrl))
                                                )
                                            }
                                        }
                                        .padding(vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.Center
                                ) {
                                    Icon(
                                        painter = painterResource(id = R.drawable.ic_whatsapp),
                                        contentDescription = "WhatsApp",
                                        tint = Color(0xFF4ADE80),
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = "WhatsApp",
                                        color = Color.White,
                                        fontSize = 12.5.sp,
                                        fontWeight = FontWeight.Medium
                                    )
                                }
                            }
                        }
                    }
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
                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = "Privacy & Policy",
                            fontSize = 20.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = Color.White
                        )
                        Text(
                            text = "100% Offline · Zero Data Collection",
                            fontSize = 12.sp,
                            color = palette.accent,
                            fontWeight = FontWeight.Medium
                        )
                    }
                },
                text = {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 360.dp)
                            .verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Text(
                            text = "Your music library belongs exclusively to you. Vesper Music operates completely offline and never transmits audio files, metadata, or usage activity to external servers.",
                            fontSize = 13.5.sp,
                            lineHeight = 20.sp,
                            color = Color(0xFFE4E4E7)
                        )
                        DialogInfoSection(
                            heading = "Storage & Media Access",
                            body = "Used strictly on-device to scan local songs, read embedded album art, load synced .lrc lyrics, and apply your chosen gallery wallpaper.",
                            headingColor = palette.accent
                        )
                        DialogInfoSection(
                            heading = "Notifications Permission",
                            body = "Used exclusively to display system media controls on your lock screen and notification shade during background playback.",
                            headingColor = palette.accent
                        )
                        DialogInfoSection(
                            heading = "No Tracking or Ads",
                            body = "Vesper Music contains zero advertisements, zero third-party analytics SDKs, and stores all playlists, favorites, and preferences locally on your phone.",
                            headingColor = palette.accent
                        )
                    }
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
    }
}

@Composable
private fun DialogInfoSection(
    heading: String,
    body: String,
    headingColor: Color
) {
    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
        Text(
            text = heading,
            color = headingColor,
            fontSize = 12.5.sp,
            fontWeight = FontWeight.SemiBold
        )
        Text(
            text = body,
            color = Color(0xFFD4D4D8),
            fontSize = 13.sp,
            lineHeight = 19.sp
        )
    }
}

private fun parsePreviewHex(hex: String, fallback: Color): Color {
    val clean = hex.trim().removePrefix("#")
    val value = clean.toLongOrNull(16) ?: return fallback
    return when (clean.length) {
        6 -> Color((0xFF000000L or value).toInt())
        8 -> Color(value.toInt())
        else -> fallback
    }
}

private fun themePreviewColors(style: ThemeStyle, accent: Color): Pair<Color, Color> = when (style) {
    ThemeStyle.OBSIDIAN -> Color(0xFF1A2030) to Color(0xFF090B11)
    ThemeStyle.GLASSIC -> Color(0xFF1E3A6D) to Color(0xFF0A1022)
    ThemeStyle.MIDNIGHT_AURORA -> Color(0xFF4C3A9E) to Color(0xFF0F1124)
    ThemeStyle.SUNSET_EMBER -> Color(0xFF7C2D36) to Color(0xFF1A0E14)
    ThemeStyle.EMERALD_ABYSS -> Color(0xFF115E59) to Color(0xFF07191C)
    ThemeStyle.CRIMSON_HORIZON -> Color(0xFFFB7185) to Color(0xFF0A070A)
    ThemeStyle.COBALT_HORIZON -> Color(0xFF38BDF8) to Color(0xFF070910)
    ThemeStyle.SOLID_PITCH -> Color(0xFF18181B) to Color(0xFF050507)
    ThemeStyle.SOLID_SLATE -> Color(0xFF283042) to Color(0xFF141821)
    ThemeStyle.SOLID_ESPRESSO -> Color(0xFF382721) to Color(0xFF16100E)
    ThemeStyle.DYNAMIC_ARTWORK -> accent.copy(alpha = 0.7f) to Color(0xFF07080C)
}

private fun themeSubtitle(style: ThemeStyle): String = when (style) {
    ThemeStyle.OBSIDIAN -> "Deep midnight gradient"
    ThemeStyle.GLASSIC -> "Real frosted glass blur"
    ThemeStyle.MIDNIGHT_AURORA -> "Violet nebula glow"
    ThemeStyle.SUNSET_EMBER -> "Warm copper dusk"
    ThemeStyle.EMERALD_ABYSS -> "Bioluminescent teal"
    ThemeStyle.CRIMSON_HORIZON -> "Coral horizon gradient"
    ThemeStyle.COBALT_HORIZON -> "Azure horizon gradient"
    ThemeStyle.SOLID_PITCH -> "True OLED solid black"
    ThemeStyle.SOLID_SLATE -> "Pure matte dark slate"
    ThemeStyle.SOLID_ESPRESSO -> "Pure matte warm dark"
    ThemeStyle.DYNAMIC_ARTWORK -> "Matches system wallpaper"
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
    subtitle: String? = null,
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
        Column(
            modifier = Modifier
                .weight(1f)
                .padding(end = 12.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = title,
                color = palette.textPrimary,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            if (subtitle != null) {
                Text(
                    text = subtitle,
                    color = palette.textSecondary,
                    fontSize = 12.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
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

@Composable
private fun SettingsValueActionRow(
    iconRes: Int,
    title: String,
    subtitle: String? = null,
    trailingValue: String,
    onClick: () -> Unit
) {
    val palette = LocalVesperPalette.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            painter = painterResource(id = iconRes),
            contentDescription = null,
            tint = palette.accent,
            modifier = Modifier.size(20.dp)
        )
        Spacer(modifier = Modifier.width(14.dp))
        Column(
            modifier = Modifier
                .weight(1f)
                .padding(end = 8.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = title,
                color = palette.textPrimary,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            if (subtitle != null) {
                Text(
                    text = subtitle,
                    color = palette.textSecondary,
                    fontSize = 12.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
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
    subtitle: String? = null,
    onClick: () -> Unit
) {
    val palette = LocalVesperPalette.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            painter = painterResource(id = iconRes),
            contentDescription = null,
            tint = palette.accent,
            modifier = Modifier.size(20.dp)
        )
        Spacer(modifier = Modifier.width(14.dp))
        Column(
            modifier = Modifier
                .weight(1f)
                .padding(end = 8.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = label,
                color = palette.textPrimary,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            if (subtitle != null) {
                Text(
                    text = subtitle,
                    color = palette.textSecondary,
                    fontSize = 12.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
        Icon(
            painter = painterResource(id = R.drawable.ic_chevron_right),
            contentDescription = null,
            tint = palette.textSecondary,
            modifier = Modifier.size(18.dp)
        )
    }
}

@Composable
private fun SettingsExpressiveSlider(
    value: Float,
    onValueChange: (Float) -> Unit,
    valueRange: ClosedFloatingPointRange<Float>,
    accentColor: Color,
    steps: Int = 0,
    modifier: Modifier = Modifier
) {
    val currentOnValueChange by rememberUpdatedState(onValueChange)
    val span = (valueRange.endInclusive - valueRange.start).coerceAtLeast(0.0001f)
    val normalized = ((value - valueRange.start) / span).coerceIn(0f, 1f)

    fun mapFractionToValue(fraction: Float): Float {
        val clamped = fraction.coerceIn(0f, 1f)
        val raw = valueRange.start + clamped * span
        return if (steps > 0) {
            val stepCount = steps + 1
            val snappedIdx = (clamped * stepCount).roundToInt().coerceIn(0, stepCount)
            valueRange.start + (snappedIdx.toFloat() / stepCount.toFloat()) * span
        } else {
            raw
        }
    }

    Canvas(
        modifier = modifier
            .fillMaxWidth()
            .height(38.dp)
            .pointerInput(valueRange, steps) {
                detectTapGestures { offset ->
                    val pad = 4.dp.toPx()
                    val usable = (size.width - pad * 2f).coerceAtLeast(1f)
                    val frac = ((offset.x - pad) / usable).coerceIn(0f, 1f)
                    currentOnValueChange(mapFractionToValue(frac))
                }
            }
            .pointerInput(valueRange, steps) {
                detectHorizontalDragGestures { change, _ ->
                    change.consume()
                    val pad = 4.dp.toPx()
                    val usable = (size.width - pad * 2f).coerceAtLeast(1f)
                    val frac = ((change.position.x - pad) / usable).coerceIn(0f, 1f)
                    currentOnValueChange(mapFractionToValue(frac))
                }
            }
    ) {
        val thumbW = 4.dp.toPx()
        val thumbH = 34.dp.toPx()
        val trackH = 14.dp.toPx()
        val gap = 4.5.dp.toPx()
        val pad = thumbW / 2f + 2.dp.toPx()
        val usableW = (size.width - pad * 2f).coerceAtLeast(1f)
        val centerY = size.height / 2f
        val thumbX = pad + normalized * usableW

        val trackTop = centerY - trackH / 2f
        val radius = CornerRadius(trackH / 2f, trackH / 2f)

        // Left active capsule track
        val activeEnd = (thumbX - thumbW / 2f - gap).coerceAtLeast(0f)
        if (activeEnd > 2f) {
            drawRoundRect(
                color = accentColor,
                topLeft = Offset(0f, trackTop),
                size = Size(activeEnd, trackH),
                cornerRadius = radius
            )
        }

        // Right inactive soft tinted capsule track
        val inactiveStart = (thumbX + thumbW / 2f + gap).coerceAtMost(size.width)
        val inactiveWidth = (size.width - inactiveStart).coerceAtLeast(0f)
        if (inactiveWidth > 2f) {
            drawRoundRect(
                color = accentColor.copy(alpha = 0.22f),
                topLeft = Offset(inactiveStart, trackTop),
                size = Size(inactiveWidth, trackH),
                cornerRadius = radius
            )
        }

        // Evenly spaced step dots inside both active and inactive tracks
        val dotCount = if (steps > 0) steps + 2 else 18
        val dotRadius = 1.9.dp.toPx()
        for (i in 0 until dotCount) {
            val dotX = pad + (i.toFloat() / (dotCount - 1).coerceAtLeast(1)) * usableW
            if (dotX < activeEnd - dotRadius) {
                drawCircle(
                    color = Color(0xFF0B0D14).copy(alpha = 0.42f),
                    radius = dotRadius,
                    center = Offset(dotX, centerY)
                )
            } else if (dotX > inactiveStart + dotRadius) {
                drawCircle(
                    color = accentColor.copy(alpha = 0.85f),
                    radius = dotRadius,
                    center = Offset(dotX, centerY)
                )
            }
        }

        // Vertical rounded pill thumb
        drawRoundRect(
            color = accentColor,
            topLeft = Offset(thumbX - thumbW / 2f, centerY - thumbH / 2f),
            size = Size(thumbW, thumbH),
            cornerRadius = CornerRadius(thumbW / 2f, thumbW / 2f)
        )
    }
}

