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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.admin.vesper.R
import com.admin.vesper.model.AdminAnnouncement
import com.admin.vesper.model.AdminLinksConfig
import com.admin.vesper.ui.theme.AdminColors
import com.admin.vesper.ui.theme.adminCard

@Composable
fun NoticesAndLinksTab(
    announcements: List<AdminAnnouncement>,
    links: AdminLinksConfig,
    busy: Boolean,
    onSaveAnnouncement: (AdminAnnouncement) -> Unit,
    onSendTopicPush: (title: String, message: String, severity: String, ctaLabel: String, ctaUrl: String) -> Unit,
    onDeleteAnnouncement: (String) -> Unit,
    onSaveLinks: (AdminLinksConfig) -> Unit
) {
    var editingNotice by remember { mutableStateOf<AdminAnnouncement?>(null) }
    var showQuickPushDialog by remember { mutableStateOf(false) }

    var rateUrl by remember(links) { mutableStateOf(links.rateAppUrl) }
    var shareText by remember(links) { mutableStateOf(links.shareAppText) }
    var shareUrl by remember(links) { mutableStateOf(links.shareAppUrl) }
    var telegramUrl by remember(links) { mutableStateOf(links.telegramUrl) }
    var whatsappUrl by remember(links) { mutableStateOf(links.whatsappUrl) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Notifications & Notices (${announcements.size})",
                            color = AdminColors.TextPrimary,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Synced to Vesper Music + pushed via FCM topic vesper_all",
                            color = AdminColors.TextSecondary,
                            fontSize = 12.sp
                        )
                    }

                    Button(
                        enabled = !busy,
                        onClick = { editingNotice = AdminAnnouncement() },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = AdminColors.CopperAccent,
                            contentColor = Color(0xFF09090B)
                        ),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_add),
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("New", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    }
                }

                OutlinedButton(
                    enabled = !busy,
                    onClick = { showQuickPushDialog = true },
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_campaign),
                        contentDescription = null,
                        tint = AdminColors.SkyAccent,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "Send Direct Push Notification (FCM vesper_all)",
                        color = AdminColors.SkyAccent,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 13.sp
                    )
                }
            }
        }

        if (announcements.isEmpty()) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .adminCard(16.dp)
                        .padding(18.dp)
                ) {
                    Text(
                        text = "No announcements yet. Tap New to publish an announcement and trigger an FCM notification.",
                        color = AdminColors.TextSecondary,
                        fontSize = 13.sp
                    )
                }
            }
        } else {
            items(announcements, key = { it.id }) { ann ->
                val sevColor = when (ann.severity) {
                    "warning" -> AdminColors.AmberWarn
                    "release" -> AdminColors.MintSuccess
                    else -> AdminColors.SkyAccent
                }
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .adminCard(16.dp, borderColor = sevColor.copy(alpha = 0.30f))
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = ann.title,
                                color = AdminColors.TextPrimary,
                                fontSize = 14.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = if (ann.active) "Published" else "Draft",
                                color = if (ann.active) AdminColors.MintSuccess else AdminColors.TextSecondary,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Medium
                            )
                        }
                        Switch(
                            checked = ann.active,
                            enabled = !busy,
                            onCheckedChange = { active ->
                                onSaveAnnouncement(ann.copy(active = active))
                            },
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = Color(0xFF09090B),
                                checkedTrackColor = sevColor
                            )
                        )
                        IconButton(onClick = { editingNotice = ann }) {
                            Icon(
                                painter = painterResource(id = R.drawable.ic_edit),
                                contentDescription = "Edit notice",
                                tint = AdminColors.SkyAccent,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        IconButton(onClick = { onDeleteAnnouncement(ann.id) }) {
                            Icon(
                                painter = painterResource(id = R.drawable.ic_delete),
                                contentDescription = "Delete notice",
                                tint = AdminColors.CrimsonDanger,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                    Text(
                        text = ann.message,
                        color = AdminColors.TextSecondary,
                        fontSize = 12.5.sp,
                        lineHeight = 18.sp
                    )
                }
            }
        }

        item {
            Spacer(modifier = Modifier.height(6.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .adminCard(18.dp)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_links),
                        contentDescription = null,
                        tint = AdminColors.CopperAccent,
                        modifier = Modifier.size(20.dp)
                    )
                    Text(
                        text = "App & Support Links",
                        color = AdminColors.TextPrimary,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold
                    )
                }

                OutlinedTextField(
                    value = rateUrl, onValueChange = { rateUrl = it },
                    label = { Text("Rate App / Store URL") }, singleLine = true,
                    colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = shareText, onValueChange = { shareText = it },
                    label = { Text("Share App Message") }, singleLine = true,
                    colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = shareUrl, onValueChange = { shareUrl = it },
                    label = { Text("Share App URL") }, singleLine = true,
                    colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = telegramUrl, onValueChange = { telegramUrl = it },
                    label = { Text("Developer Telegram URL") }, singleLine = true,
                    colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = whatsappUrl, onValueChange = { whatsappUrl = it },
                    label = { Text("Developer WhatsApp URL") }, singleLine = true,
                    colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                )

                Button(
                    enabled = !busy,
                    onClick = {
                        onSaveLinks(
                            AdminLinksConfig(
                                rateAppUrl = rateUrl.trim(),
                                shareAppText = shareText.trim(),
                                shareAppUrl = shareUrl.trim(),
                                telegramUrl = telegramUrl.trim(),
                                whatsappUrl = whatsappUrl.trim()
                            )
                        )
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AdminColors.CopperAccent,
                        contentColor = Color(0xFF09090B)
                    ),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Save & Sync Links", fontWeight = FontWeight.Bold)
                }
            }
        }
    }

    if (showQuickPushDialog) {
        var pushTitle by remember { mutableStateOf("") }
        var pushMessage by remember { mutableStateOf("") }
        var pushSeverity by remember { mutableStateOf("info") }
        var pushCtaLabel by remember { mutableStateOf("") }
        var pushCtaUrl by remember { mutableStateOf("") }

        AlertDialog(
            onDismissRequest = { showQuickPushDialog = false },
            containerColor = AdminColors.CardSurface,
            shape = RoundedCornerShape(24.dp),
            title = {
                Text(
                    text = "Send Push Notification",
                    color = AdminColors.TextPrimary,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 400.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "Delivers immediately to all Vesper Music devices subscribed to FCM topic vesper_all.",
                        color = AdminColors.TextSecondary,
                        fontSize = 12.sp
                    )
                    OutlinedTextField(
                        value = pushTitle, onValueChange = { pushTitle = it },
                        label = { Text("Notification Title") }, singleLine = true,
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = pushMessage, onValueChange = { pushMessage = it },
                        label = { Text("Notification Message") }, minLines = 3, maxLines = 4,
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = pushCtaLabel, onValueChange = { pushCtaLabel = it },
                        label = { Text("Action Button Label (optional)") }, singleLine = true,
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = pushCtaUrl, onValueChange = { pushCtaUrl = it },
                        label = { Text("Action URL (optional)") }, singleLine = true,
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    enabled = pushTitle.trim().isNotEmpty() && pushMessage.trim().isNotEmpty() && !busy,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AdminColors.SkyAccent,
                        contentColor = Color(0xFF09090B)
                    ),
                    onClick = {
                        onSendTopicPush(
                            pushTitle.trim(),
                            pushMessage.trim(),
                            pushSeverity,
                            pushCtaLabel.trim(),
                            pushCtaUrl.trim()
                        )
                        showQuickPushDialog = false
                    }
                ) {
                    Text("Send Push", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showQuickPushDialog = false }) {
                    Text("Cancel", color = AdminColors.TextSecondary)
                }
            }
        )
    }

    val draft = editingNotice
    if (draft != null) {
        var title by remember(draft) { mutableStateOf(draft.title) }
        var message by remember(draft) { mutableStateOf(draft.message) }
        var severity by remember(draft) { mutableStateOf(draft.severity) }
        var ctaLabel by remember(draft) { mutableStateOf(draft.ctaLabel) }
        var ctaUrl by remember(draft) { mutableStateOf(draft.ctaUrl) }
        var dismissible by remember(draft) { mutableStateOf(draft.dismissible) }

        AlertDialog(
            onDismissRequest = { editingNotice = null },
            containerColor = AdminColors.CardSurface,
            shape = RoundedCornerShape(24.dp),
            title = {
                Text(
                    text = if (draft.id.isBlank()) "New Announcement" else "Edit Announcement",
                    color = AdminColors.TextPrimary,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 420.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf("info" to "Info", "release" to "Release", "warning" to "Warning").forEach { (key, label) ->
                            val selected = severity == key
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(
                                        if (selected) AdminColors.CopperAccent.copy(alpha = 0.22f)
                                        else Color.White.copy(alpha = 0.06f)
                                    )
                                    .clickable { severity = key }
                                    .padding(vertical = 8.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = label,
                                    color = if (selected) AdminColors.CopperAccent else AdminColors.TextSecondary,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }

                    OutlinedTextField(
                        value = title, onValueChange = { title = it },
                        label = { Text("Title") }, singleLine = true,
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = message, onValueChange = { message = it },
                        label = { Text("Message") }, minLines = 3, maxLines = 5,
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = ctaLabel, onValueChange = { ctaLabel = it },
                        label = { Text("Action Button Label (optional)") }, singleLine = true,
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = ctaUrl, onValueChange = { ctaUrl = it },
                        label = { Text("Action URL (optional)") }, singleLine = true,
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Allow User to Dismiss", color = AdminColors.TextSecondary, fontSize = 13.sp)
                        Switch(
                            checked = dismissible,
                            onCheckedChange = { dismissible = it },
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = Color(0xFF09090B),
                                checkedTrackColor = AdminColors.CopperAccent
                            )
                        )
                    }
                }
            },
            confirmButton = {
                Button(
                    enabled = title.trim().isNotEmpty() && message.trim().isNotEmpty() && !busy,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AdminColors.CopperAccent,
                        contentColor = Color(0xFF09090B)
                    ),
                    onClick = {
                        onSaveAnnouncement(
                            draft.copy(
                                title = title.trim(),
                                message = message.trim(),
                                severity = severity,
                                ctaLabel = ctaLabel.trim(),
                                ctaUrl = ctaUrl.trim(),
                                dismissible = dismissible,
                                active = true
                            )
                        )
                        editingNotice = null
                    }
                ) {
                    Text("Publish & Push", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { editingNotice = null }) {
                    Text("Cancel", color = AdminColors.TextSecondary)
                }
            }
        )
    }
}
