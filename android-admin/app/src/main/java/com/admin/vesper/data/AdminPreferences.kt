package com.admin.vesper.data

import android.content.Context
import com.admin.vesper.BuildConfig

class AdminPreferences(context: Context) {
    private val prefs = context.getSharedPreferences("vesper_admin_prefs", Context.MODE_PRIVATE)

    fun loadToken(): String? = prefs.getString("admin_session_token", null)?.takeIf { it.isNotBlank() }

    fun saveToken(token: String?) {
        if (token.isNullOrBlank()) {
            prefs.edit().remove("admin_session_token").apply()
        } else {
            prefs.edit().putString("admin_session_token", token).apply()
        }
    }

    fun loadServerUrl(): String {
        val saved = prefs.getString("admin_server_url", null)?.trim()
        return if (!saved.isNullOrBlank()) saved else BuildConfig.BACKEND_BASE_URL
    }

    fun saveServerUrl(url: String) {
        val clean = url.trim().trimEnd('/')
        prefs.edit().putString("admin_server_url", clean).apply()
    }

    fun loadRtdbUrl(): String {
        val saved = prefs.getString("admin_rtdb_url", null)?.trim()
        return if (!saved.isNullOrBlank()) saved else BuildConfig.FIREBASE_RTDB_URL
    }

    fun saveRtdbUrl(url: String) {
        val clean = url.trim().trimEnd('/')
        prefs.edit().putString("admin_rtdb_url", clean).apply()
    }
}
