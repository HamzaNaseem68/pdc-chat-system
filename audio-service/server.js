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

function processAudio(call, callback) {
    const { audio_data, target_lang } = call.request; // audio_data is a Buffer
    const size = audio_data.length;
    console.log(`[AudioService] Received audio chunk of size: ${size} bytes for ${target_lang}`);

    // Simulate "processing" - e.g., slightly modify data or just echo it back as "dummy translation"
    // For lab: returning same bytes is valid per "dummy audio" requirement, or reverse them

    // Let's reverse the buffer to prove we touched it
    const processed = Buffer.from(audio_data).reverse();

    callback(null, { audio_data: processed });
}

function main() {
    const server = new grpc.Server();
    server.addService(chatProto.AudioService.service, { ProcessAudio: processAudio });

    const PORT = '0.0.0.0:50052';
    server.bindAsync(PORT, grpc.ServerCredentials.createInsecure(), () => {
        console.log(`Audio Service running on ${PORT}`);
        server.start();
    });
}

main();
