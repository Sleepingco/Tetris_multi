// Run only inside an isolated disposable app image. Use the real worker, ticker and socket protocol.
const { monitorEventLoopDelay } = require("node:perf_hooks");
const { readFileSync } = require("node:fs");
const { setTimeout: wait } = require("node:timers/promises");
const WebSocket = require("ws");
const assert = require("node:assert/strict");
const rooms = Number(process.argv[2]);
const seconds = Number(process.argv[3]);
assert(Number.isInteger(rooms) && rooms >= 1 && rooms <= 20 && seconds >= 5 && seconds <= 300);
assert(process.env.GAME_EVENT_STORAGE === "jsonl" && process.env.PORT === "5500");
const service = require("/app/dist/server/server/services/humanPlacementWorker.js");
const start = service.startPlacementWorker;
const latency = [];
const roundTrips = [];
const rejectedReasons = new Map();
let peakDepth = 0;
let failed = 0;
let worker;
service.startPlacementWorker = async path => {
    worker = await start(path);
    const select = worker.select;
    worker.select = async (...args) => {
        const at = performance.now();
        const result = select(...args);
        peakDepth = Math.max(peakDepth, worker.depth);
        try {
            return await result;
        } catch (error) {
            failed++;
            throw error;
        } finally {
            latency.push(performance.now() - at);
        }
    };
    return worker;
};
require("/app/dist/server/app.js");

function client(i) {
    const socket = new WebSocket("ws://127.0.0.1:5500/socket.io/?EIO=4&transport=websocket", {origin: "http://127.0.0.1:5500"});
    const send = (event, payload) => socket.send("42" + JSON.stringify([event, payload]));
    const stats = { socket, locks: 0, snapshots: 0, cnn: false, fallback: false, errors: 0 };
    let id;
    let roomId;
    let human;
    let seq = 0;
    const sent = new Map();
    let lastInput = 0;
    socket.onerror = () => stats.errors++;
    socket.onmessage = ({data}) => {
        if (data.startsWith("0")) return socket.send("40" + JSON.stringify({protocolVersion: 2, nickname: "Load" + i}));
        if (data === "2") return socket.send("3");
        if (data.startsWith("44")) stats.errors++;
        if (!data.startsWith("42")) return;
        const [event, value] = JSON.parse(data.slice(2));
        if (event === "session:ready") {
            id = value.playerId;
            send("room:create", {mode: "pve", aiPolicy: "human_imitation_cnn", aiDifficulty: "normal"});
        } else if (event === "room:result") {
            if (!value.ok) return stats.errors++;
            if (!roomId) {
                roomId = value.room.roomId;
                send("room:start", {roomId});
            } else send("game:join", {roomId});
        } else if (event === "pve:ai-policy") {
            if (value.policyUsed === "human_imitation_cnn") stats.cnn = true;
            else stats.fallback = true;
        } else if (event === "game:authoritative:snapshot") {
            if (value.playerId === id) human = value.snapshot;
            else {
                stats.snapshots++;
                stats.locks = Math.max(stats.locks, value.snapshot.pieceIndex - 1);
            }
        } else if (event === "game:input:result") {
            const at = sent.get(value.clientSequence);
            if (at !== undefined) {
                roundTrips.push(performance.now() - at);
                sent.delete(value.clientSequence);
            }
            if (!value.ok) rejectedReasons.set(value.reason, (rejectedReasons.get(value.reason) ?? 0) + 1);
            if (value.ok) stats.inputs = (stats.inputs ?? 0) + 1;
            else stats.rejected = (stats.rejected ?? 0) + 1;
            if (value.snapshot) human = value.snapshot;
        }
    };
    stats.timer = setInterval(() => {
        if (!human?.activePiece || human.phase !== "playing" || socket.readyState !== 1) return;
        const {pieceType, rotation, col} = human.activePiece;
        const action = lastInput++ % 2 ? "move_left" : "move_right";
        sent.set(seq + 1, performance.now());
        send("game:input", {roomId, pieceIndex: human.pieceIndex, tick: human.tick, clientSequence: ++seq,
            action, expectedTransform: {pieceType, rotation, col: col + (action === "move_left" ? -1 : 1)}});
    }, 500);
    return stats;
}

async function run() {
    for (let i = 0; i < 100 && !worker?.available; i++) await wait(100);
    assert(worker?.available);
    await wait(150);
    const loop = monitorEventLoopDelay({resolution: 10});
    loop.enable();
    const cpu = process.cpuUsage();
    const at = performance.now();
    const players = Array.from({length: rooms}, (_, i) => client(i));
    await wait(seconds * 1000);
    const elapsed = performance.now() - at;
    const usage = process.cpuUsage(cpu);
    loop.disable();
    latency.sort((a, b) => a - b);
    roundTrips.sort((a, b) => a - b);
    const sum = key => players.reduce((total,p) => total + Number(p[key] ?? 0), 0);
    const percentile = (p, samples = latency) => Math.round(samples[Math.ceil(p * samples.length) - 1] * 10) / 10;
    console.log("RESULT", JSON.stringify({rooms, seconds, cnn: sum("cnn"), fallback: sum("fallback"),
        sustained: players.filter(p => p.cnn && !p.fallback && p.locks > 0).length,
        inputP95: percentile(.95, roundTrips), rejectedReasons: Object.fromEntries(rejectedReasons),
        errors: sum("errors"), failed, inputs: sum("inputs"), rejected: sum("rejected"), locks: sum("locks"),
        minLocks: Math.min(...players.map(p => p.locks)), requests: latency.length, peakDepth,
        p50: percentile(.5), p95: percentile(.95), max: percentile(1), loopP99: Math.round(loop.percentile(99)/1e6),
        cpuPercent: Math.round((usage.user + usage.system) / elapsed / 10),
        peakRssMiB: Math.ceil(process.resourceUsage().maxRSS / 1024),
        cgroupPeakMiB: Math.ceil(Number(readFileSync("/sys/fs/cgroup/memory.peak", "utf8"))/1048576)}));
    for (const p of players) {
        clearInterval(p.timer);
        p.socket.close();
    }
    process.kill(process.pid, "SIGTERM");
}
run().catch(error => { console.error(error); process.exit(1); });
