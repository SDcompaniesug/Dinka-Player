package com.vesper.music.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaMetadataRetriever
import android.os.Build
import android.util.LruCache
import android.util.Size
import androidx.palette.graphics.Palette
import com.vesper.music.model.AudioTrack
import com.vesper.music.model.DynamicColors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream

object PaletteExtractor {
    private val defaultColors = DynamicColors(
        primaryHex = 0xFFE5A478.toInt(),
        secondaryHex = 0xFF9C7BEA.toInt(),
        surfaceTintHex = 0xFF1A1E2B.toInt()
    )

    private val thumbCache = LruCache<Long, Bitmap>(64)

    suspend fun loadAlbumArtBitmap(context: Context, track: AudioTrack, maxSize: Int = 420): Bitmap? =
        withContext(Dispatchers.IO) {
            if (maxSize <= 480) {
                thumbCache.get(track.id)?.let { cached ->
                    if (!cached.isRecycled) return@withContext cached
                }
            }

            // 1. Direct MediaStore file thumbnail (Android 10+ scoped storage standard)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val direct = runCatching {
                    context.contentResolver.loadThumbnail(track.contentUri, Size(maxSize, maxSize), null)
                }.getOrNull()
                if (direct != null) {
                    if (maxSize <= 480) thumbCache.put(track.id, direct)
                    return@withContext direct
                }
            }

            // 2. Embedded artwork bytes via MediaMetadataRetriever
            val embedded = extractEmbeddedBitmap(context, track, maxSize)
            if (embedded != null) {
                if (maxSize <= 480) thumbCache.put(track.id, embedded)
                return@withContext embedded
            }

            // 3. AlbumArt Uri fallback
            val albumBmp = runCatching {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    context.contentResolver.loadThumbnail(track.albumArtUri, Size(maxSize, maxSize), null)
                } else {
                    context.contentResolver.openInputStream(track.albumArtUri)?.use { stream ->
                        decodeSampledBytes(stream.readBytes(), maxSize)
                    }
                }
            }.getOrNull()

            if (albumBmp != null && maxSize <= 480) {
                thumbCache.put(track.id, albumBmp)
            }
            albumBmp
        }

    suspend fun loadAlbumArtBytes(context: Context, track: AudioTrack, maxSize: Int = 512): ByteArray? =
        withContext(Dispatchers.IO) {
            val bmp = loadAlbumArtBitmap(context, track, maxSize) ?: return@withContext null
            runCatching {
                ByteArrayOutputStream().use { out ->
                    bmp.compress(Bitmap.CompressFormat.JPEG, 88, out)
                    out.toByteArray()
                }
            }.getOrNull()
        }

    private fun extractEmbeddedBitmap(context: Context, track: AudioTrack, maxSize: Int): Bitmap? {
        val retriever = MediaMetadataRetriever()
        return try {
            retriever.setDataSource(context, track.contentUri)
            val bytes = retriever.embeddedPicture ?: return null
            decodeSampledBytes(bytes, maxSize)
        } catch (_: Exception) {
            null
        } finally {
            runCatching { retriever.release() }
        }
    }

    private fun decodeSampledBytes(bytes: ByteArray, reqSize: Int): Bitmap? {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
        var inSampleSize = 1
        while (bounds.outWidth / inSampleSize > reqSize * 2 || bounds.outHeight / inSampleSize > reqSize * 2) {
            inSampleSize *= 2
        }
        val opts = BitmapFactory.Options().apply { this.inSampleSize = inSampleSize }
        return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
    }

    suspend fun loadWallpaperBitmap(context: Context, path: String?): Bitmap? =
        withContext(Dispatchers.IO) {
            if (path.isNullOrBlank()) return@withContext null
            runCatching {
                val opts = BitmapFactory.Options().apply {
                    inSampleSize = 2
                }
                BitmapFactory.decodeFile(path, opts)
            }.getOrNull()
        }

    suspend fun extractColors(bitmap: Bitmap?): DynamicColors =
        withContext(Dispatchers.Default) {
            if (bitmap == null) return@withContext defaultColors
            val palette = Palette.from(bitmap).generate()
            val primary = palette.getLightVibrantColor(
                palette.getVibrantColor(
                    palette.getDominantColor(defaultColors.primaryHex)
                )
            )
            val secondary = palette.getLightMutedColor(
                palette.getMutedColor(defaultColors.secondaryHex)
            )
            val tint = palette.getDarkMutedColor(
                palette.getDarkVibrantColor(defaultColors.surfaceTintHex)
            )
            DynamicColors(
                primaryHex = primary,
                secondaryHex = secondary,
                surfaceTintHex = tint
            )
        }
}
