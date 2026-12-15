package com.vesper.music.data

import android.content.Context
import android.net.Uri
import com.google.firebase.FirebaseApp
import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.ValueEventListener
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

object BackendUrlResolver {

    fun isValidHttpsUrl(raw: String?): Boolean {
        val trimmed = raw?.trim()?.trimEnd('/') ?: return false
        if (trimmed.isEmpty()) return false
        val uri = runCatching { Uri.parse(trimmed) }.getOrNull() ?: return false
        return uri.scheme.equals("https", ignoreCase = true) && !uri.host.isNullOrBlank()
    }

    suspend fun resolveBackendUrl(context: Context): String? = withContext(Dispatchers.IO) {
        val repo = PreferencesRepository(context)
        val cached = repo.loadCachedBackendUrl()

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
            repo.saveResolvedBackendUrl(valid)
            return@withContext valid
        }

        if (isValidHttpsUrl(cached)) cached else null
    }

    fun observeBackendUrlChanges(
        context: Context,
        onUrlUpdated: (String) -> Unit
    ): () -> Unit {
        val repo = PreferencesRepository(context)
        runCatching { FirebaseApp.initializeApp(context) }
        val ref = runCatching {
            FirebaseDatabase.getInstance().getReference("app_config/backend_base_url")
        }.getOrNull() ?: return {}

        val listener = object : ValueEventListener {
            override fun onDataChange(snapshot: DataSnapshot) {
                val raw = snapshot.getValue(String::class.java)?.trim()?.trimEnd('/')
                if (isValidHttpsUrl(raw)) {
                    val valid = raw!!
                    repo.saveResolvedBackendUrl(valid)
                    onUrlUpdated(valid)
                }
            }

            override fun onCancelled(error: DatabaseError) = Unit
        }

        ref.addValueEventListener(listener)
        return { runCatching { ref.removeEventListener(listener) } }
    }
}
