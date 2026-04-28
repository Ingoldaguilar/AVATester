export class AudioPlaybackManager {
  constructor(onVolume, onStart, onEnd, onError) {
    this.onVolume = onVolume ?? (() => {});
    this.onStart = onStart ?? (() => {});
    this.onEnd = onEnd ?? (() => {});
    this.onError = onError ?? (() => {});
    this.audioContext = null;
    this.analyser = null;
    this.source = null;
    this.audioElement = null;
    this.isSpeaking = false;
    this.pseudoEnvelope = [];
    this.envelopeIndex = 0;
    this.envelopeFrame = 0;
    this.volumeAnimation = null;
    this.init();
  }

  init() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.audioContext = new AudioContext();
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 128;
    this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
  }

  attachAudioElement(audioElement) {
    if (!this.audioContext || !audioElement) return;
    this.audioElement = audioElement;

    if (this.source) {
      this.source.disconnect();
    }

    this.source = this.audioContext.createMediaElementSource(audioElement);
    this.source.connect(this.analyser);
    this.analyser.connect(this.audioContext.destination);

    audioElement.onplay = () => this.startVolumeTracking();
    audioElement.onended = () => this.stopVolumeTracking();
  }

  playText(text, lang = 'es-ES') {
    if (!window.speechSynthesis) {
      this.onError('SpeechSynthesis not supported');
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 1;
    utterance.pitch = 1.05;
    utterance.volume = 1;
    const voice = this.selectVoice();
    if (voice) utterance.voice = voice;

    utterance.onstart = () => {
      this.isSpeaking = true;
      this.onStart();
      this.preparePseudoEnvelope(text);
      this.startVolumeTracking();
    };

    utterance.onend = () => {
      this.isSpeaking = false;
      this.onEnd();
      this.stopVolumeTracking();
    };

    utterance.onerror = (event) => {
      this.onError(event.error || 'Speech synthesis failed');
      this.stopVolumeTracking();
    };

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  selectVoice() {
    const voices = window.speechSynthesis.getVoices() || [];
    const candidates = voices.filter((voice) => voice.lang.toLowerCase().startsWith('es'));
    const femaleNames = ['female', 'femenino', 'maria', 'sofia', 'ana', 'lucia', 'lola', 'vicky', 'eva', 'ines'];

    for (const voice of candidates) {
      const name = voice.name.toLowerCase();
      if (femaleNames.some((pattern) => name.includes(pattern))) {
        return voice;
      }
    }

    return candidates[0] || voices[0] || null;
  }

  preparePseudoEnvelope(text) {
    const words = Math.max(1, text.split(' ').length);
    const segments = Math.max(4, Math.min(20, Math.ceil(words * 1.2)));
    this.pseudoEnvelope = Array.from({ length: segments }, (_, index) => {
      const base = 0.15 + Math.sin((index / segments) * Math.PI) * 0.7;
      const noise = Math.random() * 0.18;
      return Math.min(1, base + noise);
    });
    this.envelopeIndex = 0;
    this.envelopeFrame = 0;
  }

  startVolumeTracking() {
    if (this.volumeAnimation) return;
    const tick = () => {
      if (!this.isSpeaking && !this.audioElement) {
        this.onVolume(0);
        this.volumeAnimation = null;
        return;
      }

      let volume = 0;
      if (this.audioElement && this.analyser) {
        this.analyser.getByteFrequencyData(this.dataArray);
        const sum = this.dataArray.reduce((total, value) => total + value, 0);
        volume = Math.min(1, sum / (this.dataArray.length * 255));
      } else if (this.isSpeaking) {
        const frameLimit = 6;
        if (this.envelopeFrame++ >= frameLimit) {
          this.envelopeFrame = 0;
          this.envelopeIndex = Math.min(this.pseudoEnvelope.length - 1, this.envelopeIndex + 1);
        }
        volume = this.pseudoEnvelope[this.envelopeIndex] * 0.85;
      }

      this.onVolume(volume);
      this.volumeAnimation = requestAnimationFrame(tick);
    };
    this.volumeAnimation = requestAnimationFrame(tick);
  }

  stopVolumeTracking() {
    if (this.volumeAnimation) {
      cancelAnimationFrame(this.volumeAnimation);
      this.volumeAnimation = null;
    }
    this.onVolume(0);
  }

  stop() {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.currentTime = 0;
    }
    this.isSpeaking = false;
    this.stopVolumeTracking();
  }
}
