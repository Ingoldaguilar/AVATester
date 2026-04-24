/**
 * audio.js — Microphone capture with Voice Activity Detection
 * Captures mic input, detects when user is speaking, converts to PCM16, and streams via WebSocket.
 */

export class AudioManager {
  constructor(wsManager, onLog, onAudioChunk, onSpeakingChange) {
    this.wsManager         = wsManager;
    this.onLog             = onLog;
    this.onAudioChunk      = onAudioChunk ?? (() => {});
    this.onSpeakingChange  = onSpeakingChange ?? (() => {});
    this.audioContext      = null;
    this.processor         = null;
    this.stream            = null;
    this.canSendAudio      = true;
    
    // Voice Activity Detection (VAD)
    this.isSpeaking        = false;
    this.voiceThreshold    = 0.02;  // RMS threshold for detecting voice
    this.silenceDuration   = 0;     // Track silence duration
    this.silenceThreshold  = 0.8;   // Seconds before considering speech ended
  }

  setCanSendAudio(canSend) {
    this.canSendAudio = canSend;
  }

  async start() {
    try {
      // Clean up any previous resources
      this.stop();

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone not supported in this browser/context');
      }

      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Create fresh AudioContext each time
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });

      const source = this.audioContext.createMediaStreamSource(this.stream);

      this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);

      source.connect(this.processor);
      this.processor.connect(this.audioContext.destination);

      this.processor.onaudioprocess = (e) => {
        if (!this.canSendAudio) return;
        
        const input = e.inputBuffer.getChannelData(0);
        const rms = this._calculateRMS(input);
        const isSpeechDetected = rms > this.voiceThreshold;

        // Manage silence duration for hysteresis
        if (!isSpeechDetected) {
          this.silenceDuration += e.inputBuffer.duration;
        } else {
          this.silenceDuration = 0;
        }

        // Detect speech start
        if (isSpeechDetected && !this.isSpeaking) {
          this.isSpeaking = true;
          this.onSpeakingChange(true);
          this.onLog('🎤 Listening...');
        }

        // Detect speech end (after sustained silence)
        if (!isSpeechDetected && this.isSpeaking && this.silenceDuration > this.silenceThreshold) {
          this.isSpeaking = false;
          this.onSpeakingChange(false);
          this.onLog('⏸ Waiting for your voice');
        }

        // Only send audio when speaking
        if (this.isSpeaking) {
          const pcm = this._convertToPCM16(input);
          this.onAudioChunk();
          this.wsManager.sendAudio(pcm);
        }
      };

      this.isSpeaking = false;
      this.silenceDuration = 0;
      this.onSpeakingChange(false);
      this.onLog('⏸ Waiting for your voice');

    } catch (err) {
      console.error(err);
      this.onLog('Audio error: ' + err.message);
    }
  }

  stop() {
    try {
      if (this.processor) {
        this.processor.disconnect();
        this.processor = null;
      }
      if (this.stream) {
        this.stream.getTracks().forEach(t => t.stop());
        this.stream = null;
      }
      if (this.audioContext && this.audioContext.state !== 'closed') {
        this.audioContext.close();
      }
      this.audioContext = null;
      this.isSpeaking = false;
      this.silenceDuration = 0;
      this.onLog('Audio streaming stopped');
    } catch (err) {
      console.error(err);
    }
  }

  /** @private Calculate RMS (Root Mean Square) for voice detection */
  _calculateRMS(float32Array) {
    let sum = 0;
    for (let i = 0; i < float32Array.length; i++) {
      sum += float32Array[i] * float32Array[i];
    }
    return Math.sqrt(sum / float32Array.length);
  }

  /** @private Float32 -> PCM16 ArrayBuffer */
  _convertToPCM16(float32Array) {
    const buffer = new ArrayBuffer(float32Array.length * 2);
    const view   = new DataView(buffer);

    for (let i = 0; i < float32Array.length; i++) {
      const s = Math.max(-1, Math.min(1, float32Array[i]));
      view.setInt16(i * 2, s * 0x7fff, true);
    }

    return buffer;
  }
}
