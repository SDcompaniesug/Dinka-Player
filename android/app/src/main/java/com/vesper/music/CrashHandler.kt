package com.vesper.music

import android.app.Application
import android.content.Intent
import android.os.Build
import android.os.Process
import java.io.PrintWriter
import java.io.StringWriter
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.system.exitProcess

object CrashHandler {
    private const val PREFS_NAME = "vesper_crash_prefs"
    private const val KEY_LAST_CRASH = "last_crash_log"
    private const val KEY_PENDING_CRASH = "pending_crash_log"
    const val EXTRA_CRASH_LOG = "extra_crash_log"

    @Volatile
    private var installed = false

    fun install(app: Application) {
        if (installed) return
        installed = true

        val defaultHandler = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
            val report = buildCrashReport(app, thread.name, throwable)
            runCatching {
                app.getSharedPreferences(PREFS_NAME, Application.MODE_PRIVATE)
                    .edit()
                    .putString(KEY_LAST_CRASH, report)
                    .putString(KEY_PENDING_CRASH, report)
                    .commit()
            }

            val launched = runCatching {
                val intent = Intent(app, CrashActivity::class.java).apply {
                    addFlags(
                        Intent.FLAG_ACTIVITY_NEW_TASK or
                            Intent.FLAG_ACTIVITY_CLEAR_TASK or
                            Intent.FLAG_ACTIVITY_NO_ANIMATION
                    )
                    putExtra(EXTRA_CRASH_LOG, report)
                }
                app.startActivity(intent)
            }.isSuccess

            if (launched) {
                Process.killProcess(Process.myPid())
                exitProcess(10)
            } else {
                defaultHandler?.uncaughtException(thread, throwable)
            }
        }
    }

    fun getLastCrashLog(app: Application): String? =
        app.getSharedPreferences(PREFS_NAME, Application.MODE_PRIVATE)
            .getString(KEY_LAST_CRASH, null)

    fun getPendingCrashLog(context: android.content.Context): String? =
        context.getSharedPreferences(PREFS_NAME, Application.MODE_PRIVATE)
            .getString(KEY_PENDING_CRASH, null)

    fun clearPendingCrashLog(context: android.content.Context) {
        context.getSharedPreferences(PREFS_NAME, Application.MODE_PRIVATE)
            .edit()
            .remove(KEY_PENDING_CRASH)
            .apply()
    }

    private fun buildCrashReport(app: Application, threadName: String, throwable: Throwable): String {
        val sw = StringWriter()
        throwable.printStackTrace(PrintWriter(sw))
        val timestamp = SimpleDateFormat("yyyy-MM-dd HH:mm:ss z", Locale.US).format(Date())
        val versionName = runCatching {
            app.packageManager.getPackageInfo(app.packageName, 0).versionName ?: "unknown"
        }.getOrDefault("unknown")

        return buildString {
            appendLine("=== VESPER MUSIC CRASH LOG ===")
            appendLine("Time: $timestamp")
            appendLine("App Version: $versionName")
            appendLine("Device: ${Build.MANUFACTURER} ${Build.MODEL}")
            appendLine("Android: ${Build.VERSION.RELEASE} (SDK ${Build.VERSION.SDK_INT})")
            appendLine("Thread: $threadName")
            appendLine()
            appendLine("--- STACK TRACE ---")
            append(sw.toString())
        }
    }
}
