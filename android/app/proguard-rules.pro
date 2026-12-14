-optimizationpasses 5
-allowaccessmodification
-repackageclasses 'v'
-dontwarn com.google.errorprone.annotations.**
-dontwarn javax.annotation.**
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

-keep class com.vesper.music.VesperApplication { *; }
-keep class com.vesper.music.BuildConfig { *; }
-keep class com.vesper.music.CrashHandler { *; }
-keep class com.vesper.music.CrashActivity { *; }
-keep class com.vesper.music.model.** { *; }
-keep class androidx.media3.** { *; }
-keep class androidx.core.splashscreen.** { *; }
-keep class androidx.core.content.FileProvider { *; }

