package com.admin.vesper.model

enum class AdminTab(val label: String) {
    DASHBOARD("Home"),
    UPDATES("Updates"),
    THEMES("Themes"),
    INBOX("Inbox"),
    NOTICES("Notices"),
    SECURITY("Settings");

    companion object {
        val bottomNavTabs = listOf(DASHBOARD, UPDATES, THEMES, INBOX)
    }
}

data class AdminAuthStatus(
    val mode: String, // "env" | "claimed" | "unclaimed"
    val configured: Boolean,
    val storage: String, // "neon" | "local-preview"
    val firebaseRtdbConfigured: Boolean,
    val rtdbUrl: String,
    val gmailConfigured: Boolean = false,
    val resendConfigured: Boolean = false
)

data class AdminUpdateConfig(
    val updateEnabled: Boolean = false,
    val forceUpdate: Boolean = false,
    val latestVersionCode: Int = 2,
    val latestVersionName: String = "2.0.0",
    val minSupportedVersionCode: Int = 1,
    val apkDownloadUrl: String = "",
    val apkSha256: String = "",
    val expectedSignerSha256: String = "a9b3997b1221720671117c6e07a94c88f7ac9c2a513cfa973c45bce8852088f3",
    val changelog: String = "",
    val updateDialogTitle: String = "A new release of Vesper Music is ready to download & install.",
    val updateDialogMessage: String = "An updated version is available. Download it to get the latest improvements.",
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
    val isGlass: Boolean = false,
    val showTopSheen: Boolean = true,
    val isDynamic: Boolean = false,
    val enabled: Boolean = true,
    val sortOrder: Int = 0,
    val updatedAt: Long = 0L
)

data class AdminAnnouncement(
    val id: String = "",
    val title: String = "",
    val message: String = "",
    val severity: String = "info",
    val type: String = "announcement",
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
    val firebaseAdminConfigured: Boolean = false,
    val firebaseRtdbConfigured: Boolean,
    val rtdbUrl: String,
    val gmailConfigured: Boolean = false,
    val resendConfigured: Boolean = false,
    val updateConfig: AdminUpdateConfig,
    val remoteThemes: List<AdminRemoteTheme>,
    val announcements: List<AdminAnnouncement>,
    val links: AdminLinksConfig,
    val crashes: List<AdminCrashReport>,
    val feedback: List<AdminFeedbackItem>,
    val auditLogs: List<AdminAuditLogItem>
)

data class BackendConfigState(
    val backendBaseUrl: String = "",
    val firebaseDatabaseUrl: String = "",
    val firebaseAdminConfigured: Boolean = false,
    val firebaseRtdbConfigured: Boolean = false,
    val firebaseError: String = "",
    val storage: String = "local-preview"
)

data class MutationOutcome(
    val synced: Boolean = false,
    val pushSent: Boolean = false,
    val pushStatus: String = ""
)
