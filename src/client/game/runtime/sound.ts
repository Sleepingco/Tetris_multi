// =============================
// 페이지 공용 사운드 수명주기
// 모듈에 BGM과 사용자 설정을 보관하고, 현재 페이지에 맞는 음악과 버튼을 연결한다.
// 브라우저 autoplay 제한 때문에 첫 사용자 상호작용에서 재생을 다시 시도하며 cleanup으로 listener를 해제한다.
// =============================

const SOUND_KEY = "tetrisSoundEnabled"

type MusicTrack = { url: string; loopEnd: number };
type MusicSession = {
    track: MusicTrack;
    buffer: AudioBuffer | null;
    request: AbortController | null;
    voice: { source: AudioBufferSourceNode; gain: GainNode } | null;
};

// AAC 파일의 패딩을 제외한 반복 구간 길이로 끝점을 지정한다.
const lobbyMusic = { url: new URL("../../assets/sound/tetris_lobby_music.m4a", import.meta.url).href, loopEnd: 3_177_920 / 48_000 };
const gameMusic = { url: new URL("../../assets/sound/tetris_game_music.m4a", import.meta.url).href, loopEnd: 3_214_880 / 48_000 };

let soundEnabled = loadSoundPref()
let currentMusic: MusicSession | null = null;
let audioContext: AudioContext | null = null;
type SynthChannel = "landing" | "combat" | "lineClear";
const synthVoices = new Map<SynthChannel, { oscillator: OscillatorNode; gain: GainNode }>();
const toggleButtons = new Set<HTMLButtonElement>()
const toggleButtonHandlers = new WeakMap<HTMLButtonElement, (event: MouseEvent) => void>()

/**
  * 현재 음악을 로비 BGM으로 바꾸고 저장된 설정, 토글 버튼, autoplay 재시도를 연결한다.
  * 반환한 cleanup은 React effect 정리나 pagehide에서 호출한다.
  */
export function initLobbySound(toggleBtn: HTMLButtonElement | null): () => void {
    return initSound(lobbyMusic, toggleBtn, true);
}

/**
  * 현재 음악을 게임 BGM으로 바꾸고 저장된 설정과 토글 버튼을 연결한다.
  * 게임 키 입력은 별도 input listener가 처리하므로 autoplay 재시도는 click만 등록한다.
  */
export function initGameSound(toggleBtn: HTMLButtonElement | null): () => void {
    return initSound(gameMusic, toggleBtn, false);
}

function initSound(track: MusicTrack, toggleBtn: HTMLButtonElement | null, includeKeyboard: boolean): () => void {
    stopMusic(currentMusic);
    const music: MusicSession = { track, buffer: null, request: null, voice: null };
    currentMusic = music;
    const cleanupToggle = registerToggle(toggleBtn);
    applySoundSetting(soundEnabled, { initial: true });
    const cleanupAutoplayRetry = registerAutoplayRetry(includeKeyboard);
    return () => {
        cleanupAutoplayRetry();
        cleanupToggle();
        if (currentMusic !== music) return;
        stopMusic(music);
        music.buffer = null;
        currentMusic = null;
        stopSoundEffects();
        if (audioContext) void audioContext.close().catch(() => {});
        audioContext = null;
    };
}

/**
  * 현재 BGM 재생을 비동기로 요청한다.
  * 브라우저가 사용자 상호작용 전 재생을 막아도 게임 실행을 실패시키지 않는다.
  */
export function tryPlayMusic(): void {
    void attemptMusicPlayback();
}

function getAudioContext(): AudioContext | null {
    if (typeof AudioContext === "undefined") return null;
    try {
        return audioContext ??= new AudioContext();
    } catch {
        return null;
    }
}

/** 새 착지 음원 준비 전 사용하며, 이전 타격음을 끊어 연속 입력의 음량 누적을 막는다. */
export function playHardDropSfx(): void {
    playSynthSfx("landing", "triangle", 180, 55, 0.12, 0.12);
}

/** 전용 공격 음원 준비 전 사용하는 짧은 전송·수신·적용 합성음이다. */
export function playCombatSfx(kind: "send" | "receive" | "impact"): void {
    if (kind === "send") playSynthSfx("combat", "triangle", 650, 1600, 0.22, 0.196);
    if (kind === "receive") playSynthSfx("combat", "triangle", 1000, 420, 0.18, 0.168);
    if (kind === "impact") playSynthSfx("combat", "triangle", 320, 100, 0.22, 0.224);
}

/** 삭제한 줄 수에 따라 음높이와 음량이 커지는 짧은 상승음을 재생한다. */
export function playLineClearSfx(lines = 1): void {
    const strength = Math.max(1, Math.min(4, Number.isFinite(lines) ? lines : 1));
    const startFrequency = 540 + strength * 55;
    playSynthSfx("lineClear", "sine", startFrequency, startFrequency * 1.55, 0.15, (0.14 + strength * 0.035) * 0.9);
}

function playSynthSfx(
    channel: SynthChannel,
    waveform: OscillatorType,
    startFrequency: number,
    endFrequency: number,
    duration: number,
    volume: number,
): void {
    if (!soundEnabled) return;
    const context = getAudioContext();
    if (!context) return;
    if (context.state !== "running") void context.resume().catch(() => {});
    if (context.state !== "running") return;
    stopSynthVoice(channel);
    try {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const now = context.currentTime;
        oscillator.type = waveform;
        oscillator.frequency.setValueAtTime(startFrequency, now);
        oscillator.frequency.exponentialRampToValueAtTime(endFrequency, now + duration);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(volume, now + 0.005);
        // 전투음은 짧게 음량을 유지해 BGM과 착지음에 묻히지 않게 한다.
        if (channel === "combat") gain.gain.setValueAtTime(volume, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        oscillator.connect(gain);
        gain.connect(context.destination);
        const voice = { oscillator, gain };
        synthVoices.set(channel, voice);
        oscillator.onended = () => {
            oscillator.disconnect();
            gain.disconnect();
            if (synthVoices.get(channel) === voice) synthVoices.delete(channel);
        };
        oscillator.start(now);
        oscillator.stop(now + duration + 0.01);
    } catch {
        stopSynthVoice(channel);
    }
}

function stopSynthVoice(channel: SynthChannel): void {
    const voice = synthVoices.get(channel);
    if (!voice) return;
    synthVoices.delete(channel);
    try { voice.oscillator.stop(); } catch {}
    voice.oscillator.disconnect();
    voice.gain.disconnect();
}

function stopSoundEffects(): void {
    for (const channel of synthVoices.keys()) stopSynthVoice(channel);
}

/**
  * 자동재생이 차단된 경우 사용자 상호작용에서 BGM을 다시 시도한다.
  * 실제 재생에 성공한 뒤에만 리스너를 제거한다.
  */
function registerAutoplayRetry(includeKeyboard: boolean): () => void {
    if (!soundEnabled) return () => {}

    let listening = true
    const cleanup = () => {
        if (!listening) return
        listening = false
        document.removeEventListener("click", retry)
        if (includeKeyboard) document.removeEventListener("keydown", retry)
    }
    const retry = (event: Event) => {
        if (!event.isTrusted || !soundEnabled) return
        void attemptMusicPlayback().then(playing => {
            if (playing) cleanup()
        })
    }

    document.addEventListener("click", retry)
    if (includeKeyboard) document.addEventListener("keydown", retry)
    return cleanup
}

async function attemptMusicPlayback(): Promise<boolean> {
    const music = currentMusic;
    if (!soundEnabled || !music || globalThis.navigator?.userActivation?.hasBeenActive === false) return false;
    const context = getAudioContext();
    if (!context) return false;

    let request: AbortController | null = null;
    try {
        if (context.state !== "running") await context.resume();
        if (music !== currentMusic || !soundEnabled || context.state !== "running") return false;
        if (music.voice) return true;
        if (music.request) return false;

        request = new AbortController();
        music.request = request;
        if (!music.buffer) {
            const response = await fetch(music.track.url, { signal: request.signal });
            if (!response.ok) return false;
            const buffer = await context.decodeAudioData(await response.arrayBuffer());
            if (request.signal.aborted) return false;
            music.buffer = buffer;
        }
        if (context.state !== "running") return false;
        const source = context.createBufferSource();
        const gain = context.createGain();
        music.voice = { source, gain };
        source.buffer = music.buffer;
        source.loop = true;
        source.loopEnd = Math.min(music.track.loopEnd, music.buffer.duration);
        gain.gain.value = 0.1;
        source.connect(gain);
        gain.connect(context.destination);
        source.start();
        updateToggleButtons();
        return true;
    } catch {
        if (request && music.request === request) stopMusic(music);
        return false;
    } finally {
        if (request && music.request === request) music.request = null;
    }
}

function stopMusic(music: MusicSession | null): void {
    if (!music) return;
    music.request?.abort();
    music.request = null;
    const voice = music.voice;
    music.voice = null;
    if (!voice) return;
    try { voice.source.stop(); } catch {}
    voice.source.disconnect();
    voice.gain.disconnect();
}

/**
  * localStorage에서 사운드 활성화 여부를 읽는다.
  * - 저장값이 없으면 기본값으로 `true`를 사용한다.
  */
function loadSoundPref(): boolean {
    const saved = localStorage.getItem(SOUND_KEY)
    return saved === null ? true : saved === "true"
}

/**
  * 한 페이지의 토글 버튼을 전역 사운드 설정에 연결한다.
  * 같은 버튼을 다시 등록해도 listener를 중복 추가하지 않으며 cleanup은 여러 번 호출해도 안전하다.
  */
function registerToggle(toggleBtn: HTMLButtonElement | null): () => void {
    if (!toggleBtn) return () => {}
    if (toggleButtonHandlers.has(toggleBtn)) {
        return () => unregisterToggle(toggleBtn)
    }

    cleanupDetachedToggleButtons()
    toggleButtons.add(toggleBtn)
    const onClick = (event: MouseEvent) => {
        event.stopPropagation()
        if (soundEnabled && !currentMusic?.voice) {
            tryPlayMusic()
            return
        }
        applySoundSetting(!soundEnabled)
    }
    toggleButtonHandlers.set(toggleBtn, onClick)
    toggleBtn.addEventListener("click", onClick)
    return () => unregisterToggle(toggleBtn)
}

function unregisterToggle(toggleBtn: HTMLButtonElement): void {
    const handler = toggleButtonHandlers.get(toggleBtn)
    if (!handler) return

    toggleBtn.removeEventListener("click", handler)
    toggleButtonHandlers.delete(toggleBtn)
    toggleButtons.delete(toggleBtn)
}

function cleanupDetachedToggleButtons(): void {
    toggleButtons.forEach((btn) => {
        if (!btn.isConnected) unregisterToggle(btn)
    })
}

function updateToggleButtons(): void {
    const playing = soundEnabled && Boolean(currentMusic?.voice)
    toggleButtons.forEach(btn => {
        btn.textContent = playing ? "사운드 끄기" : "사운드 켜기"
        btn.setAttribute("aria-pressed", String(playing))
    })
}

/**
  * `soundEnabled`를 메모리와 localStorage에 반영하고 현재 BGM 재생을 동기화한다.
  * 버튼은 저장 설정이 아니라 실제 재생 성공 여부를 표시한다.
  */
function applySoundSetting(
    enabled: boolean,
    { initial = false }: { initial?: boolean } = {},
): void {
    cleanupDetachedToggleButtons()
    soundEnabled = enabled
    if (!enabled) {
        stopMusic(currentMusic);
        stopSoundEffects();
    }
    if (!initial) {
        localStorage.setItem(SOUND_KEY, String(enabled))
    }

    updateToggleButtons();
    if (enabled) tryPlayMusic();
}
