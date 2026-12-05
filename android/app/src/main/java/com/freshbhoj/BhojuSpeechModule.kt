package com.freshbhoj

import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

/** Minimal speech-to-text bridge over Android's SpeechRecognizer, used by the Bhoju chat mic. */
class BhojuSpeechModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  private val main = Handler(Looper.getMainLooper())
  private var recognizer: SpeechRecognizer? = null

  override fun getName() = "BhojuSpeech"

  private fun emit(event: String, text: String? = null, code: Int? = null) {
    val map = Arguments.createMap()
    if (text != null) map.putString("text", text)
    if (code != null) map.putInt("code", code)
    ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java).emit(event, map)
  }

  private fun firstResult(b: Bundle?): String? =
    b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()

  @ReactMethod fun addListener(eventName: String) {}
  @ReactMethod fun removeListeners(count: Int) {}

  @ReactMethod
  fun isAvailable(promise: Promise) {
    promise.resolve(SpeechRecognizer.isRecognitionAvailable(ctx))
  }

  @ReactMethod
  fun start(locale: String) {
    main.post {
      try {
        recognizer?.destroy()
        val r = SpeechRecognizer.createSpeechRecognizer(ctx)
        recognizer = r
        r.setRecognitionListener(object : RecognitionListener {
          override fun onReadyForSpeech(params: Bundle?) = emit("bhojuSpeechStart")
          override fun onBeginningOfSpeech() {}
          override fun onRmsChanged(rmsdB: Float) {}
          override fun onBufferReceived(buffer: ByteArray?) {}
          override fun onEndOfSpeech() {}
          override fun onError(error: Int) = emit("bhojuSpeechError", code = error)
          override fun onResults(results: Bundle?) {
            firstResult(results)?.let { emit("bhojuSpeechResult", text = it) }
            emit("bhojuSpeechEnd")
          }
          override fun onPartialResults(partialResults: Bundle?) {
            firstResult(partialResults)?.let { emit("bhojuSpeechPartial", text = it) }
          }
          override fun onEvent(eventType: Int, params: Bundle?) {}
        })
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
          putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
          putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale)
          putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
          putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        }
        r.startListening(intent)
      } catch (e: Exception) {
        emit("bhojuSpeechError", code = -1)
      }
    }
  }

  @ReactMethod
  fun stop() {
    main.post { try { recognizer?.stopListening() } catch (_: Exception) {} }
  }

  @ReactMethod
  fun cancel() {
    main.post {
      try { recognizer?.cancel(); recognizer?.destroy() } catch (_: Exception) {}
      recognizer = null
    }
  }

  override fun invalidate() {
    main.post { try { recognizer?.destroy() } catch (_: Exception) {}; recognizer = null }
    super.invalidate()
  }
}
