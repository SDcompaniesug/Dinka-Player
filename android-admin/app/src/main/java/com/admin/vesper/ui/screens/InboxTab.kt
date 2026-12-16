package com.admin.vesper.ui.screens

import android.widget.Toast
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.admin.vesper.R
import com.admin.vesper.model.AdminCrashReport
import com.admin.vesper.model.AdminFeedbackItem
import com.admin.vesper.ui.theme.AdminColors
import com.admin.vesper.ui.theme.adminCard
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun InboxTab(
    crashes: List<AdminCrashReport>,
    feedback: List<AdminFeedbackItem>,
    onToggleCrashResolved: (String, Boolean) -> Unit,
    onDeleteCrash: (String) -> Unit,
    onSetFeedbackStatus: (String, String) -> Unit,
    onDeleteFeedback: (String) -> Unit
) {
    var mode by remember { mutableStateOf("crashes") }
    var expandedCrashId by remember { mutableStateOf<String?>(null) }
    val clipboard = LocalClipboardManager.current
    val context = LocalContext.current

    Column(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(AdminColors.CardSurface)
                .padding(5.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            listOf(
                "crashes" to "Crashes (${crashes.count { !it.resolved }}/${crashes.size})",
                "feedback" to "Feedback (${feedback.count { it.status == "new" }}/${feedback.size})"
            ).forEach { (key, label) ->
                val active = mode == key
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(12.dp))
                        .background(
                            if (active) AdminColors.CopperAccent.copy(alpha = 0.18f)
                            else Color.Transparent
                        )
                        .clickable { mode = key }
                        .padding(vertical = 10.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = label,
                        color = if (active) AdminColors.CopperAccent else AdminColors.TextSecondary,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 2.dp, bottom = 18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (mode == "crashes") {
                if (crashes.isEmpty()) {
                    item {
                        EmptyInboxBox("No crash reports received yet.")
                    }
                } else {
                    items(crashes, key = { it.id }) { crash ->
                        val expanded = expandedCrashId == crash.id
                        val statusColor = if (crash.resolved) AdminColors.MintSuccess else AdminColors.CrimsonDanger
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .adminCard(20.dp)
                                .clickable {
                                    expandedCrashId = if (expanded) null else crash.id
                                }
                                .padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(36.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(statusColor.copy(alpha = 0.14f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        painter = painterResource(id = R.drawable.ic_bug),
                                        contentDescription = null,
                                        tint = statusColor,
                                        modifier = Modifier.size(18.dp)
                                    )
                                }
                                Spacer(modifier = Modifier.width(10.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "${crash.deviceModel} · Android ${crash.androidVersion}",
                                        color = AdminColors.TextPrimary,
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                    Text(
                                        text = "v${crash.appVersion} (${crash.versionCode}) · ${formatTs(crash.createdAt)}",
                                        color = AdminColors.TextSecondary,
                                        fontSize = 11.5.sp
                                    )
                                }
                                IconButton(onClick = { onToggleCrashResolved(crash.id, !crash.resolved) }) {
                                    Icon(
                                        painter = painterResource(id = R.drawable.ic_check_circle),
                                        contentDescription = "Resolve",
                                        tint = if (crash.resolved) AdminColors.MintSuccess else AdminColors.TextSecondary,
                                        modifier = Modifier.size(19.dp)
                                    )
                                }
                                IconButton(onClick = { onDeleteCrash(crash.id) }) {
                                    Icon(
                                        painter = painterResource(id = R.drawable.ic_delete),
                                        contentDescription = "Delete",
                                        tint = AdminColors.CrimsonDanger,
                                        modifier = Modifier.size(18.dp)
                                    )
                                }
                            }

                            Text(
                                text = if (expanded) crash.stackTrace else crash.stackTrace.lines().take(3).joinToString("\n"),
                                color = Color(0xFFD4D4D8),
                                fontSize = 11.sp,
                                fontFamily = FontFamily.Monospace,
                                lineHeight = 16.sp,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(AdminColors.DeepSurface)
                                    .padding(12.dp)
                            )

                            if (expanded) {
                                Text(
                                    text = "Copy Full Stack Trace",
                                    color = AdminColors.SkyAccent,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(AdminColors.SkyAccent.copy(alpha = 0.14f))
                                        .clickable {
                                            clipboard.setText(AnnotatedString(crash.stackTrace))
                                            Toast.makeText(context, "Stack trace copied", Toast.LENGTH_SHORT).show()
                                        }
                                        .padding(horizontal = 10.dp, vertical = 5.dp)
                                )
                            }
                        }
                    }
                }
            } else {
                if (feedback.isEmpty()) {
                    item {
                        EmptyInboxBox("No user feedback submissions yet.")
                    }
                } else {
                    items(feedback, key = { it.id }) { fb ->
                        val catColor = when (fb.category) {
                            "bug" -> AdminColors.CrimsonDanger
                            "feature" -> AdminColors.SkyAccent
                            else -> AdminColors.CopperAccent
                        }
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .adminCard(20.dp)
                                .padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = fb.category.uppercase(Locale.US),
                                    color = catColor,
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(7.dp))
                                        .background(catColor.copy(alpha = 0.14f))
                                        .padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                                Spacer(modifier = Modifier.width(10.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = fb.senderName,
                                        color = AdminColors.TextPrimary,
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                    Text(
                                        text = "${fb.deviceModel} · v${fb.appVersion} · ${formatTs(fb.createdAt)}",
                                        color = AdminColors.TextSecondary,
                                        fontSize = 11.sp
                                    )
                                }
                                IconButton(onClick = { onDeleteFeedback(fb.id) }) {
                                    Icon(
                                        painter = painterResource(id = R.drawable.ic_delete),
                                        contentDescription = "Delete feedback",
                                        tint = AdminColors.CrimsonDanger,
                                        modifier = Modifier.size(18.dp)
                                    )
                                }
                            }

                            if (fb.contact.isNotBlank()) {
                                Text(
                                    text = "Contact: ${fb.contact}",
                                    color = AdminColors.SkyAccent,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Medium
                                )
                            }

                            Text(
                                text = fb.message,
                                color = Color(0xFFE4E4E7),
                                fontSize = 13.sp,
                                lineHeight = 19.sp
                            )

                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                listOf("new", "reviewed", "resolved").forEach { st ->
                                    val selected = fb.status == st
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(9.dp))
                                            .background(
                                                if (selected) AdminColors.MintSuccess.copy(alpha = 0.20f)
                                                else AdminColors.ElevatedSurface
                                            )
                                            .clickable { onSetFeedbackStatus(fb.id, st) }
                                            .padding(horizontal = 11.dp, vertical = 6.dp)
                                    ) {
                                        Text(
                                            text = st.replaceFirstChar { it.uppercaseChar() },
                                            color = if (selected) AdminColors.MintSuccess else AdminColors.TextSecondary,
                                            fontSize = 11.5.sp,
                                            fontWeight = FontWeight.SemiBold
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
}

@Composable
private fun EmptyInboxBox(message: String) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .adminCard(20.dp)
            .padding(26.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(text = message, color = AdminColors.TextSecondary, fontSize = 13.sp)
    }
}

private fun formatTs(ms: Long): String {
    if (ms <= 0L) return ""
    return SimpleDateFormat("MMM d, HH:mm", Locale.US).format(Date(ms))
}
