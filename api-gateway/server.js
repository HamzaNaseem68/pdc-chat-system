const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const multer = require('multer');
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');
const { performance } = require('perf_hooks');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Multer for audio uploads
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// gRPC Setup
const PROTO_PATH = path.join(__dirname, '../proto/chat.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true
});
const chatProto = grpc.loadPackageDefinition(packageDefinition).chat;

const translationClient = new chatProto.TranslationService('localhost:50051', grpc.credentials.createInsecure());
const audioClient = new chatProto.AudioService('localhost:50052', grpc.credentials.createInsecure());

// In-memory user sessions (simplified)
const userPreferences = {};

app.post('/api/user/language', (req, res) => {
    const { userId, targetLang } = req.body;
    userPreferences[userId] = targetLang;
    console.log(`User ${userId} set language to ${targetLang}`);
    res.json({ message: 'Language set successfully', targetLang });
});

app.post('/api/chat/text', (req, res) => {
    const { text, userId } = req.body;
    const targetLang = userPreferences[userId] || 'en';

    console.log(`[REST] Text Request: "${text}" -> ${targetLang}`);
    const start = performance.now();

    // Call gRPC Translation Service
    translationClient.TranslateText({ text: text, target_lang: targetLang }, (err, response) => {
        const end = performance.now();
        if (err) {
            console.error(err);
            return res.status(500).json({ error: 'Translation failed' });
        }

        console.log(`[REST] Text Response Time: ${(end - start).toFixed(2)}ms`);
        res.json({
            original: text,
            translated: response.translated_text,
            timeMs: (end - start).toFixed(2),
            method: 'gRPC'
        });
    });
});

app.post('/api/chat/audio', upload.single('audio'), (req, res) => {
    const userId = req.body.userId; // Multer parses body after file
    const targetLang = userPreferences[userId] || 'en';

    if (!req.file) {
        return res.status(400).json({ error: 'No audio file provided' });
    }

    const audioData = req.file.buffer;
    console.log(`[REST] Audio Request: ${audioData.length} bytes -> ${targetLang}`);

    const start = performance.now();

    // Call gRPC Audio Service
    audioClient.ProcessAudio({ audio_data: audioData, target_lang: targetLang }, (err, response) => {
        const end = performance.now();
        if (err) {
            console.error(err);
            return res.status(500).json({ error: 'Audio processing failed' });
        }

        const processedAudio = response.audio_data;
        console.log(`[REST] Audio Response Time: ${(end - start).toFixed(2)}ms`);

        res.json({
            message: 'Audio processed',
            originalSize: audioData.length,
            processedSize: processedAudio.length,
            audioBase64: processedAudio.toString('base64'),
            timeMs: (end - start).toFixed(2),
            method: 'gRPC'
        });
    });
});

app.listen(PORT, () => {
    console.log(`API Gateway running on port ${PORT}`);
});
