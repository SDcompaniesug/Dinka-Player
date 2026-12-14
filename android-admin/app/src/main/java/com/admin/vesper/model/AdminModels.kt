package com.admin.vesper.model

enum class AdminTab(val label: String) {
    UPDATES("Updates"),
    THEMES("Themes"),
    NOTICES("Notices"),
    INBOX("Inbox"),
    SECURITY("Security")
}

data class AdminAuthStatus(
    val mode: String, // "env" | "claimed" | "unclaimed"
    val configured: Boolean,
    val storage: String, // "neon" | "local-preview"
    val firebaseRtdbConfigured: Boolean,
    val rtdbUrl: String
)

data class AdminUpdateConfig(
    val updateEnabled: Boolean = false,
    val forceUpdate: Boolean = false,
    val latestVersionCode: Int = 2,
    val latestVersionName: String = "2.0.0",
    val minSupportedVersionCode: Int = 2,
    val apkDownloadUrl: String = "",
    val apkSha256: String = "",
    val changelog: String = "",
    val updatedAt: Long = 0L
)

data class AdminRemoteTheme(
    val id: String = "",
    val slug: String = "",
    val name: String = "",
    val subtitle: String = "Remote Vesper theme",
    val bgTop: String = "#121829",
    val bgMid: String = "#090C14",
    val bgBottom: String = "#05060A",
    val cardSurface: String = "#192033",
    val solidSurface: String = "#161C2C",
    val accent: String = "#E5A478",
    val accentSecondary: String = "#60A5FA",
    val isFullSolid: Boolean = false,
    val enabled: Boolean = true,
    val sortOrder: Int = 0,
    val updatedAt: Long = 0L
)

data class AdminAnnouncement(
    val id: String = "",
    val title: String = "",
    val message: String = "",
    val severity: String = "info",
    val ctaLabel: String = "",
    val ctaUrl: String = "",
    val dismissible: Boolean = true,
    val active: Boolean = true,
    val createdAt: Long = 0L,
    val updatedAt: Long = 0L
)

data class AdminLinksConfig(
    val rateAppUrl: String = "https://play.google.com/store/apps/details?id=com.vesper.music",
    val shareAppText: String = "Listen to lossless offline music with Vesper Music!",
    val shareAppUrl: String = "https://t.me/androidcus",
    val telegramUrl: String = "https://t.me/androidcus",
    val whatsappUrl: String = "https://wa.me/+256708562567",
    val updatedAt: Long = 0L
)

data class AdminCrashReport(
    val id: String,
    val appVersion: String,
    val versionCode: Int,
    val deviceModel: String,
    val androidVersion: String,
    val sdkInt: Int,
    val stackTrace: String,
    val resolved: Boolean,
    val createdAt: Long
)

data class AdminFeedbackItem(
    val id: String,
    val senderName: String,
    val contact: String,
    val category: String,
    val message: String,
    val appVersion: String,
    val deviceModel: String,
    val status: String,
    val createdAt: Long
)

data class AdminAuditLogItem(
    val id: String,
    val action: String,
    val summary: String,
    val createdAt: Long
)

data class AdminOverview(
    val revision: Long,
    val storage: String,
    val firebaseRtdbConfigured: Boolean,
    val rtdbUrl: String,
    val updateConfig: AdminUpdateConfig,
    val remoteThemes: List<AdminRemoteTheme>,
    val announcements: List<AdminAnnouncement>,
    val links: AdminLinksConfig,
    val crashes: List<AdminCrashReport>,
    val feedback: List<AdminFeedbackItem>,
    val auditLogs: List<AdminAuditLogItem>
)
