const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');

const PROTO_PATH = path.join(__dirname, '../proto/chat.proto');

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true
});

const chatProto = grpc.loadPackageDefinition(packageDefinition).chat;

// Hardcoded translations for demonstration
const translations = {
    'es': { 'hello': 'hola', 'world': 'mundo', 'how are you': 'cómo estás' },
    'fr': { 'hello': 'bonjour', 'world': 'monde', 'how are you': 'comment ça va' },
    'ur': { 'hello': 'salam', 'world': 'duniya', 'how are you': 'kese ho' }
};

function translateText(call, callback) {
    const { text, target_lang } = call.request;
    console.log(`[TranslationService] Received: "${text}" for target: ${target_lang}`);
    
    let translated = text;
    const lowerText = text.toLowerCase();
    
    // Simple word-by-word look up or append logic
    if (translations[target_lang] && translations[target_lang][lowerText]) {
        translated = translations[target_lang][lowerText];
    } else {
        // Fallback mechanic to show "translation" happened
        translated = `[${target_lang}] ${text}`;
    }

    callback(null, { translated_text: translated });
}

function main() {
    const server = new grpc.Server();
    server.addService(chatProto.TranslationService.service, { TranslateText: translateText });
    
    const PORT = '0.0.0.0:50051';
    server.bindAsync(PORT, grpc.ServerCredentials.createInsecure(), () => {
        console.log(`Translation Service running on ${PORT}`);
        server.start();
    });
}

main();
