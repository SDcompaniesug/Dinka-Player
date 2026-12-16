package com.admin.vesper

import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import com.admin.vesper.data.AdminApiClient
import com.admin.vesper.data.AdminBackendResolver
import com.admin.vesper.data.AdminPreferences
import com.admin.vesper.data.UnauthorizedException
import com.admin.vesper.model.AdminAuthStatus
import com.admin.vesper.model.AdminOverview
import com.admin.vesper.model.AdminTab
import com.admin.vesper.model.BackendConfigState
import com.admin.vesper.model.MutationOutcome
import com.admin.vesper.ui.components.VesperAdminSplashOverlay
import com.admin.vesper.ui.screens.AuthScreen
import com.admin.vesper.ui.screens.DashboardTab
import com.admin.vesper.ui.screens.InboxTab
import com.admin.vesper.ui.screens.NoticesAndLinksTab
import com.admin.vesper.ui.screens.SecurityTab
import com.admin.vesper.ui.screens.ThemesTab
import com.admin.vesper.ui.screens.UpdatesTab
import com.admin.vesper.ui.theme.AdminColors
import com.admin.vesper.ui.theme.VesperAdminTheme
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        runCatching { installSplashScreen() }
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            VesperAdminRoot(lifecycleOwner = this)
        }
    }
}

@Composable
private fun VesperAdminRoot(lifecycleOwner: LifecycleOwner) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val prefs = remember { AdminPreferences(context) }

    var showSplash by remember { mutableStateOf(true) }
    var serverUrl by remember { mutableStateOf(prefs.loadServerUrl()) }
    var rtdbUrl by remember { mutableStateOf(prefs.loadRtdbUrl()) }
    var adminEmail by remember { mutableStateOf(prefs.loadAdminEmail()) }
    var authToken by remember { mutableStateOf(prefs.loadToken()) }
    var authStatus by remember { mutableStateOf<AdminAuthStatus?>(null) }
    var overview by remember { mutableStateOf<AdminOverview?>(null) }
    var backendConfig by remember { mutableStateOf<BackendConfigState?>(null) }
    var selectedTab by remember { mutableStateOf(AdminTab.DASHBOARD) }
    var loading by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var authError by remember { mutableStateOf<String?>(null) }
    var authInfoMsg by remember { mutableStateOf<String?>(null) }

    fun loadStatusAndData(overrideUrl: String? = null) {
        scope.launch {
            val activeUrl = (overrideUrl ?: serverUrl)
                .ifBlank { AdminBackendResolver.resolveBackendUrl(context).orEmpty() }
            if (activeUrl.isNotBlank() && activeUrl != serverUrl) {
                serverUrl = activeUrl
            }
            if (!AdminBackendResolver.isValidHttpsUrl(activeUrl)) {
                authError = "Backend server URL not resolved from Firebase yet. Tap Backend Server URL below to set it."
                loading = false
                return@launch
            }

            loading = true
            authError = null
            AdminApiClient.getAuthStatus(activeUrl)
                .onSuccess { st ->
                    authStatus = st
                    if (st.rtdbUrl.isNotBlank() && rtdbUrl.isBlank()) {
                        rtdbUrl = st.rtdbUrl
                        prefs.saveRtdbUrl(st.rtdbUrl)
                    }
                }
                .onFailure {
                    authError = it.message ?: "Unable to connect to Neon backend"
                }

            val tok = authToken
            if (!tok.isNullOrBlank()) {
                AdminApiClient.getOverview(activeUrl, tok)
                    .onSuccess { ov ->
                        overview = ov
                        if (ov.rtdbUrl.isNotBlank() && rtdbUrl.isBlank()) {
                            rtdbUrl = ov.rtdbUrl
                            prefs.saveRtdbUrl(ov.rtdbUrl)
                        }
                    }
                    .onFailure { err ->
                        if (err is UnauthorizedException) {
                            authToken = null
                            prefs.saveToken(null)
                            overview = null
                            authError = err.message
                        } else {
                            Toast.makeText(context, err.message ?: "Sync failed", Toast.LENGTH_SHORT).show()
                        }
                    }

                AdminApiClient.getBackendConfig(activeUrl, tok)
                    .onSuccess { cfg -> backendConfig = cfg }
            }
            loading = false
        }
    }

    LaunchedEffect(Unit) {
        val resolved = AdminBackendResolver.resolveBackendUrl(context)
        if (!resolved.isNullOrBlank()) {
            serverUrl = resolved
        }
        loadStatusAndData(resolved)
        delay(950L)
        showSplash = false
    }

    LaunchedEffect(authToken, serverUrl, rtdbUrl) {
        val tok = authToken ?: return@LaunchedEffect
        if (serverUrl.isBlank()) return@LaunchedEffect
        AdminApiClient.observeRealtimeSignals(serverUrl = serverUrl, rtdbUrl = rtdbUrl) {
            scope.launch {
                AdminApiClient.getOverview(serverUrl, tok).onSuccess { ov ->
                    overview = ov
                }
            }
        }
    }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME && authToken != null) {
                loadStatusAndData()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
        }
    }

    fun runMutation(toastMsg: String, block: suspend (String) -> Result<Any?>) {
        val tok = authToken ?: return
        scope.launch {
            busy = true
            block(tok)
                .onSuccess { outcome ->
                    val extra = if (outcome is MutationOutcome && outcome.pushSent) {
                        " + FCM Push sent"
                    } else if (outcome is MutationOutcome && outcome.pushStatus.isNotBlank()) {
                        " (${outcome.pushStatus})"
                    } else ""
                    Toast.makeText(context, "$toastMsg$extra", Toast.LENGTH_SHORT).show()
                    loadStatusAndData()
                }
                .onFailure { err ->
                    if (err is UnauthorizedException) {
                        authToken = null
                        prefs.saveToken(null)
                        overview = null
                    }
                    Toast.makeText(context, err.message ?: "Action failed", Toast.LENGTH_SHORT).show()
                }
            busy = false
        }
    }

    VesperAdminTheme {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(AdminColors.PitchBlack)
        ) {
            if (authToken.isNullOrBlank()) {
                AuthScreen(
                    authStatus = authStatus,
                    initialEmail = adminEmail,
                    serverUrl = serverUrl,
                    loading = loading,
                    errorMessage = authError,
                    statusMessage = authInfoMsg,
                    onSaveServerUrl = { srv ->
                        val clean = srv.trim().trimEnd('/')
                        serverUrl = clean
                        prefs.saveServerUrl(clean)
                        loadStatusAndData(clean)
                    },
                    onRefreshStatus = { loadStatusAndData() },
                    onLogin = { emailInput, pass ->
                        scope.launch {
                            loading = true
                            authError = null
                            authInfoMsg = null
                            AdminApiClient.login(serverUrl, emailInput, pass)
                                .onSuccess { tok ->
                                    val normalizedEmail = emailInput.trim().lowercase()
                                    adminEmail = normalizedEmail
                                    prefs.saveAdminEmail(normalizedEmail)
                                    authToken = tok
                                    prefs.saveToken(tok)
                                    selectedTab = AdminTab.DASHBOARD
                                    loadStatusAndData()
                                }
                                .onFailure { authError = it.message ?: "Sign-in failed" }
                            loading = false
                        }
                    },
                    onRequestResetPin = { emailInput, onSent ->
                        scope.launch {
                            loading = true
                            authError = null
                            AdminApiClient.requestPasswordReset(serverUrl, emailInput)
                                .onSuccess { onSent() }
                                .onFailure { authError = it.message ?: "Could not request reset PIN" }
                            loading = false
                        }
                    },
                    onVerifyResetPin = { emailInput, pin, onVerified ->
                        scope.launch {
                            loading = true
                            authError = null
                            AdminApiClient.verifyResetPin(serverUrl, emailInput, pin)
                                .onSuccess { onVerified() }
                                .onFailure { authError = it.message ?: "Invalid or expired PIN" }
                            loading = false
                        }
                    },
                    onConfirmPasswordReset = { emailInput, pin, newPassword, onDone ->
                        scope.launch {
                            loading = true
                            authError = null
                            AdminApiClient.confirmPasswordReset(serverUrl, emailInput, pin, newPassword)
                                .onSuccess {
                                    authInfoMsg = "Password updated. Sign in with your new password."
                                    onDone()
                                }
                                .onFailure { authError = it.message ?: "Password reset failed" }
                            loading = false
                        }
                    }
                )
            } else {
                val ov = overview
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .statusBarsPadding()
                        .navigationBarsPadding()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Image(
                            painter = painterResource(id = R.drawable.ic_admin_app_icon),
                            contentDescription = "Vesper Admin",
                            modifier = Modifier.size(34.dp)
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Vesper Admin",
                                color = AdminColors.TextPrimary,
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Bold
                            )
                            val subtitle = if (ov != null) {
                                val db = if (ov.storage == "neon") "Neon DB" else "Preview DB"
                                val sync = if (ov.firebaseRtdbConfigured) "Firebase Live" else "SSE Live"
                                "$db · $sync"
                            } else "Connecting…"
                            Text(
                                text = subtitle,
                                color = AdminColors.CopperAccent,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Medium
                            )
                        }
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            IconButton(onClick = { loadStatusAndData() }) {
                                Icon(
                                    painter = painterResource(id = R.drawable.ic_refresh),
                                    contentDescription = "Refresh",
                                    tint = AdminColors.TextSecondary,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                            IconButton(
                                onClick = { selectedTab = AdminTab.NOTICES },
                                modifier = Modifier
                                    .size(38.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(
                                        if (selectedTab == AdminTab.NOTICES) AdminColors.CopperAccent.copy(alpha = 0.16f)
                                        else Color.Transparent
                                    )
                            ) {
                                Icon(
                                    painter = painterResource(id = R.drawable.ic_campaign),
                                    contentDescription = "Notices",
                                    tint = if (selectedTab == AdminTab.NOTICES) AdminColors.CopperAccent else AdminColors.TextPrimary,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                            IconButton(
                                onClick = { selectedTab = AdminTab.SECURITY },
                                modifier = Modifier
                                    .size(38.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(
                                        if (selectedTab == AdminTab.SECURITY) AdminColors.CopperAccent.copy(alpha = 0.16f)
                                        else Color.Transparent
                                    )
                            ) {
                                Icon(
                                    painter = painterResource(id = R.drawable.ic_settings),
                                    contentDescription = "Settings",
                                    tint = if (selectedTab == AdminTab.SECURITY) AdminColors.CopperAccent else AdminColors.TextPrimary,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }
                    }

                    BackHandler(enabled = selectedTab == AdminTab.NOTICES || selectedTab == AdminTab.SECURITY) {
                        selectedTab = AdminTab.DASHBOARD
                    }

                    Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                        if (ov == null) {
                            Box(
                                modifier = Modifier.fillMaxSize(),
                                contentAlignment = Alignment.Center
                            ) {
                                CircularProgressIndicator(color = AdminColors.CopperAccent)
                            }
                        } else {
                            when (selectedTab) {
                                AdminTab.DASHBOARD -> DashboardTab(
                                    overview = ov,
                                    serverUrl = serverUrl,
                                    adminEmail = adminEmail,
                                    onNavigateTab = { selectedTab = it }
                                )

                                AdminTab.UPDATES -> UpdatesTab(
                                    config = ov.updateConfig,
                                    busy = busy,
                                    onSaveUpdate = { cfg ->
                                        runMutation("Update settings saved") { tok ->
                                            AdminApiClient.saveUpdateConfig(serverUrl, tok, cfg)
                                        }
                                    },
                                    onCancelUpdate = {
                                        runMutation("Update cancelled — all versions unlocked") { tok ->
                                            AdminApiClient.cancelUpdate(serverUrl, tok)
                                        }
                                    }
                                )

                                AdminTab.THEMES -> ThemesTab(
                                    themes = ov.remoteThemes,
                                    busy = busy,
                                    onSaveTheme = { thm ->
                                        runMutation("Theme synced to Vesper Music") { tok ->
                                            AdminApiClient.saveTheme(serverUrl, tok, thm)
                                        }
                                    },
                                    onDeleteTheme = { id ->
                                        runMutation("Theme deleted") { tok ->
                                            AdminApiClient.deleteTheme(serverUrl, tok, id)
                                        }
                                    }
                                )

                                AdminTab.NOTICES -> NoticesAndLinksTab(
                                    announcements = ov.announcements,
                                    links = ov.links,
                                    busy = busy,
                                    onSaveAnnouncement = { ann ->
                                        runMutation("Announcement published") { tok ->
                                            AdminApiClient.saveAnnouncement(serverUrl, tok, ann)
                                        }
                                    },
                                    onSendTopicPush = { title, msg, sev, ctaLabel, ctaUrl ->
                                        runMutation("Push notification delivered") { tok ->
                                            AdminApiClient.sendTopicNotification(
                                                serverUrl = serverUrl,
                                                token = tok,
                                                title = title,
                                                message = msg,
                                                severity = sev,
                                                ctaLabel = ctaLabel,
                                                ctaUrl = ctaUrl
                                            )
                                        }
                                    },
                                    onDeleteAnnouncement = { id ->
                                        runMutation("Announcement deleted") { tok ->
                                            AdminApiClient.deleteAnnouncement(serverUrl, tok, id)
                                        }
                                    },
                                    onSaveLinks = { lnk ->
                                        runMutation("Links updated") { tok ->
                                            AdminApiClient.saveLinks(serverUrl, tok, lnk)
                                        }
                                    }
                                )

                                AdminTab.INBOX -> InboxTab(
                                    crashes = ov.crashes,
                                    feedback = ov.feedback,
                                    onToggleCrashResolved = { id, res ->
                                        runMutation(if (res) "Crash marked resolved" else "Crash reopened") { tok ->
                                            AdminApiClient.setCrashResolved(serverUrl, tok, id, res)
                                        }
                                    },
                                    onDeleteCrash = { id ->
                                        runMutation("Crash report deleted") { tok ->
                                            AdminApiClient.deleteCrash(serverUrl, tok, id)
                                        }
                                    },
                                    onSetFeedbackStatus = { id, st ->
                                        runMutation("Feedback marked $st") { tok ->
                                            AdminApiClient.setFeedbackStatus(serverUrl, tok, id, st)
                                        }
                                    },
                                    onDeleteFeedback = { id ->
                                        runMutation("Feedback deleted") { tok ->
                                            AdminApiClient.deleteFeedback(serverUrl, tok, id)
                                        }
                                    }
                                )

                                AdminTab.SECURITY -> SecurityTab(
                                    storage = ov.storage,
                                    firebaseRtdbConfigured = ov.firebaseRtdbConfigured,
                                    adminEmail = adminEmail,
                                    serverUrl = serverUrl,
                                    backendConfig = backendConfig,
                                    auditLogs = ov.auditLogs,
                                    busy = busy,
                                    onSaveFirebaseBackendUrl = { nextUrl ->
                                        runMutation("Firebase backend URL updated") { tok ->
                                            AdminApiClient.updateBackendBaseUrl(serverUrl, tok, nextUrl).map { updated ->
                                                prefs.saveServerUrl(updated)
                                                serverUrl = updated
                                                updated
                                            }
                                        }
                                    },
                                    onSaveLocalServerUrl = { srv ->
                                        val clean = srv.trim().trimEnd('/')
                                        serverUrl = clean
                                        prefs.saveServerUrl(clean)
                                        loadStatusAndData(clean)
                                        Toast.makeText(context, "Admin endpoint reconnected", Toast.LENGTH_SHORT).show()
                                    },
                                    onSignOut = {
                                        val tok = authToken
                                        scope.launch {
                                            if (!tok.isNullOrBlank()) {
                                                AdminApiClient.logout(serverUrl, tok)
                                            }
                                            authToken = null
                                            prefs.saveToken(null)
                                            overview = null
                                            backendConfig = null
                                        }
                                    }
                                )
                            }
                        }
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(AdminColors.DeepSurface)
                            .padding(horizontal = 8.dp, vertical = 9.dp),
                        horizontalArrangement = Arrangement.SpaceEvenly,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        AdminTab.bottomNavTabs.forEach { tab ->
                            val selected = selectedTab == tab
                            val iconRes = when (tab) {
                                AdminTab.DASHBOARD -> R.drawable.ic_dashboard
                                AdminTab.UPDATES -> R.drawable.ic_update
                                AdminTab.THEMES -> R.drawable.ic_palette
                                AdminTab.INBOX -> R.drawable.ic_feedback
                                AdminTab.NOTICES -> R.drawable.ic_campaign
                                AdminTab.SECURITY -> R.drawable.ic_settings
                            }
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(12.dp))
                                    .clickable { selectedTab = tab }
                                    .padding(vertical = 4.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(
                                            if (selected) AdminColors.CopperAccent.copy(alpha = 0.14f)
                                            else Color.Transparent
                                        )
                                        .padding(horizontal = 16.dp, vertical = 5.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        painter = painterResource(id = iconRes),
                                        contentDescription = tab.label,
                                        tint = if (selected) AdminColors.CopperAccent else AdminColors.TextSecondary,
                                        modifier = Modifier.size(19.dp)
                                    )
                                }
                                Text(
                                    text = tab.label,
                                    color = if (selected) AdminColors.CopperAccent else AdminColors.TextSecondary,
                                    fontSize = 10.5.sp,
                                    fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                                    maxLines = 1
                                )
                            }
                        }
                    }
                }
            }

            VesperAdminSplashOverlay(visible = showSplash)
        }
    }
}
