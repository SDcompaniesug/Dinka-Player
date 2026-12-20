package com.admin.vesper.ui.screens

import androidx.compose.foundation.background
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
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
import androidx.compose.ui.graphics.Brush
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
    var signerSha256 by remember(config) { mutableStateOf(config.expectedSignerSha256) }
    var dialogTitle by remember(config) { mutableStateOf(config.updateDialogTitle) }
    var dialogMessage by remember(config) { mutableStateOf(config.updateDialogMessage) }
    var changelog by remember(config) { mutableStateOf(config.changelog) }

    val effectiveMin = maxOf(config.minSupportedVersionCode, config.latestVersionCode)
    val statusText = when {
        config.updateEnabled && config.forceUpdate ->
            "Force Update Active · Blocks builds below $effectiveMin"
        config.updateEnabled ->
            "Cancel Update Active · Optional prompt for v${config.latestVersionName}"
        else ->
            "All Versions Unlocked · Prompt Disabled"
    }
    val statusColor = when {
        config.updateEnabled && config.forceUpdate -> AdminColors.CrimsonDanger
        config.updateEnabled -> AdminColors.AmberWarn
        else -> AdminColors.MintSuccess
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(22.dp))
                    .background(
                        Brush.linearGradient(
                            colors = listOf(
                                statusColor.copy(alpha = 0.16f),
                                AdminColors.CardSurface
                            )
                        )
                    )
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(8.dp)
                            .clip(CircleShape)
                            .background(statusColor)
                    )
                    Text(
                        text = "SERVER GATE STATUS",
                        color = AdminColors.TextSecondary,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 0.8.sp
                    )
                }
                Text(
                    text = statusText,
                    color = statusColor,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold
                )
            }
        }

        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .adminCard(22.dp)
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Text(
                    text = "Update Behavior",
                    color = AdminColors.TextPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold
                )

                ToggleControlRow(
                    title = "Enable Update Prompt",
                    subtitle = "Display release dialog & create New Update notification",
                    checked = updateEnabled,
                    accentColor = AdminColors.CopperAccent,
                    onCheckedChange = { updateEnabled = it }
                )

                ToggleControlRow(
                    title = "Force Update",
                    subtitle = "Require users to install update (hides Cancel button)",
                    checked = updateEnabled && forceUpdate,
                    accentColor = AdminColors.CrimsonDanger,
                    onCheckedChange = { checked ->
                        if (checked) {
                            forceUpdate = true
                            updateEnabled = true
                        } else {
                            forceUpdate = false
                        }
                    }
                )

                ToggleControlRow(
                    title = "Cancel Update (Optional)",
                    subtitle = "Allow users to dismiss update dialog with Cancel",
                    checked = updateEnabled && !forceUpdate,
                    accentColor = AdminColors.SkyAccent,
                    onCheckedChange = { checked ->
                        if (checked) {
                            forceUpdate = false
                            updateEnabled = true
                        } else {
                            forceUpdate = true
                        }
                    }
                )
            }
        }

        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .adminCard(22.dp)
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "Release Build & APK",
                    color = AdminColors.TextPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedTextField(
                        value = latestCode,
                        onValueChange = { latestCode = it.filter { ch -> ch.isDigit() } },
                        label = { Text("Latest Build") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        colors = adminTextFieldColors(),
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = minCode,
                        onValueChange = { minCode = it.filter { ch -> ch.isDigit() } },
                        label = { Text("Min Supported") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        colors = adminTextFieldColors(),
                        modifier = Modifier.weight(1f)
                    )
                }

                OutlinedTextField(
                    value = latestName,
                    onValueChange = { latestName = it },
                    label = { Text("Version Name (e.g. 2.1.7)") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = apkUrl,
                    onValueChange = { apkUrl = it },
                    label = { Text("APK HTTPS URL (GitHub Raw, Releases, or CDN)") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = dialogTitle,
                    onValueChange = { dialogTitle = it },
                    label = { Text("Update Dialog Title") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = dialogMessage,
                    onValueChange = { dialogMessage = it },
                    label = { Text("Update Dialog Message") },
                    minLines = 2,
                    maxLines = 3,
                    shape = RoundedCornerShape(14.dp),
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = sha256,
                    onValueChange = { sha256 = it },
                    label = { Text("APK File SHA-256 Checksum (optional)") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = signerSha256,
                    onValueChange = { signerSha256 = it },
                    label = { Text("App Signature SHA-256 (Signing Cert)") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                Text(
                    text = "Update this fingerprint only when migrating the Vesper Music signing certificate. Accepts sha256:, colons, or 64 hex chars.",
                    color = AdminColors.TextSecondary,
                    fontSize = 11.sp,
                    lineHeight = 15.sp
                )

                OutlinedTextField(
                    value = changelog,
                    onValueChange = { changelog = it },
                    label = { Text("Release Changelog") },
                    minLines = 3,
                    maxLines = 5,
                    shape = RoundedCornerShape(14.dp),
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(modifier = Modifier.height(4.dp))

                Button(
                    enabled = !busy,
                    onClick = {
                        val lCode = latestCode.toIntOrNull()?.coerceAtLeast(1) ?: 2
                        val rawMin = minCode.toIntOrNull()?.coerceIn(1, lCode) ?: lCode
                        val mCode = if (updateEnabled && forceUpdate) lCode else rawMin
                        val normalizedSigner = signerSha256
                            .trim()
                            .replace(Regex("^sha256:", RegexOption.IGNORE_CASE), "")
                            .replace(":", "")
                            .replace(" ", "")
                            .lowercase()
                        onSaveUpdate(
                            AdminUpdateConfig(
                                updateEnabled = updateEnabled,
                                forceUpdate = forceUpdate,
                                latestVersionCode = lCode,
                                latestVersionName = latestName.trim().ifBlank { "2.1.0" },
                                minSupportedVersionCode = mCode,
                                apkDownloadUrl = apkUrl.trim(),
                                apkSha256 = sha256.trim(),
                                expectedSignerSha256 = normalizedSigner,
                                changelog = changelog.trim(),
                                updateDialogTitle = dialogTitle.trim()
                                    .ifBlank { "New Update" },
                                updateDialogMessage = dialogMessage.trim()
                                    .ifBlank { "A new release of Vesper Music is ready to download and install." }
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
                        .height(50.dp)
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
                            else -> "Publish Cancel Update"
                        },
                        fontWeight = FontWeight.Bold
                    )
                }

                Button(
                    enabled = !busy,
                    onClick = onCancelUpdate,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AdminColors.MintSuccess.copy(alpha = 0.14f),
                        contentColor = AdminColors.MintSuccess
                    ),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                ) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_cancel),
                        contentDescription = null,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "Unlock All Versions (Disable Gate)",
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }
    }
}

@Composable
private fun ToggleControlRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    accentColor: Color,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(AdminColors.ElevatedSurface.copy(alpha = 0.65f))
            .padding(horizontal = 14.dp, vertical = 12.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
            Text(
                text = title,
                color = AdminColors.TextPrimary,
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold
            )
            Text(
                text = subtitle,
                color = AdminColors.TextSecondary,
                fontSize = 11.5.sp,
                lineHeight = 16.sp
            )
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color(0xFF09090B),
                checkedTrackColor = accentColor,
                uncheckedThumbColor = AdminColors.TextSecondary,
                uncheckedTrackColor = AdminColors.CardSurface
            )
        )
    }
}
