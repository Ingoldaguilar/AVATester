/**
 * app.js — AVA Tester entry point
 * Wires together UI, WebSocket, Audio, and Speech modules.
 */

import { WebSocketManager } from './src/websocket.js';
import { AudioManager }     from './src/audio.js';
import { SpeechManager }    from './src/speech.js';
import { Avatar3D }         from './src/avatar.js';
import { AudioPlaybackManager } from './src/audioPlayback.js';
import { setupUI }          from './src/ui.js';

/* ── Init UI ─────────────────────────────────────────────── */
const ui = setupUI();

/* ── Init WebSocket ──────────────────────────────────────── */
const wsManager = new WebSocketManager(
  handleServerMessage,
  ui.log,
  ui.logRaw,
  ui.setStatus,           // status callback -> header dot
  ui.recordSent,          // metrics callback -> track sent
  ui.recordReceived,      // metrics callback -> track received
);

/* ── Init Audio & Speech ─────────────────────────────────── */
const audioManager = new AudioManager(wsManager, ui.log, ui.recordAudioChunk, ui.onSpeakingStateChange);
ui.setAudioManager(audioManager);

// Speech transcript is logged but NOT shown in chat (transcript unreliable)
const speechManager = new SpeechManager(
  (text) => ui.log('Transcript: ' + text),
  ui.log,
);

const avatar = new Avatar3D('avatarViewport');
avatar.init().catch((error) => ui.log('Avatar load failed: ' + error.message));

const audioPlayback = new AudioPlaybackManager(
  (volume) => avatar.setLipSync(volume),
  () => ui.setAvatarSpeaking(true),
  () => ui.setAvatarSpeaking(false),
  (error) => ui.log('Audio playback error: ' + error),
);

/* ── Connect ─────────────────────────────────────────────── */
const initialWsConnect = wsManager.connect('wss://ava-spain-test.azurewebsites.net/');
if (initialWsConnect && typeof initialWsConnect.catch === 'function') {
  initialWsConnect.catch((error) => ui.log('Initial WebSocket connect failed: ' + (error?.message || 'Unknown error')));
} else {
  ui.log('Initial WebSocket connect did not return a promise.');
}

/* ── Handle server messages ──────────────────────────────── */
let avaMessageBuffer = '';

function handleServerMessage(data) {
  switch (data.commandName) {

    case 'SaySimple':
      if (data.discourseCode === 'thinking') {
        ui.log('Server: thinking…');
        ui.setThinking(true);
      }
      break;

    case 'SayMultiText':
      ui.setThinking(false);
      avaMessageBuffer += (avaMessageBuffer ? ' ' : '') + data.discourseText;
      ui.appendAvaMessage(
        data.discourseText,
        false,
      );
      break;

    case 'SayText':
      ui.setThinking(false);
      avaMessageBuffer += (avaMessageBuffer ? ' ' : '') + data.discourseText;
      ui.appendAvaMessage(
        data.discourseText,
        true,
      );
      audioPlayback.playText(avaMessageBuffer);
      avaMessageBuffer = '';
      break;
  }
}

/* ── Start/End Interaction ───────────────────────────────── */
ui.onStart(async () => {
  try {
    ui.setThinking(false);
    if (!wsManager.ws || wsManager.ws.readyState !== WebSocket.OPEN) {
      ui.log('Reconnecting to AVA server...');
      await wsManager.connect('wss://ava-spain-test.azurewebsites.net/');
    }
    wsManager.sendJSON({ commandName: 'interactionStart', interactionSeq: Date.now() });
    speechManager.start();
    await audioManager.start();
    ui.setInteractionActive(true);
    ui.log('Interaction started - ready to listen');
  } catch (error) {
    ui.log('Start interaction failed: ' + (error?.message || 'Unknown error'));
    console.error(error);
  }
});

ui.onEnd(() => {
  ui.setThinking(false);
  wsManager.sendJSON({ commandName: 'interactionEnd' });
  speechManager.stop();
  audioPlayback.stop();
  audioManager.stop();
  ui.setInteractionActive(false);
  ui.log('Interaction ended');
});

/* ── Audio streaming control (when user speaks) ────────────── */
ui.onSpeakingStart(() => {
  wsManager.sendJSON({ commandName: 'startStreaming' });
});

ui.onSpeakingEnd(() => {
  wsManager.sendJSON({ commandName: 'stopStreaming' });
});
