package com.admin.vesper.data

import android.content.Context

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

    fun loadAdminEmail(): String =
        prefs.getString("admin_email", "shakda256@gmail.com")?.trim().orEmpty().ifBlank { "shakda256@gmail.com" }

    fun saveAdminEmail(email: String) {
        val clean = email.trim().lowercase()
        if (clean.isNotBlank()) {
            prefs.edit().putString("admin_email", clean).apply()
        }
    }

    fun loadServerUrl(): String =
        prefs.getString("admin_server_url", "")?.trim()?.trimEnd('/').orEmpty()

    fun saveServerUrl(url: String) {
        val clean = url.trim().trimEnd('/')
        prefs.edit().putString("admin_server_url", clean).apply()
    }

    fun loadRtdbUrl(): String =
        prefs.getString("admin_rtdb_url", "")?.trim()?.trimEnd('/').orEmpty()

    fun saveRtdbUrl(url: String) {
        val clean = url.trim().trimEnd('/')
        prefs.edit().putString("admin_rtdb_url", clean).apply()
    }
}
