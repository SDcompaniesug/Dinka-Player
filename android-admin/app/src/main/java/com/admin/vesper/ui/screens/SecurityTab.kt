package com.admin.vesper.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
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
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .adminCard(18.dp)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "Backend Configuration",
                    color = AdminColors.TextPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "Updates Firebase RTDB app_config/backend_base_url through your authenticated backend API so all Vesper Music clients discover the live API endpoint.",
                    color = AdminColors.TextSecondary,
                    fontSize = 12.sp,
                    lineHeight = 17.sp
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("Admin Account", color = AdminColors.TextSecondary, fontSize = 13.sp)
                    Text(adminEmail, color = AdminColors.TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("Database Engine", color = AdminColors.TextSecondary, fontSize = 13.sp)
                    Text(
                        text = if (storage == "neon") "Neon PostgreSQL" else "Local Preview",
                        color = if (storage == "neon") AdminColors.MintSuccess else AdminColors.CopperAccent,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("Firebase RTDB Bridge", color = AdminColors.TextSecondary, fontSize = 13.sp)
                    Text(
                        text = if (firebaseRtdbConfigured) "Connected (Live Push)" else "Backend SSE Fallback",
                        color = if (firebaseRtdbConfigured) AdminColors.MintSuccess else AdminColors.SkyAccent,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold
                    )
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
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Update Firebase Backend URL", fontWeight = FontWeight.Bold)
                }

                OutlinedTextField(
                    value = editLocalServerUrl,
                    onValueChange = { editLocalServerUrl = it },
                    label = { Text("Local Admin API Endpoint Override") },
                    singleLine = true,
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedButton(
                    enabled = !busy && validLocalHttps,
                    onClick = { onSaveLocalServerUrl(editLocalServerUrl) },
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Reconnect Admin Endpoint", color = AdminColors.SkyAccent, fontWeight = FontWeight.SemiBold)
                }

                OutlinedButton(
                    enabled = !busy,
                    onClick = onSignOut,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_logout),
                        contentDescription = null,
                        tint = AdminColors.CrimsonDanger,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Sign Out", color = AdminColors.CrimsonDanger, fontWeight = FontWeight.SemiBold)
                }
            }
        }

        item {
            Text(
                text = "Recent Admin Activity",
                color = AdminColors.TextPrimary,
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.padding(top = 4.dp)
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
                        .adminCard(14.dp)
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(3.dp)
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
