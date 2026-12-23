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
 * 只负责「把句子读出来」，读第几句、下一句、高亮都由 JS 层负责。
 * 调用约定：
 * 1. 所有引擎操作与状态读写都切主线程，避免 binder 回调与 JS 线程并发改状态；
 * 2. 一次只允许一个未完成的 speak，新请求以 cancelled 拒绝旧请求；
 * 3. 只认当前 / 预排队 utteranceId 的回调，未知 id 一律丢弃；
 * 4. speak 可携带同章下一句文本，用 QUEUE_ADD 预排；JS 下一轮 speak 命中已排队句时
 *    直接绑定 Promise 并继续预排，避免每句 FLUSH 重建造成句间间隔。
 *
 * 为什么不是 TurboModule：app 自带的 TurboModule 规格在本机 RN 0.87 bridgeless 下
 * JS 侧始终取不到句柄（原生已创建成功），因此改用普通 ReactPackage + ReactContextBaseJavaModule。
 */
class TtsModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  /** 统一的主线程 Handler：引擎回调来自 binder 线程，必须转主线程后再改状态 */
  private val mainHandler = Handler(Looper.getMainLooper())

  /** 系统 TTS 引擎实例；null 表示尚未创建或已释放 */
  private var engine: TextToSpeech? = null

  /** 引擎是否已完成初始化且中文可用 */
  private var ready = false

  /** 当前语句：正在播放，或已播完但 JS 还没认领的预排句 */
  private var current: Utterance? = null

  /** 已用 QUEUE_ADD 预排的下一句：等待 JS 下一轮 speak 认领 */
  private var queued: Utterance? = null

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
            finishUtterance(utteranceId, null)
          }

          @Deprecated("Deprecated in Java")
          override fun onError(utteranceId: String?) {
            finishUtterance(utteranceId, CODE_ENGINE)
          }

          override fun onError(utteranceId: String?, errorCode: Int) {
            finishUtterance(utteranceId, CODE_ENGINE)
          }
        }
    )

    ready = true
    promise.resolve(null)
  }

  /** 结算一条语句：只有 id 与当前 / 排队项一致时才处理，并推进队列 */
  private fun finishUtterance(utteranceId: String?, errorCode: String?) {
    mainHandler.post {
      if (utteranceId == null) {
        return@post
      }
      val entry = when (utteranceId) {
        current?.id -> current
        queued?.id -> queued
        else -> null
      } ?: return@post

      entry.finished = true
      entry.errorCode = errorCode
      val promise = entry.promise
      entry.promise = null
      if (promise != null) {
        if (errorCode == null) {
          promise.resolve(null)
        } else {
          promise.reject(errorCode, "朗读失败")
        }
      }

      if (current === entry) {
        if (promise != null) {
          // 已结算的当前句结束：已预排的下一句会被引擎紧接着播放，提升为当前句
          val next = queued
          queued = null
          current = next
        }
        // 没有 Promise 说明是 JS 尚未认领的预排句：保留已结束条目，下一轮 speak 命中后立即结算
      } else if (queued === entry) {
        // 排队句在认领前结束或出错：清掉排队，后续 speak 会按新句重新起播
        queued = null
      }
    }
  }

  @ReactMethod
  fun speak(text: String, rate: Double, nextText: String?, promise: Promise) {
    mainHandler.post {
      val tts = engine
      if (!ready || tts == null) {
        promise.reject(CODE_INIT, "TTS 尚未初始化")
        return@post
      }

      val active = current
      // 命中上一轮预排的当前句：不再 FLUSH，绑定 Promise 并继续排新的下一句
      if (
          active != null &&
          active.promise == null &&
          active.text == text &&
          active.rate == rate
      ) {
        if (active.finished) {
          // 极短句在 JS 认领前已播完：直接结算本次请求，并把新的下一句排上
          current = null
          val error = active.errorCode
          if (error == null) {
            promise.resolve(null)
          } else {
            promise.reject(error, "朗读失败")
          }
          enqueueNew(tts, nextText, rate, TextToSpeech.QUEUE_ADD)
          return@post
        }
        active.promise = promise
        queueNext(tts, nextText, rate)
        return@post
      }

      // 不匹配（点句 / 改语速 / 上一句出错）：作废旧请求与队列，重新 FLUSH 起播
      val staleCurrent = current
      val staleQueued = queued
      current = null
      queued = null
      if (staleCurrent != null && !staleCurrent.finished) {
        staleCurrent.promise?.reject(CODE_CANCELLED, "已被新的朗读请求顶替")
      }
      if (staleQueued != null && !staleQueued.finished) {
        staleQueued.promise?.reject(CODE_CANCELLED, "已被新的朗读请求顶替")
      }

      // 语速由 JS 按档位换算传入（10 = 1.0x）
      tts.setSpeechRate(rate.toFloat())

      val entry = Utterance(UUID.randomUUID().toString(), text, rate)
      entry.promise = promise
      current = entry
      val result = tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, entry.id)
      if (result != TextToSpeech.SUCCESS) {
        // 引擎直接拒绝时立即清理待决状态，避免 Promise 悬挂
        current = null
        promise.reject(CODE_ENGINE, "引擎拒绝了本次朗读请求")
        return@post
      }
      queueNext(tts, nextText, rate)
    }
  }

  /** 用 QUEUE_ADD 预排下一句；失败静默，下一轮 speak 会按正常流程重新起播 */
  private fun queueNext(tts: TextToSpeech, nextText: String?, rate: Double) {
    if (nextText.isNullOrEmpty() || queued != null) {
      return
    }
    val entry = Utterance(UUID.randomUUID().toString(), nextText, rate)
    val result = tts.speak(nextText, TextToSpeech.QUEUE_ADD, null, entry.id)
    if (result == TextToSpeech.SUCCESS) {
      queued = entry
    }
  }

  /** 当前无播放时直接排入新句（异常兜底）：状态与普通预排句一致，等待 JS 认领 */
  private fun enqueueNew(
      tts: TextToSpeech,
      text: String?,
      rate: Double,
      queueMode: Int,
  ) {
    if (text.isNullOrEmpty()) {
      return
    }
    val entry = Utterance(UUID.randomUUID().toString(), text, rate)
    val result = tts.speak(text, queueMode, null, entry.id)
    if (result == TextToSpeech.SUCCESS) {
      current = entry
    }
  }

  @ReactMethod
  fun stop(promise: Promise) {
    mainHandler.post {
      engine?.stop()
      val oldCurrent = current
      val oldQueued = queued
      current = null
      queued = null
      oldCurrent?.promise?.reject(CODE_CANCELLED, "朗读已停止")
      oldCurrent?.promise = null
      oldQueued?.promise?.reject(CODE_CANCELLED, "朗读已停止")
      oldQueued?.promise = null
      promise.resolve(null)
    }
  }

  /** 停止发声并释放引擎；未完成的请求一律按取消结算 */
  private fun releaseEngine() {
    val oldCurrent = current
    val oldQueued = queued
    current = null
    queued = null
    oldCurrent?.promise?.reject(CODE_CANCELLED, "TTS 引擎已释放")
    oldCurrent?.promise = null
    oldQueued?.promise?.reject(CODE_CANCELLED, "TTS 引擎已释放")
    oldQueued?.promise = null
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

  /** 一条系统 TTS 语句的运行状态 */
  private class Utterance(
      val id: String,
      val text: String,
      val rate: Double,
  ) {
    /** 本次朗读等待的 Promise；预排句要等 JS 下一轮认领时才绑定 */
    var promise: Promise? = null
    /** 是否已结束（onDone 或 onError） */
    var finished = false
    /** 结束时的错误码；null 表示正常读完 */
    var errorCode: String? = null
  }

  private companion object {
    /** 模块名：JS 侧对应 NativeModules.Tts */
    const val NAME = "Tts"

    /** 错误码：与 JS 侧 systemTtsEngine.ts 的 code 判断保持一致 */
    const val CODE_INIT = "init"
    const val CODE_ENGINE = "engine"
    const val CODE_CANCELLED = "cancelled"
  }
}
