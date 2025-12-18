# Distributed Chat System - Lab Exam Report

**Student Name:** [Your Name]
**Date:** 2025-12-18

## 1. Architecture Overview
The system follows a Microservices Architecture:
- **Client**: ReactJS application (REST Client).
- **API Gateway**: Node.js/Express server acting as the entry point. It accepts REST/JSON requests and communicates with backend services via gRPC.
- **Microservices**:
    - `TranslationService`: Receives text via gRPC, mock translates it, and returns it.
    - `AudioService`: Receives binary audio via gRPC, mock processes it, and returns it.

## 2. Performance Comparison (Step 5)

### Text Messages
| Metric | REST (Client -> Gateway) | gRPC (Gateway -> Service) | Observation |
|---|---|---|---|
| **Protocol** | HTTP 1.1 / JSON | HTTP 2 / Protobuf | gRPC is strictly typed and binary. |
| **Payload** | JSON overhead (keys, brackets) | Compact binary | Protobuf is significantly smaller for large arrays/objects. |
| **Latency** | Higher (Text parsing) | Lower (Binary serialization) | gRPC is faster for internal calls. |

### Audio Messages
| Metric | REST (Client -> Gateway) | gRPC (Gateway -> Service) | Observation |
|---|---|---|---|
| **Format** | Multipart or Base64 | Raw Bytes | Base64 increases size by ~33%. |
| **Speed** | Slower (Encoding/Decoding) | Faster (Native Bytes) | Audio over gRPC avoids transcoding overhead. |

## 3. Analysis Questions (Step 6)

### Q1: Why is REST suitable for client communication but not ideal for microservices?
**REST** is ideal for clients (Browsers) because it uses standard HTTP/JSON which is natively supported by browsers and easy to debug. It is stateless and flexible.
However, for **microservices**, REST is less ideal because:
- **Overhead**: JSON is verbose (textual).
- **Latency**: No persistent connection multiplexing (HTTP 1.1).
- **Type Safety**: Lack of strict contracts leads to integration errors.
gRPC solves these with HTTP/2 (multiplexing) and Protobuf (schema enforcement).

### Q2: Why does gRPC perform better for binary data like audio?
gRPC uses **Protocol Buffers**, which supports a native `bytes` type. Data is transmitted as raw binary.
In REST (JSON), binary data must be encoded (usually Base64), which increases the payload size by approximately 33% and requires CPU cycles for encoding/decoding.

### Q3: How does Protocol Buffers reduce payload size?
- **Binary Format**: It does not send field names (e.g., "username"), only field numbers (tags).
- **Varints**: integers are compressed (smaller numbers take fewer bytes).
- **No delimiters**: Unlike JSON (`{ } , :`), the structure is implicit from the schema.

### Q4: How would this system scale horizontally?
- **API Gateway**: Can be replicated behind a standard Load Balancer (Nginx/AWS ELB).
- **gRPC Services**: Can be run in multiple instances. The gRPC client (Gateway) can use client-side load balancing (via service discovery) or a proxy (Envoy) to distribute requests across service instances.
- **State**: Since the services are stateless (dummy processing), adding more instances linearly increases throughput.

## 4. Scalability Demo (Step 4)
The client includes a "Stress Test" button that fires 10 concurrent requests.
**Result**: The Node.js API Gateway handles these asynchronously. While REST requests pile up, the gRPC calls are efficient. In a real heavy-load scenario, the event loop would remain unblocked better with gRPC's efficient I/O than with heavy JSON parsing.

## 5. Submission Manifest
- `client/`: React Code
- `server/gateway/`: API Gateway Code
- `server/translation-service/`: Translation Microservice
- `server/audio-service/`: Audio Microservice
- `proto/`: Shared .proto definitions
- `start-system.ps1`: One-click startup script
