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
    var filterType by remember { mutableStateOf("all") }
    var editingNotice by remember { mutableStateOf<AdminAnnouncement?>(null) }
    var confirmDeleteNotice by remember { mutableStateOf<AdminAnnouncement?>(null) }
    var showQuickPushDialog by remember { mutableStateOf(false) }

    var rateUrl by remember(links) { mutableStateOf(links.rateAppUrl) }
    var shareText by remember(links) { mutableStateOf(links.shareAppText) }
    var shareUrl by remember(links) { mutableStateOf(links.shareAppUrl) }
    var telegramUrl by remember(links) { mutableStateOf(links.telegramUrl) }
    var whatsappUrl by remember(links) { mutableStateOf(links.whatsappUrl) }

    val filteredAnnouncements = remember(announcements, filterType) {
        when (filterType) {
            "announcement" -> announcements.filter {
                !it.type.equals("update", ignoreCase = true) &&
                    !it.type.equals("theme", ignoreCase = true) &&
                    !it.title.startsWith("New Update", ignoreCase = true) &&
                    !it.title.startsWith("New Theme:", ignoreCase = true)
            }
            "update" -> announcements.filter {
                it.type.equals("update", ignoreCase = true) ||
                    it.title.startsWith("New Update", ignoreCase = true)
            }
            "theme" -> announcements.filter {
                it.type.equals("theme", ignoreCase = true) ||
                    it.title.startsWith("New Theme:", ignoreCase = true)
            }
            else -> announcements
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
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
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Notifications (${announcements.size})",
                            color = AdminColors.TextPrimary,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Manage announcements, update alerts & theme notices",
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

                Button(
                    enabled = !busy,
                    onClick = { showQuickPushDialog = true },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AdminColors.SkyAccent.copy(alpha = 0.14f),
                        contentColor = AdminColors.SkyAccent
                    ),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_campaign),
                        contentDescription = null,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "Send Direct Push Notification (FCM vesper_all)",
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 13.sp
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf(
                        "all" to "All",
                        "announcement" to "Notices",
                        "update" to "Updates",
                        "theme" to "Themes"
                    ).forEach { (key, label) ->
                        val active = filterType == key
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(10.dp))
                                .background(
                                    if (active) AdminColors.CopperAccent.copy(alpha = 0.18f)
                                    else AdminColors.ElevatedSurface.copy(alpha = 0.65f)
                                )
                                .clickable { filterType = key }
                                .padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = label,
                                color = if (active) AdminColors.CopperAccent else AdminColors.TextSecondary,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                }
            }
        }

        if (filteredAnnouncements.isEmpty()) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .adminCard(18.dp)
                        .padding(20.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = if (announcements.isEmpty()) {
                            "No notifications yet. Tap New to publish an announcement or release an update."
                        } else {
                            "No notifications match this filter."
                        },
                        color = AdminColors.TextSecondary,
                        fontSize = 13.sp
                    )
                }
            }
        } else {
            items(filteredAnnouncements, key = { it.id }) { ann ->
                val normType = when {
                    ann.type.equals("update", ignoreCase = true) ||
                        ann.title.startsWith("New Update", ignoreCase = true) -> "update"
                    ann.type.equals("theme", ignoreCase = true) ||
                        ann.title.startsWith("New Theme:", ignoreCase = true) -> "theme"
                    else -> "announcement"
                }
                val typeLabel = when (normType) {
                    "update" -> "UPDATE"
                    "theme" -> "THEME"
                    else -> "NOTICE"
                }
                val sevColor = when {
                    normType == "update" -> AdminColors.MintSuccess
                    normType == "theme" -> AdminColors.CopperAccent
                    ann.severity == "warning" -> AdminColors.AmberWarn
                    ann.severity == "release" -> AdminColors.MintSuccess
                    else -> AdminColors.SkyAccent
                }
                val displayTitle = if (normType == "update") {
                    "New Update"
                } else {
                    ann.title.ifBlank { "Announcement" }
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .adminCard(18.dp)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = typeLabel,
                                    color = sevColor,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(6.dp))
                                        .background(sevColor.copy(alpha = 0.14f))
                                        .padding(horizontal = 7.dp, vertical = 2.dp)
                                )
                                Text(
                                    text = if (ann.active) "Published" else "Hidden",
                                    color = if (ann.active) AdminColors.MintSuccess else AdminColors.TextSecondary,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Medium
                                )
                            }
                            Text(
                                text = displayTitle,
                                color = AdminColors.TextPrimary,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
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
                                checkedTrackColor = sevColor,
                                uncheckedThumbColor = AdminColors.TextSecondary,
                                uncheckedTrackColor = AdminColors.ElevatedSurface
                            )
                        )
                        IconButton(onClick = { editingNotice = ann }) {
                            Icon(
                                painter = painterResource(id = R.drawable.ic_edit),
                                contentDescription = "Edit notification",
                                tint = AdminColors.SkyAccent,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        IconButton(onClick = { confirmDeleteNotice = ann }) {
                            Icon(
                                painter = painterResource(id = R.drawable.ic_delete),
                                contentDescription = "Delete notification",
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
            Spacer(modifier = Modifier.height(4.dp))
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
                            .size(36.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(AdminColors.CopperAccent.copy(alpha = 0.14f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_links),
                            contentDescription = null,
                            tint = AdminColors.CopperAccent,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                    Column {
                        Text(
                            text = "App & Support Links",
                            color = AdminColors.TextPrimary,
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Synced into Vesper Music Settings & About",
                            color = AdminColors.TextSecondary,
                            fontSize = 11.5.sp
                        )
                    }
                }

                OutlinedTextField(
                    value = rateUrl, onValueChange = { rateUrl = it },
                    label = { Text("Rate App / Store URL") }, singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = shareText, onValueChange = { shareText = it },
                    label = { Text("Share App Message") }, singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = shareUrl, onValueChange = { shareUrl = it },
                    label = { Text("Share App URL") }, singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = telegramUrl, onValueChange = { telegramUrl = it },
                    label = { Text("Developer Telegram URL") }, singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = whatsappUrl, onValueChange = { whatsappUrl = it },
                    label = { Text("Developer WhatsApp URL") }, singleLine = true,
                    shape = RoundedCornerShape(14.dp),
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
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                ) {
                    Text("Save & Sync Links", fontWeight = FontWeight.Bold)
                }
            }
        }
    }

    val toDelete = confirmDeleteNotice
    if (toDelete != null) {
        AlertDialog(
            onDismissRequest = { confirmDeleteNotice = null },
            containerColor = AdminColors.CardSurface,
            shape = RoundedCornerShape(24.dp),
            title = {
                Text(
                    text = "Delete Notification?",
                    color = AdminColors.TextPrimary,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Text(
                    text = "Delete \"${if (toDelete.type == "update") "New Update" else toDelete.title}\"? It will also be removed from Vesper Music.",
                    color = AdminColors.TextSecondary,
                    fontSize = 13.5.sp
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        onDeleteAnnouncement(toDelete.id)
                        confirmDeleteNotice = null
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = AdminColors.CrimsonDanger,
                        contentColor = Color.White
                    ),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text("Delete", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmDeleteNotice = null }) {
                    Text("Cancel", color = AdminColors.TextSecondary)
                }
            }
        )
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
            shape = RoundedCornerShape(26.dp),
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
                        text = "Delivers immediately to all Vesper Music devices on FCM topic vesper_all and saves to the feed.",
                        color = AdminColors.TextSecondary,
                        fontSize = 12.sp
                    )
                    OutlinedTextField(
                        value = pushTitle, onValueChange = { pushTitle = it },
                        label = { Text("Notification Title") }, singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = pushMessage, onValueChange = { pushMessage = it },
                        label = { Text("Notification Message") }, minLines = 3, maxLines = 4,
                        shape = RoundedCornerShape(14.dp),
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = pushCtaLabel, onValueChange = { pushCtaLabel = it },
                        label = { Text("Action Button Label (optional)") }, singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = pushCtaUrl, onValueChange = { pushCtaUrl = it },
                        label = { Text("Action URL (optional)") }, singleLine = true,
                        shape = RoundedCornerShape(14.dp),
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
                    shape = RoundedCornerShape(12.dp),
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
            shape = RoundedCornerShape(26.dp),
            title = {
                Text(
                    text = if (draft.id.isBlank()) "New Announcement" else "Edit Notification",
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
                                        else AdminColors.ElevatedSurface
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
                        shape = RoundedCornerShape(14.dp),
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = message, onValueChange = { message = it },
                        label = { Text("Message") }, minLines = 3, maxLines = 5,
                        shape = RoundedCornerShape(14.dp),
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = ctaLabel, onValueChange = { ctaLabel = it },
                        label = { Text("Action Button Label (optional)") }, singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = ctaUrl, onValueChange = { ctaUrl = it },
                        label = { Text("Action URL (optional)") }, singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        colors = adminTextFieldColors(), modifier = Modifier.fillMaxWidth()
                    )
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(AdminColors.ElevatedSurface.copy(alpha = 0.55f))
                            .padding(horizontal = 12.dp, vertical = 6.dp),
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
                    shape = RoundedCornerShape(12.dp),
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
