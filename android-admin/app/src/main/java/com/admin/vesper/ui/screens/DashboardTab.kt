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
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.admin.vesper.R
import com.admin.vesper.model.AdminOverview
import com.admin.vesper.model.AdminTab
import com.admin.vesper.ui.theme.AdminColors
import com.admin.vesper.ui.theme.adminCard

@Composable
fun DashboardTab(
    overview: AdminOverview,
    serverUrl: String,
    adminEmail: String,
    onNavigateTab: (AdminTab) -> Unit
) {
    val publishedThemes = overview.remoteThemes.count { it.enabled }
    val activeNotices = overview.announcements.count { it.active }
    val openCrashes = overview.crashes.count { !it.resolved }
    val newFeedback = overview.feedback.count { it.status == "new" }

    val gateStatus = when {
        overview.updateConfig.updateEnabled && overview.updateConfig.forceUpdate ->
            "Force Update Active · Min Build ${overview.updateConfig.minSupportedVersionCode}"
        overview.updateConfig.updateEnabled ->
            "Optional Update Live · v${overview.updateConfig.latestVersionName}"
        else ->
            "All Versions Allowed · No Active Gate"
    }
    val gateColor = when {
        overview.updateConfig.updateEnabled && overview.updateConfig.forceUpdate -> AdminColors.CrimsonDanger
        overview.updateConfig.updateEnabled -> AdminColors.AmberWarn
        else -> AdminColors.MintSuccess
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .adminCard(18.dp, borderColor = gateColor.copy(alpha = 0.42f))
                    .clickable { onNavigateTab(AdminTab.UPDATES) }
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Release & Update Gate",
                        color = AdminColors.TextSecondary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium
                    )
                    Text(
                        text = "Manage",
                        color = AdminColors.SkyAccent,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
                Text(
                    text = gateStatus,
                    color = gateColor,
                    fontSize = 14.5.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "Latest configured: v${overview.updateConfig.latestVersionName} (Build ${overview.updateConfig.latestVersionCode})",
                    color = AdminColors.TextSecondary,
                    fontSize = 12.sp
                )
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                MetricTile(
                    title = "Published Themes",
                    value = "$publishedThemes / ${overview.remoteThemes.size}",
                    accent = AdminColors.CopperAccent,
                    iconRes = R.drawable.ic_palette,
                    modifier = Modifier.weight(1f),
                    onClick = { onNavigateTab(AdminTab.THEMES) }
                )
                MetricTile(
                    title = "Active Notices",
                    value = "$activeNotices / ${overview.announcements.size}",
                    accent = AdminColors.SkyAccent,
                    iconRes = R.drawable.ic_campaign,
                    modifier = Modifier.weight(1f),
                    onClick = { onNavigateTab(AdminTab.NOTICES) }
                )
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                MetricTile(
                    title = "Open Crashes",
                    value = "$openCrashes",
                    accent = if (openCrashes > 0) AdminColors.CrimsonDanger else AdminColors.MintSuccess,
                    iconRes = R.drawable.ic_bug,
                    modifier = Modifier.weight(1f),
                    onClick = { onNavigateTab(AdminTab.INBOX) }
                )
                MetricTile(
                    title = "New Feedback",
                    value = "$newFeedback",
                    accent = if (newFeedback > 0) AdminColors.AmberWarn else AdminColors.MintSuccess,
                    iconRes = R.drawable.ic_feedback,
                    modifier = Modifier.weight(1f),
                    onClick = { onNavigateTab(AdminTab.INBOX) }
                )
            }
        }

        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .adminCard(18.dp)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = "Ecosystem Connectivity",
                    color = AdminColors.TextPrimary,
                    fontSize = 15.5.sp,
                    fontWeight = FontWeight.Bold
                )
                StatusLine("Signed In", adminEmail, AdminColors.TextPrimary)
                StatusLine(
                    "Database",
                    if (overview.storage == "neon") "Neon PostgreSQL (Sync Rev ${overview.revision})" else "Local Preview (Rev ${overview.revision})",
                    if (overview.storage == "neon") AdminColors.MintSuccess else AdminColors.AmberWarn
                )
                StatusLine(
                    "Firebase Admin & FCM",
                    if (overview.firebaseAdminConfigured) "Active" else "Not configured on server",
                    if (overview.firebaseAdminConfigured) AdminColors.MintSuccess else AdminColors.AmberWarn
                )
                StatusLine(
                    "Firebase RTDB Bridge",
                    if (overview.firebaseRtdbConfigured) "Active" else "SSE Fallback",
                    if (overview.firebaseRtdbConfigured) AdminColors.MintSuccess else AdminColors.SkyAccent
                )
                StatusLine(
                    "Resend Email PIN",
                    if (overview.resendConfigured) "Ready" else "Not configured on server",
                    if (overview.resendConfigured) AdminColors.MintSuccess else AdminColors.AmberWarn
                )
                StatusLine("API Endpoint", serverUrl, AdminColors.SkyAccent)
            }
        }

        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .adminCard(18.dp)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "Quick Management",
                    color = AdminColors.TextPrimary,
                    fontSize = 15.5.sp,
                    fontWeight = FontWeight.Bold
                )
                QuickActionRow("App Updates & Force Gate", R.drawable.ic_update, AdminColors.CopperAccent) {
                    onNavigateTab(AdminTab.UPDATES)
                }
                QuickActionRow("Announcements & FCM Push", R.drawable.ic_campaign, AdminColors.SkyAccent) {
                    onNavigateTab(AdminTab.NOTICES)
                }
                QuickActionRow("Themes & Appearance Sync", R.drawable.ic_palette, AdminColors.MintSuccess) {
                    onNavigateTab(AdminTab.THEMES)
                }
                QuickActionRow("Security & Backend Configuration", R.drawable.ic_shield, AdminColors.AmberWarn) {
                    onNavigateTab(AdminTab.SECURITY)
                }
            }
        }
    }
}

@Composable
private fun MetricTile(
    title: String,
    value: String,
    accent: Color,
    iconRes: Int,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Column(
        modifier = modifier
            .adminCard(16.dp)
            .clickable(onClick = onClick)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Box(
            modifier = Modifier
                .size(34.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(accent.copy(alpha = 0.16f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                painter = painterResource(id = iconRes),
                contentDescription = null,
                tint = accent,
                modifier = Modifier.size(18.dp)
            )
        }
        Text(
            text = value,
            color = AdminColors.TextPrimary,
            fontSize = 20.sp,
            fontWeight = FontWeight.Bold
        )
        Text(
            text = title,
            color = AdminColors.TextSecondary,
            fontSize = 12.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun StatusLine(label: String, value: String, valueColor: Color) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, color = AdminColors.TextSecondary, fontSize = 12.5.sp)
        Spacer(modifier = Modifier.width(12.dp))
        Text(
            text = value,
            color = valueColor,
            fontSize = 12.5.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun QuickActionRow(
    label: String,
    iconRes: Int,
    tint: Color,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(Color.White.copy(alpha = 0.04f))
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            painter = painterResource(id = iconRes),
            contentDescription = null,
            tint = tint,
            modifier = Modifier.size(18.dp)
        )
        Spacer(modifier = Modifier.width(12.dp))
        Text(
            text = label,
            color = AdminColors.TextPrimary,
            fontSize = 13.5.sp,
            fontWeight = FontWeight.Medium,
            modifier = Modifier.weight(1f)
        )
        Text(
            text = "Open",
            color = tint,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold
        )
    }
}
