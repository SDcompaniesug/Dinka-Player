package com.admin.vesper.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
                        text = "${themes.count { it.enabled }} published live · Edit or remove any style",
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
                        text = "No themes found on server. Tap New to create one.",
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
                    Text("Edit Theme", fontWeight = FontWeight.Bold)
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
                    text = if (draft.id.isBlank()) "Create Theme" else "Edit Theme",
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
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        PresetButton("Royal Gold", AdminColors.CopperAccent) {
                            name = "Royal Gold"; subtitle = "Obsidian & warm gold"
                            bgTop = "#1C140A"; bgMid = "#0D0A07"; bgBottom = "#050507"
                            cardSurface = "#191510"; solidSurface = "#17130E"
                            accent = "#F59E0B"; accentSecondary = "#FDE68A"
                            isFullSolid = false; isGlass = false; showTopSheen = true; isDynamic = false
                        }
                        PresetButton("Cyber Mint", AdminColors.MintSuccess) {
                            name = "Cyber Mint"; subtitle = "Deep matrix emerald"
                            bgTop = "#071E1A"; bgMid = "#061012"; bgBottom = "#040708"
                            cardSurface = "#0E1D1B"; solidSurface = "#0D1A18"
                            accent = "#34D399"; accentSecondary = "#38BDF8"
                            isFullSolid = false; isGlass = false; showTopSheen = true; isDynamic = false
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

@Composable
private fun androidx.compose.foundation.layout.RowScope.PresetButton(
    label: String,
    tint: Color,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .weight(1f)
            .clip(RoundedCornerShape(10.dp))
            .background(tint.copy(alpha = 0.16f))
            .clickable(onClick = onClick)
            .padding(vertical = 8.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(text = label, color = tint, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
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
