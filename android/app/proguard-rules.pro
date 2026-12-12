-optimizationpasses 5
-allowaccessmodification
-repackageclasses 'v'
-dontwarn com.google.errorprone.annotations.**
-dontwarn javax.annotation.**
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

-keep class com.vesper.music.model.** { *; }
-keep class androidx.media3.** { *; }
