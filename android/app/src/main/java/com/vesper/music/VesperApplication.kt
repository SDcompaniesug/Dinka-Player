package com.vesper.music

import android.app.Application

class VesperApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        CrashHandler.install(this)
    }
}
