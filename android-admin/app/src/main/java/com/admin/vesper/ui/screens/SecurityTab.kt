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
import com.admin.vesper.ui.theme.AdminColors
import com.admin.vesper.ui.theme.adminCard
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun SecurityTab(
    storage: String,
    firebaseRtdbConfigured: Boolean,
    serverUrl: String,
    rtdbUrl: String,
    auditLogs: List<AdminAuditLogItem>,
    onSaveEndpoints: (String, String) -> Unit,
    onSignOut: () -> Unit
) {
    var editServerUrl by remember(serverUrl) { mutableStateOf(serverUrl) }
    var editRtdbUrl by remember(rtdbUrl) { mutableStateOf(rtdbUrl) }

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
                    text = "Backend & Sync Connection",
                    color = AdminColors.TextPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold
                )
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

                OutlinedTextField(
                    value = editServerUrl,
                    onValueChange = { editServerUrl = it },
                    label = { Text("Neon Backend API URL") },
                    singleLine = true,
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = editRtdbUrl,
                    onValueChange = { editRtdbUrl = it },
                    label = { Text("Firebase RTDB URL") },
                    singleLine = true,
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                Button(
                    onClick = { onSaveEndpoints(editServerUrl, editRtdbUrl) },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AdminColors.ElevatedSurface,
                        contentColor = AdminColors.TextPrimary
                    ),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Apply & Sync Endpoints", fontWeight = FontWeight.SemiBold)
                }

                OutlinedButton(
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
