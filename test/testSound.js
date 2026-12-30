const test = require("node:test");
const assert = require("node:assert/strict");

test("BGM 반복과 효과음 채널은 지연 로딩·무음·cleanup을 따른다", async (t) => {
    const originals = Object.fromEntries(["fetch", "AudioContext", "localStorage", "document"].map(key => [key, globalThis[key]]));
    const requests = [];
    const musicSources = [];
    const voices = [];
    const contexts = [];
    const values = new Map([["tetrisSoundEnabled", "false"]]);
    globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
    const documentListeners = new Map();
    globalThis.document = {
        addEventListener: (type, callback) => documentListeners.set(type, callback),
        removeEventListener: type => documentListeners.delete(type),
    };
    let audioAllowed = true;
    globalThis.fetch = async (url, { signal }) => {
        requests.push({ url, signal });
        return { ok: true, arrayBuffer: async () => new ArrayBuffer(0) };
    };
    let decode = async () => ({ duration: 67.029333 });
    const parameter = () => ({
        setValueAtTime(value) { this.startValue = value; },
        linearRampToValueAtTime(value) { this.linearTarget = value; },
        exponentialRampToValueAtTime() {},
    });
    globalThis.AudioContext = class {
        constructor() { this.state = audioAllowed ? "running" : "suspended"; this.resumeCalls = 0; this.currentTime = 0; this.destination = {}; contexts.push(this); }
        decodeAudioData() { return decode(); }
        createBufferSource() {
            const source = {
                connect(node) { this.gain = node.gain; }, disconnect() {},
                start() { this.started = true; }, stop() { this.stopped = true; },
            };
            musicSources.push(source);
            return source;
        }
        createOscillator() {
            const oscillator = {
                frequency: parameter(), connect(node) { this.gain = node.gain; }, disconnect() {}, start() {},
                immediateStops: 0,
                stop(time) { if (time === undefined) this.immediateStops++; },
            };
            voices.push(oscillator);
            return oscillator;
        }
        createGain() { return { gain: parameter(), connect() {}, disconnect() {} }; }
        resume() {
            this.resumeCalls++;
            if (audioAllowed) this.state = "running";
            return Promise.resolve();
        }
        close() { this.state = "closed"; return Promise.resolve(); }
    };
    t.after(() => Object.assign(globalThis, originals));
    const { initGameSound, tryPlayMusic, playHardDropSfx, playLineClearSfx, playCombatSfx } = await import("../src/client/game/runtime/sound.ts");
    const listeners = new Map();
    const button = {
        isConnected: true,
        setAttribute() {},
        addEventListener: (type, callback) => listeners.set(type, callback),
        removeEventListener: type => listeners.delete(type),
    };
    const cleanup = initGameSound(button);
    playHardDropSfx();
    ["send", "receive", "impact"].forEach(playCombatSfx);
    playLineClearSfx(4);
    assert.equal(voices.length, 0);
    assert.equal(requests.length, 0);

    listeners.get("click")({ stopPropagation() {} });
    tryPlayMusic();
    await new Promise(setImmediate);
    assert.equal(requests.length, 1);
    assert.match(requests[0].url, /tetris_game_music\.m4a$/);
    assert.equal(musicSources.length, 1);
    assert.equal(musicSources[0].started, true);
    assert.equal(musicSources[0].loop, true);
    assert.equal(musicSources[0].loopEnd, 3_214_880 / 48_000);
    assert.equal(musicSources[0].gain.value, 0.1);
    playHardDropSfx();
    playHardDropSfx();
    assert.equal(voices.length, 2);
    assert.equal(voices[0].immediateStops, 1);
    ["send", "receive", "impact"].forEach(playCombatSfx);
    assert.equal(voices.length, 5);
    assert.equal(voices[1].immediateStops, 0);
    assert.equal(voices.filter(voice => voice.immediateStops === 0).length, 2);
    playHardDropSfx();
    assert.equal(voices[4].immediateStops, 0);
    assert.equal(voices[1].immediateStops, 1);
    // 교체된 노드의 늦은 종료가 새 voice를 등록 해제하지 않아야 한다.
    voices[1].onended();
    playHardDropSfx();
    assert.equal(voices[5].immediateStops, 1);
    assert.equal(voices.filter(voice => voice.immediateStops === 0).length, 2);
    playLineClearSfx(1);
    const singleClear = voices.at(-1);
    assert.equal(voices.filter(voice => voice.immediateStops === 0).length, 3);
    playLineClearSfx(4);
    const fourLineClear = voices.at(-1);
    assert.equal(singleClear.immediateStops, 1);
    assert.equal(fourLineClear.type, "sine");
    assert.ok(fourLineClear.frequency.startValue > singleClear.frequency.startValue);
    assert.ok(fourLineClear.gain.linearTarget > singleClear.gain.linearTarget && fourLineClear.gain.linearTarget < 0.3);
    assert.equal(voices[4].immediateStops, 0);
    assert.equal(voices[6].immediateStops, 0);

    listeners.get("click")({ stopPropagation() {} });
    assert.equal(voices[4].immediateStops, 1);
    assert.equal(voices[6].immediateStops, 1);
    assert.equal(fourLineClear.immediateStops, 1);
    assert.equal(musicSources[0].stopped, true);
    playHardDropSfx();
    playLineClearSfx();
    playCombatSfx("send");
    assert.equal(voices.length, 9);
    assert.equal(musicSources.length, 1);
    listeners.get("click")({ stopPropagation() {} });
    await new Promise(setImmediate);
    assert.equal(requests.length, 1);
    assert.equal(musicSources.length, 2);
    playHardDropSfx();
    playCombatSfx("impact");
    playLineClearSfx();
    cleanup();
    assert.equal(voices[9].immediateStops, 1);
    assert.equal(voices[10].immediateStops, 1);
    assert.equal(voices[11].immediateStops, 1);
    assert.equal(musicSources[1].stopped, true);
    assert.equal(contexts[0].state, "closed");
    assert.equal(listeners.size, 0);

    audioAllowed = false;
    const cleanupBlockedSound = initGameSound(button);
    const blockedContext = contexts.at(-1);
    assert.equal(blockedContext.state, "suspended");
    const initialResumeCalls = blockedContext.resumeCalls;
    documentListeners.get("click")({ isTrusted: false });
    assert.equal(blockedContext.resumeCalls, initialResumeCalls);
    assert.equal(requests.length, 1);
    let finishDecode;
    decode = () => new Promise(resolve => { finishDecode = resolve; });
    audioAllowed = true;
    documentListeners.get("click")({ isTrusted: true });
    assert.equal(blockedContext.state, "running");
    assert.equal(blockedContext.resumeCalls, initialResumeCalls + 1);
    playCombatSfx("receive");
    assert.equal(voices.length, 13);
    await new Promise(setImmediate);
    assert.equal(requests.length, 2);
    cleanupBlockedSound();
    assert.equal(voices[12].immediateStops, 1);
    assert.equal(blockedContext.state, "closed");
    assert.equal(requests[1].signal.aborted, true);
    finishDecode({ duration: 67.029333 });
    await new Promise(setImmediate);
    assert.equal(musicSources.length, 2);
});
