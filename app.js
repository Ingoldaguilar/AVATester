/**
 * app.js — AVA Tester entry point
 * Wires together UI, WebSocket, Audio, and Speech modules.
 */

import { WebSocketManager } from './src/websocket.js';
import { AudioManager }     from './src/audio.js';
import { SpeechManager }    from './src/speech.js';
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

/* ── Connect ─────────────────────────────────────────────── */
wsManager.connect('wss://ava-spain-test.azurewebsites.net/');

/* ── Handle server messages ──────────────────────────────── */
function handleServerMessage(data) {
  switch (data.commandName) {

    case 'SaySimple':
      if (data.discourseCode === 'thinking') {
        ui.log('Server: thinking…');
        ui.setThinking(true);
      }
      break;

    case 'SayMultiText':
    case 'SayText':
      ui.setThinking(false);
      ui.appendAvaMessage(
        data.discourseText,
        data.commandName === 'SayText',
      );
      break;
  }
}

/* ── Start/End Interaction ───────────────────────────────── */
ui.onStart(async () => {
  ui.setThinking(false);
  wsManager.sendJSON({ commandName: 'interactionStart', interactionSeq: Date.now() });
  speechManager.start();
  await audioManager.start();
  ui.setInteractionActive(true);
  ui.log('Interaction started - ready to listen');
});

ui.onEnd(() => {
  ui.setThinking(false);
  wsManager.sendJSON({ commandName: 'interactionEnd' });
  speechManager.stop();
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
