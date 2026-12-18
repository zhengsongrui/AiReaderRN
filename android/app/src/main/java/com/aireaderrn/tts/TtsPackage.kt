package com.aireaderrn.tts

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

/**
 * 听书相关原生模块的注册入口（普通 ReactPackage）
 *
 * 包含系统 TTS 模块（TtsModule）与本地音频播放模块（TtsPlayerModule）。
 * 注意：app 自身的原生模块不会被 autolink 自动发现，
 * 必须在 MainApplication 的 packageList 里手动 add(TtsPackage())。
 */
class TtsPackage : ReactPackage {

  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
      listOf(TtsModule(reactContext), TtsPlayerModule(reactContext))

  override fun createViewManagers(
      reactContext: ReactApplicationContext
  ): List<ViewManager<*, *>> = emptyList()
}
