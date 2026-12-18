package com.aireaderrn.tts

import android.media.AudioAttributes
import android.media.MediaPlayer
import android.os.Handler
import android.os.Looper
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File

/**
 * 本地音频播放最小实现（普通原生模块）
 *
 * 只负责播放 CloneTTS 预取到缓存的 wav 文件：
 * - 播完 resolve，出错 reject engine，新请求顶替或 stop 时旧请求 reject cancelled；
 * - 支持 preloadNext 提前准备下一句并用 setNextMediaPlayer 无缝接续；
 * - 支持 pause / resume 保留当前句播放进度；
 * - 所有操作切主线程，一次只允许一个未完成的播放请求。
 */
class TtsPlayerModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  /** 统一的主线程 Handler：MediaPlayer 回调与状态读写都在主线程 */
  private val mainHandler = Handler(Looper.getMainLooper())

  /** 当前播放器：播放当前句，或已经自动接上的下一句 */
  private var player: MediaPlayer? = null

  /** 当前播放器对应的本地文件路径 */
  private var playerPath: String? = null

  /** 当前句请求的 Promise；自动接上但 JS 尚未认领时为 null */
  private var pendingPromise: Promise? = null

  /** 预加载的下一句播放器：与当前播放器同音频会话，由 setNextMediaPlayer 自动接续 */
  private var nextPlayer: MediaPlayer? = null

  /** 预加载的下一句路径 */
  private var nextPath: String? = null

  /** 当前播放器是否处于暂停态 */
  private var paused = false

  /** 自动接上的播放器在 JS 认领前已播完的路径：JS 认领时直接 resolve */
  private var unclaimedPath: String? = null

  /** 自动接上的播放器在 JS 认领前出错的信息：JS 认领时直接 reject */
  private var unclaimedError: String? = null

  /** JS 侧通过 NativeModules.TtsPlayer 引用本模块 */
  override fun getName(): String = NAME

  @ReactMethod
  fun playFile(path: String, promise: Promise) {
    mainHandler.post {
      // 极短句可能在 JS 下一轮认领前就播完或出错：按记录的路径立即结算
      if (unclaimedPath == path) {
        val error = unclaimedError
        unclaimedPath = null
        unclaimedError = null
        if (error == null) {
          promise.resolve(null)
        } else {
          promise.reject(CODE_ENGINE, error)
        }
        return@post
      }

      val current = player
      // 自动接续场景：原生已开始播放该路径，JS 循环推进后调用 playFile 认领本次播放
      if (current != null && playerPath == path && pendingPromise == null) {
        pendingPromise = promise
        return@post
      }

      // 普通新播放：顶替上一次未完成的请求并释放当前 / 预加载播放器
      cancelPending("已被新的播放请求顶替")
      releaseAll()

      if (!File(path).exists()) {
        promise.reject(CODE_ENGINE, "音频文件不存在")
        return@post
      }

      val created = MediaPlayer()
      player = created
      playerPath = path
      pendingPromise = promise
      paused = false
      try {
        created.setAudioAttributes(buildAudioAttributes())
        created.setDataSource(path)
        attachListeners(created)
        created.prepare()
        created.start()
      } catch (error: Exception) {
        // 同一主线程同步段内 player 必为 created，直接按 engine 错误结算并释放
        settle(CODE_ENGINE, "音频播放失败：${error.message ?: "未知错误"}")
      }
    }
  }

  /**
   * 预加载下一句：用相同音频会话准备第二个播放器并交给 setNextMediaPlayer，
   * 当前句播完瞬间自动开始下一句；任一步失败都静默释放，退回普通逐句播放。
   */
  @ReactMethod
  fun preloadNext(path: String, promise: Promise) {
    mainHandler.post {
      val current = player
      if (current == null) {
        promise.resolve(null)
        return@post
      }
      // 同一路径可能是重复文本的下一句，仍需要独立播放器做无缝接续；
      // 已有预加载句时保持现状，不频繁替换
      if (nextPlayer != null) {
        promise.resolve(null)
        return@post
      }
      if (!File(path).exists()) {
        promise.resolve(null)
        return@post
      }

      val candidate = MediaPlayer()
      try {
        candidate.setAudioAttributes(buildAudioAttributes())
        candidate.setAudioSessionId(current.audioSessionId)
        candidate.setDataSource(path)
        attachListeners(candidate)
        candidate.prepare()
        // 交给当前播放器：播完当前句自动无缝接上下一句
        current.setNextMediaPlayer(candidate)
        nextPlayer = candidate
        nextPath = path
      } catch (error: Exception) {
        releaseInstance(candidate)
        try {
          current.setNextMediaPlayer(null)
        } catch (_: Exception) {
        }
      }
      promise.resolve(null)
    }
  }

  /** 暂停当前句：保留播放器与进度，返回是否成功 */
  @ReactMethod
  fun pause(promise: Promise) {
    mainHandler.post {
      val current = player
      if (current == null || paused || !current.isPlaying) {
        promise.resolve(false)
        return@post
      }
      try {
        current.pause()
        paused = true
        promise.resolve(true)
      } catch (error: Exception) {
        promise.resolve(false)
      }
    }
  }

  /** 继续当前句：从暂停位置继续播放，返回是否成功 */
  @ReactMethod
  fun resume(promise: Promise) {
    mainHandler.post {
      val current = player
      if (current == null || !paused) {
        promise.resolve(false)
        return@post
      }
      try {
        current.start()
        paused = false
        promise.resolve(true)
      } catch (error: Exception) {
        promise.resolve(false)
      }
    }
  }

  @ReactMethod
  fun stop(promise: Promise) {
    mainHandler.post {
      cancelPending("播放已停止")
      releaseAll()
      promise.resolve(null)
    }
  }

  /** 以取消错误结算当前未完成请求 */
  private fun cancelPending(message: String) {
    pendingPromise?.reject(CODE_CANCELLED, message)
    pendingPromise = null
  }

  /** 结算当前请求：errorCode 为 null 表示成功，否则以该错误码拒绝 */
  private fun settle(errorCode: String?, message: String?) {
    val promise = pendingPromise ?: return
    pendingPromise = null
    releaseAll()
    if (errorCode == null) {
      promise.resolve(null)
    } else {
      promise.reject(errorCode, message ?: "播放失败")
    }
  }

  /** 给播放器绑定完成与错误回调；回调触发时再按当前状态判断归属 */
  private fun attachListeners(target: MediaPlayer) {
    target.setOnCompletionListener {
      if (player === target || nextPlayer === target) {
        handlePlayerCompleted(target)
      }
    }
    target.setOnErrorListener { _, what, extra ->
      if (player === target || nextPlayer === target) {
        handlePlayerError(target, "音频播放失败（$what/$extra）")
      }
      true
    }
  }

  /** 播放器播完：有预加载下一句则直接把当前状态推进到下一句并结算旧请求 */
  private fun handlePlayerCompleted(target: MediaPlayer) {
    mainHandler.post {
      val next = nextPlayer
      if (player === target && next != null) {
        // 下一句已由 setNextMediaPlayer 无缝开始播放，推进为当前播放器
        val previousPromise = pendingPromise
        pendingPromise = null
        val old = player
        player = next
        playerPath = nextPath
        nextPlayer = null
        nextPath = null
        paused = false
        releaseInstance(old)
        previousPromise?.resolve(null)
        return@post
      }
      if (player !== target) {
        return@post
      }
      if (pendingPromise != null) {
        settle(null, null)
        return@post
      }
      // 自动接上但 JS 尚未认领：记录已完成路径，认领时立即 resolve
      val finishedPath = playerPath
      releaseCurrent()
      unclaimedPath = finishedPath
      unclaimedError = null
    }
  }

  /** 播放器出错：当前句结算失败；预加载播放器失败只释放预加载，不影响当前句 */
  private fun handlePlayerError(target: MediaPlayer, message: String) {
    mainHandler.post {
      if (player === target) {
        if (pendingPromise != null) {
          settle(CODE_ENGINE, message)
        } else {
          // 自动接上但 JS 尚未认领：记录错误，认领时立即 reject
          val failedPath = playerPath
          releaseNextPlayer()
          releaseCurrent()
          unclaimedPath = failedPath
          unclaimedError = message
        }
        return@post
      }
      if (nextPlayer === target) {
        releaseNextPlayer()
        try {
          player?.setNextMediaPlayer(null)
        } catch (_: Exception) {
        }
      }
    }
  }

  /** 释放当前播放器与对应状态，不触碰预加载下一句与待认领记录 */
  private fun releaseCurrent() {
    releaseInstance(player)
    player = null
    playerPath = null
    paused = false
  }

  /** 释放预加载的下一句播放器与对应状态 */
  private fun releaseNextPlayer() {
    releaseInstance(nextPlayer)
    nextPlayer = null
    nextPath = null
  }

  /** 释放当前播放器、预加载下一句与待认领记录 */
  private fun releaseAll() {
    releaseNextPlayer()
    releaseCurrent()
    unclaimedPath = null
    unclaimedError = null
  }

  /** 释放单个 MediaPlayer 实例；释放后旧回调因身份不匹配不会结算新请求 */
  private fun releaseInstance(instance: MediaPlayer?) {
    if (instance == null) {
      return
    }
    try {
      instance.setOnCompletionListener(null)
      instance.setOnErrorListener(null)
      if (instance.isPlaying) {
        instance.stop()
      }
    } catch (_: Exception) {
    }
    try {
      instance.reset()
      instance.release()
    } catch (_: Exception) {
    }
  }

  /** 播放语音使用的音频属性 */
  private fun buildAudioAttributes(): AudioAttributes =
      AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_MEDIA)
          .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
          .build()

  /** RN 销毁模块时兜底释放，避免残留发声 */
  override fun invalidate() {
    cancelPending("播放器已释放")
    releaseAll()
    super.invalidate()
  }

  private companion object {
    /** 模块名：JS 侧对应 NativeModules.TtsPlayer */
    const val NAME = "TtsPlayer"

    /** 错误码：与 JS 侧 cloneTtsEngine 的 code 判断保持一致 */
    const val CODE_ENGINE = "engine"
    const val CODE_CANCELLED = "cancelled"
  }
}
