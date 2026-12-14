package com.aireaderrn.tts

import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.Locale
import java.util.UUID

/**
 * 系统 TTS 最小实现（Android 单端，普通原生模块）
 *
 * 只负责「把一句文本读出来」，读第几句、下一句、高亮都由 JS 层负责。
 * 调用约定：
 * 1. 所有引擎操作与状态读写都切主线程，避免 binder 回调与 JS 线程并发改状态；
 * 2. 一次只允许一个未完成的 speak，新请求以 cancelled 拒绝旧请求；
 * 3. 只认当前 utteranceId 的回调，未知 id 一律丢弃。
 *
 * 为什么不是 TurboModule：app 自带的 TurboModule 规格在本机 RN 0.87 bridgeless 下
 * JS 侧始终取不到句柄（原生已创建成功），详见 plans/04-离线TTS基础朗读方案.md。
 */
class TtsModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  /** 统一的主线程 Handler：引擎回调来自 binder 线程，必须转主线程后再改状态 */
  private val mainHandler = Handler(Looper.getMainLooper())

  /** 系统 TTS 引擎实例；null 表示尚未创建或已释放 */
  private var engine: TextToSpeech? = null

  /** 引擎是否已完成初始化且中文可用 */
  private var ready = false

  /** 当前未完成的 speak 请求对应的 Promise 与 utteranceId */
  private var pendingPromise: Promise? = null
  private var pendingId: String? = null

  /** JS 侧通过 NativeModules.Tts 引用本模块 */
  override fun getName(): String = NAME

  @ReactMethod
  fun init(promise: Promise) {
    mainHandler.post {
      val current = engine
      if (ready && current != null) {
        promise.resolve(null)
        return@post
      }
      // 引擎已创建但还没回调 = 正在初始化：并发 init 由 JS 侧幂等挡住，这里只兜底
      if (current != null) {
        promise.reject(CODE_INIT, "TTS 正在初始化，请稍后再试")
        return@post
      }
      // TextToSpeech 构造是异步的，结果在回调里
      engine = TextToSpeech(reactApplicationContext) { status ->
        mainHandler.post { handleInitResult(status, promise) }
      }
    }
  }

  /** 处理引擎初始化结果：检查中文可用性并挂上逐句完成回调 */
  private fun handleInitResult(status: Int, promise: Promise) {
    val tts = engine
    if (status != TextToSpeech.SUCCESS || tts == null) {
      // 释放掉半成品引擎，让下次 init 能重新创建
      releaseEngine()
      promise.reject(CODE_INIT, "系统 TTS 引擎初始化失败，请检查系统语音设置")
      return
    }

    // 检查中文是否可用：缺少语音数据或引擎不支持都视为不可用
    val langResult = tts.setLanguage(Locale.SIMPLIFIED_CHINESE)
    if (langResult == TextToSpeech.LANG_MISSING_DATA ||
        langResult == TextToSpeech.LANG_NOT_SUPPORTED) {
      releaseEngine()
      promise.reject(CODE_INIT, "系统缺少中文语音数据，请在系统设置中安装后再试")
      return
    }

    tts.setOnUtteranceProgressListener(
        object : UtteranceProgressListener() {
          override fun onStart(utteranceId: String?) {
            // 最小版不需要「发声开始」时刻，刻意留空
          }

          override fun onDone(utteranceId: String?) {
            settle(utteranceId, null)
          }

          @Deprecated("Deprecated in Java")
          override fun onError(utteranceId: String?) {
            settle(utteranceId, CODE_ENGINE)
          }

          override fun onError(utteranceId: String?, errorCode: Int) {
            settle(utteranceId, CODE_ENGINE)
          }
        }
    )

    ready = true
    promise.resolve(null)
  }

  /** 结算一次朗读：只有 id 与当前请求一致时才 resolve/reject，其余回调丢弃 */
  private fun settle(utteranceId: String?, errorCode: String?) {
    mainHandler.post {
      if (utteranceId == null || utteranceId != pendingId) {
        return@post
      }
      val promise = pendingPromise ?: return@post
      pendingPromise = null
      pendingId = null
      if (errorCode == null) {
        promise.resolve(null)
      } else {
        promise.reject(errorCode, "朗读失败")
      }
    }
  }

  @ReactMethod
  fun speak(text: String, promise: Promise) {
    mainHandler.post {
      val tts = engine
      if (!ready || tts == null) {
        promise.reject(CODE_INIT, "TTS 尚未初始化")
        return@post
      }
      // 顶替上一次未完成的请求，保证「一次只有一句在发声」
      pendingPromise?.reject(CODE_CANCELLED, "已被新的朗读请求顶替")
      pendingPromise = null
      pendingId = null

      val utteranceId = UUID.randomUUID().toString()
      pendingPromise = promise
      pendingId = utteranceId

      val result = tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, utteranceId)
      if (result != TextToSpeech.SUCCESS) {
        // 引擎直接拒绝时立即清理待决状态，避免 Promise 悬挂
        pendingPromise = null
        pendingId = null
        promise.reject(CODE_ENGINE, "引擎拒绝了本次朗读请求")
      }
    }
  }

  @ReactMethod
  fun stop(promise: Promise) {
    mainHandler.post {
      engine?.stop()
      pendingPromise?.reject(CODE_CANCELLED, "朗读已停止")
      pendingPromise = null
      pendingId = null
      promise.resolve(null)
    }
  }

  /** 停止发声并释放引擎；未完成的请求一律按取消结算 */
  private fun releaseEngine() {
    pendingPromise?.reject(CODE_CANCELLED, "TTS 引擎已释放")
    pendingPromise = null
    pendingId = null
    engine?.stop()
    engine?.shutdown()
    engine = null
    ready = false
  }

  /** RN 销毁模块时兜底释放，避免残留发声 */
  override fun invalidate() {
    releaseEngine()
    super.invalidate()
  }

  private companion object {
    /** 模块名：JS 侧对应 NativeModules.Tts */
    const val NAME = "Tts"

    /** 错误码：与 JS 侧 systemTts.ts 的 code 判断保持一致 */
    const val CODE_INIT = "init"
    const val CODE_ENGINE = "engine"
    const val CODE_CANCELLED = "cancelled"
  }
}
