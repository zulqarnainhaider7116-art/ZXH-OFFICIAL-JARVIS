import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:permission_handler/permission_handler.dart';

import 'edge_tts_service.dart';
import 'settings_service.dart';

class VoiceService {
  VoiceService._() {
    _initNativeSpeechChannel();
  }
  static final VoiceService instance = VoiceService._();

  static const MethodChannel _nativeSpeechChannel =
      MethodChannel('com.privateagent/speech');
  final FlutterTts _tts = FlutterTts();

  bool _speechReady = false;
  bool _ttsReady = false;

  /// True while the user has started a live voice session (until user taps Stop).
  bool _sessionActive = false;
  bool _continuousSession = true;
  Future<bool>? _startInFlight;
  Future<void>? _stopInFlight;

  /// Ensures any startup/default greeting runs only once per session.
  bool _defaultGreetingPlayed = false;

  Completer<void>? _speakCompleter;

  final ValueNotifier<bool> isSpeaking = ValueNotifier<bool>(false);
  final ValueNotifier<double> soundLevel = ValueNotifier<double>(0.0);
  final ValueNotifier<bool> listeningNotifier = ValueNotifier<bool>(false);

  void Function(bool isListening)? onListeningChanged;
  void Function(String status)? onSpeechStatus;
  void Function(String words, bool isFinal, List<String> candidates)?
      onSpeechResult;

  bool get isListening => _sessionActive;
  bool get isAvailable => _speechReady;

  void _setSessionState(bool active) {
    if (_sessionActive == active && listeningNotifier.value == active) return;
    _sessionActive = active;
    listeningNotifier.value = active;
    onListeningChanged?.call(active);
  }

  void _initNativeSpeechChannel() {
    _nativeSpeechChannel.setMethodCallHandler((call) async {
      switch (call.method) {
        case 'onSpeechResult':
          final args = call.arguments as Map?;
          final rawText = (args?['text'] ?? '').toString().trim();
          final isFinal = args?['isFinal'] == true;
          final candidates = (args?['candidates'] as List?)
                  ?.map((e) => e.toString().trim())
                  .where((e) => e.isNotEmpty)
                  .toList() ??
              <String>[];

          final resolvedText = rawText.isNotEmpty
              ? rawText
              : (candidates.isNotEmpty ? candidates.first : '');
          final finalCandidates = candidates.isNotEmpty
              ? candidates
              : (resolvedText.isNotEmpty ? [resolvedText] : <String>[]);

          if (resolvedText.isEmpty) return;

          // BARGE-IN: If assistant is speaking and user starts talking, stop TTS immediately.
          if (isSpeaking.value) {
            await stopSpeaking();
          }

          onSpeechResult?.call(resolvedText, isFinal, finalCandidates);
          break;

        case 'onSpeechStatus':
          final status = call.arguments.toString();
          onSpeechStatus?.call(status);

          // Keep UI locked to ON while _sessionActive is true; never flicker off on internal restarts.
          if (_sessionActive && (status != 'notListening' || _continuousSession)) {
            if (!listeningNotifier.value) {
              listeningNotifier.value = true;
              onListeningChanged?.call(true);
            }
          } else {
            _setSessionState(false);
            soundLevel.value = 0.0;
          }
          break;

        case 'onSoundLevel':
          final level = (call.arguments as num?)?.toDouble() ?? 0.0;
          soundLevel.value = level.isFinite ? level : 0.0;
          break;
      }
    });
  }

  Future<bool> _ensureMicPermission() async {
    try {
      final status = await Permission.microphone.request();
      return status.isGranted;
    } catch (error) {
      debugPrint('[VoiceService] Microphone permission request failed: $error');
      return false;
    }
  }

  Future<bool> initSpeech() async {
    if (_speechReady) return true;
    if (!await _ensureMicPermission()) return false;
    try {
      final available =
          await _nativeSpeechChannel.invokeMethod<bool>('isAvailable') ?? false;
      _speechReady = available;
    } catch (error) {
      debugPrint('[VoiceService] Native speech availability check failed: $error');
      _speechReady = false;
    }
    return _speechReady;
  }

  /// Plays the default welcome message ONLY ONCE, then permanently disables it for this session.
  Future<void> playDefaultGreetingOnce(String greetingText) async {
    if (_defaultGreetingPlayed) return;
    _defaultGreetingPlayed = true;
    await speak(greetingText);
  }

  Future<void> initTts({String? voiceProfile}) async {
    final profile = voiceProfile ?? SettingsService.instance.jarvisVoice;
    try {
      switch (profile) {
        case 'friday':
          await _tts.setLanguage('en-IE');
          await _tts.setPitch(1.05);
          await _tts.setSpeechRate(0.52);
          break;
        case 'stark':
          await _tts.setLanguage('en-US');
          await _tts.setPitch(0.95);
          await _tts.setSpeechRate(0.55);
          break;
        case 'kip':
          await _tts.setLanguage('en-GB');
          await _tts.setPitch(0.78);
          await _tts.setSpeechRate(0.48);
          break;
        case 'cortana':
          await _tts.setLanguage('en-US');
          await _tts.setPitch(1.10);
          await _tts.setSpeechRate(0.52);
          break;
        case 'paul':
        default:
          await _tts.setLanguage('en-GB');
          await _tts.setPitch(0.86);
          await _tts.setSpeechRate(0.48);
          break;
      }

      await _tts.awaitSpeakCompletion(true);

      _tts.setStartHandler(() {
        isSpeaking.value = true;
      });
      _tts.setCompletionHandler(() {
        isSpeaking.value = false;
        if (_speakCompleter != null && !_speakCompleter!.isCompleted) {
          _speakCompleter!.complete();
        }
      });
      _tts.setErrorHandler((_) {
        isSpeaking.value = false;
        if (_speakCompleter != null && !_speakCompleter!.isCompleted) {
          _speakCompleter!.complete();
        }
      });
      _tts.setCancelHandler(() {
        isSpeaking.value = false;
        if (_speakCompleter != null && !_speakCompleter!.isCompleted) {
          _speakCompleter!.complete();
        }
      });

      _ttsReady = true;
    } catch (_) {
      try {
        await _tts.setLanguage('en-US');
        _ttsReady = true;
      } catch (_) {
        _ttsReady = false;
      }
    }
  }

  Future<void> reconfigureVoice([String? profile]) async {
    _ttsReady = false;
    await initTts(voiceProfile: profile);
  }

  /// Starts a persistent live voice session when user clicks the Start button.
  /// Remains active until [stopListening] is explicitly called by the user.
  Future<bool> startListening({
    required void Function(String words, bool isFinal, List<String> candidates)
        onResult,
    bool continuous = true,
    bool manual = true,
  }) {
    final pending = _startInFlight;
    if (pending != null) return pending;
    final operation = _startListeningInternal(
      onResult: onResult,
      continuous: continuous,
      manual: manual,
    );
    _startInFlight = operation;
    return operation.whenComplete(() {
      if (identical(_startInFlight, operation)) _startInFlight = null;
    });
  }

  Future<bool> _startListeningInternal({
    required void Function(String words, bool isFinal, List<String> candidates)
        onResult,
    required bool continuous,
    required bool manual,
  }) async {
    if (!await initSpeech()) return false;
    onSpeechResult = onResult;
    _continuousSession = continuous;

    if (_sessionActive && !manual) return true;

    try {
      await _nativeSpeechChannel.invokeMethod('startListening', {
        'continuous': continuous,
        'keepAlive': continuous,
        'bargeIn': true,
        // Forward the caller's intent: explicit mic taps must bypass the
        // media-playback deferral in MainActivity; automatic starts must not.
        'manual': manual,
      });
      _setSessionState(true);
      return true;
    } catch (error) {
      debugPrint('[VoiceService] startListening error: $error');
      _setSessionState(false);
      return false;
    }
  }

  Future<void> notifyMediaPlaybackStarted(
      {Duration duration = const Duration(seconds: 45)}) async {
    try {
      await _nativeSpeechChannel.invokeMethod('notifyMediaStarted', {
        'durationMs': duration.inMilliseconds,
      });
    } catch (_) {}
  }

  /// Explicit user Stop action — the ONLY place that turns off the live mic session.
  Future<void> stopListening() {
    final pending = _stopInFlight;
    if (pending != null) return pending;
    final operation = () async {
      // If Start is still awaiting the platform channel, let it settle before
      // sending Stop so an out-of-order method-channel call cannot re-arm it.
      final starting = _startInFlight;
      if (starting != null) {
        try {
          await starting;
        } catch (_) {}
      }
      _setSessionState(false);
      soundLevel.value = 0.0;
      try {
        await _nativeSpeechChannel.invokeMethod('stopListening');
      } catch (error) {
        debugPrint('[VoiceService] stopListening error: $error');
      }
    }();
    _stopInFlight = operation;
    return operation.whenComplete(() {
      if (identical(_stopInFlight, operation)) _stopInFlight = null;
    });
  }

  String sanitizeForSpeech(String text) {
    return text
        .replaceAll(
            RegExp(r'J\.A\.R\.V\.I\.S\.?', caseSensitive: false), 'Jarvis')
        .replaceAll(
            RegExp(r'\bJ\.A\.R\.V\.I\.S\b', caseSensitive: false), 'Jarvis')
        .replaceAll(
            RegExp(
                r'J\s*\.\s*A\s*\.\s*R\s*\.\s*V\s*\.\s*I\s*\.\s*S\.?',
                caseSensitive: false),
            'Jarvis')
        .replaceAll(RegExp(r'\bJARVIS\b'), 'Jarvis')
        .replaceAll('*', '')
        .replaceAll('#', '')
        .replaceAll('`', '')
        .replaceAll(RegExp(r'[\r\n]+'), ' ')
        .trim();
  }

  /// Speaks response WITHOUT turning off the microphone so user can interrupt anytime.
  Future<void> speak(String text) async {
    final clean = sanitizeForSpeech(text);
    if (clean.isEmpty) return;

    await stopSpeaking();
    isSpeaking.value = true;
    final hasUrduScript = RegExp(r'[\u0600-\u06FF]').hasMatch(clean);
    final hasHindiScript = RegExp(r'[\u0900-\u097F]').hasMatch(clean);

    try {
      if (SettingsService.instance.useNeuralVoice &&
          !hasUrduScript &&
          !hasHindiScript) {
        try {
          final played = await EdgeTtsService.instance.speak(clean);
          if (played) return;
        } catch (e) {
          debugPrint('[VoiceService] Neural voice error: $e');
        }
      }

      await initTts();
      if (!_ttsReady) return;
      if (hasUrduScript || hasHindiScript) {
        try {
          await _tts.setLanguage(hasUrduScript ? 'ur-PK' : 'hi-IN');
        } catch (languageError) {
          debugPrint('[VoiceService] Requested Urdu/Hindi TTS voice unavailable: $languageError');
          // Keep the device's configured TTS voice if the locale is not installed.
        }
      }

      _speakCompleter = Completer<void>();
      await _tts.speak(clean);
      await _speakCompleter?.future;
    } finally {
      isSpeaking.value = false;
      _speakCompleter = null;
    }
  }

  Future<void> stopSpeaking() async {
    try {
      await EdgeTtsService.instance.stop();
      await _tts.stop();
      isSpeaking.value = false;
      if (_speakCompleter != null && !_speakCompleter!.isCompleted) {
        _speakCompleter!.complete();
      }
    } catch (_) {}
  }
}