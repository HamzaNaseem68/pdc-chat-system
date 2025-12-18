import { useState, useEffect, useRef } from 'react'
import axios from 'axios'
import './App.css'

function App() {
    const [userId, setUserId] = useState('');
    const [targetLang, setTargetLang] = useState('es');
    const [textInput, setTextInput] = useState('');

    // Last Transaction Stats - Manage exclusive display
    const [activeDisplay, setActiveDisplay] = useState('idle'); // 'text', 'audio', 'idle'
    const [lastTextResult, setLastTextResult] = useState(null);
    const [lastAudioResult, setLastAudioResult] = useState(null);
    const [consoleLogs, setConsoleLogs] = useState([]);

    // Audio State
    const [recording, setRecording] = useState(false);
    const [micPermission, setMicPermission] = useState(null);
    const mediaRecorderRef = useRef(null);
    const audioChunksRef = useRef([]);

    useEffect(() => {
        const randomId = 'user_' + Math.floor(Math.random() * 1000);
        setUserId(randomId);
        axios.post('http://localhost:3000/api/user/language', { userId: randomId, targetLang: 'es' })
            .catch(err => console.error(err));

        addLog(`System Initialized. User ID: ${randomId}`);

        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
            navigator.mediaDevices.getUserMedia({ audio: true })
                .then(() => setMicPermission('granted'))
                .catch(() => setMicPermission('denied'));
        } else {
            setMicPermission('unsupported');
        }
    }, []);

    const addLog = (msg) => {
        const time = new Date().toLocaleTimeString();
        setConsoleLogs(prev => [`[${time}] ${msg}`, ...prev.slice(0, 4)]);
    };

    const handleLangChange = async (e) => {
        const lang = e.target.value;
        setTargetLang(lang);
        try {
            await axios.post('http://localhost:3000/api/user/language', { userId, targetLang: lang });
            addLog(`Target Language set to: ${lang}`);
        } catch (err) {
            console.error(err);
        }
    };

    const sendText = async () => {
        if (!textInput.trim()) return;
        addLog(`Sending Text Request: "${textInput}"...`);

        // Clear previous audio result to prevent overlap
        setLastAudioResult(null);
        setActiveDisplay('text');

        const start = performance.now();
        try {
            const res = await axios.post('http://localhost:3000/api/chat/text', { text: textInput, userId });
            const end = performance.now();
            const latency = (end - start).toFixed(2);

            setLastTextResult({
                original: textInput,
                translated: res.data.translated,
                latency: latency,
                jsonOverhead: 'HIGH',
                protoOverhead: 'LOW'
            });
            addLog(`Text Translated in ${latency}ms`);
            setTextInput('');
        } catch (err) {
            console.error("Failed to send message", err);
            addLog("Error sending text message");
        }
    };

    const startRecording = async () => {
        if (recording) return;

        // Clear previous text result to prevent overlap
        setLastTextResult(null);
        setActiveDisplay('audio_recording');

        try {
            addLog("Microphone Active. Recording...");
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

            const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
            const options = mimeType ? { mimeType } : {};

            mediaRecorderRef.current = new MediaRecorder(stream, options);
            audioChunksRef.current = [];
            mediaRecorderRef.current.ondataavailable = (event) => {
                if (event.data.size > 0) audioChunksRef.current.push(event.data);
            };

            mediaRecorderRef.current.start();
            setRecording(true);
        } catch (err) {
            console.error("Error accessing microphone:", err);
            addLog(`Mic Error: ${err.message}`);
            setMicPermission('denied');
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            mediaRecorderRef.current.stop();
            setRecording(false);
            addLog("Stopped Recording. Sending...");
            setTimeout(sendAudio, 200);
            mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
        }
    };

    const sendAudio = async () => {
        if (audioChunksRef.current.length === 0) {
            addLog("Error: No audio data recorded.");
            return;
        }

        addLog(`Encoding ${audioChunksRef.current.length} chunks...`);
        setActiveDisplay('audio_processing');

        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const formData = new FormData();
        formData.append('audio', audioBlob, 'voice.webm');
        formData.append('userId', userId);

        const start = performance.now();
        try {
            const res = await axios.post('http://localhost:3000/api/chat/audio', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            const end = performance.now();
            const latency = (end - start).toFixed(2);

            const audioSrc = `data:audio/webm;base64,${res.data.audioBase64}`;
            setLastAudioResult({
                originalSize: res.data.originalSize,
                processedSize: res.data.processedSize,
                latency: latency,
                src: audioSrc
            });
            setActiveDisplay('audio_result');
            addLog(`Audio Processed in ${latency}ms`);
        } catch (err) {
            console.error("Failed to send audio", err);
            addLog("Error processing audio");
        }
    };

    return (
        <div className="dashboard-wrapper">
            <div className="dashboard-container">
                <header>
                    <div>
                        <h1>Distributed Chat System</h1>
                        <h2 className="subtitle">MICROSERVICE PERFORMANCE MONITOR (GRPC VS REST)</h2>
                    </div>
                    <div className="user-info">ID: {userId}</div>
                </header>

                <div className="main-grid">
                    {/* Text Service Card */}
                    <div className="card text-card">
                        <div className="card-header">
                            <span className="icon">💬</span>
                            <h3>Text Service</h3>
                        </div>

                        <div className="card-body">
                            <div className="control-group">
                                <label>INPUT MESSAGE</label>
                                <input
                                    type="text"
                                    value={textInput}
                                    onChange={e => setTextInput(e.target.value)}
                                    placeholder="Enter text..."
                                    onKeyDown={e => e.key === 'Enter' && sendText()}
                                />
                            </div>

                            <div className="control-group">
                                <label>LANGUAGE TARGET</label>
                                <select value={targetLang} onChange={handleLangChange}>
                                    <option value="es">Spanish (es)</option>
                                    <option value="fr">French (fr)</option>
                                    <option value="ur">Urdu (ur)</option>
                                </select>
                            </div>

                            <div className="action-row">
                                <button className="primary-btn pulse-glow" onClick={sendText}>
                                    TRANSLATE VIA GRPC
                                </button>
                            </div>

                            <div className="metrics-row">
                                <div className="metric">
                                    <span className="label">LATENCY</span>
                                    <span className="value">{lastTextResult ? `${lastTextResult.latency} ms` : '--'}</span>
                                </div>
                                <div className="metric">
                                    <span className="label">PROTO SIZE</span>
                                    <span className="value compact">~45 B</span>
                                </div>
                                <div className="metric">
                                    <span className="label">REST JSON</span>
                                    <span className="value bad">High</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Audio Service Card */}
                    <div className="card audio-card">
                        <div className="card-header">
                            <span className="icon">🎙️</span>
                            <h3>Audio Service</h3>
                        </div>

                        <div className="card-body">
                            <div className="control-group">
                                <label>BINARY SOURCE</label>
                                <div className="file-dummy">
                                    {micPermission === 'denied' && <span style={{ color: 'red' }}>Mic Permission Denied!</span>}
                                    {micPermission === 'granted' && !recording && "Microphone Ready"}
                                    {recording && <span className="recording-text">● Recording in Progress...</span>}
                                </div>
                            </div>

                            <div className="control-group">
                                <label>TRANSCODER TARGET</label>
                                <select disabled><option>Audio Server (gRPC)</option></select>
                            </div>

                            <div className="action-row">
                                <button
                                    className={`primary-btn ${recording ? 'recording' : ''}`}
                                    onMouseDown={startRecording} onMouseUp={stopRecording}
                                    onMouseLeave={stopRecording}
                                    onTouchStart={startRecording}
                                    onTouchEnd={stopRecording}
                                    onContextMenu={(e) => e.preventDefault()}
                                    style={{ userSelect: 'none', WebkitUserSelect: 'none' }}
                                >
                                    <span style={{ fontSize: '1.2rem', marginRight: '10px' }}>
                                        {recording ? '⏺' : '🎤'}
                                    </span>
                                    {recording ? 'RELEASE TO SEND' : 'HOLD MIC TO RECORD'}
                                </button>
                            </div>

                            <div className="metrics-row">
                                <div className="metric">
                                    <span className="label">LATENCY</span>
                                    <span className="value">{lastAudioResult ? `${lastAudioResult.latency} ms` : '--'}</span>
                                </div>
                                <div className="metric">
                                    <span className="label">PAYLOAD</span>
                                    <span className="value">{lastAudioResult ? `${(lastAudioResult.originalSize / 1024).toFixed(1)} KB` : '--'}</span>
                                </div>
                                <div className="metric">
                                    <span className="label">EFFICIENCY</span>
                                    <span className="value good">Binary</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Bottom Console */}
                <div className="console-section">
                    <div className="console-header">
                        <span className="icon">🚀</span>
                        <h3>Real-time Analysis Console</h3>
                    </div>

                    <div className="console-grid">
                        <div className="console-col left-col">
                            <label>TRANSLATED RESPONSE / AUDIO STATUS</label>
                            <div className="response-display">

                                {/* EXCLUSIVE DISPLAY LOGIC */}
                                {activeDisplay === 'text' && lastTextResult && (
                                    <div className="text-res">
                                        <span className="original">"{lastTextResult.original}"</span>
                                        <span className="arrow">➔</span>
                                        <span className="translated">{lastTextResult.translated}</span>
                                    </div>
                                )}

                                {activeDisplay === 'audio_result' && lastAudioResult && (
                                    <div className="audio-res">
                                        <div style={{ marginBottom: '10px' }}>Audio Processed ({lastAudioResult.processedSize} bytes)</div>
                                        <audio controls src={lastAudioResult.src} autoPlay />
                                    </div>
                                )}

                                {activeDisplay === 'audio_recording' && (
                                    <div className="status-msg">🎤 Recording Audio...</div>
                                )}

                                {activeDisplay === 'audio_processing' && (
                                    <div className="status-msg">⚙️ Processing via gRPC...</div>
                                )}

                                {activeDisplay === 'idle' && <span className="placeholder">Awaiting Data...</span>}
                            </div>
                        </div>

                        <div className="console-col right-col">
                            <div className="comp-table-container">
                                <h4>PDC ARCHITECTURE COMPARISON</h4>
                                <table className="comp-table">
                                    <thead>
                                        <tr>
                                            <th>Metric</th>
                                            <th>REST</th>
                                            <th>gRPC</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr>
                                            <td>Format</td>
                                            <td className="bad">JSON</td>
                                            <td className="good">Protobuf</td>
                                        </tr>
                                        <tr>
                                            <td>Overhead</td>
                                            <td className="bad">High</td>
                                            <td className="good">Low</td>
                                        </tr>
                                        <tr>
                                            <td>Contract</td>
                                            <td className="neutral">Loose</td>
                                            <td className="good">Strict</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            <div className="log-window-wrapper">
                                <label>SYSTEM LOGS</label>
                                <div className="log-window">
                                    {consoleLogs.map((log, i) => <div key={i}>{log}</div>)}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default App
