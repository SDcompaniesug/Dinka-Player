package com.vesper.audio;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Size;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.ByteArrayOutputStream;

@CapacitorPlugin(
    name = "MediaStore",
    permissions = {
        @Permission(
            strings = { Manifest.permission.READ_MEDIA_AUDIO },
            alias = "audio"
        ),
        @Permission(
            strings = { Manifest.permission.READ_EXTERNAL_STORAGE },
            alias = "storage"
        )
    }
)
public class MediaStorePlugin extends Plugin {

    private String activePermissionAlias() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU ? "audio" : "storage";
    }

    @PluginMethod
    public void checkAudioPermission(PluginCall call) {
        String alias = activePermissionAlias();
        boolean granted = getPermissionState(alias) == PermissionState.GRANTED;
        JSObject result = new JSObject();
        result.put("granted", granted);
        result.put("state", getPermissionState(alias).toString());
        call.resolve(result);
    }

    @PluginMethod
    public void requestAudioPermission(PluginCall call) {
        String alias = activePermissionAlias();
        if (getPermissionState(alias) == PermissionState.GRANTED) {
            JSObject result = new JSObject();
            result.put("granted", true);
            result.put("state", "granted");
            call.resolve(result);
            return;
        }
        requestPermissionForAlias(alias, call, "audioPermissionCallback");
    }

    @PermissionCallback
    private void audioPermissionCallback(PluginCall call) {
        String alias = activePermissionAlias();
        boolean granted = getPermissionState(alias) == PermissionState.GRANTED;
        JSObject result = new JSObject();
        result.put("granted", granted);
        result.put("state", getPermissionState(alias).toString());
        call.resolve(result);
    }

    @PluginMethod
    public void scanDeviceAudio(PluginCall call) {
        String alias = activePermissionAlias();
        if (getPermissionState(alias) != PermissionState.GRANTED) {
            call.reject("Storage permission not granted", "PERMISSION_DENIED");
            return;
        }

        getBridge().execute(() -> {
            JSArray tracks = new JSArray();
            ContentResolver resolver = getContext().getContentResolver();
            Uri collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;

            String[] projection = new String[] {
                MediaStore.Audio.Media._ID,
                MediaStore.Audio.Media.TITLE,
                MediaStore.Audio.Media.ARTIST,
                MediaStore.Audio.Media.ALBUM,
                MediaStore.Audio.Media.DURATION,
                MediaStore.Audio.Media.MIME_TYPE,
                MediaStore.Audio.Media.SIZE,
                MediaStore.Audio.Media.DATA,
                MediaStore.Audio.Media.ALBUM_ID,
                MediaStore.Audio.Media.YEAR
            };

            String selection = MediaStore.Audio.Media.IS_MUSIC + " != 0 OR "
                + MediaStore.Audio.Media.MIME_TYPE + " LIKE 'audio/%'";
            String sortOrder = MediaStore.Audio.Media.TITLE + " ASC";

            try (Cursor cursor = resolver.query(collection, projection, selection, null, sortOrder)) {
                if (cursor != null) {
                    int idCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID);
                    int titleCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE);
                    int artistCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST);
                    int albumCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM);
                    int durationCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION);
                    int mimeCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.MIME_TYPE);
                    int sizeCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.SIZE);
                    int dataCol = cursor.getColumnIndex(MediaStore.Audio.Media.DATA);
                    int albumIdCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM_ID);
                    int yearCol = cursor.getColumnIndex(MediaStore.Audio.Media.YEAR);

                    while (cursor.moveToNext()) {
                        long id = cursor.getLong(idCol);
                        long durationMs = cursor.getLong(durationCol);
                        if (durationMs < 500) continue;

                        String title = cursor.getString(titleCol);
                        String artist = cursor.getString(artistCol);
                        String album = cursor.getString(albumCol);
                        String mime = cursor.getString(mimeCol);
                        long size = cursor.getLong(sizeCol);
                        String filePath = dataCol >= 0 ? cursor.getString(dataCol) : null;
                        long albumId = cursor.getLong(albumIdCol);
                        int year = yearCol >= 0 ? cursor.getInt(yearCol) : 0;

                        Uri contentUri = ContentUris.withAppendedId(collection, id);
                        String artDataUrl = null;
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                            try {
                                Uri albumUri = ContentUris.withAppendedId(
                                    Uri.parse("content://media/external/audio/albumart"),
                                    albumId
                                );
                                Bitmap thumb = resolver.loadThumbnail(albumUri, new Size(320, 320), null);
                                if (thumb != null) {
                                    ByteArrayOutputStream baos = new ByteArrayOutputStream();
                                    thumb.compress(Bitmap.CompressFormat.JPEG, 82, baos);
                                    artDataUrl = "data:image/jpeg;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
                                    thumb.recycle();
                                }
                            } catch (Exception ignored) {
                                // Track has no embedded or MediaStore album art
                            }
                        }

                        JSObject track = new JSObject();
                        track.put("id", "android-" + id);
                        track.put("title", title != null ? title : "Unknown Track");
                        track.put("artist", artist != null && !artist.equals("<unknown>") ? artist : "Unknown Artist");
                        track.put("album", album != null && !album.equals("<unknown>") ? album : "Device Library");
                        track.put("duration", durationMs / 1000.0);
                        track.put("mimeType", mime != null ? mime : "audio/mpeg");
                        track.put("size", size);
                        track.put("filePath", filePath);
                        track.put("contentUri", contentUri.toString());
                        track.put("year", year > 0 ? year : null);
                        if (artDataUrl != null) {
                            track.put("coverArt", artDataUrl);
                        }
                        tracks.put(track);
                    }
                }

                JSObject result = new JSObject();
                result.put("tracks", tracks);
                call.resolve(result);
            } catch (Exception ex) {
                call.reject("Failed to scan device audio: " + ex.getMessage(), ex);
            }
        });
    }
}
