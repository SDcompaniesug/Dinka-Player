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
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.admin.vesper.R
import com.admin.vesper.model.AdminUpdateConfig
import com.admin.vesper.ui.theme.AdminColors
import com.admin.vesper.ui.theme.adminCard

@Composable
fun UpdatesTab(
    config: AdminUpdateConfig,
    busy: Boolean,
    onSaveUpdate: (AdminUpdateConfig) -> Unit,
    onCancelUpdate: () -> Unit
) {
    var updateEnabled by remember(config) { mutableStateOf(config.updateEnabled) }
    var forceUpdate by remember(config) { mutableStateOf(config.forceUpdate) }
    var latestCode by remember(config) { mutableStateOf(config.latestVersionCode.toString()) }
    var latestName by remember(config) { mutableStateOf(config.latestVersionName) }
    var minCode by remember(config) { mutableStateOf(config.minSupportedVersionCode.toString()) }
    var apkUrl by remember(config) { mutableStateOf(config.apkDownloadUrl) }
    var sha256 by remember(config) { mutableStateOf(config.apkSha256) }
    var dialogTitle by remember(config) { mutableStateOf(config.updateDialogTitle) }
    var dialogMessage by remember(config) { mutableStateOf(config.updateDialogMessage) }
    var changelog by remember(config) { mutableStateOf(config.changelog) }

    val statusText = when {
        config.updateEnabled && config.forceUpdate ->
            "FORCE UPDATE ACTIVE (Blocks builds below ${config.minSupportedVersionCode})"
        config.updateEnabled ->
            "OPTIONAL UPDATE ACTIVE (Latest v${config.latestVersionName} · Cancel allowed)"
        else ->
            "NO UPDATE GATE ACTIVE (All versions allowed)"
    }
    val statusColor = when {
        config.updateEnabled && config.forceUpdate -> AdminColors.CrimsonDanger
        config.updateEnabled -> AdminColors.AmberWarn
        else -> AdminColors.MintSuccess
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .adminCard(18.dp, borderColor = statusColor.copy(alpha = 0.45f))
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = "Server Update Gate Status",
                    color = AdminColors.TextSecondary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium
                )
                Text(
                    text = statusText,
                    color = statusColor,
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.Bold
                )
            }
        }

        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .adminCard(18.dp)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "Release Controls",
                    color = AdminColors.TextPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.SemiBold
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Enable Update Prompt",
                            color = AdminColors.TextPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Medium
                        )
                        Text(
                            text = "Show update dialog & push FCM alert to Vesper Music",
                            color = AdminColors.TextSecondary,
                            fontSize = 12.sp
                        )
                    }
                    Switch(
                        checked = updateEnabled,
                        onCheckedChange = { updateEnabled = it },
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = Color(0xFF09090B),
                            checkedTrackColor = AdminColors.CopperAccent
                        )
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    listOf(
                        false to "Optional (Allow Cancel)",
                        true to "Force Update"
                    ).forEach { (isForce, label) ->
                        val selected = forceUpdate == isForce
                        val chipColor = if (isForce) AdminColors.CrimsonDanger else AdminColors.CopperAccent
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(12.dp))
                                .background(
                                    if (selected) chipColor.copy(alpha = 0.22f)
                                    else Color.White.copy(alpha = 0.05f)
                                )
                                .clickable {
                                    forceUpdate = isForce
                                    updateEnabled = true
                                }
                                .padding(vertical = 10.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = label,
                                color = if (selected) chipColor else AdminColors.TextSecondary,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedTextField(
                        value = latestCode,
                        onValueChange = { latestCode = it.filter { ch -> ch.isDigit() } },
                        label = { Text("Latest Build") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        colors = adminTextFieldColors(),
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = minCode,
                        onValueChange = { minCode = it.filter { ch -> ch.isDigit() } },
                        label = { Text("Min Supported") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        colors = adminTextFieldColors(),
                        modifier = Modifier.weight(1f)
                    )
                }

                OutlinedTextField(
                    value = latestName,
                    onValueChange = { latestName = it },
                    label = { Text("Version Name (e.g. 2.1.0)") },
                    singleLine = true,
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = apkUrl,
                    onValueChange = { apkUrl = it },
                    label = { Text("APK HTTPS URL (GitHub Raw, Releases, or CDN)") },
                    singleLine = true,
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = dialogTitle,
                    onValueChange = { dialogTitle = it },
                    label = { Text("Update Dialog Title") },
                    singleLine = true,
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = dialogMessage,
                    onValueChange = { dialogMessage = it },
                    label = { Text("Update Dialog Subtitle") },
                    minLines = 2,
                    maxLines = 3,
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = sha256,
                    onValueChange = { sha256 = it },
                    label = { Text("APK SHA-256 Checksum (optional)") },
                    singleLine = true,
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = changelog,
                    onValueChange = { changelog = it },
                    label = { Text("Release Changelog") },
                    minLines = 3,
                    maxLines = 5,
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                Button(
                    enabled = !busy,
                    onClick = {
                        val lCode = latestCode.toIntOrNull()?.coerceAtLeast(1) ?: 2
                        val mCode = minCode.toIntOrNull()?.coerceIn(1, lCode) ?: lCode
                        onSaveUpdate(
                            AdminUpdateConfig(
                                updateEnabled = updateEnabled,
                                forceUpdate = forceUpdate,
                                latestVersionCode = lCode,
                                latestVersionName = latestName.trim().ifBlank { "2.1.0" },
                                minSupportedVersionCode = mCode,
                                apkDownloadUrl = apkUrl.trim(),
                                apkSha256 = sha256.trim(),
                                changelog = changelog.trim(),
                                updateDialogTitle = dialogTitle.trim()
                                    .ifBlank { "A new release of Vesper Music is ready to download & install." },
                                updateDialogMessage = dialogMessage.trim()
                                    .ifBlank { "An updated version is available. Download it to get the latest improvements." }
                            )
                        )
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (updateEnabled && forceUpdate) AdminColors.CrimsonDanger else AdminColors.CopperAccent,
                        contentColor = Color(0xFF09090B)
                    ),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                ) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_update),
                        contentDescription = null,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = when {
                            !updateEnabled -> "Save Disabled State"
                            forceUpdate -> "Publish Force Update"
                            else -> "Publish Optional Update"
                        },
                        fontWeight = FontWeight.Bold
                    )
                }

                OutlinedButton(
                    enabled = !busy,
                    onClick = onCancelUpdate,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(46.dp)
                ) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_cancel),
                        contentDescription = null,
                        tint = AdminColors.MintSuccess,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "Cancel Active Update (Unlock All Versions)",
                        color = AdminColors.MintSuccess,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }
    }
}
