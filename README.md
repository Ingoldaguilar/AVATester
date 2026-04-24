# AVA Tester

A client-side web application for testing the AVA voice assistant backend. This tool allows developers to interact with the AVA system in real-time, capturing voice input, streaming audio chunks, and displaying responses. Built with vanilla JavaScript using modern web APIs (WebSocket, Web Audio, Speech Recognition).

## Features

- Real-time voice interaction with AVA backend
- Voice Activity Detection (VAD) for automatic audio streaming
- WebSocket connection for bidirectional communication
- Live metrics and debug logging
- Responsive UI with chat interface
- Cross-platform support (Windows/Mac)

## Requirements

- **Node.js** (version 14 or higher) - Required for running the local HTTP server.
- **Modern web browser** with support for:
  - WebSocket API
  - Web Audio API (getUserMedia)
  - Speech Recognition API (optional, for transcription fallback)
- **Microphone access** - The app requires microphone permissions to capture voice input.

### Browser Compatibility
- ✅ Chrome (recommended)
- ✅ Brave
- ✅ Firefox
- ✅ Edge
- ❌ Safari (limited Web Audio support)

## Installation

### Step 1: Install Node.js
Download and install Node.js from the official website: [nodejs.org](https://nodejs.org/).

- **Windows**: Download the `.msi` installer and follow the setup wizard.
- **Mac**: Download the `.pkg` installer or use Homebrew: `brew install node`.

Verify installation by running:
```bash
node --version
npm --version
```

### Step 2: Install http-server
`http-server` is a simple, zero-configuration command-line HTTP server. Install it globally using npm:

```bash
npm install -g http-server
```

- **Windows**: Run in PowerShell or Command Prompt as Administrator if needed.
- **Mac**: Run in Terminal.

Verify installation:
```bash
http-server --version
```

## Running the Application

### Step 1: Navigate to the Project Directory
Open your terminal/command prompt and navigate to the project folder:

- **Windows** (PowerShell):
  ```powershell
  cd C:\path\to\your\project\ava-tester-v2\ava-output
  ```

- **Mac** (Terminal):
  ```bash
  cd /path/to/your/project/ava-tester-v2/ava-output
  ```

### Step 2: Start the Local Server
Run the HTTP server on port 3000 (or any available port):

```bash
http-server -p 3000
```

- **Windows**: The server will start and display output in PowerShell.
- **Mac**: The server will start and display output in Terminal.

You should see output like:
```
Starting up http-server, serving ./
Available on:
  http://127.0.0.1:3000
  http://192.168.x.x:3000  (if on a network)
Hit CTRL+C to stop the server
```

### Step 3: Open in Browser
Open your web browser and navigate to:
```
http://localhost:3000
```

Or click the link provided in the terminal output.

### Step 4: Grant Permissions
When the page loads:
- Allow microphone access when prompted by the browser.
- The app will attempt to connect to the AVA backend WebSocket.

## Usage

1. **Connect**: The app connects automatically to `wss://ava-spain-test.azurewebsites.net/`.
2. **Approach Interaction**: Click the "Approach" button to begin a session.
3. **Speak**: Speak into your microphone. The app detects voice automatically and streams audio.
4. **Receive Responses**: AVA's responses appear in the chat interface.
5. **Leave Interaction**: Click "Leave" to stop the session.
6. **Monitor**: Use the debug logs and metrics panel for troubleshooting.

### UI Elements
- **Chat Box**: Displays conversation history.
- **Approach/Leave Buttons**: Control interaction state.
- **Status Dot**: Shows connection status (green=connected, red=disconnected).
- **Metrics**: Displays sent/received messages, audio chunks, and session duration.
- **Debug Logs**: Real-time logs for events and errors.

## Troubleshooting

### Common Issues

- **Microphone Not Working**:
  - Ensure microphone permissions are granted in browser settings.
  - Check that no other app is using the microphone.
  - Try refreshing the page and re-granting permissions.

- **WebSocket Connection Failed**:
  - Verify internet connection.
  - Check browser console for errors (F12 > Console).
  - Ensure the AVA backend is online.

- **Audio Not Streaming**:
  - Confirm interaction is started (click "Start").
  - Speak clearly; VAD requires sufficient volume (RMS > 0.02).
  - Check if "AVA is thinking" indicator is active (audio is blocked during thinking).

- **http-server Not Found**:
  - Reinstall `http-server`: `npm install -g http-server`.
  - Ensure Node.js and npm are in your PATH.

- **Port 3000 In Use**:
  - Use a different port: `http-server -p 3001`.
  - Kill conflicting processes.


### Logs and Debugging
- Open browser DevTools (F12) to view console logs.
- The app logs all events in the debug panel and console.

## Architecture Overview

- **Frontend**: Vanilla JavaScript (ES6 modules), HTML5, CSS3.
- **APIs Used**: WebSocket, Web Audio, Speech Recognition.
- **Audio Format**: PCM16 at 16kHz, streamed in binary chunks.
- **Backend**: Connects to remote AVA server; no local backend required.

## Contributing

This is a testing tool for the AVA backend. For contributions:
- Ensure code follows ES6 standards.
- Test on multiple browsers.
- Update this README for any changes.