/**
 * websocket.js — WebSocket connection manager
 * Handles connect/disconnect, JSON and binary message routing.
 */

export class WebSocketManager {
  constructor(onMessage, onLog, onRawMessage, onStatusChange, onSent, onReceived) {
    this.ws             = null;
    this.pingInterval   = null;
    this.onMessage      = onMessage;
    this.onLog          = onLog;
    this.onRawMessage   = onRawMessage;
    this.onStatusChange = onStatusChange ?? (() => {});
    this.onSent         = onSent ?? (() => {});
    this.onReceived     = onReceived ?? (() => {});
  }

  connect(url) {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(url);
      this.ws.binaryType = 'arraybuffer';

      this.ws.onopen = () => {
        this.onLog('AVA Connected');
        this.onStatusChange('connected');

        // Start ping pong to keep connection alive
        this.pingInterval = setInterval(() => {
          this.sendJSON({ commandName: 'ping' });
        }, 30000); // ping every 30 seconds

        resolve();
      };

      this.ws.onclose = () => {
        this.onLog('Disconnected');
        this.onStatusChange('disconnected');
        if (this.pingInterval) {
          clearInterval(this.pingInterval);
          this.pingInterval = null;
        }
      };

      this.ws.onerror = (event) => {
        this.onLog('Connection error');
        this.onStatusChange('error');
        reject(event);
      };

      this.ws.onmessage = (event) => {
        this.onRawMessage(event.data);
        this.onReceived();

        if (typeof event.data !== 'string') return;

        try {
          const data = JSON.parse(event.data);
          this.onMessage(data);
        } catch {
          this.onLog('Non-JSON message received');
        }
      };
    });
  }

    this.ws.onopen = () => {
      this.onLog('AVA Connected');
      this.onStatusChange('connected');

      // Start ping pong to keep connection alive
      this.pingInterval = setInterval(() => {
        this.sendJSON({ commandName: 'ping' });
      }, 30000); // ping every 30 seconds
    };

    this.ws.onclose = () => {
      this.onLog('Disconnected');
      this.onStatusChange('disconnected');
      if (this.pingInterval) {
        clearInterval(this.pingInterval);
        this.pingInterval = null;
      }
    };

    this.ws.onerror = () => {
      this.onLog('Connection error');
      this.onStatusChange('error');
    };

    this.ws.onmessage = (event) => {
      this.onRawMessage(event.data);
      this.onReceived();

      if (typeof event.data !== 'string') return;

      try {
        const data = JSON.parse(event.data);
        this.onMessage(data);
      } catch {
        this.onLog('Non-JSON message received');
      }
    };
  }

  sendJSON(data) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      const jsonStr = JSON.stringify(data);
      this.onLog('→ Sent: ' + jsonStr);
      this.onSent();
      this.ws.send(jsonStr);
    }
  }

  sendAudio(buffer) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.onLog('→ Sent: [AUDIO BINARY DATA]');
      this.onSent();
      this.ws.send(buffer);
    }
  }

  close() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    this.ws?.close();
  }
}
