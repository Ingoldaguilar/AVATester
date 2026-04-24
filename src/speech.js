/**
 * speech.js — Web Speech API wrapper
 * Runs parallel speech recognition (transcript fallback).
 * Note: transcript display is disabled in UI — used for logging only.
 */

export class SpeechManager {
  constructor(onTranscript, onLog) {
    this.onTranscript = onTranscript;
    this.onLog        = onLog;
    this.recognition  = null;
  }

  start() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      this.onLog('SpeechRecognition not supported in this browser');
      return;
    }

    this.recognition = new SpeechRecognition();
    this.recognition.lang            = 'es-ES';
    this.recognition.interimResults  = false;

    this.recognition.onstart = () => {
      this.onLog('Speech recognition started');
    };

    this.recognition.onresult = (event) => {
      const text = event.results[0][0].transcript;
      this.onTranscript(text);
    };

    this.recognition.onerror = (e) => {
      this.onLog('Speech error: ' + e.error);
    };

    this.recognition.onend = () => {
      this.onLog('Speech recognition ended');
    };

    this.recognition.start();
  }

  stop() {
    this.recognition?.stop();
  }
}
