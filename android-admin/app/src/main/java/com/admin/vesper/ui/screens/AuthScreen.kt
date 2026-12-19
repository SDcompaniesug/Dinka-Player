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
import androidx.compose.foundation.text.KeyboardOptions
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.admin.vesper.R
import com.admin.vesper.model.AdminAuthStatus
import com.admin.vesper.ui.theme.AdminColors
import com.admin.vesper.ui.theme.adminCard

private enum class AuthFlowMode {
    LOGIN,
    RESET_REQUEST_PIN,
    RESET_VERIFY_PIN,
    RESET_SET_PASSWORD
}

@Composable
fun AuthScreen(
    authStatus: AdminAuthStatus?,
    initialEmail: String,
    serverUrl: String,
    loading: Boolean,
    errorMessage: String?,
    statusMessage: String?,
    onSaveServerUrl: (String) -> Unit,
    onRefreshStatus: () -> Unit,
    onLogin: (email: String, password: String) -> Unit,
    onRequestResetPin: (email: String, onSent: () -> Unit) -> Unit,
    onVerifyResetPin: (email: String, pin: String, onVerified: () -> Unit) -> Unit,
    onConfirmPasswordReset: (email: String, pin: String, newPassword: String, onDone: () -> Unit) -> Unit
) {
    var mode by remember { mutableStateOf(AuthFlowMode.LOGIN) }
    var email by remember(initialEmail) { mutableStateOf(initialEmail) }
    var password by remember { mutableStateOf("") }
    var resetPin by remember { mutableStateOf("") }
    var newPassword by remember { mutableStateOf("") }
    var confirmPassword by remember { mutableStateOf("") }

    var showEndpointEditor by remember(serverUrl) { mutableStateOf(serverUrl.isBlank()) }
    var editServerUrl by remember(serverUrl) { mutableStateOf(serverUrl) }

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
            text = when (mode) {
                AuthFlowMode.LOGIN -> "Sign in to Vesper Control Center"
                AuthFlowMode.RESET_REQUEST_PIN -> "Recover Admin Password"
                AuthFlowMode.RESET_VERIFY_PIN -> "Verify 6-Digit Gmail PIN"
                AuthFlowMode.RESET_SET_PASSWORD -> "Set New Admin Password"
            },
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
                        text = "$dbLabel · ${if (authStatus.firebaseRtdbConfigured) "Firebase Connected" else "API Live"}",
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
            } else if (serverUrl.isNotBlank()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = serverUrl,
                        color = AdminColors.TextSecondary,
                        fontSize = 11.5.sp,
                        modifier = Modifier.weight(1f)
                    )
                    Text(
                        text = "Retry",
                        color = AdminColors.SkyAccent,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        modifier = Modifier.clickable { onRefreshStatus() }
                    )
                }
            }

            when (mode) {
                AuthFlowMode.LOGIN -> {
                    OutlinedTextField(
                        value = email,
                        onValueChange = { email = it },
                        label = { Text("Administrator Gmail") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                        colors = adminTextFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        label = { Text("Password") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        visualTransformation = PasswordVisualTransformation(),
                        colors = adminTextFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.End
                    ) {
                        Text(
                            text = "Forgot Password?",
                            color = AdminColors.SkyAccent,
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.clickable {
                                resetPin = ""
                                mode = AuthFlowMode.RESET_REQUEST_PIN
                            }
                        )
                    }

                    if (!statusMessage.isNullOrBlank()) {
                        Text(
                            text = statusMessage,
                            color = AdminColors.MintSuccess,
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.Medium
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

                    Button(
                        onClick = { onLogin(email, password) },
                        enabled = !loading && email.contains("@") && password.isNotBlank() && serverUrl.isNotBlank(),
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
                            Text("Sign In", fontWeight = FontWeight.Bold, fontSize = 14.5.sp)
                        }
                    }
                }

                AuthFlowMode.RESET_REQUEST_PIN -> {
                    Text(
                        text = "Enter your administrator Gmail. We will send a 6-digit recovery PIN to your Gmail inbox that expires in 10 minutes.",
                        color = AdminColors.TextSecondary,
                        fontSize = 12.5.sp,
                        lineHeight = 18.sp
                    )
                    OutlinedTextField(
                        value = email,
                        onValueChange = { email = it },
                        label = { Text("Administrator Gmail") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                        colors = adminTextFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (!errorMessage.isNullOrBlank()) {
                        Text(errorMessage, color = AdminColors.CrimsonDanger, fontSize = 12.5.sp)
                    }
                    Button(
                        enabled = !loading && email.contains("@") && serverUrl.isNotBlank(),
                        onClick = {
                            onRequestResetPin(email) {
                                mode = AuthFlowMode.RESET_VERIFY_PIN
                            }
                        },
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
                            CircularProgressIndicator(color = Color(0xFF09090B), strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                        } else {
                            Text("Send 6-Digit PIN", fontWeight = FontWeight.Bold)
                        }
                    }
                    TextButton(
                        onClick = { mode = AuthFlowMode.LOGIN },
                        modifier = Modifier.align(Alignment.CenterHorizontally)
                    ) {
                        Text("Back to Sign In", color = AdminColors.TextSecondary)
                    }
                }

                AuthFlowMode.RESET_VERIFY_PIN -> {
                    Text(
                        text = "Enter the 6-digit PIN sent to your Gmail ($email).",
                        color = AdminColors.TextSecondary,
                        fontSize = 12.5.sp,
                        lineHeight = 18.sp
                    )
                    OutlinedTextField(
                        value = resetPin,
                        onValueChange = { next ->
                            resetPin = next.filter { it.isDigit() }.take(6)
                        },
                        label = { Text("6-Digit PIN") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        colors = adminTextFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (!errorMessage.isNullOrBlank()) {
                        Text(errorMessage, color = AdminColors.CrimsonDanger, fontSize = 12.5.sp)
                    }
                    Button(
                        enabled = !loading && resetPin.length == 6,
                        onClick = {
                            onVerifyResetPin(email, resetPin) {
                                newPassword = ""
                                confirmPassword = ""
                                mode = AuthFlowMode.RESET_SET_PASSWORD
                            }
                        },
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
                            CircularProgressIndicator(color = Color(0xFF09090B), strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                        } else {
                            Text("Verify PIN", fontWeight = FontWeight.Bold)
                        }
                    }
                    TextButton(
                        enabled = !loading,
                        onClick = {
                            onRequestResetPin(email) {
                                resetPin = ""
                                mode = AuthFlowMode.RESET_VERIFY_PIN
                            }
                        },
                        modifier = Modifier.align(Alignment.CenterHorizontally)
                    ) {
                        Text("Resend PIN", color = AdminColors.SkyAccent)
                    }
                }

                AuthFlowMode.RESET_SET_PASSWORD -> {
                    Text(
                        text = "Create a new password (at least 8 characters).",
                        color = AdminColors.TextSecondary,
                        fontSize = 12.5.sp
                    )
                    OutlinedTextField(
                        value = newPassword,
                        onValueChange = { newPassword = it },
                        label = { Text("New Password") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        visualTransformation = PasswordVisualTransformation(),
                        colors = adminTextFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = confirmPassword,
                        onValueChange = { confirmPassword = it },
                        label = { Text("Confirm Password") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        visualTransformation = PasswordVisualTransformation(),
                        colors = adminTextFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (newPassword.isNotEmpty() && confirmPassword.isNotEmpty() && newPassword != confirmPassword) {
                        Text("Passwords do not match", color = AdminColors.CrimsonDanger, fontSize = 12.sp)
                    }
                    if (!errorMessage.isNullOrBlank()) {
                        Text(errorMessage, color = AdminColors.CrimsonDanger, fontSize = 12.5.sp)
                    }
                    Button(
                        enabled = !loading && newPassword.length >= 8 && newPassword == confirmPassword,
                        onClick = {
                            onConfirmPasswordReset(email, resetPin, newPassword) {
                                password = ""
                                resetPin = ""
                                mode = AuthFlowMode.LOGIN
                            }
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = AdminColors.MintSuccess,
                            contentColor = Color(0xFF09090B)
                        ),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                    ) {
                        if (loading) {
                            CircularProgressIndicator(color = Color(0xFF09090B), strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                        } else {
                            Text("Update Password", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        TextButton(onClick = { showEndpointEditor = !showEndpointEditor }) {
            Text(
                text = if (showEndpointEditor) "Hide Server Connection" else "Backend Server URL",
                color = AdminColors.SkyAccent,
                fontSize = 13.sp
            )
        }

        if (showEndpointEditor) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .adminCard(18.dp)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "Resolved automatically from Firebase RTDB (app_config/backend_base_url). Override only if Firebase config is unavailable:",
                    color = AdminColors.TextSecondary,
                    fontSize = 11.5.sp,
                    lineHeight = 16.sp
                )
                OutlinedTextField(
                    value = editServerUrl,
                    onValueChange = { editServerUrl = it },
                    label = { Text("HTTPS Backend API URL") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    colors = adminTextFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )
                Button(
                    onClick = { onSaveServerUrl(editServerUrl) },
                    enabled = editServerUrl.trim().startsWith("https://", ignoreCase = true),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AdminColors.ElevatedSurface,
                        contentColor = AdminColors.TextPrimary
                    ),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Save & Connect", fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@Composable
fun adminTextFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = Color.Transparent,
    unfocusedBorderColor = Color.Transparent,
    disabledBorderColor = Color.Transparent,
    focusedContainerColor = AdminColors.InputSurface,
    unfocusedContainerColor = AdminColors.InputSurface,
    disabledContainerColor = AdminColors.InputSurface.copy(alpha = 0.6f),
    focusedTextColor = AdminColors.TextPrimary,
    unfocusedTextColor = AdminColors.TextPrimary,
    focusedLabelColor = AdminColors.CopperAccent,
    unfocusedLabelColor = AdminColors.TextSecondary,
    cursorColor = AdminColors.CopperAccent
)
