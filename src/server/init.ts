// =============================
// 서버 조립 진입점
// HTTP 보안, 정적 파일, Socket.IO를 조립한다. room이나 게임 상태는 이 파일이 소유하지 않는다.
// =============================
import express from "express";
import type { Request, Response } from "express";
import { createServer } from "node:http";
import * as path from "node:path";
import { Server } from "socket.io";
import { createHttpSecurityHeaders } from "./httpSecurity.js";
import { createServerShutdown } from "./serverShutdown.js";
import { startPlacementWorker, type PlacementWorker } from "./services/humanPlacementWorker.js";
import { loadHumanImitationModel } from "./services/humanImitationModel.js";
import { BUFFER_GAMEPLAY_RULES_VERSION } from "../shared/gameplayLogContext.js";
import {
    createRuntimeEventStorage,
    POSTGRES_RUNTIME_DRAIN_TIMEOUT_MS,
    resolveGameEventStorageMode,
} from "./services/runtimeEventStorage.js";
import { registerSocketHandlers } from "./sockets/index.js";
import { createSocketServerOptions } from "./socketSecurity.js";

const app = express()
app.disable("x-powered-by")
const server = createServer(app)
const socketServer = new Server(server, createSocketServerOptions())
const securityHeaders = createHttpSecurityHeaders()
// Express보다 먼저 실행해 정상 응답과 오류 응답 모두 같은 보안 헤더에서 시작하게 한다.
server.prependListener("request", (_request, response) => {
    Object.entries(securityHeaders).forEach(([name, value]) => response.setHeader(name, value))
})
const PORT = process.env.PORT || 5500
const STATIC_ROOT = path.join(__dirname, "..", "..", "client")
// Vite는 내용이 바뀌면 파일 이름의 hash도 바꾼다. HTML과 og-image처럼 이름이 고정된 파일은 해당하지 않는다.
const HASHED_ASSET = /\/assets\/.+-[\w-]{8}\.\w+$/
const production = process.env.NODE_ENV === "production";
const productionCnn = production && process.env.PVE_CNN_ENABLED === "1";
const modelPath = production
    ? (productionCnn ? "/run/tetris-models/model.json" : undefined)
    : process.env.PVE_HUMAN_IMITATION_LOCAL_MODEL_PATH?.trim();
const cnnPath = productionCnn ? "/run/tetris-models/weights.f32" : modelPath && process.env.PVE_HUMAN_IMITATION_CNN_PATH?.trim();
let cnn: PlacementWorker | undefined;

app.get("/_features/human-imitation", (_request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.end(JSON.stringify({ enabled: production ? Boolean(cnn?.available) : Boolean(modelPath), ...(cnn?.available && {cnn: true}) }));
});
app.use(express.static(STATIC_ROOT, {
    redirect: false,
    setHeaders(response, filePath) {
        if (HASHED_ASSET.test(filePath)) response.setHeader("Cache-Control", "public, max-age=31536000, immutable")
    },
}))
app.get("/", (_request, response) => {
    response.sendFile("pages/index.html", { root: STATIC_ROOT })
})
app.use((request: Request, response: Response) => {
    response.statusCode = 404
    // 브라우저의 페이지 이동에만 안내 화면을 보내고 asset·API 요청은 짧은 text로 끝낸다.
    if (request.accepts(["text", "html"]) === "html") {
        response.sendFile("pages/404.html", { root: STATIC_ROOT })
        return
    }
    response.setHeader("Content-Type", "text/plain; charset=utf-8")
    response.end("Not Found")
})
app.use((error: unknown, _request: Request, response: Response, _next: unknown) => {
    const errorStatus = error && typeof error === "object"
        ? ("statusCode" in error ? error.statusCode : "status" in error ? error.status : undefined)
        : undefined
    response.statusCode = typeof errorStatus === "number" && errorStatus >= 400 && errorStatus <= 599
        ? errorStatus
        : 500
    response.removeHeader("Content-Security-Policy")
    response.removeHeader("Content-Security-Policy-Report-Only")
    Object.entries(securityHeaders).forEach(([name, value]) => response.setHeader(name, value))
    // 정적 파일 전송 중에 실패하면 이미 정해진 장기 cache 설정이 오류 응답에 남지 않게 한다.
    response.setHeader("Cache-Control", "no-store")
    response.setHeader("Content-Type", "text/plain; charset=utf-8")
    response.end("Request Failed")
})

async function closeSocketAndHttp(): Promise<void> {
    await socketServer.close()
    if (!server.listening) return
    await new Promise<void>((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve())
    })
}

async function startServer(): Promise<void> {
    if (!production && modelPath && resolveGameEventStorageMode(process.env) !== "jsonl") {
        throw new Error("LOCAL_IMITATION_REQUIRES_JSONL");
    }
    let frozen;
    if (modelPath && cnnPath) {
        try {
            frozen = await loadHumanImitationModel(modelPath, BUFFER_GAMEPLAY_RULES_VERSION);
            cnn = await startPlacementWorker(cnnPath);
        } catch (error) {
            if (!production) throw error;
            console.error("PVE_CNN_UNAVAILABLE");
        }
    }
    const loaded = frozen;
    const localHumanImitation = modelPath && (!production || cnn) ? {
        modelPath, cnn, eventTiming: true, recoverNoOpsByTurn: true, loopRecovery: true,
        loadModel: loaded ? async () => loaded : undefined,
    } : undefined;
    const eventStorage = await createRuntimeEventStorage()
    const disposeSocketHandlers = registerSocketHandlers(socketServer, {
        localHumanImitation,
        saveGameEventLog: eventStorage.saveGameEventLog,
        savePlacementDecisionLog: eventStorage.savePlacementDecisionLog,
    })
    const shutdown = createServerShutdown({
        rejectNewWrites: eventStorage.rejectNewWrites,
        stopEventProducers: () => {
            disposeSocketHandlers();
            void cnn?.close();
        },
        drainWrites: () => eventStorage.drain(POSTGRES_RUNTIME_DRAIN_TIMEOUT_MS),
        closePool: eventStorage.close,
        closeSocketAndHttp,
    })

    process.once("SIGTERM", () => {
        void shutdown()
            .then(() => {
                process.exitCode = 0
            })
            .catch(() => {
                process.exitCode = 1
            })
    })

    if (!production && localHumanImitation) {
        if (cnn) console.log("CNN P4 ready · http://127.0.0.1:" + PORT + "/pages/multiLobby.html");
        server.listen(Number(PORT), "127.0.0.1", () => console.log(`server is running 127.0.0.1:${PORT} (local AI preview)`));
    } else {
        server.listen(PORT, () => console.log(`server is running ${PORT}`));
    }
}

void startServer().catch(error => {
    const code = error instanceof Error && /^[A-Z0-9_]+$/.test(error.message)
        ? error.message
        : "SERVER_STARTUP_FAILED"
    console.error(code)
    process.exitCode = 1
})
