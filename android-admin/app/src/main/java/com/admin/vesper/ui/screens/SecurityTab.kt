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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.admin.vesper.BuildConfig
import com.admin.vesper.R
import com.admin.vesper.model.AdminAuditLogItem
import com.admin.vesper.model.BackendConfigState
import com.admin.vesper.ui.theme.AdminColors
import com.admin.vesper.ui.theme.adminCard
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun SecurityTab(
    storage: String,
    firebaseRtdbConfigured: Boolean,
    adminEmail: String,
    serverUrl: String,
    backendConfig: BackendConfigState?,
    auditLogs: List<AdminAuditLogItem>,
    busy: Boolean,
    onSaveFirebaseBackendUrl: (String) -> Unit,
    onSaveLocalServerUrl: (String) -> Unit,
    onSignOut: () -> Unit
) {
    val activeRemoteUrl = backendConfig?.backendBaseUrl?.ifBlank { serverUrl } ?: serverUrl
    var editFirebaseBackendUrl by remember(activeRemoteUrl) { mutableStateOf(activeRemoteUrl) }
    var editLocalServerUrl by remember(serverUrl) { mutableStateOf(serverUrl) }

    val validFirebaseHttps = editFirebaseBackendUrl.trim().startsWith("https://", ignoreCase = true)
    val validLocalHttps = editLocalServerUrl.trim().startsWith("https://", ignoreCase = true)

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .adminCard(22.dp)
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(RoundedCornerShape(11.dp))
                            .background(AdminColors.CopperAccent.copy(alpha = 0.14f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_settings),
                            contentDescription = null,
                            tint = AdminColors.CopperAccent,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                    Column {
                        Text(
                            text = "Settings & Infrastructure",
                            color = AdminColors.TextPrimary,
                            fontSize = 17.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Manage Firebase RTDB endpoint, session, and admin security",
                            color = AdminColors.TextSecondary,
                            fontSize = 11.5.sp
                        )
                    }
                }

                SettingMetaRow("Admin Account", adminEmail, AdminColors.TextPrimary)
                SettingMetaRow(
                    "Database Engine",
                    if (storage == "neon") "Neon PostgreSQL" else "Local Preview",
                    if (storage == "neon") AdminColors.MintSuccess else AdminColors.CopperAccent
                )
                SettingMetaRow(
                    "Firebase RTDB Bridge",
                    if (firebaseRtdbConfigured) "Connected (Live Push)" else "Backend SSE Fallback",
                    if (firebaseRtdbConfigured) AdminColors.MintSuccess else AdminColors.SkyAccent
                )

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(AdminColors.ElevatedSurface.copy(alpha = 0.55f))
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Admin Signature (Permanent)",
                            color = AdminColors.TextSecondary,
                            fontSize = 12.sp
                        )
                        Text(
                            text = "LOCKED FOREVER",
                            color = AdminColors.CopperAccent,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 0.6.sp
                        )
                    }
                    SelectionContainer {
                        Text(
                            text = "sha256:${BuildConfig.LOCKED_SIGNING_SHA256}",
                            color = AdminColors.TextPrimary,
                            fontSize = 10.5.sp,
                            fontFamily = FontFamily.Monospace,
                            lineHeight = 14.sp
                        )
                    }
                }

                if (!backendConfig?.firebaseError.isNullOrBlank()) {
                    Text(
                        text = "Firebase status: ${backendConfig?.firebaseError}",
                        color = AdminColors.AmberWarn,
                        fontSize = 12.sp
                    )
                }

                OutlinedTextField(
                    value = editFirebaseBackendUrl,
                    onValueChange = { editFirebaseBackendUrl = it },
                    label = { Text("Published Backend URL (app_config/backend_base_url)") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                Button(
                    enabled = !busy && validFirebaseHttps,
                    onClick = { onSaveFirebaseBackendUrl(editFirebaseBackendUrl) },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AdminColors.CopperAccent,
                        contentColor = Color(0xFF09090B)
                    ),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                ) {
                    Text("Update Firebase Backend URL", fontWeight = FontWeight.Bold)
                }

                OutlinedTextField(
                    value = editLocalServerUrl,
                    onValueChange = { editLocalServerUrl = it },
                    label = { Text("Local Admin API Endpoint Override") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                Button(
                    enabled = !busy && validLocalHttps,
                    onClick = { onSaveLocalServerUrl(editLocalServerUrl) },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AdminColors.SkyAccent.copy(alpha = 0.14f),
                        contentColor = AdminColors.SkyAccent
                    ),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(46.dp)
                ) {
                    Text("Reconnect Admin Endpoint", fontWeight = FontWeight.SemiBold)
                }

                Button(
                    enabled = !busy,
                    onClick = onSignOut,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AdminColors.CrimsonDanger.copy(alpha = 0.14f),
                        contentColor = AdminColors.CrimsonDanger
                    ),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(46.dp)
                ) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_logout),
                        contentDescription = null,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Sign Out", fontWeight = FontWeight.SemiBold)
                }
            }
        }

        item {
            Text(
                text = "Audit Timeline",
                color = AdminColors.TextPrimary,
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.padding(top = 2.dp, start = 2.dp)
            )
        }

        if (auditLogs.isEmpty()) {
            item {
                Text(
                    text = "No audit events recorded yet.",
                    color = AdminColors.TextSecondary,
                    fontSize = 13.sp
                )
            }
        } else {
            items(auditLogs, key = { it.id }) { log ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .adminCard(16.dp)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = log.action,
                            color = AdminColors.CopperAccent,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = SimpleDateFormat("MMM d, HH:mm", Locale.US).format(Date(log.createdAt)),
                            color = AdminColors.TextSecondary,
                            fontSize = 11.sp
                        )
                    }
                    Text(
                        text = log.summary,
                        color = Color(0xFFE4E4E7),
                        fontSize = 12.5.sp
                    )
                }
            }
        }
    }
}

@Composable
private fun SettingMetaRow(label: String, value: String, valueColor: Color) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(AdminColors.ElevatedSurface.copy(alpha = 0.55f))
            .padding(horizontal = 12.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, color = AdminColors.TextSecondary, fontSize = 12.5.sp)
        Text(value, color = valueColor, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold)
    }
}
