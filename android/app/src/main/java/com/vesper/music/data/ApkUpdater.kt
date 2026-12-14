package com.vesper.music.data

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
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

    suspend fun downloadAndAutoInstall(
        context: Context,
        downloadUrl: String,
        expectedSha256: String = ""
    ) = withContext(Dispatchers.IO) {
        val cleanUrl = downloadUrl.trim()
        if (!cleanUrl.startsWith("http://") && !cleanUrl.startsWith("https://")) {
            _state.value = ApkDownloadState.Failed("Invalid APK download link configured by admin.")
            return@withContext
        }

        _state.value = ApkDownloadState.Downloading(0f, 0L, -1L)

        try {
            val updatesDir = File(context.cacheDir, "updates").apply { mkdirs() }
            val outFile = File(updatesDir, "vesper-update.apk")
            if (outFile.exists()) outFile.delete()

            val conn = openFollowingRedirects(cleanUrl)
            val status = conn.responseCode
            if (status !in 200..299) {
                conn.disconnect()
                _state.value = ApkDownloadState.Failed("Download failed (HTTP $status)")
                return@withContext
            }

            val totalBytes = conn.contentLengthLong.takeIf { it > 0L }
                ?: conn.getHeaderField("Content-Length")?.toLongOrNull()
                ?: -1L

            val digest = if (expectedSha256.isNotBlank()) MessageDigest.getInstance("SHA-256") else null
            var downloaded = 0L
            var lastEmit = 0L

            conn.inputStream.use { input ->
                FileOutputStream(outFile).use { output ->
                    val buffer = ByteArray(16 * 1024)
                    while (true) {
                        val read = input.read(buffer)
                        if (read == -1) break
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
            conn.disconnect()

            if (!outFile.exists() || outFile.length() < 1024L) {
                _state.value = ApkDownloadState.Failed("Downloaded package appears incomplete.")
                return@withContext
            }

            if (digest != null) {
                val actualHex = digest.digest().joinToString("") { "%02x".format(it) }
                if (!actualHex.equals(expectedSha256.trim(), ignoreCase = true)) {
                    outFile.delete()
                    _state.value = ApkDownloadState.Failed("Security check failed: APK SHA-256 mismatch.")
                    return@withContext
                }
            }

            _state.value = ApkDownloadState.Downloading(1f, downloaded, downloaded)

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
        repeat(6) {
            val conn = (URL(current).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = 15_000
                readTimeout = 30_000
                setRequestProperty("User-Agent", "VesperMusicUpdater/2.0")
            }
            val code = conn.responseCode
            if (code in 300..399) {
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
}
