package com.admin.vesper.ui.screens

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

@Composable
fun ThemesTab(
    themes: List<AdminRemoteTheme>,
    busy: Boolean,
    onSaveTheme: (AdminRemoteTheme) -> Unit,
    onDeleteTheme: (String) -> Unit
) {
    var editingTheme by remember { mutableStateOf<AdminRemoteTheme?>(null) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = "Remote Themes (${themes.size})",
                        color = AdminColors.TextPrimary,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Published live into Vesper Music Theme Picker",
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
                    Text("New Theme", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                }
            }
        }

        if (themes.isEmpty()) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .adminCard(18.dp)
                        .padding(24.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "No remote themes published yet. Tap New Theme to push a custom theme to Vesper Music.",
                        color = AdminColors.TextSecondary,
                        fontSize = 13.sp
                    )
                }
            }
        } else {
            items(themes, key = { it.id }) { theme ->
                val cTop = parseHex(theme.bgTop, Color(0xFF121829))
                val cAcc = parseHex(theme.accent, AdminColors.CopperAccent)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .adminCard(16.dp)
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(42.dp)
                            .clip(RoundedCornerShape(12.dp))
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
                            text = "${theme.subtitle} · ${theme.accent}",
                            color = AdminColors.TextSecondary,
                            fontSize = 12.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    Switch(
                        checked = theme.enabled,
                        onCheckedChange = { enabled ->
                            onSaveTheme(theme.copy(enabled = enabled))
                        },
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = Color(0xFF09090B),
                            checkedTrackColor = AdminColors.MintSuccess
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
                    IconButton(onClick = { onDeleteTheme(theme.id) }) {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_delete),
                            contentDescription = "Delete theme",
                            tint = AdminColors.CrimsonDanger,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
        }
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

        AlertDialog(
            onDismissRequest = { editingTheme = null },
            containerColor = AdminColors.CardSurface,
            shape = RoundedCornerShape(24.dp),
            title = {
                Text(
                    text = if (draft.id.isBlank()) "Create Remote Theme" else "Edit Theme",
                    color = AdminColors.TextPrimary,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 420.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        PresetButton("Royal Gold", AdminColors.CopperAccent) {
                            name = "Royal Gold"; subtitle = "Obsidian & warm gold"
                            bgTop = "#1C140A"; bgMid = "#0D0A07"; bgBottom = "#050507"
                            cardSurface = "#191510"; solidSurface = "#17130E"
                            accent = "#F59E0B"; accentSecondary = "#FDE68A"
                        }
                        PresetButton("Cyber Mint", AdminColors.MintSuccess) {
                            name = "Cyber Mint"; subtitle = "Deep matrix emerald"
                            bgTop = "#071E1A"; bgMid = "#061012"; bgBottom = "#040708"
                            cardSurface = "#0E1D1B"; solidSurface = "#0D1A18"
                            accent = "#34D399"; accentSecondary = "#38BDF8"
                        }
                    }

                    OutlinedTextField(
                        value = name, onValueChange = { name = it },
                        label = { Text("Theme Name") }, singleLine = true,
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = subtitle, onValueChange = { subtitle = it },
                        label = { Text("Subtitle") }, singleLine = true,
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = accent, onValueChange = { accent = it },
                            label = { Text("Accent") }, singleLine = true,
                            colors = adminTextFieldColors(), modifier = Modifier.weight(1f)
                        )
                        OutlinedTextField(
                            value = accentSecondary, onValueChange = { accentSecondary = it },
                            label = { Text("Secondary") }, singleLine = true,
                            colors = adminTextFieldColors(), modifier = Modifier.weight(1f)
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = bgTop, onValueChange = { bgTop = it },
                            label = { Text("Bg Top") }, singleLine = true,
                            colors = adminTextFieldColors(), modifier = Modifier.weight(1f)
                        )
                        OutlinedTextField(
                            value = bgBottom, onValueChange = { bgBottom = it },
                            label = { Text("Bg Bottom") }, singleLine = true,
                            colors = adminTextFieldColors(), modifier = Modifier.weight(1f)
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = cardSurface, onValueChange = { cardSurface = it },
                            label = { Text("Card") }, singleLine = true,
                            colors = adminTextFieldColors(), modifier = Modifier.weight(1f)
                        )
                        OutlinedTextField(
                            value = solidSurface, onValueChange = { solidSurface = it },
                            label = { Text("Surface") }, singleLine = true,
                            colors = adminTextFieldColors(), modifier = Modifier.weight(1f)
                        )
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Full Solid Background", color = AdminColors.TextSecondary, fontSize = 13.sp)
                        Switch(
                            checked = isFullSolid,
                            onCheckedChange = { isFullSolid = it },
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = Color(0xFF09090B),
                                checkedTrackColor = AdminColors.CopperAccent
                            )
                        )
                    }
                }
            },
            confirmButton = {
                Button(
                    enabled = name.trim().isNotEmpty(),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AdminColors.CopperAccent,
                        contentColor = Color(0xFF09090B)
                    ),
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
                                isFullSolid = isFullSolid
                            )
                        )
                        editingTheme = null
                    }
                ) {
                    Text("Publish", fontWeight = FontWeight.Bold)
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
            .padding(vertical = 7.dp),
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
