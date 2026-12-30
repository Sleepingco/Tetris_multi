import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { RuntimeDisplayHandle } from "../runtime/displayBridge.ts";
import type { InputAction, InputController } from "../runtime/input.ts";

const tapSlop = 12;
const modeKey = "tetris:touchMode";
const modes = { auto: "자동", simple: "간단", full: "전체" };
type Preference = keyof typeof modes;
const commonButtons = [
    ["move_left", "왼쪽 이동", "←"], ["soft_drop", "소프트 드롭", "↓"],
    ["hard_drop", "하드 드롭", "DROP"], ["hold", "홀드", "HOLD"], ["move_right", "오른쪽 이동", "→"],
] as const;
const rotations = [
    ["rotate_ccw", "반시계 회전", "↺"], ["rotate", "시계 회전", "↻"],
] as const;
const fullButtons = [...commonButtons, ...rotations];

/** 터치 기기에서만 방향별 기본 배치를 적용하고 명시적인 선택은 페이지 간에 유지한다. */
export function useTouchMode() {
    const [preference, setPreference] = useState<Preference>(() => {
        try {
            const saved = localStorage.getItem(modeKey);
            if (saved === "simple" || saved === "full") return saved;
        } catch { /* 저장소 접근이 차단되어도 현재 페이지에서 선택할 수 있다. */ }
        return "auto";
    });
    const [touch, setTouch] = useState(() => matchMedia("(pointer: coarse)").matches);
    const [portrait, setPortrait] = useState(() => matchMedia("(orientation: portrait)").matches);
    useEffect(() => {
        const pointer = matchMedia("(pointer: coarse)");
        const direction = matchMedia("(orientation: portrait)");
        const update = () => {
            setTouch(pointer.matches);
            setPortrait(direction.matches);
        };
        pointer.addEventListener("change", update);
        direction.addEventListener("change", update);
        return () => {
            pointer.removeEventListener("change", update);
            direction.removeEventListener("change", update);
        };
    }, []);
    const mode = preference === "auto" ? (portrait ? "simple" : "full") : preference;
    const picker = touch && <>
        <button className="touch-mode" type="button" popoverTarget="touch-options"
            aria-label={`터치 조작 설정, 현재 ${modes[mode]} 조작`}>{modes[mode]} ▾</button>
        <section id="touch-options" popover="auto" aria-label="터치 조작 설정">
            <h2>터치 조작</h2>
            <div>
                {(["auto", "simple", "full"] as const).map(value =>
                    <button key={value} type="button" aria-pressed={preference === value}
                        onClick={event => {
                            setPreference(value);
                            try { localStorage.setItem(modeKey, value); }
                            catch { /* 현재 경기는 메모리에 남은 선택을 사용한다. */ }
                            event.currentTarget.closest("section")?.hidePopover();
                        }}>{modes[value]}</button>)}
            </div>
            <p>자동은 세로에서 간단, 가로에서 전체 조작을 사용합니다.</p>
            <p>간단 모드에서는 보드 왼쪽을 탭하면 ↺, 오른쪽을 탭하면 ↻ 방향으로 회전합니다. 전체 모드에서는 회전 버튼을 누르세요.</p>
            <p>← → 길게 눌러 연속 이동 · ↓ 빠르게 하강<br />HOLD 조각 교체 · DROP 즉시 고정</p>
            <button type="button" popoverTarget="touch-options" popoverTargetAction="hide">닫기</button>
        </section>
    </>;
    return { touch, mode, picker, layout: `${mode}-${portrait}` };
}

type TouchProps = {
    controller: InputController | null;
    display: Pick<RuntimeDisplayHandle, "getDisplaySnapshot" | "subscribeDisplay">;
    board: HTMLCanvasElement;
    mode: "simple" | "full";
};

/** 이동과 하강은 누르는 동안 반복한다. 보드 회전은 같은 영역에서 짧게 뗀 탭만 전달한다. */
export function TouchControls({ controller, display, board, mode }: TouchProps) {
    const snapshot = useSyncExternalStore(display.subscribeDisplay, display.getDisplaySnapshot);
    const pointers = useRef(new Map<number, InputAction>());
    const taps = useRef(new Map<number, { x: number; y: number; time: number }>());
    const [pressed, setPressed] = useState<Record<string, boolean>>({});
    const releasePointer = (id: number) => {
        if (!pointers.current.delete(id)) return;
        controller?.release(`pointer:${id}`);
        setPressed(Object.fromEntries([...pointers.current.values()].map(action => [action, true])));
    };
    useEffect(() => {
        const reset = () => {
            controller?.reset();
            pointers.current.clear();
            taps.current.clear();
            setPressed({});
        };
        const visibility = () => { if (document.hidden) reset(); };
        window.addEventListener("blur", reset);
        document.addEventListener("visibilitychange", visibility);
        return () => {
            reset();
            window.removeEventListener("blur", reset);
            document.removeEventListener("visibilitychange", visibility);
        };
    }, [controller]);
    const trigger = (action: InputAction) => {
        const source = `tap:${action}`;
        controller?.press(source, action);
        controller?.release(source);
    };
    const disabled = !controller || snapshot.paused || snapshot.phase === "gameOver";
    return <section className="touch-controls" aria-label="터치 조작" data-mode={mode}>
        {mode === "simple" && board.parentElement && createPortal(
            <div className="board-taps">
                {rotations.map(([action, label, symbol]) =>
                    <button key={action} type="button" disabled={disabled} aria-label={`보드 ${label}`}
                        onPointerDown={event => {
                            event.preventDefault();
                            if (event.button !== 0) return;
                            taps.current.set(event.pointerId, { x: event.clientX, y: event.clientY, time: event.timeStamp });
                        }}
                        onPointerMove={event => {
                            const start = taps.current.get(event.pointerId);
                            if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > tapSlop) {
                                taps.current.delete(event.pointerId);
                            }
                        }}
                        onPointerCancel={event => taps.current.delete(event.pointerId)}
                        onLostPointerCapture={event => taps.current.delete(event.pointerId)}
                        onPointerUp={event => {
                            const start = taps.current.get(event.pointerId);
                            taps.current.delete(event.pointerId);
                            if (!start || event.timeStamp - start.time > 350
                                || Math.hypot(event.clientX - start.x, event.clientY - start.y) > tapSlop) return;
                            const bounds = event.currentTarget.getBoundingClientRect();
                            if (event.clientX >= bounds.left && event.clientX < bounds.right
                                && event.clientY >= bounds.top && event.clientY < bounds.bottom) trigger(action);
                        }}
                        onClick={event => { if (event.detail === 0) trigger(action); }}>
                        <span aria-hidden="true">{symbol}<small>탭</small></span>
                    </button>)}
            </div>, board.parentElement)}
        <div className="touch-controls-buttons">
            {(mode === "simple" ? commonButtons : fullButtons).map(([action, label, symbol]) =>
                <button key={action} type="button" data-action={action} aria-label={label}
                    aria-pressed={!!pressed[action]} disabled={disabled || (action === "hold" && snapshot.holdUsedThisDrop)}
                    onPointerDown={event => {
                        event.preventDefault();
                        if (event.button !== 0) return;
                        try {
                            event.currentTarget.setPointerCapture(event.pointerId);
                        } catch (error) {
                            if (!(error instanceof DOMException) || !["NotFoundError", "InvalidStateError"].includes(error.name)) throw error;
                            releasePointer(event.pointerId);
                            return;
                        }
                        pointers.current.set(event.pointerId, action);
                        controller?.press(`pointer:${event.pointerId}`, action);
                        setPressed(value => ({ ...value, [action]: true }));
                    }}
                    onPointerUp={event => releasePointer(event.pointerId)}
                    onPointerCancel={event => releasePointer(event.pointerId)}
                    onLostPointerCapture={event => releasePointer(event.pointerId)}
                    onClick={event => { if (event.detail === 0) trigger(action); }}>{symbol}</button>)}
        </div>
    </section>;
}
