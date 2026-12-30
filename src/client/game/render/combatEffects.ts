// =============================
// 대전 효과 표현
// 서버가 확정한 combatEffect를 문구·투사체·보드 반짝임·효과음으로 옮긴다.
// 공격량이나 승패를 계산하지 않으며, 만든 DOM·animation·timer는 clear에서 모두 정리한다.
// =============================
import type { CombatPresentation } from "../entry/multiplayerGameSession.ts";
import { playCombatSfx } from "../runtime/sound.ts";

type PlayerIndex = 0 | 1;
type CombatEffect = CombatPresentation["effect"];
export type CombatNotice = { text: string; kind: "send" | "receive" | "impact" | "cancel" | "achievement" };

const NOTICE_MS = 650;
const ACHIEVEMENT_MS = 1200;
const MAX_PARTICLES = 40;

/**
 * 두 보드 사이의 대전 효과를 담당하는 표현 계층을 만든다.
 *
 * @param canvases player 1·2의 보드. 배열 위치가 곧 화면의 player 순서다.
 * @param getLayer 투사체를 그릴 화면 전체 layer. React가 붙이기 전이면 null이다.
 * @param setNotice 보드 위 짧은 문구를 켜거나(null이면) 끄는 콜백
 */
export function createCombatEffects({ canvases, getLayer, setNotice }: {
    canvases: readonly [HTMLCanvasElement, HTMLCanvasElement];
    getLayer: () => HTMLElement | null;
    setNotice: (index: PlayerIndex, notice: CombatNotice | null) => void;
}) {
    const noticeTimers: [number | null, number | null] = [null, null];
    const achievementElements: [HTMLElement | null, HTMLElement | null] = [null, null];
    const achievementTimers: [number | null, number | null] = [null, null];
    const projectiles = new Map<HTMLElement, Animation>();
    const pulses = new Map<HTMLElement, Animation>();
    // 기기에서 '동작 줄이기'를 켠 사용자에게는 문구와 소리만 남기고 움직임을 생략한다.
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function clearAchievement(index: PlayerIndex): void {
        if (achievementTimers[index] !== null) window.clearTimeout(achievementTimers[index]);
        achievementTimers[index] = null;
        achievementElements[index]?.remove();
        achievementElements[index] = null;
        const feedback = canvases[index].closest(".player-column")?.querySelector<HTMLElement>(".combat-feedback");
        if (feedback) delete feedback.dataset.achievement;
    }

    function handleResize(): void {
        for (const index of [0, 1] as const) {
            const element = achievementElements[index];
            if (element && element.dataset.viewport !== `${window.innerWidth}:${window.innerHeight}`) clearAchievement(index);
        }
    }

    function showAchievement(index: PlayerIndex, effect: CombatEffect): void {
        const event = effect.isTSpin ? "tspin" : effect.linesCleared === 4 ? "tetris" : effect.combo > 0 ? "combo" : null;
        if (!event || !getLayer()) return;
        clearAchievement(index);
        const canvas = canvases[index];
        const board = canvas.getBoundingClientRect();
        const playfield = canvas.closest<HTMLElement>(".playfield")!;
        const feedback = canvas.closest(".player-column")!.querySelector<HTMLElement>(".combat-feedback")!;
        const width = Math.min(220, board.width);
        const element = document.createElement("div");
        element.className = `combat-achievement combat-achievement--${event}`;
        element.setAttribute("aria-hidden", "true");
        element.dataset.player = String(index + 1);
        element.dataset.event = event;
        element.dataset.viewport = `${window.innerWidth}:${window.innerHeight}`;
        element.style.width = `${width}px`;
        element.style.fontSize = `${Math.min(34, width / 4.5)}px`;
        const title = document.createElement("strong");
        title.className = "combat-achievement-title";
        title.textContent = event === "tspin" ? (effect.tSpinType === "mini" ? "T-SPIN MINI" : "T-SPIN")
            : event === "tetris" ? "TETRIS" : `COMBO ${effect.combo}`;
        element.append(title);
        if (event !== "combo" && effect.combo > 0) {
            const combo = document.createElement("span");
            combo.className = "combat-achievement-combo";
            combo.textContent = `COMBO ${effect.combo}`;
            element.append(combo);
        }
        for (let i = 0; i < 4; i++) {
            const spark = document.createElement("span");
            spark.className = "achievement-spark";
            spark.style.left = `${i % 2 === 0 ? 10 : width - 14}px`;
            spark.style.top = `${i < 2 ? -4 : 28}px`;
            spark.style.setProperty("--spark-x", `${i % 2 === 0 ? -6 : 6}px`);
            spark.style.setProperty("--spark-y", `${i < 2 ? -14 : 14}px`);
            element.append(spark);
        }
        // 세로 배치 문구는 보드에 붙여 앞쪽 레이아웃 변경을 따라간다.
        playfield.append(element);
        achievementElements[index] = element;
        feedback.dataset.achievement = "true";
        achievementTimers[index] = window.setTimeout(() => clearAchievement(index), ACHIEVEMENT_MS);
    }

    function showNotice(index: PlayerIndex, notice: CombatNotice): void {
        if (noticeTimers[index] !== null) window.clearTimeout(noticeTimers[index]);
        setNotice(index, notice);
        noticeTimers[index] = window.setTimeout(() => {
            noticeTimers[index] = null;
            setNotice(index, null);
        }, NOTICE_MS);
    }

    function pulseBoard(canvas: HTMLCanvasElement, danger: boolean, impact = false): void {
        const frame = canvas.closest<HTMLElement>(".playfield");
        if (!frame?.animate || reducedMotion.matches) return;
        pulses.get(frame)?.cancel();
        const color = getComputedStyle(canvas).getPropertyValue(danger ? "--game-danger" : "--game-accent").trim();
        const animation = frame.animate([
            { boxShadow: "0 0 0 0 transparent", transform: "translateY(0)" },
            { boxShadow: `0 0 0 2px ${color}`, transform: impact ? "translateY(2px)" : "translateY(0)", offset: 0.3 },
            { boxShadow: "0 0 0 0 transparent", transform: "translateY(0)" },
        ], { duration: impact ? 120 : 180, easing: "ease-out" });
        pulses.set(frame, animation);
        animation.onfinish = () => { if (pulses.get(frame) === animation) pulses.delete(frame); };
    }

    function launchAttack(source: HTMLCanvasElement, target: HTMLCanvasElement, lines: number): void {
        const layer = getLayer();
        if (!layer || reducedMotion.matches || window.innerWidth < 900) return;
        const from = source.getBoundingClientRect();
        const to = target.getBoundingClientRect();
        if (!from.width || !to.width || Math.abs(from.top - to.top) > 30) return;
        const bounds = layer.getBoundingClientRect();
        const direction = to.left > from.left ? 1 : -1;
        const startX = (direction === 1 ? from.right + 10 : from.left - 10) - bounds.left;
        const endX = (direction === 1 ? to.left - 10 : to.right + 10) - bounds.left;
        const startY = from.top + from.height * 0.62 - bounds.top;
        const endY = to.top + to.height * 0.38 - bounds.top;
        const duration = Math.min(620, Math.max(440, Math.hypot(endX - startX, endY - startY) * 1.6));
        const count = Math.min(14, 8 + lines * 2);
        for (let i = 0; i < count && projectiles.size < MAX_PARTICLES; i++) {
            const size = i === 0 ? 13 : [5, 8, 11][i % 3];
            const element = document.createElement("span");
            element.className = "combat-projectile";
            element.style.width = element.style.height = `${size}px`;
            element.style.left = element.style.top = `${-size / 2}px`;
            layer.append(element);
            const spread = i === 0 ? 0 : ((i % 5) - 2) * 5;
            const animation = element.animate([
                { transform: `translate(${startX}px, ${startY}px) rotate(0deg)`, opacity: 0 },
                { transform: `translate(${startX + (endX - startX) * 0.12}px, ${startY + (endY - startY) * 0.12 + spread}px) rotate(15deg)`, opacity: 1, offset: 0.12 },
                { transform: `translate(${(startX + endX) / 2}px, ${(startY + endY) / 2 + spread - 20}px) rotate(70deg)`, opacity: 0.9, offset: 0.5 },
                { transform: `translate(${endX}px, ${endY}px) rotate(135deg)`, opacity: 0.3 },
            ], { duration, delay: i * 18, easing: "linear", fill: "backwards" });
            projectiles.set(element, animation);
            // clear가 취소한 animation은 finish를 부르지 않으므로 정리 뒤에는 파편이 생기지 않는다.
            animation.onfinish = () => {
                element.remove();
                projectiles.delete(element);
                if (i === 0) burstAttack(layer, endX, endY, direction);
            };
        }
    }

    function burstAttack(layer: HTMLElement, x: number, y: number, direction: number): void {
        for (let i = 0; i < 6 && projectiles.size < MAX_PARTICLES; i++) {
            const size = 4 + i % 3 * 2;
            const element = document.createElement("span");
            element.className = "combat-projectile combat-projectile--impact";
            element.style.width = element.style.height = `${size}px`;
            element.style.left = element.style.top = `${-size / 2}px`;
            layer.append(element);
            // 파편은 보드 안쪽을 덮지 않도록 대전 화면 사이 공간으로 흩어진다.
            const animation = element.animate([
                { transform: `translate(${x}px, ${y}px) rotate(0deg) scale(1)`, opacity: 1 },
                { transform: `translate(${x - direction * (14 + i * 5)}px, ${y + (i - 2.5) * 14}px) rotate(${90 + i * 30}deg) scale(0.3)`, opacity: 0 },
            ], { duration: 220, easing: "ease-out" });
            projectiles.set(element, animation);
            animation.onfinish = () => { element.remove(); projectiles.delete(element); };
        }
    }

    /** 한 배치의 확정된 전투 결과를 행동한 쪽과 받는 쪽 보드에 표시한다. */
    function show(index: PlayerIndex, effect: CombatEffect, isMine: boolean): void {
        const source = canvases[index];
        const target = canvases[index === 0 ? 1 : 0];
        showAchievement(index, effect);
        const parts: string[] = [];
        if (effect.isTSpin) parts.push(effect.tSpinType === "mini" ? "T-SPIN MINI" : "T-SPIN");
        else if (effect.linesCleared === 4) parts.push("TETRIS");
        if (effect.combo > 0) parts.push(`COMBO ${effect.combo}`);
        if (effect.backToBackBonus) parts.push("B2B");
        if (effect.sentLines > 0) parts.push(`${effect.sentLines}줄 전송`);
        if (effect.canceledLines > 0) parts.push(`${effect.canceledLines}줄 상쇄`);
        if (effect.appliedLines > 0) parts.push(`${effect.appliedLines}줄 적용`);
        if (parts.length) showNotice(index, {
            text: parts.join(" · "),
            kind: effect.appliedLines > 0 ? "impact" : effect.sentLines > 0 ? "send"
                : effect.canceledLines > 0 ? "cancel" : "achievement",
        });
        if (effect.sentLines > 0) {
            showNotice(index === 0 ? 1 : 0, { text: `${effect.sentLines}줄 대기`, kind: "receive" });
            pulseBoard(source, false);
            pulseBoard(target, true);
            launchAttack(source, target, effect.sentLines);
            playCombatSfx(isMine ? "send" : "receive");
        }
        if (effect.appliedLines > 0) {
            pulseBoard(source, true, true);
            playCombatSfx("impact");
        }
    }

    /** 경기 종료·연결 끊김에서 진행 중인 문구와 움직임을 모두 지운다. 이후 다시 사용할 수 있다. */
    function clear(): void {
        projectiles.forEach((animation, element) => { animation.cancel(); element.remove(); });
        projectiles.clear();
        pulses.forEach(animation => animation.cancel());
        pulses.clear();
        for (const index of [0, 1] as const) {
            clearAchievement(index);
            if (noticeTimers[index] !== null) window.clearTimeout(noticeTimers[index]);
            noticeTimers[index] = null;
            setNotice(index, null);
        }
    }

    function destroy(): void {
        window.removeEventListener("resize", handleResize);
        clear();
    }

    window.addEventListener("resize", handleResize);
    return { show, clear, destroy };
}
