/**
 * production PVE 경기를 실행해 AI 행동 단계, 공격 반영과 재시작 흐름을 검증한다.
 *
 * WebSocket snapshot의 pieceIndex·좌표 변화를 move/rotate/drop으로 요약하므로
 * 화면 결과와 서버 authoritative 상태를 함께 확인할 수 있다. 각 테스트는 monitor를
 * 만들고 finally에서 dispose해 다음 경기의 frame이 이전 관찰 배열에 섞이지 않게 한다.
 */
const { test, expect } = require("@playwright/test");
const { monitorPlacementLogs } = require("./helpers/placementLogs.js");
const {
    readBottomBoardFingerprint,
} = require("./helpers/multiplayer.js");
const {
    createPveRoom,
    createPveSocketMonitor,
    hardDropHumanUntilResult,
    returnPveMatchToLobby,
    startPveMatch,
} = require("./helpers/pve.js");

const EMPTY_BOTTOM_BOARD = Array(80).fill("empty").join("|");

function getActionSummary(initialSnapshot, snapshots) {
    if (!initialSnapshot?.activePiece || !Number.isInteger(initialSnapshot.pieceIndex)) {
        return null;
    }

    const actions = [];
    let previous = {
        pieceIndex: initialSnapshot.pieceIndex,
        activePiece: { ...initialSnapshot.activePiece },
    };

    snapshots.forEach((snapshot) => {
        if (!snapshot.activePiece) return;

        if (snapshot.pieceIndex > previous.pieceIndex) {
            actions.push({ type: "hard_drop", snapshot });
            previous = snapshot;
            return;
        }
        if (snapshot.pieceIndex !== previous.pieceIndex) return;

        if (snapshot.activePiece.col !== previous.activePiece.col) {
            actions.push({ type: "move", snapshot });
        }
        if (snapshot.activePiece.rotation !== previous.activePiece.rotation) {
            actions.push({ type: "rotate", snapshot });
        }
        if (snapshot.activePiece.row === previous.activePiece.row + 1) {
            actions.push({ type: "soft_drop", snapshot });
        }
        previous = snapshot;
    });

    return {
        actions,
        actionTypes: actions.map(action => action.type),
        maxConsecutiveSoftDrops: actions.reduce((result, action) => {
            const current = action.type === "soft_drop"
                ? result.current + 1
                : 0;
            return {
                current,
                maximum: Math.max(result.maximum, current),
            };
        }, { current: 0, maximum: 0 }).maximum,
    };
}

async function waitForAiActionSummary(monitor, requiredActionTypes) {
    await expect.poll(() => {
        return monitor.getObservedPlayerIds().some(playerId => {
            const summary = getActionSummary(
                monitor.getInitialSnapshot(playerId),
                monitor.getSnapshots(playerId),
            );
            return requiredActionTypes.every(actionType => {
                return summary?.actionTypes.includes(actionType);
            });
        });
    }, {
        timeout: 10_000,
        intervals: [100, 150, 250],
    }).toBe(true);

    const aiPlayerId = monitor.getObservedPlayerIds().find(playerId => {
        const summary = getActionSummary(
            monitor.getInitialSnapshot(playerId),
            monitor.getSnapshots(playerId),
        );
        return requiredActionTypes.every(actionType => {
            return summary?.actionTypes.includes(actionType);
        });
    });

    return {
        aiPlayerId,
        summary: getActionSummary(
            monitor.getInitialSnapshot(aiPlayerId),
            monitor.getSnapshots(aiPlayerId),
        ),
    };
}

function getLatestSnapshot(monitor, playerId) {
    return monitor.getSnapshots(playerId).at(-1) || null;
}

async function verifyImitationPreview(page, key, name) {
    const monitor = createPveSocketMonitor(page);
    try {
        await page.goto("/pages/multiLobby.html");
        const feature = page.waitForResponse(response => response.url().endsWith("/_features/human-imitation"));
        await page.locator("#btnOpenPveCreate").click();
        const enabled = process.env.NODE_ENV !== "production" && Boolean(process.env.PVE_HUMAN_IMITATION_LOCAL_MODEL_PATH?.trim());
        const cnn = enabled && Boolean(process.env.PVE_HUMAN_IMITATION_CNN_PATH?.trim());
        expect(await (await feature).json()).toEqual(cnn ? {enabled, cnn} : {enabled});
        const policy = page.locator(`#aiPolicySelector input[value="${key}"]`);
        await expect(page.locator('#aiPolicySelector input[value="heuristic"]')).toBeChecked();
        await expect(page.locator('#aiPolicySelector input[value="placement_v4"]')).toHaveCount(0);
        if (key === "human_imitation" || !cnn) {
            await expect(policy).toHaveCount(0);
            return;
        }
        await page.locator('#aiDifficultySelector input[value="hard"]').check();
        await expect(page.getByRole("radio", {name: "사람 모방 AI", exact: true})).toBeVisible();
        await policy.check();
        if (key === "human_imitation_cnn") {
            await expect(page.getByText("CNN P4가 배치 위치와 홀드를 결정합니다.", {exact: false})).toBeVisible();
            const viewport = page.viewportSize();
            await page.setViewportSize({ width: 320, height: 800 });
            expect(await page.locator("#aiPolicySelector span").evaluateAll(labels =>
                labels.every(label => label.scrollWidth <= label.clientWidth))).toBe(true);
            await page.setViewportSize(viewport);
        }
        await expect(page.locator('#aiDifficultySelector input[value="hard"]')).toBeDisabled();
        await expect(page.locator('#aiDifficultySelector input[value="normal"]')).toBeChecked();
        await expect(page.getByText("그 조각만 경로 탐색으로 돕습니다", {exact: false})).toBeVisible();
        await page.locator("#btnCreatePveRoom").click();
        await expect(page.locator("#roomStateText")).toHaveText("대기 중");
        // The initial join can arrive over HTTP polling before the WebSocket upgrade.
        const aiId = `heuristic-ai-${(await page.locator("#roomCodeText").textContent()).trim()}`;
        await page.locator("#btnPrimaryAction").click();
        await expect(page.locator("#player2RoleBadge")).toHaveText(`${name} · 동작 중`);
        await expect.poll(() => monitor.getSnapshots(aiId).at(-1)?.pieceIndex ?? 0,
            {timeout: 12_000}).toBeGreaterThan(1);
        await expect(page.locator("#player2RoleBadge")).toHaveText(`${name} · 동작 중`);
        await hardDropHumanUntilResult(page);
        await expect.poll(() => monitor.getMatchFinishes().length).toBe(1);
        const finishedCount = monitor.getSnapshots(aiId).length;
        await returnPveMatchToLobby(page);
        expect(monitor.getSnapshots(aiId)).toHaveLength(finishedCount);
    } finally {
        monitor.dispose();
    }
}

for (const [key, name] of [["human_imitation", "사람 모방 AI"], ["human_imitation_cnn", "CNN P4"]]) {
    test(`${name} 하이브리드는 서버에서 허용한 보통 PVE에서만 선택하고 경기 종료 시 멈춘다`, async ({ page }) => {
        await verifyImitationPreview(page, key, name);
    });
}

test("홈의 바로 대전은 한 번의 클릭으로 CNN 경기를 시작하고, 모델이 없으면 로비에서 안내한다", async ({ page }) => {
    const cnn = process.env.NODE_ENV !== "production"
        && Boolean(process.env.PVE_HUMAN_IMITATION_LOCAL_MODEL_PATH?.trim())
        && Boolean(process.env.PVE_HUMAN_IMITATION_CNN_PATH?.trim());
    await page.goto("/");
    await page.locator("#nicknameInput").fill("QuickPlayer");
    await page.locator("#btnQuickAi").click();
    if (cnn) {
        await page.waitForURL(/tetrisMulti\.html/);
        await expect(page.locator("#player1Name")).toHaveText("QuickPlayer");
        await expect(page.locator("#player2RoleBadge")).toHaveText("CNN P4 · 동작 중");
        return;
    }
    await expect(page.locator("#chatMessages")).toContainText("지금은 사람 모방 AI를 사용할 수 없습니다");
    // 새로고침해도 다시 시작하지 않도록 주소에서 요청을 지우고, 휴리스틱 대전은 바로 고를 수 있게 둔다.
    await expect(page).toHaveURL(/\/pages\/multiLobby\.html$/);
    await expect(page.locator("#playerNicknameText")).toHaveText("QuickPlayer");
    await expect(page.locator("#roomStatus")).toBeHidden();
    await expect(page.locator("#btnCreatePveRoom")).toBeEnabled();
});

test("바로 대전 요청을 서버가 거절하면 오류 코드 대신 안내 문구를 표시한다", async ({ page }) => {
    test.skip(Boolean(process.env.PVE_HUMAN_IMITATION_CNN_PATH?.trim()), "CNN이 실행 중이면 서버가 요청을 허용한다");
    await page.route("**/_features/human-imitation", route => route.fulfill({ json: { enabled: true, cnn: true } }));
    await page.goto("/pages/multiLobby.html?play=ai");
    await expect(page.locator("#chatMessages")).toContainText("지금은 사람 모방 AI를 사용할 수 없습니다");
    await expect(page.locator("#chatMessages")).not.toContainText("HUMAN_IMITATION_UNAVAILABLE");
    await expect(page).toHaveURL(/\/pages\/multiLobby\.html$/);
    await expect(page.locator("#roomStatus")).toBeHidden();
});

test("PVE normal은 AI 중간 action과 human 입력/중력을 함께 진행한다", async ({ page }) => {
    const monitor = createPveSocketMonitor(page);

    try {
        await createPveRoom(page, "normal");
        await startPveMatch(page);

        const normalObservation = await waitForAiActionSummary(
            monitor,
            ["move", "rotate", "soft_drop", "hard_drop"],
        );
        const { aiPlayerId, summary: normalSummary } = normalObservation;
        await expect.poll(() => monitor.getObservedPlayerIds().length).toBe(2);
        const humanPlayerId = monitor.getObservedPlayerIds().find(playerId => {
            return playerId !== aiPlayerId;
        });
        expect(humanPlayerId).toBeTruthy();

        const humanCanvas = page.locator(
            '.playground[data-player="1"] .tetrisBoardCanvas',
        );
        const humanBeforeInput = monitor.getSnapshots(humanPlayerId).at(-1);
        expect(humanBeforeInput?.activePiece).toBeTruthy();
        const humanCanvasBefore = await humanCanvas.evaluate(canvas => canvas.toDataURL());
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("ArrowUp");

        await expect.poll(() => {
            return monitor.getSnapshots(humanPlayerId).some(snapshot => {
                return snapshot.sequence > humanBeforeInput.sequence &&
                    snapshot.pieceIndex === humanBeforeInput.pieceIndex &&
                    (snapshot.activePiece?.col !== humanBeforeInput.activePiece.col ||
                        snapshot.activePiece?.rotation !== humanBeforeInput.activePiece.rotation);
            });
        }).toBe(true);
        await expect.poll(async () => {
            return humanCanvas.evaluate(canvas => canvas.toDataURL());
        }).not.toBe(humanCanvasBefore);

        const firstHardDropIndex = normalSummary.actions.findIndex(action => {
            return action.type === "hard_drop";
        });
        const firstPieceActions = normalSummary.actions.slice(0, firstHardDropIndex + 1);
        expect(firstHardDropIndex).toBeGreaterThan(0);
        expect(normalSummary.maxConsecutiveSoftDrops).toBeGreaterThanOrEqual(5);

        const aiBoard = await readBottomBoardFingerprint(page, 2, 8);
        expect(aiBoard).not.toBe(EMPTY_BOTTOM_BOARD);
        const firstLock = firstPieceActions.at(-1).snapshot;
        expect(firstLock.occupiedCellCount).toBeGreaterThan(0);

        const humanInitialSnapshot = monitor.getInitialSnapshot(humanPlayerId);
        await expect.poll(() => {
            return monitor.getSnapshots(humanPlayerId).some(snapshot => {
                return snapshot.pieceIndex === humanInitialSnapshot.pieceIndex &&
                    snapshot.tick > humanInitialSnapshot.tick &&
                    snapshot.activePiece?.row > humanInitialSnapshot.activePiece?.row;
            });
        }, {
            timeout: 5_000,
            intervals: [100, 150, 250],
        }).toBe(true);
    } finally {
        monitor.dispose();
    }
});

test("PVE hard는 terminal soft drop 없이 action 단계 후 hard drop한다", async ({ page }) => {
    const monitor = createPveSocketMonitor(page);

    try {
        await createPveRoom(page, "hard");
        await startPveMatch(page);

        const hardObservation = await waitForAiActionSummary(
            monitor,
            ["move", "hard_drop"],
        );
        const { summary: hardSummary } = hardObservation;
        const firstHardDropIndex = hardSummary.actions.findIndex(action => {
            return action.type === "hard_drop";
        });
        const firstPieceActions = hardSummary.actions.slice(0, firstHardDropIndex + 1);

        expect(firstHardDropIndex).toBeGreaterThan(0);
        expect(hardSummary.maxConsecutiveSoftDrops).toBeLessThan(5);
        expect(firstPieceActions.at(-1).snapshot.occupiedCellCount).toBeGreaterThan(0);

        const aiBoard = await readBottomBoardFingerprint(page, 2, 8);
        expect(aiBoard).not.toBe(EMPTY_BOTTOM_BOARD);
    } finally {
        monitor.dispose();
    }
});

test("PVE AI attack은 human pending 표시 후 다음 lock에 적용된다", async ({ page }) => {
    const monitor = createPveSocketMonitor(page);

    try {
        await createPveRoom(page, "hard");
        await startPveMatch(page);

        const { aiPlayerId } = await waitForAiActionSummary(
            monitor,
            ["move", "hard_drop"],
        );
        await expect.poll(() => monitor.getObservedPlayerIds().length).toBe(2);
        const humanPlayerId = monitor.getObservedPlayerIds().find(playerId => {
            return playerId !== aiPlayerId;
        });
        const pendingGarbage = page.locator('.pending-garbage[data-player="1"]');
        const incomingStatus = page.locator(
            '.player-column[data-player="1"] .stat--incoming',
        );
        const incomingMeter = page.locator('.player-column[data-player="1"] .incoming-meter');

        await expect.poll(async () => Number(await pendingGarbage.textContent()), {
            timeout: 20_000,
            intervals: [100, 150, 250],
        }).toBeGreaterThan(0);
        await expect(incomingStatus).toHaveClass(/is-danger/);
        await expect(incomingMeter).toHaveAttribute("aria-valuenow", /[1-9]/);
        await expect(incomingMeter.locator(".incoming-segment")).toHaveCount(20);
        await expect.poll(() => page.locator('.player-column[data-player="1"]').evaluate(column => {
            const pending = Number(column.querySelector(".pending-garbage").textContent);
            const segments = [...column.querySelectorAll(".incoming-segment")];
            const filled = Math.min(pending, 20);
            return pending > 0 && segments.filter(segment => segment.classList.contains("is-filled")).length === filled &&
                segments.every((segment, index) => segment.classList.contains("is-filled") === (index >= 20 - filled));
        })).toBe(true);
        const sentEffect = monitor.getSnapshots(aiPlayerId).findLast(snapshot => snapshot.combatEffect?.sentLines > 0)?.combatEffect;
        expect(sentEffect?.targetPlayerId).toBe(humanPlayerId);
        expect(sentEffect?.gameId).toMatch(/^[0-9a-f-]{36}$/i);
        await expect(page.locator('.player-column[data-player="1"] .combat-feedback')).toContainText("줄 대기");

        const pendingSnapshot = monitor.getSnapshots(humanPlayerId).findLast(snapshot => {
            return snapshot.pendingGarbageLines > 0;
        });
        expect(pendingSnapshot).toBeTruthy();
        const garbageCellsBeforeLock = pendingSnapshot.board
            .flat()
            .filter(cell => cell === "garbage").length;

        await page.keyboard.press("Space");

        await expect.poll(async () => {
            const snapshotBeforeUi = getLatestSnapshot(monitor, humanPlayerId);
            const garbageCellCount = snapshotBeforeUi?.board
                .flat()
                .filter(cell => cell === "garbage").length;
            if (!snapshotBeforeUi ||
                snapshotBeforeUi.sequence <= pendingSnapshot.sequence ||
                snapshotBeforeUi.pieceIndex <= pendingSnapshot.pieceIndex ||
                snapshotBeforeUi.boardFingerprint === pendingSnapshot.boardFingerprint ||
                garbageCellCount <= garbageCellsBeforeLock) {
                return false;
            }

            const displayedPending = Number(await pendingGarbage.textContent());
            const isDanger = await incomingStatus.evaluate(element => {
                return element.classList.contains("is-danger");
            });
            const snapshotAfterUi = getLatestSnapshot(monitor, humanPlayerId);

            return snapshotBeforeUi.sequence === snapshotAfterUi?.sequence &&
                displayedPending === snapshotAfterUi.pendingGarbageLines &&
                isDanger === (snapshotAfterUi.pendingGarbageLines > 0) &&
                Number(await incomingMeter.getAttribute("aria-valuenow")) === Math.min(displayedPending, 20) &&
                await incomingMeter.locator(".is-filled").count() === Math.min(displayedPending, 20);
        }).toBe(true);
        const appliedEffect = monitor.getSnapshots(humanPlayerId).findLast(snapshot => snapshot.combatEffect?.appliedLines > 0)?.combatEffect;
        expect(appliedEffect?.appliedLines).toBeGreaterThan(0);
        expect(appliedEffect?.gameId).toBe(sentEffect.gameId);
        await expect(page.locator('.player-column[data-player="1"] .combat-feedback')).toContainText("줄 적용");
        await expect(page.locator(".combat-projectile")).toHaveCount(0);
    } finally {
        monitor.dispose();
    }
});

test("PVE server gameOver 후 결과를 표시하고 같은 방을 재시작한다", async ({ page }, testInfo) => {
    const monitor = createPveSocketMonitor(page);
    const logs = monitorPlacementLogs(page);

    try {
        const roomId = await createPveRoom(page, "normal");
        await startPveMatch(page);
        await hardDropHumanUntilResult(page);

        await expect(page.locator('.game-text[data-player="1"] > span')).toHaveText("패배");
        await expect(page.locator('.game-text[data-player="2"] > span')).toHaveText("승리");
        await expect.poll(() => monitor.getMatchFinishes().length).toBeGreaterThan(0);
        await logs.verifyAndWrite(testInfo, "pve");

        await returnPveMatchToLobby(page);
        await Promise.all([
            page.waitForURL(/\/pages\/tetrisMulti\.html\?roomId=[^&]+$/),
            page.locator("#btnPrimaryAction").click(),
        ]);

        await expect(page.locator("#roomCodeText")).toContainText(roomId);
        await expect(page.locator("#player2Name")).toHaveText("Heuristic AI");
        await expect(page.locator('.next-preview[data-player="1"] .next-cell')).toHaveCount(64);
    } finally {
        logs.dispose();
        monitor.dispose();
    }
});

test("PVE 결과 화면의 재대결은 로비를 거치지 않고 같은 방에서 새 경기를 시작한다", async ({ page }) => {
    const roomId = await createPveRoom(page, "normal");
    await startPveMatch(page);
    await hardDropHumanUntilResult(page);

    const result = page.locator('.game-text[data-player="1"]');
    await expect(result.locator(".match-summary")).toBeVisible();
    await result.locator(".match-rematch-btn").click();

    await expect(page.locator(".match-summary")).toHaveCount(0);
    await expect(page).toHaveURL(/\/pages\/tetrisMulti\.html/);
    await expect(page.locator("#roomCodeText")).toContainText(roomId);
    await expect(result).toBeHidden({ timeout: 10_000 });
    await expect(page.locator("#player2RoleBadge")).toHaveText("AI 상대 · 휴리스틱");
    await page.keyboard.press("Space");
    await expect(page.locator('.player-column[data-player="1"] .score')).not.toHaveText("0");
});

test("PVE 공격은 여러 조각과 도착 파편을 표시하고 페이지 종료 시 정리한다", async ({ page }) => {
    test.setTimeout(45_000);
    await page.addInitScript(() => {
        window.__combatMotion = { maximum: 0, impacts: 0, added: 0, sizes: [] };
        document.addEventListener("DOMContentLoaded", () => {
            new MutationObserver(records => {
                const stats = window.__combatMotion;
                for (const record of records) {
                    for (const node of record.addedNodes) {
                        if (!(node instanceof HTMLElement) || !node.classList.contains("combat-projectile")) continue;
                        stats.added++;
                        if (node.classList.contains("combat-projectile--impact")) stats.impacts++;
                        if (!stats.sizes.includes(node.style.width)) stats.sizes.push(node.style.width);
                    }
                }
                stats.maximum = Math.max(stats.maximum, document.querySelectorAll(".combat-projectile").length);
            }).observe(document.documentElement, { childList: true, subtree: true });
        }, { once: true });
    });
    const monitor = createPveSocketMonitor(page);
    try {
        await createPveRoom(page, "hard");
        await startPveMatch(page);
        await expect.poll(() => page.evaluate(() => window.__combatMotion.maximum), { timeout: 20_000 }).toBeGreaterThanOrEqual(8);
        await expect.poll(() => page.evaluate(() => window.__combatMotion.impacts)).toBeGreaterThan(0);
        const motion = await page.evaluate(() => window.__combatMotion);
        expect(motion.maximum).toBeLessThanOrEqual(40);
        expect(motion.sizes.length).toBeGreaterThanOrEqual(3);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1600);
        await expect(page.locator("#effectsToggle")).toHaveCount(0);
        await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
        await expect(page.locator(".combat-projectile")).toHaveCount(0);
        const addedAfterCleanup = await page.evaluate(() => window.__combatMotion.added);
        await page.waitForTimeout(700);
        expect(await page.evaluate(() => window.__combatMotion.added)).toBe(addedAfterCleanup);
    } finally {
        monitor.dispose();
    }
});
