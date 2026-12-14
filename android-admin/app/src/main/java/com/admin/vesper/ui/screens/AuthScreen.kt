package com.admin.vesper.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.admin.vesper.R
import com.admin.vesper.model.AdminAuthStatus
import com.admin.vesper.ui.theme.AdminColors
import com.admin.vesper.ui.theme.adminCard

@Composable
fun AuthScreen(
    authStatus: AdminAuthStatus?,
    serverUrl: String,
    rtdbUrl: String,
    loading: Boolean,
    errorMessage: String?,
    onSaveEndpoints: (String, String) -> Unit,
    onRefreshStatus: () -> Unit,
    onClaimPasscode: (String) -> Unit,
    onLogin: (String) -> Unit
) {
    var passcode by remember { mutableStateOf("") }
    var confirmPasscode by remember { mutableStateOf("") }
    var showEndpoints by remember { mutableStateOf(false) }
    var editServerUrl by remember(serverUrl) { mutableStateOf(serverUrl) }
    var editRtdbUrl by remember(rtdbUrl) { mutableStateOf(rtdbUrl) }

    val isUnclaimed = authStatus?.mode == "unclaimed"

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AdminColors.PitchBlack)
            .statusBarsPadding()
            .navigationBarsPadding()
            .imePadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Image(
            painter = painterResource(id = R.drawable.ic_admin_app_icon),
            contentDescription = "Vesper Admin",
            modifier = Modifier.size(72.dp)
        )
        Spacer(modifier = Modifier.height(14.dp))
        Text(
            text = "Vesper Admin",
            color = AdminColors.TextPrimary,
            fontSize = 24.sp,
            fontWeight = FontWeight.Bold
        )
        Text(
            text = if (isUnclaimed) "First-Time Admin Setup" else "Sign in to Control Center",
            color = AdminColors.TextSecondary,
            fontSize = 13.5.sp
        )

        Spacer(modifier = Modifier.height(22.dp))

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .adminCard(22.dp)
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (authStatus != null) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    val dbLabel = if (authStatus.storage == "neon") "Neon PostgreSQL" else "Preview Storage"
                    Text(
                        text = "$dbLabel · ${if (authStatus.firebaseRtdbConfigured) "RTDB Live" else "SSE Live"}",
                        color = if (authStatus.storage == "neon") AdminColors.MintSuccess else AdminColors.CopperAccent,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = "Refresh",
                        color = AdminColors.SkyAccent,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        modifier = Modifier.clickable { onRefreshStatus() }
                    )
                }
            }

            if (isUnclaimed) {
                Text(
                    text = "Set a strong admin passcode (minimum 6 characters). This locks admin access on your backend.",
                    color = AdminColors.TextSecondary,
                    fontSize = 12.5.sp,
                    lineHeight = 18.sp
                )
            }

            OutlinedTextField(
                value = passcode,
                onValueChange = { passcode = it },
                label = { Text(if (isUnclaimed) "Create Admin Passcode" else "Admin Passcode") },
                singleLine = true,
                visualTransformation = PasswordVisualTransformation(),
                colors = adminTextFieldColors(),
                modifier = Modifier.fillMaxWidth()
            )

            if (isUnclaimed) {
                OutlinedTextField(
                    value = confirmPasscode,
                    onValueChange = { confirmPasscode = it },
                    label = { Text("Confirm Passcode") },
                    singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )
            }

            if (!errorMessage.isNullOrBlank()) {
                Text(
                    text = errorMessage,
                    color = AdminColors.CrimsonDanger,
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.Medium
                )
            }

            val validSubmit = !loading && passcode.length >= 6 &&
                (!isUnclaimed || passcode == confirmPasscode)

            Button(
                onClick = {
                    if (isUnclaimed) onClaimPasscode(passcode) else onLogin(passcode)
                },
                enabled = validSubmit || (!isUnclaimed && !loading && passcode.isNotBlank()),
                colors = ButtonDefaults.buttonColors(
                    containerColor = AdminColors.CopperAccent,
                    contentColor = Color(0xFF09090B)
                ),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp)
            ) {
                if (loading) {
                    CircularProgressIndicator(
                        color = Color(0xFF09090B),
                        strokeWidth = 2.dp,
                        modifier = Modifier.size(20.dp)
                    )
                } else {
                    Text(
                        text = if (isUnclaimed) "Claim Admin & Enter" else "Unlock Control Center",
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.5.sp
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        TextButton(onClick = { showEndpoints = !showEndpoints }) {
            Text(
                text = if (showEndpoints) "Hide Connection Settings" else "Server & Firebase RTDB Settings",
                color = AdminColors.SkyAccent,
                fontSize = 13.sp
            )
        }

        if (showEndpoints) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .adminCard(18.dp)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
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
                    label = { Text("Firebase RTDB URL (optional)") },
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
                    Text("Save & Reconnect", fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@Composable
fun adminTextFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = AdminColors.CopperAccent,
    unfocusedBorderColor = Color.White.copy(alpha = 0.16f),
    focusedTextColor = AdminColors.TextPrimary,
    unfocusedTextColor = AdminColors.TextPrimary,
    focusedLabelColor = AdminColors.CopperAccent,
    unfocusedLabelColor = AdminColors.TextSecondary,
    cursorColor = AdminColors.CopperAccent
)
