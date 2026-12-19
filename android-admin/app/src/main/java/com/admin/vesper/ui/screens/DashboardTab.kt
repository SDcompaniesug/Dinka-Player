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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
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

    val effectiveMinBuild = maxOf(
        overview.updateConfig.minSupportedVersionCode,
        overview.updateConfig.latestVersionCode
    )
    val gateTitle = when {
        overview.updateConfig.updateEnabled && overview.updateConfig.forceUpdate ->
            "Force Update Enforced"
        overview.updateConfig.updateEnabled ->
            "Cancel Update Live"
        else ->
            "All Versions Active"
    }
    val gateSubtitle = when {
        overview.updateConfig.updateEnabled && overview.updateConfig.forceUpdate ->
            "Blocking builds below $effectiveMinBuild · Latest v${overview.updateConfig.latestVersionName} (${overview.updateConfig.latestVersionCode})"
        overview.updateConfig.updateEnabled ->
            "Optional dialog for v${overview.updateConfig.latestVersionName} (Build ${overview.updateConfig.latestVersionCode})"
        else ->
            "No update prompt active · Latest configured v${overview.updateConfig.latestVersionName} (Build ${overview.updateConfig.latestVersionCode})"
    }
    val gateColor = when {
        overview.updateConfig.updateEnabled && overview.updateConfig.forceUpdate -> AdminColors.CrimsonDanger
        overview.updateConfig.updateEnabled -> AdminColors.AmberWarn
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
                                gateColor.copy(alpha = 0.16f),
                                AdminColors.CardSurface,
                                AdminColors.CardSurface
                            )
                        )
                    )
                    .clickable { onNavigateTab(AdminTab.UPDATES) }
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(8.dp)
                                .clip(CircleShape)
                                .background(gateColor)
                        )
                        Text(
                            text = "RELEASE GATE",
                            color = AdminColors.TextSecondary,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 0.8.sp
                        )
                    }
                    Text(
                        text = "Configure",
                        color = gateColor,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier
                            .clip(RoundedCornerShape(9.dp))
                            .background(gateColor.copy(alpha = 0.14f))
                            .padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                }

                Text(
                    text = gateTitle,
                    color = AdminColors.TextPrimary,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = gateSubtitle,
                    color = AdminColors.TextSecondary,
                    fontSize = 12.5.sp,
                    lineHeight = 18.sp
                )
            }
        }

        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    MetricTile(
                        title = "Published Themes",
                        value = "$publishedThemes",
                        totalHint = "of ${overview.remoteThemes.size} total",
                        accent = AdminColors.CopperAccent,
                        iconRes = R.drawable.ic_palette,
                        modifier = Modifier.weight(1f),
                        onClick = { onNavigateTab(AdminTab.THEMES) }
                    )
                    MetricTile(
                        title = "Notifications",
                        value = "$activeNotices",
                        totalHint = "of ${overview.announcements.size} feed items",
                        accent = AdminColors.SkyAccent,
                        iconRes = R.drawable.ic_campaign,
                        modifier = Modifier.weight(1f),
                        onClick = { onNavigateTab(AdminTab.NOTICES) }
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    MetricTile(
                        title = "Open Crashes",
                        value = "$openCrashes",
                        totalHint = if (openCrashes == 0) "All resolved" else "Needs attention",
                        accent = if (openCrashes > 0) AdminColors.CrimsonDanger else AdminColors.MintSuccess,
                        iconRes = R.drawable.ic_bug,
                        modifier = Modifier.weight(1f),
                        onClick = { onNavigateTab(AdminTab.INBOX) }
                    )
                    MetricTile(
                        title = "New Feedback",
                        value = "$newFeedback",
                        totalHint = "of ${overview.feedback.size} messages",
                        accent = if (newFeedback > 0) AdminColors.AmberWarn else AdminColors.MintSuccess,
                        iconRes = R.drawable.ic_feedback,
                        modifier = Modifier.weight(1f),
                        onClick = { onNavigateTab(AdminTab.INBOX) }
                    )
                }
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
                    text = "Quick Actions",
                    color = AdminColors.TextPrimary,
                    fontSize = 15.5.sp,
                    fontWeight = FontWeight.Bold
                )
                QuickActionRow(
                    label = "App Updates & Force Gate",
                    subtitle = "Toggle force or optional releases",
                    iconRes = R.drawable.ic_update,
                    tint = AdminColors.CopperAccent
                ) {
                    onNavigateTab(AdminTab.UPDATES)
                }
                QuickActionRow(
                    label = "Themes & Appearance",
                    subtitle = "Manage all Vesper Music themes",
                    iconRes = R.drawable.ic_palette,
                    tint = AdminColors.MintSuccess
                ) {
                    onNavigateTab(AdminTab.THEMES)
                }
                QuickActionRow(
                    label = "Notices & Direct Push",
                    subtitle = "Publish or delete alerts & links",
                    iconRes = R.drawable.ic_campaign,
                    tint = AdminColors.SkyAccent
                ) {
                    onNavigateTab(AdminTab.NOTICES)
                }
                QuickActionRow(
                    label = "Backend & Settings",
                    subtitle = "Firebase RTDB & audit timeline",
                    iconRes = R.drawable.ic_settings,
                    tint = AdminColors.AmberWarn
                ) {
                    onNavigateTab(AdminTab.SECURITY)
                }
            }
        }

        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .adminCard(22.dp)
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "System Health",
                    color = AdminColors.TextPrimary,
                    fontSize = 15.5.sp,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(2.dp))
                StatusLine("Operator", adminEmail, AdminColors.TextPrimary)
                StatusLine(
                    "Database",
                    if (overview.storage == "neon") "Neon PostgreSQL · Rev ${overview.revision}" else "Local Preview · Rev ${overview.revision}",
                    if (overview.storage == "neon") AdminColors.MintSuccess else AdminColors.AmberWarn
                )
                StatusLine(
                    "FCM Broadcast",
                    if (overview.firebaseAdminConfigured) "Active" else "Not configured",
                    if (overview.firebaseAdminConfigured) AdminColors.MintSuccess else AdminColors.AmberWarn
                )
                StatusLine(
                    "Realtime Sync",
                    if (overview.firebaseRtdbConfigured) "Firebase RTDB Live" else "Backend SSE",
                    if (overview.firebaseRtdbConfigured) AdminColors.MintSuccess else AdminColors.SkyAccent
                )
                StatusLine(
                    "Gmail Reset PIN",
                    if (overview.gmailConfigured) "Gmail SMTP Ready" else "Missing App Password",
                    if (overview.gmailConfigured) AdminColors.MintSuccess else AdminColors.AmberWarn
                )
                StatusLine("API Endpoint", serverUrl, AdminColors.SkyAccent)
            }
        }
    }
}

@Composable
private fun MetricTile(
    title: String,
    value: String,
    totalHint: String,
    accent: Color,
    iconRes: Int,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Column(
        modifier = modifier
            .adminCard(20.dp)
            .clickable(onClick = onClick)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .clip(RoundedCornerShape(11.dp))
                    .background(accent.copy(alpha = 0.14f)),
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
                fontSize = 24.sp,
                fontWeight = FontWeight.Bold
            )
        }
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                text = title,
                color = AdminColors.TextPrimary,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = totalHint,
                color = AdminColors.TextSecondary,
                fontSize = 11.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun StatusLine(label: String, value: String, valueColor: Color) {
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
    subtitle: String,
    iconRes: Int,
    tint: Color,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(AdminColors.ElevatedSurface.copy(alpha = 0.65f))
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(36.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(tint.copy(alpha = 0.14f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                painter = painterResource(id = iconRes),
                contentDescription = null,
                tint = tint,
                modifier = Modifier.size(18.dp)
            )
        }
        Spacer(modifier = Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = label,
                color = AdminColors.TextPrimary,
                fontSize = 13.5.sp,
                fontWeight = FontWeight.SemiBold
            )
            Text(
                text = subtitle,
                color = AdminColors.TextSecondary,
                fontSize = 11.5.sp
            )
        }
        Text(
            text = "Open",
            color = tint,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold
        )
    }
}
