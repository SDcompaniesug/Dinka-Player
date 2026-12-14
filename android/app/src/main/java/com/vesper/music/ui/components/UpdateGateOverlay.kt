package com.vesper.music.ui.components

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vesper.music.R
import com.vesper.music.data.ApkDownloadState
import com.vesper.music.model.UpdateGateInfo
import com.vesper.music.ui.theme.LocalVesperPalette
import kotlin.math.roundToInt

@Composable
fun UpdateGateOverlay(
    info: UpdateGateInfo,
    isForced: Boolean,
    downloadState: ApkDownloadState,
    onStartDownload: () -> Unit,
    onInstallReadyApk: () -> Unit,
    onOpenUnknownSources: () -> Unit,
    onDismissOptional: () -> Unit
) {
    val palette = LocalVesperPalette.current

    BackHandler(enabled = isForced) {
        // Server-enforced update cannot be bypassed with Back button
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = if (isForced) 0.86f else 0.70f))
            .pointerInput(isForced) {
                detectTapGestures {
                    if (!isForced && downloadState !is ApkDownloadState.Downloading) {
                        onDismissOptional()
                    }
                }
            }
            .navigationBarsPadding()
    ) {
        // Positioned adjusted slightly down (bottom-anchored floating sheet with clean margin)
        Column(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(horizontal = 16.dp, vertical = 22.dp)
                .fillMaxWidth()
                .clip(RoundedCornerShape(26.dp))
                .background(Color(0xF511141E))
                .border(
                    width = 1.dp,
                    color = if (isForced) palette.accent.copy(alpha = 0.45f) else Color.White.copy(alpha = 0.14f),
                    shape = RoundedCornerShape(26.dp)
                )
                .pointerInput(Unit) { detectTapGestures { } }
                .padding(22.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(palette.accent.copy(alpha = 0.16f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        painter = painterResource(
                            id = if (isForced) R.drawable.ic_lock else R.drawable.ic_download
                        ),
                        contentDescription = null,
                        tint = palette.accent,
                        modifier = Modifier.size(22.dp)
                    )
                }

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = if (isForced) "Update Required" else "Update Available",
                        color = Color.White,
                        fontSize = 19.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Vesper Music v${info.latestVersionName} · Build ${info.latestVersionCode}",
                        color = palette.accent,
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }

            Text(
                text = if (isForced) {
                    "This version is no longer supported on the server. Download and install the latest official release to continue using Vesper Music."
                } else {
                    "A new release of Vesper Music is ready to download and install."
                },
                color = Color(0xFFD4D4D8),
                fontSize = 13.5.sp,
                lineHeight = 19.sp
            )

            if (info.changelog.isNotBlank()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 140.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(Color.White.copy(alpha = 0.05f))
                        .verticalScroll(rememberScrollState())
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = "What's New",
                        color = palette.accent,
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = info.changelog,
                        color = Color(0xFFE4E4E7),
                        fontSize = 12.5.sp,
                        lineHeight = 18.sp
                    )
                }
            }

            // Progress line with live download percentage & MB counter
            when (downloadState) {
                is ApkDownloadState.Downloading -> {
                    val hasTotal = downloadState.totalBytes > 0L && downloadState.progress >= 0f
                    val pct = if (hasTotal) (downloadState.progress * 100f).roundToInt().coerceIn(0, 100) else 0
                    val animatedProgress by animateFloatAsState(
                        targetValue = if (hasTotal) downloadState.progress else 0f,
                        animationSpec = tween(160),
                        label = "apkDlProgress"
                    )

                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = if (hasTotal) {
                                    "Downloading update… ${formatMb(downloadState.downloadedBytes)} / ${formatMb(downloadState.totalBytes)}"
                                } else {
                                    "Downloading update… ${formatMb(downloadState.downloadedBytes)}"
                                },
                                color = Color(0xFFE4E4E7),
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium
                            )
                            Text(
                                text = if (hasTotal) "$pct%" else "…",
                                color = palette.accent,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }

                        if (hasTotal) {
                            LinearProgressIndicator(
                                progress = { animatedProgress },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(7.dp)
                                    .clip(RoundedCornerShape(4.dp)),
                                color = palette.accent,
                                trackColor = Color.White.copy(alpha = 0.14f)
                            )
                        } else {
                            LinearProgressIndicator(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(7.dp)
                                    .clip(RoundedCornerShape(4.dp)),
                                color = palette.accent,
                                trackColor = Color.White.copy(alpha = 0.14f)
                            )
                        }
                    }
                }

                is ApkDownloadState.ReadyToInstall -> {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = if (downloadState.needsUnknownSourcesPermission) {
                                    "Download complete · Allow app installs to finish"
                                } else {
                                    "Download complete · Launching installer…"
                                },
                                color = Color(0xFF4ADE80),
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = "100%",
                                color = Color(0xFF4ADE80),
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                        LinearProgressIndicator(
                            progress = { 1f },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(7.dp)
                                .clip(RoundedCornerShape(4.dp)),
                            color = Color(0xFF4ADE80),
                            trackColor = Color.White.copy(alpha = 0.14f)
                        )
                    }
                }

                is ApkDownloadState.Failed -> {
                    Text(
                        text = downloadState.message,
                        color = Color(0xFFFB7185),
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Medium
                    )
                }

                ApkDownloadState.Idle -> Unit
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (!isForced && downloadState !is ApkDownloadState.Downloading) {
                    TextButton(
                        onClick = onDismissOptional,
                        modifier = Modifier.weight(0.9f)
                    ) {
                        Text(
                            text = "Later",
                            color = Color(0xFFA1A1AA),
                            fontWeight = FontWeight.Medium
                        )
                    }
                }

                when (downloadState) {
                    is ApkDownloadState.ReadyToInstall -> {
                        if (downloadState.needsUnknownSourcesPermission) {
                            Button(
                                onClick = onOpenUnknownSources,
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = palette.accent,
                                    contentColor = Color(0xFF09090B)
                                ),
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier
                                    .weight(1.4f)
                                    .height(48.dp)
                            ) {
                                Text("Allow Install", fontWeight = FontWeight.Bold)
                            }
                        } else {
                            Button(
                                onClick = onInstallReadyApk,
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = Color(0xFF4ADE80),
                                    contentColor = Color(0xFF09090B)
                                ),
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier
                                    .weight(1.4f)
                                    .height(48.dp)
                            ) {
                                Text("Install Now", fontWeight = FontWeight.Bold)
                            }
                        }
                    }

                    is ApkDownloadState.Downloading -> {
                        Box(
                            modifier = Modifier
                                .weight(1.4f)
                                .height(48.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(Color.White.copy(alpha = 0.08f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "Downloading…",
                                color = Color(0xFFA1A1AA),
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 14.sp
                            )
                        }
                    }

                    else -> {
                        val canDownload = info.apkDownloadUrl.isNotBlank()
                        Button(
                            onClick = onStartDownload,
                            enabled = canDownload,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = palette.accent,
                                contentColor = Color(0xFF09090B)
                            ),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .weight(1.4f)
                                .height(48.dp)
                        ) {
                            Icon(
                                painter = painterResource(id = R.drawable.ic_download),
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = if (!canDownload) {
                                    "Waiting for APK Link…"
                                } else if (downloadState is ApkDownloadState.Failed) {
                                    "Retry Download"
                                } else {
                                    "Download Update"
                                },
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp
                            )
                        }
                    }
                }
            }
        }
    }
}

private fun formatMb(bytes: Long): String {
    val mb = bytes.toFloat() / (1024f * 1024f)
    return String.format(java.util.Locale.US, "%.1f MB", mb)
}
