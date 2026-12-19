package com.vesper.music.ui.screens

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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vesper.music.R
import com.vesper.music.model.VesperNotificationItem
import com.vesper.music.ui.theme.LocalVesperPalette
import com.vesper.music.ui.theme.vesperGlassCard
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun NotificationsScreen(
    notifications: List<VesperNotificationItem>,
    onOpenUrl: (String) -> Unit,
    onMarkRead: (String) -> Unit = {},
    onMarkAllRead: () -> Unit = {},
    onOpenUpdateDialog: (VesperNotificationItem) -> Unit = {},
    onOpenThemeSettings: () -> Unit = {},
    onBack: () -> Unit
) {
    val palette = LocalVesperPalette.current
    val hasUnread = notifications.any { !it.isRead }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(
                    painter = painterResource(id = R.drawable.ic_back),
                    contentDescription = "Back",
                    tint = palette.textPrimary
                )
            }
            Text(
                text = "Notifications",
                color = palette.textPrimary,
                fontSize = 20.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.weight(1f)
            )
            if (hasUnread) {
                Text(
                    text = "Mark all read",
                    color = palette.accent,
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .background(palette.accent.copy(alpha = 0.14f))
                        .clickable { onMarkAllRead() }
                        .padding(horizontal = 10.dp, vertical = 6.dp)
                )
            }
        }

        if (notifications.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 28.dp),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(58.dp)
                            .clip(CircleShape)
                            .background(palette.accent.copy(alpha = 0.14f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_notifications),
                            contentDescription = null,
                            tint = palette.accent,
                            modifier = Modifier.size(26.dp)
                        )
                    }
                    Text(
                        text = "Your notifications will appear here",
                        color = palette.textPrimary,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.SemiBold,
                        textAlign = TextAlign.Center
                    )
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 6.dp, bottom = 36.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                items(notifications, key = { it.id }) { item ->
                    val isUpdate = item.type.equals("update", ignoreCase = true) ||
                        item.title.startsWith("New Update", ignoreCase = true)
                    val isTheme = item.type.equals("theme", ignoreCase = true) ||
                        item.title.startsWith("New Theme:", ignoreCase = true)
                    val accentTint = when {
                        isUpdate || item.severity == "release" -> Color(0xFF4ADE80)
                        item.severity == "warning" -> Color(0xFFF59E0B)
                        else -> palette.accent
                    }
                    val itemIconRes = when {
                        isUpdate -> R.drawable.ic_download
                        isTheme -> R.drawable.ic_palette
                        item.severity == "release" -> R.drawable.ic_campaign
                        else -> R.drawable.ic_notifications
                    }
                    val resolvedTitle = when {
                        isUpdate -> "New Update"
                        isTheme && !item.title.startsWith("New Theme", ignoreCase = true) ->
                            "New Theme: ${item.title.ifBlank { "Available" }}"
                        else -> item.title.ifBlank { "Announcement" }
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .vesperGlassCard(18.dp)
                            .then(
                                if (!item.isRead) {
                                    Modifier.background(accentTint.copy(alpha = 0.05f))
                                } else {
                                    Modifier
                                }
                            )
                            .clickable {
                                if (!item.isRead) onMarkRead(item.id)
                            }
                            .padding(horizontal = 16.dp, vertical = 14.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        // Notification icon on the LEFT side
                        Box(
                            modifier = Modifier
                                .size(42.dp)
                                .clip(RoundedCornerShape(13.dp))
                                .background(accentTint.copy(alpha = 0.14f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                painter = painterResource(id = itemIconRes),
                                contentDescription = null,
                                tint = accentTint,
                                modifier = Modifier.size(20.dp)
                            )
                        }

                        Spacer(modifier = Modifier.width(14.dp))

                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    text = resolvedTitle,
                                    color = palette.textPrimary,
                                    fontSize = 15.sp,
                                    fontWeight = if (!item.isRead) FontWeight.Bold else FontWeight.SemiBold,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f, fill = false)
                                )
                                if (!item.isRead) {
                                    Box(
                                        modifier = Modifier
                                            .size(7.dp)
                                            .clip(CircleShape)
                                            .background(accentTint)
                                    )
                                }
                            }

                            Text(
                                text = item.message,
                                color = palette.textSecondary,
                                fontSize = 13.sp,
                                lineHeight = 19.sp
                            )

                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                modifier = Modifier.padding(top = 3.dp)
                            ) {
                                Text(
                                    text = formatNotificationTime(item.receivedAt),
                                    color = palette.textSecondary.copy(alpha = 0.72f),
                                    fontSize = 11.5.sp
                                )

                                Spacer(modifier = Modifier.weight(1f))

                                if (!item.isRead) {
                                    Text(
                                        text = "Mark read",
                                        color = palette.textSecondary,
                                        fontSize = 11.5.sp,
                                        fontWeight = FontWeight.Medium,
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(Color.White.copy(alpha = 0.08f))
                                            .clickable { onMarkRead(item.id) }
                                            .padding(horizontal = 9.dp, vertical = 4.dp)
                                    )
                                }

                                if (isUpdate) {
                                    Text(
                                        text = item.ctaLabel.ifBlank { "Download" },
                                        color = accentTint,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(accentTint.copy(alpha = 0.16f))
                                            .clickable {
                                                onMarkRead(item.id)
                                                onOpenUpdateDialog(item)
                                            }
                                            .padding(horizontal = 11.dp, vertical = 4.dp)
                                    )
                                } else if (isTheme) {
                                    Text(
                                        text = item.ctaLabel.ifBlank { "Try" },
                                        color = accentTint,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(accentTint.copy(alpha = 0.16f))
                                            .clickable {
                                                onMarkRead(item.id)
                                                onOpenThemeSettings()
                                            }
                                            .padding(horizontal = 11.dp, vertical = 4.dp)
                                    )
                                } else if (item.ctaLabel.isNotBlank() && item.ctaUrl.isNotBlank()) {
                                    Text(
                                        text = item.ctaLabel,
                                        color = accentTint,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(accentTint.copy(alpha = 0.14f))
                                            .clickable {
                                                onMarkRead(item.id)
                                                onOpenUrl(item.ctaUrl)
                                            }
                                            .padding(horizontal = 10.dp, vertical = 4.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

private fun formatNotificationTime(timestampMs: Long): String {
    if (timestampMs <= 0L) return ""
    val fmt = SimpleDateFormat("MMM d, HH:mm", Locale.US)
    return fmt.format(Date(timestampMs))
}
