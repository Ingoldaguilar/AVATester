/**
 * ui.js — AVA Tester UI Manager
 * Handles all DOM interactions, animations, and state rendering.
 */

export function setupUI() {
  /* ── DOM refs ──────────────────────────────────────────── */
  const chatBox      = document.getElementById('chatBox');
  const debugBox     = document.getElementById('debugBox');
  const avatarPanel  = document.getElementById('avatarPanel');
  const avatarMouth  = document.getElementById('avatarMouth');
  const avatarCaption = document.getElementById('avatarCaption');
  const startBtn     = document.getElementById('startBtn');
  const endBtn       = document.getElementById('endBtn');
  const statusDot    = document.getElementById('statusDot');
  const statusLabel  = document.getElementById('statusLabel');

  /* ── State ─────────────────────────────────────────────── */
  let currentAvaBubble  = null;
  let thinkingBubble    = null;
  let isInteractionActive = false;
  let isThinking = false;
  let activeAudioBubble = null;

  /* ── Status ────────────────────────────────────────────── */
  function setStatus(state) {
    // state: 'connected' | 'disconnected' | 'error'
    statusDot.className = `status-dot ${state}`;
    const labels = {
      connected:    'Connected',
      disconnected: 'Disconnected',
      error:        'Error',
    };
    const statusText = labels[state] ?? 'Unknown';
    statusLabel.textContent = statusText;
    updateMetric('metric-status', statusText);
  }

  /* ── Audio indicator bubble (user side) ────────────────── */
  function addAudioIndicator() {
    const bubble = document.createElement('div');
    bubble.className = 'msg user-audio';
    bubble.innerHTML = `
      <div class="audio-icon" aria-hidden="true">
        <span class="bar"></span>
        <span class="bar"></span>
        <span class="bar"></span>
        <span class="bar"></span>
        <span class="bar"></span>
      </div>
      <span class="audio-label">Voice message</span>
    `;
    chatBox.appendChild(bubble);
    scrollChat();
    return bubble;
  }

  /* ── Generic text message ──────────────────────────────── */
  function addMessage(text, type) {
    const div = document.createElement('div');
    div.className = `msg ${type}`;
    div.textContent = text;
    chatBox.appendChild(div);
    scrollChat();
    return div;
  }

  /* ── AVA streaming message (multi-part) ────────────────── */
  function appendAvaMessage(text, isFinal) {
    removeThinking();

    if (!currentAvaBubble) {
      currentAvaBubble = document.createElement('div');
      currentAvaBubble.className = 'msg ava';
      currentAvaBubble.textContent = '';
      chatBox.appendChild(currentAvaBubble);
    }

    currentAvaBubble.textContent +=
      (currentAvaBubble.textContent ? ' ' : '') + text;

    scrollChat();

    if (isFinal) {
      currentAvaBubble = null;
    }
  }

  function removeThinking() {
    if (thinkingBubble) {
      thinkingBubble.remove();
      thinkingBubble = null;
    }
  }

  /* ── Auto-recording control ────────────────────────────── */
  let audioManager = null;
  let isSpeaking = false;
  let speakingStartCallback = null;
  let speakingEndCallback = null;

  function setAudioManager(manager) {
    audioManager = manager;
  }

  function onSpeakingStateChange(speaking) {
    const wasSpeaking = isSpeaking;
    isSpeaking = speaking;
    
    if (speaking && !wasSpeaking) {
      // User started speaking
      if (speakingStartCallback) speakingStartCallback();
      setAvatarState('listening');
      if (!activeAudioBubble && isInteractionActive && !isThinking) {
        activeAudioBubble = addAudioIndicator();
      }
    } else if (!speaking && wasSpeaking) {
      // User stopped speaking
      if (speakingEndCallback) speakingEndCallback();
      if (activeAudioBubble) {
        activeAudioBubble.querySelectorAll('.bar').forEach(b => {
          b.style.animation = 'none';
          b.style.height    = '6px';
          b.style.opacity   = '0.5';
        });
        activeAudioBubble = null;
      }
      if (isInteractionActive) {
        setAvatarState(isThinking ? 'thinking' : 'idle');
      }
    }
  }

  function onSpeakingStart(cb) {
    speakingStartCallback = cb;
  }

  function onSpeakingEnd(cb) {
    speakingEndCallback = cb;
  }

  function updateAudioState() {
    if (!audioManager) return;
    
    // Audio can only be sent when:
    // 1. Interaction is active
    // 2. Backend is NOT thinking
    const canRecordAudio = isInteractionActive && !isThinking;
    audioManager.setCanSendAudio(canRecordAudio);

    // Update button states
    startBtn.disabled = isInteractionActive;
    endBtn.disabled = !isInteractionActive;
  }

  function setThinking(state) {
    isThinking = state;
    
    if (state) {
      if (thinkingBubble) return;
      thinkingBubble = document.createElement('div');
      thinkingBubble.className = 'thinking-bubble';
      thinkingBubble.setAttribute('aria-label', 'AVA is thinking');
      thinkingBubble.innerHTML = `
        <div class="thinking-dots" aria-hidden="true">
          <span></span><span></span><span></span>
        </div>
        <span class="thinking-label">AVA is thinking</span>
      `;
      chatBox.appendChild(thinkingBubble);
      scrollChat();
      setAvatarState('thinking');
      
      // Freeze audio indicator when thinking
      if (activeAudioBubble) {
        activeAudioBubble.querySelectorAll('.bar').forEach(b => {
          b.style.animation = 'none';
          b.style.height    = '6px';
          b.style.opacity   = '0.5';
        });
      }
    } else {
      removeThinking();
      if (isInteractionActive) setAvatarState('idle');
    }
    
    updateAudioState();
  }

  function setInteractionActive(active) {
    isInteractionActive = active;
    
    if (active) {
      setAvatarVisible(true);
      if (!isThinking) setAvatarState('idle');
    } else {
      setAvatarVisible(false);
      if (avatarMouth) avatarMouth.classList.remove('talking');
    }

    // Clean up audio indicator when interaction ends
    if (!active && activeAudioBubble) {
      activeAudioBubble.remove();
      activeAudioBubble = null;
    }
    
    updateAudioState();
  }

  function setAvatarVisible(visible) {
    if (!avatarPanel) return;
    avatarPanel.classList.toggle('avatar-visible', visible);
  }

  function setAvatarState(state, text = '') {
    if (!avatarPanel || !avatarCaption) return;
    avatarPanel.classList.remove('idle', 'listening', 'speaking', 'thinking', 'error');
    avatarPanel.classList.add(state);
    if (text) {
      avatarCaption.textContent = text;
    } else {
      const labels = {
        idle: 'AVA is ready',
        listening: 'AVA is listening',
        speaking: 'AVA is speaking',
        thinking: 'AVA is thinking',
        error: 'AVA detected an issue',
      };
      avatarCaption.textContent = labels[state] ?? 'AVA is ready';
    }
  }

  function setAvatarSpeaking(active) {
    if (!avatarMouth) return;
    avatarMouth.classList.toggle('talking', active);
    if (active) {
      setAvatarState('speaking');
    } else if (isThinking) {
      setAvatarState('thinking');
    } else {
      setAvatarState('idle');
    }
  }

  /* ── Debug log ─────────────────────────────────────────── */
  function log(msg) {
    console.log(msg);
    const line = document.createElement('div');
    line.className = 'debug-line';
    line.textContent = msg;
    debugBox.appendChild(line);
    debugBox.scrollTop = debugBox.scrollHeight;
  }

  function logRaw(raw) {
    const text = typeof raw === 'string' ? raw : '[BINARY]';
    log(text);
  }

  /* ── Metrics ───────────────────────────────────────────── */
  let metrics = {
    sentCount: 0,
    receivedCount: 0,
    audioCount: 0,
    lastRequestTime: null,
    sessionStartTime: Date.now(),
  };

  function updateMetric(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function recordSent() {
    metrics.sentCount++;
    metrics.lastRequestTime = Date.now();
    updateMetric('metric-sent-count', metrics.sentCount);
    updateMetric('metric-request-sent', new Date(metrics.lastRequestTime).toLocaleTimeString());
  }

  function recordAudioChunk() {
    metrics.audioCount++;
    updateMetric('metric-audio-count', metrics.audioCount);
  }

  function recordReceived() {
    metrics.receivedCount++;
    const now = Date.now();
    updateMetric('metric-received-count', metrics.receivedCount);
    updateMetric('metric-response-received', new Date(now).toLocaleTimeString());
    
    if (metrics.lastRequestTime) {
      const responseTime = now - metrics.lastRequestTime;
      updateMetric('metric-response-time', responseTime.toFixed(0) + ' ms');
    }
  }

  function updateSessionDuration() {
    const duration = Date.now() - metrics.sessionStartTime;
    updateMetric('metric-session-duration', duration.toFixed(0) + ' ms');
  }

  setInterval(updateSessionDuration, 100);

  /* ── Helpers ───────────────────────────────────────────── */
  function scrollChat() {
    chatBox.scrollTop = chatBox.scrollHeight;
  }

  /* ── Event handlers ───────────────────────────────────── */
  function onStart(cb) {
    startBtn.addEventListener('click', cb);
  }

  function onEnd(cb) {
    endBtn.addEventListener('click', cb);
  }

  /* ── Public API ────────────────────────────────────────── */
  return {
    setStatus,
    addMessage,
    appendAvaMessage,
    setThinking,
    setAudioManager,
    setInteractionActive,
    setAvatarState,
    setAvatarSpeaking,
    onSpeakingStateChange,
    onSpeakingStart,
    onSpeakingEnd,
    log,
    logRaw,
    onStart,
    onEnd,
    recordSent,
    recordReceived,
    recordAudioChunk,
    updateMetric,
  };
}
