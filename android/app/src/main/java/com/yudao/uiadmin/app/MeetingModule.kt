/**
 * 会议原生模块 — 前台服务、系统 PiP
 */
package com.yudao.uiadmin.app

import android.app.PictureInPictureParams
import android.content.pm.PackageManager
import android.os.Build
import android.util.Rational
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.Promise

class MeetingModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "MeetingModule"

    @ReactMethod
    fun requestNotificationPermission(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
                promise.resolve(true)
                return
            }
            val perm = android.Manifest.permission.POST_NOTIFICATIONS
            if (ContextCompat.checkSelfPermission(reactApplicationContext, perm) == PackageManager.PERMISSION_GRANTED) {
                promise.resolve(true)
                return
            }
            val activity = reactApplicationContext.currentActivity ?: run {
                promise.resolve(false)
                return
            }
            ActivityCompat.requestPermissions(activity, arrayOf(perm), 9002)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("PERMISSION_FAILED", e.message)
        }
    }

    @ReactMethod
    fun startForegroundService(title: String, meetingId: Double, promise: Promise) {
        try {
            val intent = android.content.Intent(reactApplicationContext, MeetingForegroundService::class.java).apply {
                putExtra(MeetingForegroundService.EXTRA_TITLE, title)
                putExtra(MeetingForegroundService.EXTRA_MEETING_ID, meetingId.toLong())
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                reactApplicationContext.startForegroundService(intent)
            } else {
                reactApplicationContext.startService(intent)
            }
            promise.resolve(null)
        } catch (e: Exception) {
            promise.reject("START_SERVICE_FAILED", e.message)
        }
    }

    @ReactMethod
    fun stopForegroundService(promise: Promise) {
        try {
            val intent = android.content.Intent(reactApplicationContext, MeetingForegroundService::class.java)
            reactApplicationContext.stopService(intent)
            promise.resolve(null)
        } catch (e: Exception) {
            promise.reject("STOP_SERVICE_FAILED", e.message)
        }
    }

    @ReactMethod
    fun enterPiPMode(promise: Promise) {
        try {
            val activity = reactApplicationContext.currentActivity ?: run {
                promise.reject("NO_ACTIVITY", "No activity")
                return
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (activity.isInPictureInPictureMode) {
                    promise.resolve(true)
                    return
                }
                val params = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    PictureInPictureParams.Builder()
                        .setAspectRatio(Rational(16, 9))
                        .build()
                } else {
                    @Suppress("DEPRECATION")
                    PictureInPictureParams.Builder()
                        .setAspectRatio(Rational(16, 9))
                        .build()
                }
                val entered = activity.enterPictureInPictureMode(params)
                promise.resolve(entered)
            } else {
                promise.reject("UNSUPPORTED", "PiP requires Android 8.0+")
            }
        } catch (e: Exception) {
            promise.reject("PIP_FAILED", e.message)
        }
    }

    @ReactMethod
    fun isPiPSupported(promise: Promise) {
        promise.resolve(Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
    }

    /** 会议结束时将 Activity 带到前台，退出系统 PiP 窗口 */
    @ReactMethod
    fun moveTaskToFront(promise: Promise) {
        try {
            val activity = reactApplicationContext.currentActivity ?: run {
                promise.resolve(false)
                return
            }
            val rawIntent = activity.intent?.clone() as? android.content.Intent ?: run {
                promise.resolve(false)
                return
            }
            rawIntent.addFlags(android.content.Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or android.content.Intent.FLAG_ACTIVITY_SINGLE_TOP)
            activity.startActivity(rawIntent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("MOVE_TASK_FAILED", e.message)
        }
    }
}
