package com.admin.vesper.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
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
        subtitle = "Obsidian & champagne copper",
        bgTop = "#111521", bgMid = "#0A0C13", bgBottom = "#06070B",
        cardSurface = "#171C29", solidSurface = "#151925",
        accent = "#E5A478", accentSecondary = "#C9785C",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 1
    ),
    AdminRemoteTheme(
        slug = "pure-glassic",
        name = "Pure Glassic",
        subtitle = "Liquid frosted studio glass",
        bgTop = "#12264A", bgMid = "#0B1730", bgBottom = "#050A14",
        cardSurface = "#1D355E", solidSurface = "#10203B",
        accent = "#7DD3FC", accentSecondary = "#C4B5FD",
        isFullSolid = false, isGlass = true, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 2
    ),
    AdminRemoteTheme(
        slug = "midnight-aurora",
        name = "Midnight Aurora",
        subtitle = "Electric violet nebula",
        bgTop = "#24144F", bgMid = "#120C29", bgBottom = "#06060F",
        cardSurface = "#1B1438", solidSurface = "#171130",
        accent = "#A78BFA", accentSecondary = "#38BDF8",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 3
    ),
    AdminRemoteTheme(
        slug = "sunset-ember",
        name = "Sunset Ember",
        subtitle = "Crimson dusk & coral glow",
        bgTop = "#431521", bgMid = "#1D0B12", bgBottom = "#090406",
        cardSurface = "#241118", solidSurface = "#1E0E14",
        accent = "#FB7185", accentSecondary = "#FDBA74",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 4
    ),
    AdminRemoteTheme(
        slug = "emerald-abyss",
        name = "Emerald Abyss",
        subtitle = "Bioluminescent deep emerald",
        bgTop = "#0A352A", bgMid = "#071B17", bgBottom = "#040B09",
        cardSurface = "#0F2621", solidSurface = "#0D211D",
        accent = "#34D399", accentSecondary = "#10B981",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 5
    ),
    AdminRemoteTheme(
        slug = "crimson-horizon",
        name = "Crimson Horizon",
        subtitle = "Velvet ruby horizon",
        bgTop = "#26080E", bgMid = "#130508", bgBottom = "#080305",
        cardSurface = "#220C12", solidSurface = "#1D090F",
        accent = "#F43F5E", accentSecondary = "#E11D48",
        isFullSolid = false, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 6
    ),
    AdminRemoteTheme(
        slug = "cobalt-horizon",
        name = "Cobalt Horizon",
        subtitle = "Royal sapphire azure",
        bgTop = "#091936", bgMid = "#071022", bgBottom = "#040710",
        cardSurface = "#101F3B", solidSurface = "#0D1A33",
        accent = "#3B82F6", accentSecondary = "#60A5FA",
        isFullSolid = false, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 7
    ),
    AdminRemoteTheme(
        slug = "pitch-black",
        name = "Pitch Black",
        subtitle = "OLED black & platinum",
        bgTop = "#050507", bgMid = "#050507", bgBottom = "#050507",
        cardSurface = "#121318", solidSurface = "#101116",
        accent = "#E4E4E7", accentSecondary = "#94A3B8",
        isFullSolid = true, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 8
    ),
    AdminRemoteTheme(
        slug = "graphite-slate",
        name = "Graphite Slate",
        subtitle = "Gunmetal & periwinkle",
        bgTop = "#161B26", bgMid = "#161B26", bgBottom = "#161B26",
        cardSurface = "#212838", solidSurface = "#1D2331",
        accent = "#818CF8", accentSecondary = "#6366F1",
        isFullSolid = true, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 9
    ),
    AdminRemoteTheme(
        slug = "espresso-cocoa",
        name = "Espresso Cocoa",
        subtitle = "Roast mocha & caramel",
        bgTop = "#1B120E", bgMid = "#1B120E", bgBottom = "#1B120E",
        cardSurface = "#2A1D16", solidSurface = "#241812",
        accent = "#D97706", accentSecondary = "#B45309",
        isFullSolid = true, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 10
    ),
    AdminRemoteTheme(
        slug = "dynamic-colors",
        name = "Dynamic Colors",
        subtitle = "Adaptive wallpaper iris",
        bgTop = "#101A26", bgMid = "#0A1019", bgBottom = "#06090F",
        cardSurface = "#152030", solidSurface = "#121C2B",
        accent = "#2DD4BF", accentSecondary = "#818CF8",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = true,
        enabled = true, sortOrder = 11
    )
)

private val GLASS_THEME_PRESETS: List<AdminRemoteTheme> = listOf(
    AdminRemoteTheme(
        slug = "crystal-ice-glass",
        name = "Crystal Ice Glass",
        subtitle = "Arctic glacier frosted glass",
        bgTop = "#0C2A3B", bgMid = "#071824", bgBottom = "#040C12",
        cardSurface = "#183F54", solidSurface = "#0D2434",
        accent = "#67E8F9", accentSecondary = "#E0F2FE",
        isFullSolid = false, isGlass = true, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 12
    ),
    AdminRemoteTheme(
        slug = "sapphire-glass",
        name = "Sapphire Glass",
        subtitle = "Deep cobalt prism glass",
        bgTop = "#0D214A", bgMid = "#08142E", bgBottom = "#040916",
        cardSurface = "#173164", solidSurface = "#0D1E40",
        accent = "#60A5FA", accentSecondary = "#38BDF8",
        isFullSolid = false, isGlass = true, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 13
    ),
    AdminRemoteTheme(
        slug = "nebula-glass",
        name = "Nebula Glass",
        subtitle = "Translucent amethyst glass",
        bgTop = "#2B1449", bgMid = "#170B2A", bgBottom = "#090412",
        cardSurface = "#3A1F5E", solidSurface = "#21103A",
        accent = "#C084FC", accentSecondary = "#F0ABFC",
        isFullSolid = false, isGlass = true, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 14
    ),
    AdminRemoteTheme(
        slug = "rose-champagne-glass",
        name = "Rose Champagne Glass",
        subtitle = "Smoked blush & rose gold glass",
        bgTop = "#331722", bgMid = "#1C0D14", bgBottom = "#0D0609",
        cardSurface = "#442230", solidSurface = "#28131C",
        accent = "#FDA4AF", accentSecondary = "#FDE68A",
        isFullSolid = false, isGlass = true, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 15
    ),
    AdminRemoteTheme(
        slug = "jade-prism-glass",
        name = "Jade Prism Glass",
        subtitle = "Luminous sea-glass teal",
        bgTop = "#0B302E", bgMid = "#061C1B", bgBottom = "#030D0C",
        cardSurface = "#154441", solidSurface = "#0C2927",
        accent = "#5EEAD4", accentSecondary = "#6EE7B7",
        isFullSolid = false, isGlass = true, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 16
    ),
    AdminRemoteTheme(
        slug = "smoked-quartz-glass",
        name = "Smoked Quartz Glass",
        subtitle = "Silver-smoke studio glass",
        bgTop = "#21252F", bgMid = "#14171F", bgBottom = "#080A0E",
        cardSurface = "#323846", solidSurface = "#1C2029",
        accent = "#CBD5E1", accentSecondary = "#94A3B8",
        isFullSolid = false, isGlass = true, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 17
    )
)

private val EXTRA_THEME_PRESETS: List<AdminRemoteTheme> = listOf(
    AdminRemoteTheme(
        slug = "royal-gold",
        name = "Royal Gold",
        subtitle = "Burnished 24K gold luxury",
        bgTop = "#241A08", bgMid = "#120D05", bgBottom = "#080603",
        cardSurface = "#1F180B", solidSurface = "#1A1409",
        accent = "#F59E0B", accentSecondary = "#FDE047",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 18
    ),
    AdminRemoteTheme(
        slug = "cyber-mint",
        name = "Cyber Mint",
        subtitle = "Neon mint & cyan matrix",
        bgTop = "#04241D", bgMid = "#031412", bgBottom = "#020807",
        cardSurface = "#0A241E", solidSurface = "#081E19",
        accent = "#00F5A0", accentSecondary = "#00D9F5",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 19
    ),
    AdminRemoteTheme(
        slug = "neon-tokyo",
        name = "Neon Tokyo",
        subtitle = "Electric magenta & cyan",
        bgTop = "#260C2E", bgMid = "#100B22", bgBottom = "#06040D",
        cardSurface = "#1F1030", solidSurface = "#190C28",
        accent = "#EC4899", accentSecondary = "#06B6D4",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 20
    ),
    AdminRemoteTheme(
        slug = "solar-flare",
        name = "Solar Flare",
        subtitle = "Molten tangerine & sunbeam",
        bgTop = "#381808", bgMid = "#1A0C06", bgBottom = "#090402",
        cardSurface = "#24130B", solidSurface = "#1E0F09",
        accent = "#FB923C", accentSecondary = "#FACC15",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 21
    ),
    AdminRemoteTheme(
        slug = "forest-moss",
        name = "Forest Moss",
        subtitle = "Deep pine & fresh lime",
        bgTop = "#0F2717", bgMid = "#09160E", bgBottom = "#040B06",
        cardSurface = "#122419", solidSurface = "#0E1E14",
        accent = "#4ADE80", accentSecondary = "#A3E635",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 22
    ),
    AdminRemoteTheme(
        slug = "amber-carbon",
        name = "Amber Carbon",
        subtitle = "Matte carbon & racing amber",
        bgTop = "#121215", bgMid = "#121215", bgBottom = "#121215",
        cardSurface = "#1D1D22", solidSurface = "#18181D",
        accent = "#FBBF24", accentSecondary = "#F97316",
        isFullSolid = true, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 23
    ),
    AdminRemoteTheme(
        slug = "ultraviolet-night",
        name = "Ultraviolet Night",
        subtitle = "Acid violet & orchid glow",
        bgTop = "#1B0F3B", bgMid = "#0E0820", bgBottom = "#06030F",
        cardSurface = "#1A1133", solidSurface = "#150E2A",
        accent = "#8B5CF6", accentSecondary = "#D946EF",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 24
    ),
    AdminRemoteTheme(
        slug = "blood-moon",
        name = "Blood Moon",
        subtitle = "Eclipse scarlet & charcoal",
        bgTop = "#2B0A0A", bgMid = "#140606", bgBottom = "#080202",
        cardSurface = "#240C0C", solidSurface = "#1E0909",
        accent = "#EF4444", accentSecondary = "#FB7185",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 25
    ),
    AdminRemoteTheme(
        slug = "arctic-lagoon",
        name = "Arctic Lagoon",
        subtitle = "Deep cyan ocean abyss",
        bgTop = "#072A36", bgMid = "#05171F", bgBottom = "#030A0E",
        cardSurface = "#0C2530", solidSurface = "#091F29",
        accent = "#22D3EE", accentSecondary = "#0EA5E9",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 26
    ),
    AdminRemoteTheme(
        slug = "champagne-noir",
        name = "Champagne Noir",
        subtitle = "OLED luxury cream gold",
        bgTop = "#0D0C0A", bgMid = "#0D0C0A", bgBottom = "#0D0C0A",
        cardSurface = "#191714", solidSurface = "#141210",
        accent = "#E6D5B8", accentSecondary = "#C4A484",
        isFullSolid = true, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 27
    ),
    AdminRemoteTheme(
        slug = "copper-canyon",
        name = "Copper Canyon",
        subtitle = "Terracotta & burnt sienna",
        bgTop = "#2D140C", bgMid = "#170B07", bgBottom = "#0A0403",
        cardSurface = "#26140E", solidSurface = "#20100B",
        accent = "#EA580C", accentSecondary = "#FDBA74",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 28
    ),
    AdminRemoteTheme(
        slug = "lavender-mist",
        name = "Lavender Mist",
        subtitle = "Soft iris & dusk plum",
        bgTop = "#221933", bgMid = "#120E1D", bgBottom = "#08060E",
        cardSurface = "#1F182F", solidSurface = "#1A1428",
        accent = "#D8B4FE", accentSecondary = "#A5B4FC",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 29
    ),
    AdminRemoteTheme(
        slug = "electric-lime",
        name = "Electric Lime",
        subtitle = "Sport volt green & obsidian",
        bgTop = "#172608", bgMid = "#0C1405", bgBottom = "#050902",
        cardSurface = "#15210B", solidSurface = "#111B09",
        accent = "#A3E635", accentSecondary = "#22C55E",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 30
    ),
    AdminRemoteTheme(
        slug = "deep-petrol",
        name = "Deep Petrol",
        subtitle = "Matte petrol ocean slate",
        bgTop = "#0B1A1E", bgMid = "#0B1A1E", bgBottom = "#0B1A1E",
        cardSurface = "#13262C", solidSurface = "#0F2025",
        accent = "#14B8A6", accentSecondary = "#0891B2",
        isFullSolid = true, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 31
    ),
    AdminRemoteTheme(
        slug = "rose-velvet",
        name = "Rose Velvet",
        subtitle = "Matte mulberry & blush",
        bgTop = "#1D0F18", bgMid = "#1D0F18", bgBottom = "#1D0F18",
        cardSurface = "#2B1824", solidSurface = "#24131E",
        accent = "#F472B6", accentSecondary = "#FB7185",
        isFullSolid = true, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 32
    ),
    AdminRemoteTheme(
        slug = "nordic-pine",
        name = "Nordic Pine",
        subtitle = "Calm matte evergreen",
        bgTop = "#0C1915", bgMid = "#0C1915", bgBottom = "#0C1915",
        cardSurface = "#142620", solidSurface = "#10201B",
        accent = "#6EE7B7", accentSecondary = "#34D399",
        isFullSolid = true, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 33
    ),
    AdminRemoteTheme(
        slug = "golden-hour",
        name = "Golden Hour",
        subtitle = "Honey sunset & warm indigo",
        bgTop = "#331D0F", bgMid = "#1E1021", bgBottom = "#0D0610",
        cardSurface = "#241720", solidSurface = "#1E121B",
        accent = "#FCD34D", accentSecondary = "#F472B6",
        isFullSolid = false, isGlass = false, showTopSheen = true, isDynamic = false,
        enabled = true, sortOrder = 34
    ),
    AdminRemoteTheme(
        slug = "titanium-ice",
        name = "Titanium Ice",
        subtitle = "Brushed titanium & ice blue",
        bgTop = "#141923", bgMid = "#141923", bgBottom = "#141923",
        cardSurface = "#1F2634", solidSurface = "#1A202D",
        accent = "#93C5FD", accentSecondary = "#E2E8F0",
        isFullSolid = true, isGlass = false, showTopSheen = false, isDynamic = false,
        enabled = true, sortOrder = 35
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
    val allPresets = remember { BUILTIN_THEME_PRESETS + GLASS_THEME_PRESETS + EXTRA_THEME_PRESETS }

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
                val cSec = parseHex(theme.accentSecondary, AdminColors.SkyAccent)
                val cAcc = parseHex(theme.accent, AdminColors.CopperAccent)
                val themeIsGlass = isGlassPreset(theme)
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
                                .background(Brush.linearGradient(listOf(cTop, cSec, cAcc)))
                                .then(
                                    if (themeIsGlass) {
                                        Modifier.border(
                                            width = 1.dp,
                                            brush = Brush.linearGradient(
                                                listOf(Color.White.copy(alpha = 0.78f), Color.White.copy(alpha = 0.18f))
                                            ),
                                            shape = RoundedCornerShape(13.dp)
                                        )
                                    } else Modifier
                                )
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
                    if (existing != null && hasCorruptedGlassHex(existing)) {
                        onSaveTheme(preset.copy(id = existing.id, enabled = true))
                    } else if (existing != null) {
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
                    text = "Frosted Glass Studio",
                    color = AdminColors.TextPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "True translucent liquid glass palettes with optical glow & crisp rims",
                    color = AdminColors.TextSecondary,
                    fontSize = 11.5.sp
                )
            }
        }

        items(GLASS_THEME_PRESETS, key = { "glass_${it.slug}" }) { preset ->
            val existing = themesBySlug[preset.slug.lowercase()]
            PresetCatalogCard(
                preset = preset,
                existingOnServer = existing,
                busy = busy,
                onPreview = { previewTheme = existing ?: preset },
                onPublish = {
                    if (existing != null && hasCorruptedGlassHex(existing)) {
                        onSaveTheme(preset.copy(id = existing.id, enabled = true))
                    } else if (existing != null) {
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
                    text = "More Curated Themes (${EXTRA_THEME_PRESETS.size})",
                    color = AdminColors.TextPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "Unique OLED, luxury metallic, gradient & neon studio looks",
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
                    if (existing != null && hasCorruptedGlassHex(existing)) {
                        onSaveTheme(preset.copy(id = existing.id, enabled = true))
                    } else if (existing != null) {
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
        val previewIsGlass = isGlassPreset(toPreview)
        val topCol = parseHex(toPreview.bgTop, Color(0xFF121829))
        val midCol = parseHex(toPreview.bgMid, Color(0xFF090C14))
        val botCol = parseHex(toPreview.bgBottom, Color(0xFF05060A))
        val bgBrush = Brush.verticalGradient(colors = listOf(topCol, midCol, botCol))
        val accCol = parseHex(toPreview.accent, AdminColors.CopperAccent)
        val secCol = parseHex(toPreview.accentSecondary, AdminColors.SkyAccent)
        val cardCol = if (previewIsGlass) {
            Color.White.copy(alpha = 0.16f)
        } else {
            parseHex(toPreview.cardSurface, Color(0xFF192033))
        }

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
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(20.dp))
                        .background(bgBrush)
                        .then(
                            if (previewIsGlass) {
                                Modifier.border(
                                    width = 1.dp,
                                    brush = Brush.linearGradient(
                                        listOf(Color.White.copy(alpha = 0.45f), Color.White.copy(alpha = 0.10f), secCol.copy(alpha = 0.28f))
                                    ),
                                    shape = RoundedCornerShape(20.dp)
                                )
                            } else Modifier
                        )
                ) {
                    if (previewIsGlass) {
                        Box(
                            modifier = Modifier
                                .size(140.dp)
                                .offset(x = (-30).dp, y = (-26).dp)
                                .clip(CircleShape)
                                .background(Brush.radialGradient(listOf(accCol.copy(alpha = 0.55f), Color.Transparent)))
                        )
                        Box(
                            modifier = Modifier
                                .size(130.dp)
                                .align(Alignment.BottomEnd)
                                .offset(x = 24.dp, y = 26.dp)
                                .clip(CircleShape)
                                .background(Brush.radialGradient(listOf(secCol.copy(alpha = 0.48f), Color.Transparent)))
                        )
                    }
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Text(toPreview.name, color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                        if (toPreview.subtitle.isNotBlank()) {
                            Text(toPreview.subtitle, color = Color(0xFFE4E4E7), fontSize = 12.sp)
                        }
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(
                                    if (previewIsGlass) {
                                        Brush.linearGradient(
                                            listOf(
                                                Color.White.copy(alpha = 0.24f),
                                                Color.White.copy(alpha = 0.08f),
                                                accCol.copy(alpha = 0.10f)
                                            )
                                        )
                                    } else {
                                        Brush.linearGradient(listOf(cardCol, cardCol))
                                    }
                                )
                                .then(
                                    if (previewIsGlass) {
                                        Modifier.border(
                                            width = 1.dp,
                                            brush = Brush.linearGradient(
                                                listOf(Color.White.copy(alpha = 0.58f), Color.White.copy(alpha = 0.15f), secCol.copy(alpha = 0.30f))
                                            ),
                                            shape = RoundedCornerShape(16.dp)
                                        )
                                    } else Modifier
                                )
                                .padding(14.dp)
                        ) {
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(
                                    text = if (previewIsGlass) "Frosted Glass Surface" else "Now Playing Surface",
                                    color = Color.White,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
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
    val cSec = parseHex(preset.accentSecondary, AdminColors.SkyAccent)
    val cAcc = parseHex(preset.accent, AdminColors.CopperAccent)
    val needsRepair = existingOnServer != null && hasCorruptedGlassHex(existingOnServer)
    val isLive = existingOnServer?.enabled == true && !needsRepair
    val isDraft = existingOnServer != null && !existingOnServer.enabled && !needsRepair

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
                    .background(Brush.linearGradient(listOf(cTop, cSec, cAcc)))
                    .then(
                        if (preset.isGlass) {
                            Modifier.border(
                                width = 1.dp,
                                brush = Brush.linearGradient(
                                    listOf(Color.White.copy(alpha = 0.78f), Color.White.copy(alpha = 0.18f))
                                ),
                                shape = RoundedCornerShape(12.dp)
                            )
                        } else Modifier
                    )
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
                        containerColor = when {
                            needsRepair -> AdminColors.AmberWarn
                            isDraft -> AdminColors.SkyAccent
                            else -> AdminColors.CopperAccent
                        },
                        contentColor = Color(0xFF09090B)
                    ),
                    shape = RoundedCornerShape(10.dp),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Text(
                        text = when {
                            needsRepair -> "Repair"
                            isDraft -> "Enable"
                            else -> "Publish"
                        },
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

private fun hasCorruptedGlassHex(theme: AdminRemoteTheme): Boolean {
    val card = theme.cardSurface.trim().removePrefix("#").uppercase()
    val solid = theme.solidSurface.trim().removePrefix("#").uppercase()
    return card == "28FFFF" || solid == "CC131B" || card == "24E0F2" || solid == "D90F1E" || card.length == 8 || solid.length == 8
}

private fun isGlassPreset(theme: AdminRemoteTheme): Boolean {
    if (theme.isGlass) return true
    val slug = theme.slug.lowercase()
    val name = theme.name.lowercase()
    return slug.contains("glass") || slug.contains("frost") || slug.contains("crystal") || slug.contains("prism") ||
        name.contains("glass") || name.contains("frost")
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
