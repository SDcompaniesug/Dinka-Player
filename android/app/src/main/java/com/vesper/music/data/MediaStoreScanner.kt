package com.vesper.music.data

import android.content.ContentUris
import android.content.Context
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.MediaStore
import com.vesper.music.model.AudioTrack
import com.vesper.music.model.LyricLine
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

object MediaStoreScanner {

    private val losslessExtensions = setOf("flac", "alac", "wav", "aiff", "aif")

    suspend fun scanDeviceAudio(context: Context, minDurationSeconds: Int): List<AudioTrack> =
        withContext(Dispatchers.IO) {
            val result = mutableListOf<AudioTrack>()
            val resolver = context.contentResolver
            val collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
            val minDurationMs = minDurationSeconds * 1000L

            val projection = arrayOf(
                MediaStore.Audio.Media._ID,
                MediaStore.Audio.Media.TITLE,
                MediaStore.Audio.Media.ARTIST,
                MediaStore.Audio.Media.ALBUM,
                MediaStore.Audio.Media.ALBUM_ID,
                MediaStore.Audio.Media.DURATION,
                MediaStore.Audio.Media.MIME_TYPE,
                MediaStore.Audio.Media.SIZE,
                MediaStore.Audio.Media.DATA,
                MediaStore.Audio.Media.YEAR
            )

            val selection = "${MediaStore.Audio.Media.IS_MUSIC} != 0 OR ${MediaStore.Audio.Media.MIME_TYPE} LIKE 'audio/%'"
            val sortOrder = "${MediaStore.Audio.Media.TITLE} ASC"

            runCatching {
                resolver.query(collection, projection, selection, null, sortOrder)?.use { cursor ->
                    val idCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID)
                    val titleCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE)
                    val artistCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST)
                    val albumCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM)
                    val albumIdCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM_ID)
                    val durCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION)
                    val mimeCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.MIME_TYPE)
                    val sizeCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.SIZE)
                    val dataCol = cursor.getColumnIndex(MediaStore.Audio.Media.DATA)
                    val yearCol = cursor.getColumnIndex(MediaStore.Audio.Media.YEAR)

                    while (cursor.moveToNext()) {
                        val id = cursor.getLong(idCol)
                        val durationMs = cursor.getLong(durCol)
                        if (durationMs < minDurationMs) continue

                        val rawTitle = cursor.getString(titleCol)?.trim().orEmpty()
                        val rawArtist = cursor.getString(artistCol)?.trim().orEmpty()
                        val rawAlbum = cursor.getString(albumCol)?.trim().orEmpty()
                        val albumId = cursor.getLong(albumIdCol)
                        val mime = cursor.getString(mimeCol)?.lowercase().orEmpty()
                        val size = cursor.getLong(sizeCol)
                        val filePath = if (dataCol >= 0) cursor.getString(dataCol) else null
                        val year = if (yearCol >= 0) cursor.getInt(yearCol) else 0

                        val ext = filePath?.substringAfterLast('.', "")?.lowercase().orEmpty()
                        val formatLabel = resolveFormat(ext, mime)
                        val isLossless = ext in losslessExtensions ||
                            mime.contains("flac") ||
                            mime.contains("alac") ||
                            mime.contains("wav")

                        val folderName = filePath
                            ?.let { File(it).parentFile?.name }
                            ?.takeIf { it.isNotBlank() }
                            ?: "Device Audio"

                        val contentUri = ContentUris.withAppendedId(collection, id)
                        val albumArtUri = ContentUris.withAppendedId(
                            Uri.parse("content://media/external/audio/albumart"),
                            albumId
                        )

                        result.add(
                            AudioTrack(
                                id = id,
                                title = rawTitle.ifBlank { filePath?.substringAfterLast('/')?.substringBeforeLast('.') ?: "Unknown Track" },
                                artist = if (rawArtist.isBlank() || rawArtist == "<unknown>") "Unknown Artist" else rawArtist,
                                album = if (rawAlbum.isBlank() || rawAlbum == "<unknown>") "Device Library" else rawAlbum,
                                albumId = albumId,
                                folder = folderName,
                                filePath = filePath,
                                durationMs = durationMs,
                                mimeType = mime.ifBlank { "audio/mpeg" },
                                formatLabel = formatLabel,
                                isLossless = isLossless,
                                sizeBytes = size,
                                contentUri = contentUri,
                                albumArtUri = albumArtUri,
                                year = year
                            )
                        )
                    }
                }
            }
            result
        }

    suspend fun loadLyricsForTrack(context: Context, track: AudioTrack): List<LyricLine> =
        withContext(Dispatchers.IO) {
            val filePath = track.filePath
            if (!filePath.isNullOrBlank()) {
                val basePath = filePath.substringBeforeLast('.')
                val lrcFile = File("$basePath.lrc")
                if (lrcFile.exists() && lrcFile.canRead()) {
                    val parsed = parseLrc(lrcFile.readText())
                    if (parsed.isNotEmpty()) return@withContext parsed
                }
            }

            // Try MediaMetadataRetriever embedded lyrics
            val retriever = MediaMetadataRetriever()
            try {
                retriever.setDataSource(context, track.contentUri)
                // Key 1000 is not standard public constant; check common file sidecar only if unavailable
            } catch (_: Exception) {
            } finally {
                runCatching { retriever.release() }
            }
            emptyList()
        }

    fun parseLrc(raw: String): List<LyricLine> {
        val regex = Regex("""\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?]""")
        val lines = mutableListOf<LyricLine>()
        raw.lines().forEach { line ->
            val trimmed = line.trim()
            if (trimmed.isEmpty()) return@forEach
            val matches = regex.findAll(trimmed).toList()
            if (matches.isNotEmpty()) {
                val text = trimmed.replace(regex, "").trim()
                if (text.isNotEmpty()) {
                    matches.forEach { m ->
                        val min = m.groupValues[1].toLongOrNull() ?: 0L
                        val sec = m.groupValues[2].toLongOrNull() ?: 0L
                        val fracStr = m.groupValues[3]
                        val msFrac = when (fracStr.length) {
                            3 -> fracStr.toLongOrNull() ?: 0L
                            2 -> (fracStr.toLongOrNull() ?: 0L) * 10L
                            else -> 0L
                        }
                        lines.add(LyricLine(timeMs = (min * 60 + sec) * 1000L + msFrac, text = text))
                    }
                }
            } else if (!trimmed.startsWith("[")) {
                lines.add(LyricLine(timeMs = -1L, text = trimmed))
            }
        }
        return lines.sortedBy { if (it.timeMs < 0) Long.MAX_VALUE else it.timeMs }
    }

    private fun resolveFormat(ext: String, mime: String): String = when {
        ext == "flac" || mime.contains("flac") -> "FLAC"
        ext == "alac" || mime.contains("alac") -> "ALAC"
        ext == "wav" || mime.contains("wav") -> "WAV"
        ext == "aiff" || ext == "aif" -> "AIFF"
        ext == "m4a" || mime.contains("mp4") -> "M4A"
        ext == "opus" || mime.contains("opus") -> "OPUS"
        ext == "ogg" || mime.contains("ogg") -> "OGG"
        ext == "aac" || mime.contains("aac") -> "AAC"
        ext == "mp3" || mime.contains("mpeg") -> "MP3"
        else -> ext.uppercase().ifBlank { "AUDIO" }
    }
}
