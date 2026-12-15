package com.admin.vesper.data

import android.content.Context
import android.net.Uri
import com.google.firebase.FirebaseApp
import com.google.firebase.database.FirebaseDatabase
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

object AdminBackendResolver {

    fun isValidHttpsUrl(raw: String?): Boolean {
        val trimmed = raw?.trim()?.trimEnd('/') ?: return false
        if (trimmed.isEmpty()) return false
        val uri = runCatching { Uri.parse(trimmed) }.getOrNull() ?: return false
        return uri.scheme.equals("https", ignoreCase = true) && !uri.host.isNullOrBlank()
    }

    suspend fun resolveBackendUrl(context: Context): String? = withContext(Dispatchers.IO) {
        val prefs = AdminPreferences(context)
        val cached = prefs.loadServerUrl()

        val live = withTimeoutOrNull(6_000L) {
            runCatching {
                FirebaseApp.initializeApp(context)
                val ref = FirebaseDatabase.getInstance().getReference("app_config/backend_base_url")
                val snap = ref.get().await()
                snap.getValue(String::class.java)?.trim()?.trimEnd('/')
            }.getOrNull()
        }

        if (isValidHttpsUrl(live)) {
            val valid = live!!
            prefs.saveServerUrl(valid)
            return@withContext valid
        }

        if (isValidHttpsUrl(cached)) cached else null
    }
}
