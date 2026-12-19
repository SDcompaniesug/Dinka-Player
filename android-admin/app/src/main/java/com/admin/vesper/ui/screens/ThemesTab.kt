package com.admin.vesper.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.admin.vesper.R
import com.admin.vesper.model.AdminRemoteTheme
import com.admin.vesper.ui.theme.AdminColors
import com.admin.vesper.ui.theme.adminCard

private val BUILTIN_THEME_PRESETS: List<AdminRemoteTheme> = listOf(
    AdminRemoteTheme(
        slug = "obsidian-dark",
        name = "Obsidian Dark",
        subtitle = "Deep midnight gradient",
        bgTop = "#0E111A", bgMid = "#090B11", bgBottom = "#06070B",
        cardSurface = "#161924", solidSurface = "#161924",
        accent = "#E5A478", accentSecondary = "#C9785C",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 1
    ),
    AdminRemoteTheme(
        slug = "pure-glassic",
        name = "Pure Glassic",
        subtitle = "Real frosted glass blur",
        bgTop = "#101930", bgMid = "#0A1022", bgBottom = "#050812",
        cardSurface = "#28FFFFFF", solidSurface = "#CC131B30",
        accent = "#F0B48A", accentSecondary = "#7DD3FC",
        isFullSolid = false, isGlass = true, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 2
    ),
    AdminRemoteTheme(
        slug = "midnight-aurora",
        name = "Midnight Aurora",
        subtitle = "Violet nebula glow",
        bgTop = "#21184B", bgMid = "#101124", bgBottom = "#06070D",
        cardSurface = "#181730", solidSurface = "#181730",
        accent = "#A78BFA", accentSecondary = "#60A5FA",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 3
    ),
    AdminRemoteTheme(
        slug = "sunset-ember",
        name = "Sunset Ember",
        subtitle = "Warm copper dusk",
        bgTop = "#3E1720", bgMid = "#190E15", bgBottom = "#070609",
        cardSurface = "#1F141A", solidSurface = "#1F141A",
        accent = "#F59E0B", accentSecondary = "#FB7185",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 4
    ),
    AdminRemoteTheme(
        slug = "emerald-abyss",
        name = "Emerald Abyss",
        subtitle = "Bioluminescent teal",
        bgTop = "#0E3431", bgMid = "#091A1D", bgBottom = "#05090B",
        cardSurface = "#102223", solidSurface = "#102223",
        accent = "#34D399", accentSecondary = "#2DD4BF",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 5
    ),
    AdminRemoteTheme(
        slug = "crimson-horizon",
        name = "Crimson Horizon",
        subtitle = "Coral horizon gradient",
        bgTop = "#0A070A", bgMid = "#0A070A", bgBottom = "#070609",
        cardSurface = "#181116", solidSurface = "#181116",
        accent = "#FB7185", accentSecondary = "#F97316",
        isFullSolid = false, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 6
    ),
    AdminRemoteTheme(
        slug = "cobalt-horizon",
        name = "Cobalt Horizon",
        subtitle = "Azure horizon gradient",
        bgTop = "#070910", bgMid = "#070910", bgBottom = "#06080D",
        cardSurface = "#101724", solidSurface = "#101724",
        accent = "#38BDF8", accentSecondary = "#818CF8",
        isFullSolid = false, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 7
    ),
    AdminRemoteTheme(
        slug = "pitch-black",
        name = "Pitch Black",
        subtitle = "True OLED solid black",
        bgTop = "#050507", bgMid = "#050507", bgBottom = "#050507",
        cardSurface = "#121318", solidSurface = "#121318",
        accent = "#E5A478", accentSecondary = "#9CA3AF",
        isFullSolid = true, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 8
    ),
    AdminRemoteTheme(
        slug = "graphite-slate",
        name = "Graphite Slate",
        subtitle = "Pure matte dark slate",
        bgTop = "#141821", bgMid = "#141821", bgBottom = "#141821",
        cardSurface = "#1E2430", solidSurface = "#1E2430",
        accent = "#60A5FA", accentSecondary = "#818CF8",
        isFullSolid = true, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 9
    ),
    AdminRemoteTheme(
        slug = "espresso-cocoa",
        name = "Espresso Cocoa",
        subtitle = "Pure matte warm dark",
        bgTop = "#16100E", bgMid = "#16100E", bgBottom = "#16100E",
        cardSurface = "#221916", solidSurface = "#221916",
        accent = "#F59E0B", accentSecondary = "#FB7185",
        isFullSolid = true, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 10
    ),
    AdminRemoteTheme(
        slug = "dynamic-colors",
        name = "Dynamic Colors",
        subtitle = "Matches system wallpaper",
        bgTop = "#121829", bgMid = "#0C0E16", bgBottom = "#07080C",
        cardSurface = "#151822", solidSurface = "#151822",
        accent = "#E5A478", accentSecondary = "#60A5FA",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = true,
        enabled = true, sortOrder = 11
    )
)

private val EXTRA_THEME_PRESETS: List<AdminRemoteTheme> = listOf(
    AdminRemoteTheme(
        slug = "royal-gold",
        name = "Royal Gold",
        subtitle = "Obsidian & warm gold",
        bgTop = "#1C140A", bgMid = "#0D0A07", bgBottom = "#050507",
        cardSurface = "#191510", solidSurface = "#17130E",
        accent = "#F59E0B", accentSecondary = "#FDE68A",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 12
    ),
    AdminRemoteTheme(
        slug = "cyber-mint",
        name = "Cyber Mint",
        subtitle = "Deep matrix emerald",
        bgTop = "#071E1A", bgMid = "#061012", bgBottom = "#040708",
        cardSurface = "#0E1D1B", solidSurface = "#0D1A18",
        accent = "#34D399", accentSecondary = "#38BDF8",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 13
    ),
    AdminRemoteTheme(
        slug = "arctic-frost",
        name = "Arctic Frost",
        subtitle = "Icy frosted glass studio",
        bgTop = "#0F2233", bgMid = "#09131F", bgBottom = "#050910",
        cardSurface = "#24E0F2FE", solidSurface = "#D90F1E2E",
        accent = "#7DD3FC", accentSecondary = "#BAE6FD",
        isFullSolid = false, isGlass = true, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 14
    ),
    AdminRemoteTheme(
        slug = "velvet-violet",
        name = "Velvet Violet",
        subtitle = "Plum dusk & neon lilac",
        bgTop = "#22102E", bgMid = "#110918", bgBottom = "#07040B",
        cardSurface = "#1C1225", solidSurface = "#181020",
        accent = "#C084FC", accentSecondary = "#F472B6",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 15
    ),
    AdminRemoteTheme(
        slug = "neon-tokyo",
        name = "Neon Tokyo",
        subtitle = "Electric magenta & cyan",
        bgTop = "#1E0F28", bgMid = "#0B1020", bgBottom = "#05060C",
        cardSurface = "#171429", solidSurface = "#141125",
        accent = "#F43F5E", accentSecondary = "#22D3EE",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 16
    ),
    AdminRemoteTheme(
        slug = "deep-sapphire",
        name = "Deep Sapphire",
        subtitle = "Midnight ocean blue",
        bgTop = "#0A1B38", bgMid = "#061022", bgBottom = "#040812",
        cardSurface = "#0E1A30", solidSurface = "#0C1628",
        accent = "#60A5FA", accentSecondary = "#38BDF8",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 17
    ),
    AdminRemoteTheme(
        slug = "forest-moss",
        name = "Forest Moss",
        subtitle = "Calm pine & sage",
        bgTop = "#112419", bgMid = "#0A140F", bgBottom = "#050A07",
        cardSurface = "#132019", solidSurface = "#101B15",
        accent = "#4ADE80", accentSecondary = "#A3E635",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 18
    ),
    AdminRemoteTheme(
        slug = "rose-quartz",
        name = "Rose Quartz",
        subtitle = "Soft blush & charcoal",
        bgTop = "#2A151D", bgMid = "#140B0F", bgBottom = "#090507",
        cardSurface = "#1F1318", solidSurface = "#1A1014",
        accent = "#FDA4AF", accentSecondary = "#FBCFE8",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 19
    ),
    AdminRemoteTheme(
        slug = "amber-carbon",
        name = "Amber Carbon",
        subtitle = "Matte carbon & amber",
        bgTop = "#111114", bgMid = "#111114", bgBottom = "#0E0E11",
        cardSurface = "#1A1A1F", solidSurface = "#17171C",
        accent = "#FBBF24", accentSecondary = "#F97316",
        isFullSolid = true, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 20
    ),
    AdminRemoteTheme(
        slug = "solar-flare",
        name = "Solar Flare",
        subtitle = "Tangerine glow & obsidian",
        bgTop = "#33170A", bgMid = "#160B07", bgBottom = "#070505",
        cardSurface = "#1E120C", solidSurface = "#1A0F0A",
        accent = "#FB923C", accentSecondary = "#FACC15",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 21
    )
)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ThemesTab(
    themes: List<AdminRemoteTheme>,
    busy: Boolean,
    onSaveTheme: (AdminRemoteTheme) -> Unit,
    onDeleteTheme: (String) -> Unit
) {
    var editingTheme by remember { mutableStateOf<AdminRemoteTheme?>(null) }
    var previewTheme by remember { mutableStateOf<AdminRemoteTheme?>(null) }
    var confirmDeleteTheme by remember { mutableStateOf<AdminRemoteTheme?>(null) }

    val themesBySlug = remember(themes) {
        themes.associateBy { it.slug.lowercase() }
    }
    val allPresets = remember { BUILTIN_THEME_PRESETS + EXTRA_THEME_PRESETS }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .adminCard(22.dp)
                    .padding(18.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "App Themes (${themes.size})",
                        color = AdminColors.TextPrimary,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "${themes.count { it.enabled }} published live · Edit, publish or remove any style",
                        color = AdminColors.TextSecondary,
                        fontSize = 12.sp
                    )
                }

                Button(
                    enabled = !busy,
                    onClick = { editingTheme = AdminRemoteTheme() },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AdminColors.CopperAccent,
                        contentColor = Color(0xFF09090B)
                    ),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_add),
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("New", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                }
            }
        }

        if (themes.isEmpty()) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .adminCard(20.dp)
                        .padding(24.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "No themes on server yet. Publish a built-in or preset theme below.",
                        color = AdminColors.TextSecondary,
                        fontSize = 13.sp
                    )
                }
            }
        } else {
            items(themes, key = { it.id }) { theme ->
                val cTop = parseHex(theme.bgTop, Color(0xFF121829))
                val cAcc = parseHex(theme.accent, AdminColors.CopperAccent)
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .adminCard(18.dp)
                        .clickable { previewTheme = theme }
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(44.dp)
                                .clip(RoundedCornerShape(13.dp))
                                .background(Brush.linearGradient(listOf(cTop, cAcc)))
                        )
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = theme.name,
                                color = AdminColors.TextPrimary,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = theme.subtitle.ifBlank { "Server theme" },
                                color = AdminColors.TextSecondary,
                                fontSize = 12.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Switch(
                            checked = theme.enabled,
                            enabled = !busy,
                            onCheckedChange = { enabled ->
                                onSaveTheme(theme.copy(enabled = enabled))
                            },
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = Color(0xFF09090B),
                                checkedTrackColor = AdminColors.MintSuccess,
                                uncheckedThumbColor = AdminColors.TextSecondary,
                                uncheckedTrackColor = AdminColors.ElevatedSurface
                            )
                        )
                        IconButton(onClick = { editingTheme = theme }) {
                            Icon(
                                painter = painterResource(id = R.drawable.ic_edit),
                                contentDescription = "Edit theme",
                                tint = AdminColors.SkyAccent,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        IconButton(onClick = { confirmDeleteTheme = theme }) {
                            Icon(
                                painter = painterResource(id = R.drawable.ic_delete),
                                contentDescription = "Delete theme",
                                tint = AdminColors.CrimsonDanger,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }

                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        ThemeTagPill(
                            text = if (theme.enabled) "Published" else "Hidden",
                            tint = if (theme.enabled) AdminColors.MintSuccess else AdminColors.TextSecondary
                        )
                        if (theme.isGlass) ThemeTagPill("Glassic Blur", AdminColors.SkyAccent)
                        if (theme.isFullSolid) ThemeTagPill("Full Solid", AdminColors.CopperAccent)
                        if (theme.isDynamic) ThemeTagPill("Dynamic Art", AdminColors.AmberWarn)
                        if (!theme.showTopSheen) ThemeTagPill("Clean Header", AdminColors.TextSecondary)
                    }
                }
            }
        }

        item {
            Column(
                modifier = Modifier.padding(top = 8.dp, bottom = 2.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Text(
                    text = "Built-in Themes Library",
                    color = AdminColors.TextPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "Classic Vesper themes — tap Publish to push to server or tap card to customize",
                    color = AdminColors.TextSecondary,
                    fontSize = 11.5.sp
                )
            }
        }

        items(BUILTIN_THEME_PRESETS, key = { "builtin_${it.slug}" }) { preset ->
            val existing = themesBySlug[preset.slug.lowercase()]
            PresetCatalogCard(
                preset = preset,
                existingOnServer = existing,
                busy = busy,
                onPreview = { previewTheme = existing ?: preset },
                onPublish = {
                    if (existing != null) {
                        onSaveTheme(existing.copy(enabled = true))
                    } else {
                        onSaveTheme(preset.copy(id = "", enabled = true))
                    }
                }
            )
        }

        item {
            Column(
                modifier = Modifier.padding(top = 8.dp, bottom = 2.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Text(
                    text = "More Curated Themes",
                    color = AdminColors.TextPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "New studio palettes ready to publish to Vesper Music",
                    color = AdminColors.TextSecondary,
                    fontSize = 11.5.sp
                )
            }
        }

        items(EXTRA_THEME_PRESETS, key = { "extra_${it.slug}" }) { preset ->
            val existing = themesBySlug[preset.slug.lowercase()]
            PresetCatalogCard(
                preset = preset,
                existingOnServer = existing,
                busy = busy,
                onPreview = { previewTheme = existing ?: preset },
                onPublish = {
                    if (existing != null) {
                        onSaveTheme(existing.copy(enabled = true))
                    } else {
                        onSaveTheme(preset.copy(id = "", enabled = true))
                    }
                }
            )
        }
    }

    val toDelete = confirmDeleteTheme
    if (toDelete != null) {
        AlertDialog(
            onDismissRequest = { confirmDeleteTheme = null },
            containerColor = AdminColors.CardSurface,
            shape = RoundedCornerShape(24.dp),
            title = { Text("Delete Theme?", color = AdminColors.TextPrimary, fontWeight = FontWeight.Bold) },
            text = {
                Text(
                    text = "Remove \"${toDelete.name}\" from Vesper Music server themes?",
                    color = AdminColors.TextSecondary,
                    fontSize = 13.5.sp
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        onDeleteTheme(toDelete.id)
                        confirmDeleteTheme = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = AdminColors.CrimsonDanger, contentColor = Color.White),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text("Delete", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmDeleteTheme = null }) {
                    Text("Cancel", color = AdminColors.TextSecondary)
                }
            }
        )
    }

    val toPreview = previewTheme
    if (toPreview != null) {
        val bgBrush = Brush.verticalGradient(
            colors = listOf(
                parseHex(toPreview.bgTop, Color(0xFF121829)),
                parseHex(toPreview.bgMid, Color(0xFF090C14)),
                parseHex(toPreview.bgBottom, Color(0xFF05060A))
            )
        )
        val cardCol = parseHex(toPreview.cardSurface, Color(0xFF192033))
        val accCol = parseHex(toPreview.accent, AdminColors.CopperAccent)
        val secCol = parseHex(toPreview.accentSecondary, AdminColors.SkyAccent)

        AlertDialog(
            onDismissRequest = { previewTheme = null },
            containerColor = AdminColors.CardSurface,
            shape = RoundedCornerShape(26.dp),
            title = {
                Text(
                    text = toPreview.name,
                    color = AdminColors.TextPrimary,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(bgBrush)
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(toPreview.name, color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                    if (toPreview.subtitle.isNotBlank()) {
                        Text(toPreview.subtitle, color = Color(0xFFD4D4D8), fontSize = 12.sp)
                    }
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(cardCol)
                            .padding(14.dp)
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text("Now Playing Surface", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(accCol)
                                        .padding(horizontal = 10.dp, vertical = 5.dp)
                                ) {
                                    Text("Primary", color = Color(0xFF09090B), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                }
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(secCol)
                                        .padding(horizontal = 10.dp, vertical = 5.dp)
                                ) {
                                    Text("Secondary", color = Color(0xFF09090B), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        editingTheme = toPreview
                        previewTheme = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = AdminColors.CopperAccent, contentColor = Color(0xFF09090B)),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text(if (toPreview.id.isBlank()) "Customize & Publish" else "Edit Theme", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { previewTheme = null }) {
                    Text("Close", color = AdminColors.TextSecondary)
                }
            }
        )
    }

    val draft = editingTheme
    if (draft != null) {
        var name by remember(draft) { mutableStateOf(draft.name) }
        var subtitle by remember(draft) { mutableStateOf(draft.subtitle) }
        var bgTop by remember(draft) { mutableStateOf(draft.bgTop) }
        var bgMid by remember(draft) { mutableStateOf(draft.bgMid) }
        var bgBottom by remember(draft) { mutableStateOf(draft.bgBottom) }
        var cardSurface by remember(draft) { mutableStateOf(draft.cardSurface) }
        var solidSurface by remember(draft) { mutableStateOf(draft.solidSurface) }
        var accent by remember(draft) { mutableStateOf(draft.accent) }
        var accentSecondary by remember(draft) { mutableStateOf(draft.accentSecondary) }
        var isFullSolid by remember(draft) { mutableStateOf(draft.isFullSolid) }
        var isGlass by remember(draft) { mutableStateOf(draft.isGlass) }
        var showTopSheen by remember(draft) { mutableStateOf(draft.showTopSheen) }
        var isDynamic by remember(draft) { mutableStateOf(draft.isDynamic) }
        var enabled by remember(draft) { mutableStateOf(draft.enabled) }

        AlertDialog(
            onDismissRequest = { editingTheme = null },
            containerColor = AdminColors.CardSurface,
            shape = RoundedCornerShape(26.dp),
            title = {
                Text(
                    text = if (draft.id.isBlank()) "Create / Publish Theme" else "Edit Theme",
                    color = AdminColors.TextPrimary,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 440.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "Quick-load a preset palette",
                        color = AdminColors.TextSecondary,
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.Medium
                    )
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        allPresets.forEach { preset ->
                            val tint = parseHex(preset.accent, AdminColors.CopperAccent)
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(tint.copy(alpha = 0.16f))
                                    .clickable {
                                        name = preset.name
                                        subtitle = preset.subtitle
                                        bgTop = preset.bgTop
                                        bgMid = preset.bgMid
                                        bgBottom = preset.bgBottom
                                        cardSurface = preset.cardSurface
                                        solidSurface = preset.solidSurface
                                        accent = preset.accent
                                        accentSecondary = preset.accentSecondary
                                        isFullSolid = preset.isFullSolid
                                        isGlass = preset.isGlass
                                        showTopSheen = preset.showTopSheen
                                        isDynamic = preset.isDynamic
                                    }
                                    .padding(horizontal = 10.dp, vertical = 7.dp)
                            ) {
                                Text(text = preset.name, color = tint, fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold)
                            }
                        }
                    }

                    OutlinedTextField(
                        value = name, onValueChange = { name = it },
                        label = { Text("Theme Name") }, singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = subtitle, onValueChange = { subtitle = it },
                        label = { Text("Subtitle") }, singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = accent, onValueChange = { accent = it },
                            label = { Text("Accent") }, singleLine = true,
                            shape = RoundedCornerShape(14.dp),
                            colors = adminTextFieldColors(), modifier = Modifier.weight(1f)
                        )
                        OutlinedTextField(
                            value = accentSecondary, onValueChange = { accentSecondary = it },
                            label = { Text("Secondary") }, singleLine = true,
                            shape = RoundedCornerShape(14.dp),
                            colors = adminTextFieldColors(), modifier = Modifier.weight(1f)
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = bgTop, onValueChange = { bgTop = it },
                            label = { Text("Bg Top") }, singleLine = true,
                            shape = RoundedCornerShape(14.dp),
                            colors = adminTextFieldColors(), modifier = Modifier.weight(1f)
                        )
                        OutlinedTextField(
                            value = bgMid, onValueChange = { bgMid = it },
                            label = { Text("Bg Mid") }, singleLine = true,
                            shape = RoundedCornerShape(14.dp),
                            colors = adminTextFieldColors(), modifier = Modifier.weight(1f)
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = bgBottom, onValueChange = { bgBottom = it },
                            label = { Text("Bg Bottom") }, singleLine = true,
                            shape = RoundedCornerShape(14.dp),
                            colors = adminTextFieldColors(), modifier = Modifier.weight(1f)
                        )
                        OutlinedTextField(
                            value = cardSurface, onValueChange = { cardSurface = it },
                            label = { Text("Card") }, singleLine = true,
                            shape = RoundedCornerShape(14.dp),
                            colors = adminTextFieldColors(), modifier = Modifier.weight(1f)
                        )
                    }
                    OutlinedTextField(
                        value = solidSurface, onValueChange = { solidSurface = it },
                        label = { Text("Dialog Surface") }, singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )

                    ThemeFlagSwitch("Published to Vesper Music", enabled, AdminColors.MintSuccess) { enabled = it }
                    ThemeFlagSwitch("Full Solid Background", isFullSolid, AdminColors.CopperAccent) { isFullSolid = it }
                    ThemeFlagSwitch("Frosted Glassic Blur", isGlass, AdminColors.SkyAccent) { isGlass = it }
                    ThemeFlagSwitch("Show Top Accent Sheen", showTopSheen, AdminColors.CopperAccent) { showTopSheen = it }
                    ThemeFlagSwitch("Dynamic Artwork Colors", isDynamic, AdminColors.AmberWarn) { isDynamic = it }
                }
            },
            confirmButton = {
                Button(
                    enabled = name.trim().isNotEmpty() && !busy,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AdminColors.CopperAccent,
                        contentColor = Color(0xFF09090B)
                    ),
                    shape = RoundedCornerShape(12.dp),
                    onClick = {
                        onSaveTheme(
                            draft.copy(
                                name = name.trim(),
                                subtitle = subtitle.trim(),
                                bgTop = bgTop.trim(),
                                bgMid = bgMid.trim(),
                                bgBottom = bgBottom.trim(),
                                cardSurface = cardSurface.trim(),
                                solidSurface = solidSurface.trim(),
                                accent = accent.trim(),
                                accentSecondary = accentSecondary.trim(),
                                isFullSolid = isFullSolid,
                                isGlass = isGlass,
                                showTopSheen = showTopSheen,
                                isDynamic = isDynamic,
                                enabled = enabled
                            )
                        )
                        editingTheme = null
                    }
                ) {
                    Text(if (enabled) "Save & Publish" else "Save Draft", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { editingTheme = null }) {
                    Text("Cancel", color = AdminColors.TextSecondary)
                }
            }
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun PresetCatalogCard(
    preset: AdminRemoteTheme,
    existingOnServer: AdminRemoteTheme?,
    busy: Boolean,
    onPreview: () -> Unit,
    onPublish: () -> Unit
) {
    val cTop = parseHex(preset.bgTop, Color(0xFF121829))
    val cAcc = parseHex(preset.accent, AdminColors.CopperAccent)
    val isLive = existingOnServer?.enabled == true
    val isDraft = existingOnServer != null && !existingOnServer.enabled

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .adminCard(18.dp)
            .clickable(onClick = onPreview)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(Brush.linearGradient(listOf(cTop, cAcc)))
            )
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = preset.name,
                    color = AdminColors.TextPrimary,
                    fontSize = 14.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = preset.subtitle,
                    color = AdminColors.TextSecondary,
                    fontSize = 11.5.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            if (isLive) {
                ThemeTagPill("On Server", AdminColors.MintSuccess)
            } else {
                Button(
                    enabled = !busy,
                    onClick = onPublish,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (isDraft) AdminColors.SkyAccent else AdminColors.CopperAccent,
                        contentColor = Color(0xFF09090B)
                    ),
                    shape = RoundedCornerShape(10.dp),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Text(
                        text = if (isDraft) "Enable" else "Publish",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            if (preset.isGlass) ThemeTagPill("Glassic Blur", AdminColors.SkyAccent)
            if (preset.isFullSolid) ThemeTagPill("Full Solid", AdminColors.CopperAccent)
            if (preset.isDynamic) ThemeTagPill("Dynamic Art", AdminColors.AmberWarn)
            if (!preset.showTopSheen) ThemeTagPill("Clean Header", AdminColors.TextSecondary)
        }
    }
}

@Composable
private fun ThemeTagPill(text: String, tint: Color) {
    Text(
        text = text,
        color = tint,
        fontSize = 10.5.sp,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier
            .clip(RoundedCornerShape(8.dp))
            .background(tint.copy(alpha = 0.13f))
            .padding(horizontal = 8.dp, vertical = 3.dp)
    )
}

@Composable
private fun ThemeFlagSwitch(
    label: String,
    checked: Boolean,
    accent: Color,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(AdminColors.ElevatedSurface.copy(alpha = 0.55f))
            .padding(horizontal = 12.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, color = AdminColors.TextSecondary, fontSize = 13.sp, fontWeight = FontWeight.Medium)
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color(0xFF09090B),
                checkedTrackColor = accent
            )
        )
    }
}

private fun parseHex(hex: String, fallback: Color): Color {
    val clean = hex.trim().removePrefix("#")
    val value = clean.toLongOrNull(16) ?: return fallback
    return when (clean.length) {
        6 -> Color((0xFF000000L or value).toInt())
        8 -> Color(value.toInt())
        else -> fallback
    }
}
