package com.vesper.music.data

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import com.vesper.music.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

sealed class ApkDownloadState {
    data object Idle : ApkDownloadState()
    data class Downloading(
        val progress: Float,
        val downloadedBytes: Long,
        val totalBytes: Long
    ) : ApkDownloadState()
    data class ReadyToInstall(
        val apkFile: File,
        val needsUnknownSourcesPermission: Boolean
    ) : ApkDownloadState()
    data class Failed(val message: String) : ApkDownloadState()
}

object ApkUpdater {
    private val _state = MutableStateFlow<ApkDownloadState>(ApkDownloadState.Idle)
    val state: StateFlow<ApkDownloadState> = _state.asStateFlow()

    fun reset() {
        _state.value = ApkDownloadState.Idle
    }

    fun normalizeDownloadUrl(rawUrl: String): String {
        return buildCandidateUrls(rawUrl).firstOrNull() ?: rawUrl.trim()
    }

    fun buildCandidateUrls(rawUrl: String): List<String> {
        val cleaned = rawUrl.trim().replace(" ", "%20")
        if (cleaned.isBlank()) return emptyList()
        val withoutFragment = cleaned.substringBefore('#')
        val withoutQuery = withoutFragment.substringBefore('?')
        val query = if ('?' in withoutFragment) "?" + withoutFragment.substringAfter('?') else ""

        val candidates = linkedSetOf<String>()

        // Case 1: github.com/<owner>/<repo>/(blob|raw)/(refs/heads/)?<branch>/<path>
        val githubUiRegex = Regex(
            "^https?://(?:www\\.)?github\\.com/([^/]+)/([^/]+)/(?:blob|raw)/(.+)$",
            RegexOption.IGNORE_CASE
        )
        githubUiRegex.matchEntire(withoutQuery)?.let { match ->
            val owner = match.groupValues[1]
            val repo = match.groupValues[2]
            val rest = match.groupValues[3]
            val strippedRefs = rest.removePrefix("refs/heads/").removePrefix("refs/tags/")
            candidates.add("https://raw.githubusercontent.com/$owner/$repo/$strippedRefs")
            candidates.add("https://raw.githubusercontent.com/$owner/$repo/$rest")
            candidates.add("https://media.githubusercontent.com/media/$owner/$repo/$strippedRefs")
            candidates.add("https://github.com/$owner/$repo/raw/$strippedRefs")
        }

        // Case 2: raw.githubusercontent.com/<owner>/<repo>/(refs/heads/)?<branch>/<path>
        val rawGithubRegex = Regex(
            "^https?://raw\\.githubusercontent\\.com/([^/]+)/([^/]+)/(.+)$",
            RegexOption.IGNORE_CASE
        )
        rawGithubRegex.matchEntire(withoutQuery)?.let { match ->
            val owner = match.groupValues[1]
            val repo = match.groupValues[2]
            val rest = match.groupValues[3]
            val strippedRefs = rest.removePrefix("refs/heads/").removePrefix("refs/tags/")
            candidates.add("https://raw.githubusercontent.com/$owner/$repo/$strippedRefs")
            candidates.add("https://raw.githubusercontent.com/$owner/$repo/$rest")
            candidates.add("https://media.githubusercontent.com/media/$owner/$repo/$strippedRefs")
        }

        // Always keep clean URL variants in case CDN / releases link uses query token
        candidates.add(withoutFragment)
        if (query.isNotBlank() && (query.contains("raw=1", true) || query.contains("raw=true", true))) {
            candidates.add(withoutQuery)
        }
        candidates.add(cleaned)

        return candidates.filter {
            it.startsWith("https://", ignoreCase = true) || it.startsWith("http://", ignoreCase = true)
        }
    }

    suspend fun downloadAndAutoInstall(
        context: Context,
        downloadUrl: String,
        expectedSha256: String = "",
        expectedSignerSha256: String = BuildConfig.EXPECTED_SIGNING_SHA256
    ) = withContext(Dispatchers.IO) {
        val candidates = buildCandidateUrls(downloadUrl)
        if (candidates.isEmpty()) {
            _state.value = ApkDownloadState.Failed("Invalid APK download link configured by admin.")
            return@withContext
        }

        _state.value = ApkDownloadState.Downloading(0f, 0L, -1L)

        try {
            val updatesDir = File(context.cacheDir, "updates").apply { mkdirs() }
            val outFile = File(updatesDir, "vesper-update.apk")

            var lastStatus = 0
            var lastErrorMsg: String? = null
            var downloadedSuccessfully = false

            for (candidateUrl in candidates) {
                if (outFile.exists()) outFile.delete()
                val conn = try {
                    openFollowingRedirects(candidateUrl)
                } catch (e: Throwable) {
                    lastErrorMsg = e.message
                    continue
                }

                val status = conn.responseCode
                lastStatus = status
                if (status !in 200..299) {
                    conn.disconnect()
                    if (status == 404 || status == 400 || status == 403) {
                        continue
                    }
                    lastErrorMsg = "Download failed (HTTP $status)"
                    continue
                }

                val contentType = conn.contentType?.lowercase().orEmpty()
                if (contentType.contains("text/html") || contentType.contains("application/xhtml") || contentType.contains("application/json")) {
                    conn.disconnect()
                    lastErrorMsg = "Download URL returned a web page instead of an APK file."
                    continue
                }

                val totalBytes = conn.contentLengthLong.takeIf { it > 0L }
                    ?: conn.getHeaderField("Content-Length")?.toLongOrNull()
                    ?: -1L

                val digest = if (expectedSha256.isNotBlank()) MessageDigest.getInstance("SHA-256") else null
                var downloaded = 0L
                var lastEmit = 0L
                val headerProbe = ByteArray(16)
                var headerBytesRead = 0
                var isLfsPointer = false

                try {
                    conn.inputStream.use { input ->
                        FileOutputStream(outFile).use { output ->
                            val buffer = ByteArray(16 * 1024)
                            while (true) {
                                val read = input.read(buffer)
                                if (read == -1) break

                                if (headerBytesRead < 16) {
                                    val toCopy = minOf(read, 16 - headerBytesRead)
                                    System.arraycopy(buffer, 0, headerProbe, headerBytesRead, toCopy)
                                    headerBytesRead += toCopy
                                    if (headerBytesRead >= 4) {
                                        val isZipMagic = headerProbe[0] == 0x50.toByte() &&
                                            headerProbe[1] == 0x4B.toByte() &&
                                            headerProbe[2] == 0x03.toByte() &&
                                            headerProbe[3] == 0x04.toByte()
                                        if (!isZipMagic) {
                                            val prefix = String(headerProbe, 0, headerBytesRead, Charsets.UTF_8)
                                            if (prefix.startsWith("version ")) {
                                                isLfsPointer = true
                                                break
                                            }
                                            throw IllegalStateException("Downloaded file is not a valid Android APK package.")
                                        }
                                    }
                                }

                                output.write(buffer, 0, read)
                                digest?.update(buffer, 0, read)
                                downloaded += read

                                val now = System.currentTimeMillis()
                                if (now - lastEmit >= 75L || (totalBytes > 0 && downloaded >= totalBytes)) {
                                    lastEmit = now
                                    val frac = if (totalBytes > 0L) {
                                        (downloaded.toFloat() / totalBytes.toFloat()).coerceIn(0f, 1f)
                                    } else {
                                        -1f
                                    }
                                    _state.value = ApkDownloadState.Downloading(frac, downloaded, totalBytes)
                                }
                            }
                            output.flush()
                        }
                    }
                } finally {
                    conn.disconnect()
                }

                if (isLfsPointer) {
                    outFile.delete()
                    lastErrorMsg = "GitHub returned a Git LFS pointer; retrying media download…"
                    continue
                }

                if (!outFile.exists() || outFile.length() < 1024L || headerBytesRead < 4) {
                    outFile.delete()
                    lastErrorMsg = "Downloaded package appears incomplete."
                    continue
                }

                if (digest != null) {
                    val actualHex = digest.digest().joinToString("") { "%02x".format(it) }
                    if (!actualHex.equals(normalizeSha256(expectedSha256), ignoreCase = true)) {
                        outFile.delete()
                        _state.value = ApkDownloadState.Failed("Security check failed: APK SHA-256 mismatch.")
                        return@withContext
                    }
                }

                val normalizedExpectedSigner = normalizeSha256(expectedSignerSha256)
                if (normalizedExpectedSigner.matches(Regex("^[a-f0-9]{64}$"))) {
                    val signerDigests = getApkSigningSha256s(context, outFile)
                    if (signerDigests.isEmpty() || signerDigests.none { it.equals(normalizedExpectedSigner, ignoreCase = true) }) {
                        val foundPrefix = signerDigests.firstOrNull()?.take(12) ?: "unavailable"
                        outFile.delete()
                        _state.value = ApkDownloadState.Failed(
                            "Security check failed: App signature mismatch (expected ${normalizedExpectedSigner.take(12)}…, got $foundPrefix…). Update App Signature SHA-256 in Vesper Admin if rotating keys."
                        )
                        return@withContext
                    }
                }

                _state.value = ApkDownloadState.Downloading(1f, downloaded, downloaded)
                downloadedSuccessfully = true
                withContext(Dispatchers.Main) {
                    val canInstall = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        context.packageManager.canRequestPackageInstalls()
                    } else {
                        true
                    }
                    _state.value = ApkDownloadState.ReadyToInstall(
                        apkFile = outFile,
                        needsUnknownSourcesPermission = !canInstall
                    )
                    if (canInstall) {
                        launchPackageInstaller(context, outFile)
                    } else {
                        openUnknownSourcesSettings(context)
                    }
                }
                break
            }

            if (!downloadedSuccessfully) {
                val msg = when {
                    lastStatus == 404 -> "APK file not found at download URL (HTTP 404). Verify the release link in Vesper Admin."
                    lastStatus == 403 -> "Download host denied access (HTTP 403)."
                    !lastErrorMsg.isNullOrBlank() -> lastErrorMsg
                    else -> "Unable to download update package."
                }
                _state.value = ApkDownloadState.Failed(msg)
            }
        } catch (t: Throwable) {
            _state.value = ApkDownloadState.Failed(
                t.message ?: "Unable to download update package."
            )
        }
    }

    fun launchPackageInstaller(context: Context, apkFile: File): Boolean {
        return runCatching {
            val uri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                apkFile
            )
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            true
        }.getOrDefault(false)
    }

    fun openUnknownSourcesSettings(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            runCatching {
                val intent = Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:${context.packageName}")
                ).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(intent)
            }
        }
    }

    private fun openFollowingRedirects(startUrl: String): HttpURLConnection {
        var current = startUrl
        repeat(8) {
            val conn = (URL(current).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = 15_000
                readTimeout = 45_000
                setRequestProperty("User-Agent", "VesperMusicUpdater/2.0 (Android)")
                setRequestProperty("Accept", "application/vnd.android.package-archive, application/octet-stream, */*")
            }
            val code = conn.responseCode
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                val next = conn.getHeaderField("Location")
                conn.disconnect()
                if (next.isNullOrBlank()) throw IllegalStateException("Redirect missing target URL")
                current = URL(URL(current), next).toString()
            } else {
                return conn
            }
        }
        throw IllegalStateException("Too many redirects while downloading APK")
    }

    private fun normalizeSha256(raw: String): String {
        return raw.trim()
            .replace(Regex("^sha256:", RegexOption.IGNORE_CASE), "")
            .replace(":", "")
            .replace(" ", "")
            .lowercase()
    }

    @Suppress("DEPRECATION")
    private fun getApkSigningSha256s(context: Context, apkFile: File): List<String> {
        return runCatching {
            val pm = context.packageManager
            val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageManager.GET_SIGNING_CERTIFICATES
            } else {
                PackageManager.GET_SIGNATURES
            }
            val pkgInfo = pm.getPackageArchiveInfo(apkFile.absolutePath, flags) ?: return emptyList()
            val signatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                val info = pkgInfo.signingInfo ?: return emptyList()
                if (info.hasMultipleSigners()) info.apkContentsSigners else info.signingCertificateHistory
            } else {
                pkgInfo.signatures
            } ?: return emptyList()
            val md = MessageDigest.getInstance("SHA-256")
            signatures.map { sig ->
                md.reset()
                md.digest(sig.toByteArray()).joinToString("") { "%02x".format(it) }
            }
        }.getOrDefault(emptyList())
    }
}
