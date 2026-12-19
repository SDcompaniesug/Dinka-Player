package com.vesper.music

import android.app.Application
import com.vesper.music.data.VesperNotificationHelper

class VesperApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        CrashHandler.install(this)
        VesperNotificationHelper.ensureChannel(this)
    }
}
