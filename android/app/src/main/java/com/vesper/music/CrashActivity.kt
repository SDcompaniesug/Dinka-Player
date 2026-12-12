package com.vesper.music

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

class CrashActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val crashLog = intent.getStringExtra(CrashHandler.EXTRA_CRASH_LOG)
            ?: CrashHandler.getLastCrashLog(application)
            ?: "No crash details recorded."

        val dp = { v: Int ->
            TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                v.toFloat(),
                resources.displayMetrics
            ).toInt()
        }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#0B0D14"))
            setPadding(dp(20), dp(44), dp(20), dp(24))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        val titleView = TextView(this).apply {
            text = "Vesper Music Crash Logs"
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 21f)
            setTypeface(null, Typeface.BOLD)
        }
        root.addView(titleView)

        val subtitleView = TextView(this).apply {
            text = "An unexpected error stopped the app. Copy these logs and share them to fix the issue."
            setTextColor(Color.parseColor("#A1A1AA"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setPadding(0, dp(6), 0, dp(16))
        }
        root.addView(subtitleView)

        val buttonRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(14))
        }

        val copyBtnBg = GradientDrawable().apply {
            setColor(Color.parseColor("#E5A478"))
            cornerRadius = dp(12).toFloat()
        }
        val copyBtn = Button(this).apply {
            text = "Copy Logs"
            isAllCaps = false
            setTextColor(Color.parseColor("#0B0D14"))
            setTypeface(null, Typeface.BOLD)
            background = copyBtnBg
            setPadding(dp(18), dp(10), dp(18), dp(10))
            setOnClickListener {
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("Vesper Crash Log", crashLog))
                text = "Copied!"
            }
        }
        val copyParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
            marginEnd = dp(10)
        }
        buttonRow.addView(copyBtn, copyParams)

        val restartBtnBg = GradientDrawable().apply {
            setColor(Color.parseColor("#1A1E2B"))
            setStroke(dp(1), Color.parseColor("#33FFFFFF"))
            cornerRadius = dp(12).toFloat()
        }
        val restartBtn = Button(this).apply {
            text = "Restart App"
            isAllCaps = false
            setTextColor(Color.WHITE)
            background = restartBtnBg
            setPadding(dp(18), dp(10), dp(18), dp(10))
            setOnClickListener {
                val launch = Intent(this@CrashActivity, MainActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
                }
                startActivity(launch)
                finish()
            }
        }
        val restartParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        buttonRow.addView(restartBtn, restartParams)
        root.addView(buttonRow)

        val logContainerBg = GradientDrawable().apply {
            setColor(Color.parseColor("#141722"))
            setStroke(dp(1), Color.parseColor("#22FFFFFF"))
            cornerRadius = dp(14).toFloat()
        }
        val scrollView = ScrollView(this).apply {
            background = logContainerBg
            setPadding(dp(14), dp(14), dp(14), dp(14))
            isVerticalScrollBarEnabled = false
        }
        val logTextView = TextView(this).apply {
            text = crashLog
            setTextColor(Color.parseColor("#F4F4F5"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = Typeface.MONOSPACE
            setTextIsSelectable(true)
        }
        scrollView.addView(logTextView)

        val scrollParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            0,
            1f
        )
        root.addView(scrollView, scrollParams)

        setContentView(root)
    }
}
