package com.vesper.music.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.util.Size
import androidx.palette.graphics.Palette
import com.vesper.music.model.DynamicColors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

object PaletteExtractor {
    private val defaultColors = DynamicColors(
        primaryHex = 0xFFE5A478.toInt(),
        secondaryHex = 0xFF9C7BEA.toInt(),
        surfaceTintHex = 0xFF1A1E2B.toInt()
    )

    suspend fun loadAlbumArtBitmap(context: Context, albumArtUri: Uri, maxSize: Int = 360): Bitmap? =
        withContext(Dispatchers.IO) {
            runCatching {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    context.contentResolver.loadThumbnail(albumArtUri, Size(maxSize, maxSize), null)
                } else {
                    context.contentResolver.openInputStream(albumArtUri)?.use { stream ->
                        BitmapFactory.decodeStream(stream)
                    }
                }
            }.getOrNull()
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
