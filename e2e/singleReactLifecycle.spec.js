/**
 * 싱글 React shell이 StrictMode·restart·BFCache 복귀 뒤에도 runtime을 한 벌만 유지하는지
 * 검증한다.
 *
 * 난수와 clock을 고정한 뒤 입력, preview, sound listener와 HUD를 관찰한다.
 * 반복 game-over나 pagehide cleanup 후에도 키 한 번이 정확히 한 번만 처리되고
 * 브라우저 오류가 없어야 통과한다.
 */
const { test, expect } = require("@playwright/test");

const INPUT_TICK_MS = 16;
const TREE_COLOR = [139, 92, 246];

function captureBrowserErrors(page) {
    const errors = [];
    page.on("console", message => {
        if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", error => errors.push(error.message));
    return errors;
}

async function readTopTreeCells(page) {
    return page.locator("#tetrisBoardCanvas").evaluate((canvas, treeColor) => {
        const context = canvas.getContext("2d");
        const cells = [];
        const upperRows = canvas.height / (canvas.width / 10) - 20;
        for (let row = 0; row < upperRows + 2; row += 1) {
            for (let col = 0; col < 10; col += 1) {
                const [red, green, blue, alpha] = context.getImageData(
                    col * 30 + 15,
                    row * 30 + 15,
                    1,
                    1,
                ).data;
                const matches = [red, green, blue].every((channel, index) => {
                    return Math.abs(channel - treeColor[index]) <= 4;
                });
                if (alpha >= 240 && matches) cells.push({ row, col });
            }
        }
        return cells.sort((left, right) => left.row - right.row || left.col - right.col);
    }, TREE_COLOR);
}

async function pressGameKey(page, key) {
    await page.keyboard.press(key);
    await page.clock.runFor(INPUT_TICK_MS);
}

async function reachGameOver(page) {
    for (let attempt = 0; attempt < 20; attempt += 1) {
        if (await page.locator(".game-text").isVisible()) return;
        await pressGameKey(page, "Space");
    }
    await expect(page.locator(".game-text")).toBeVisible();
}

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        Math.random = () => 0;
    });
    const pausedTime = new Date("2026-07-21T00:00:00.000Z");
    await page.clock.install({ time: pausedTime });
    await page.clock.pauseAt(pausedTime);
});

test("모바일 조작법은 HOLD 아래에서 읽을 수 있는 폭으로 펼쳐진다", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/pages/tetrisSingle.html");
    const actions = await page.locator(".single-header .header-actions").evaluate(root => {
        const boxes = [...root.children].map(element => element.getBoundingClientRect());
        return boxes.every(box => box.width > 0 && box.left >= 0 && box.right <= innerWidth
            && Math.abs(box.top - boxes[0].top) < 2);
    });
    expect(actions).toBe(true);
    const controls = page.locator(".controls-details");
    await controls.locator("summary").click();
    await expect(controls).toHaveAttribute("open", "");
    const bounds = await controls.locator(".controls-list").boundingBox();
    expect(bounds.width).toBeGreaterThanOrEqual(180);
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(844);
});

test("single StrictMode lifecycle은 입력·sound listener와 preview를 한 세트만 유지한다", async ({ page }) => {
    const errors = captureBrowserErrors(page);
    await page.goto("/pages/tetrisSingle.html");

    await expect(page.locator(".next-slot")).toHaveCount(4);
    await expect(page.locator(".next-preview .next-cell")).toHaveCount(64);
    await expect(page.locator(".next-strip h2")).toHaveText("NEXT");
    await expect(page.locator(".slot-label")).toHaveCount(0);
    const previewLayout = await page.locator(".next-preview").evaluate(root => {
        const slots = [...root.querySelectorAll(".next-slot")];
        const boxes = slots.map(slot => slot.getBoundingClientRect());
        const overlaps = slots.some(slot => {
            const cells = [...slot.querySelectorAll(".next-cell.preview")]
                .map(cell => cell.getBoundingClientRect());
            return cells.some((cell, index) => cells.slice(index + 1).some(other => (
                cell.left < other.right && cell.right > other.left
                && cell.top < other.bottom && cell.bottom > other.top
            )));
        });
        return {
            vertical: boxes.every((box, index) => index === 0 || box.top >= boxes[index - 1].bottom),
            leftOfBoard: root.getBoundingClientRect().right <= document.querySelector("canvas").getBoundingClientRect().left,
            overlaps,
        };
    });
    expect(previewLayout).toEqual({ vertical: true, leftOfBoard: true, overlaps: false });
    expect(await page.evaluate(() => {
        const board = document.querySelector("canvas").getBoundingClientRect();
        const hold = document.querySelector(".single-hold").getBoundingClientRect();
        const controls = document.querySelector(".controls-details").getBoundingClientRect();
        const title = document.querySelector(".single-header h1").getBoundingClientRect();
        const score = document.querySelector(".scoreboard").getBoundingClientRect();
        const preview = document.querySelector(".hold-preview").getBoundingClientRect();
        return hold.left >= board.right && controls.top >= preview.bottom && controls.bottom <= hold.bottom && title.right < score.left;
    })).toBe(true);
    await expect(page.locator(".hold-preview .next-cell")).toHaveCount(16);
    const soundToggle = page.locator("#soundToggle");
    await page.locator("h1").click();
    await expect(soundToggle).toHaveAttribute("aria-pressed", "true");
    const initialPressed = await soundToggle.getAttribute("aria-pressed");
    await soundToggle.click();
    await expect(soundToggle).not.toHaveAttribute("aria-pressed", initialPressed);

    const before = await readTopTreeCells(page);
    await pressGameKey(page, "ArrowLeft");
    const after = await readTopTreeCells(page);
    expect(after).toEqual(before.map(cell => ({ row: cell.row, col: cell.col - 1 })));

    await pressGameKey(page, "KeyC");
    await expect(page.locator(".hold-preview .next-cell.tree.preview")).toHaveCount(4);
    // 다음 조각으로 바뀌는 순간에도 한 조각의 네 칸은 같은 색이어야 한다.
    expect(await page.locator(".next-slot").evaluateAll(slots => slots.map(slot => new Set(
        [...slot.querySelectorAll(".next-cell.preview")].map(cell => getComputedStyle(cell).backgroundColor),
    ).size))).toEqual([1, 1, 1, 1]);
    const canvasBeforeControls = await page.locator("canvas").evaluate(canvas => canvas.toDataURL());
    await page.locator(".controls-details summary").focus();
    await page.keyboard.press("Space");
    await page.clock.runFor(INPUT_TICK_MS);
    await expect(page.locator(".controls-details")).toHaveAttribute("open", "");
    expect(await page.locator("canvas").evaluate(canvas => canvas.toDataURL())).toBe(canvasBeforeControls);
    expect(errors).toEqual([]);
});

test("효과 축소 버튼은 없고 이전 저장값과 무관하게 착지 효과를 재생한다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
        localStorage.setItem("tetrisReducedEffects", "true");
        window.__landingAnimations = 0;
        const animate = Element.prototype.animate;
        Element.prototype.animate = function (...args) {
            if (this.id === "tetrisBoardCanvas") window.__landingAnimations++;
            return animate.apply(this, args);
        };
    });
    await page.goto("/pages/tetrisSingle.html");
    for (let attempt = 0; attempt < 2; attempt++) {
        await expect(page.locator(".next-preview .next-cell")).toHaveCount(64);
        await expect(page.locator("#effectsToggle")).toHaveCount(0);
        await pressGameKey(page, "Space");
        await expect.poll(() => page.evaluate(() => window.__landingAnimations)).toBeGreaterThan(0);
        if (attempt === 0) await page.reload();
    }
});

test("single 첫 키 입력은 경기 BGM만 중복 없이 불러온다", async ({ page }) => {
    const audioRequests = [];
    page.on("request", request => {
        if (request.url().endsWith(".m4a")) audioRequests.push(request.url());
    });
    await page.goto("/pages/tetrisSingle.html");
    const soundToggle = page.locator("#soundToggle");
    await expect(soundToggle).toHaveText("사운드 켜기");
    expect(audioRequests).toHaveLength(0);
    await page.keyboard.press("ArrowLeft");
    await expect(soundToggle).toHaveAttribute("aria-pressed", "true");
    expect(audioRequests).toEqual([expect.stringContaining("tetris_game_music")]);
});

test("single game-over와 반복 restart는 HUD와 input lifecycle을 복원한다", async ({ page }) => {
    const errors = captureBrowserErrors(page);
    await page.goto("/pages/tetrisSingle.html");

    for (let restartCount = 0; restartCount < 2; restartCount += 1) {
        await reachGameOver(page);
        await expect(page.locator(".game-text")).toBeVisible();
        await page.locator(".game-text > button").click();
        await expect(page.locator(".game-text")).not.toBeVisible();
        await expect(page.locator(".score")).toHaveText("0");
    }

    const before = await readTopTreeCells(page);
    await pressGameKey(page, "ArrowLeft");
    const after = await readTopTreeCells(page);
    expect(after).toEqual(before.map(cell => ({ row: cell.row, col: cell.col - 1 })));
    expect(errors).toEqual([]);
});

test("일시정지는 키와 버튼으로 전환되고 멈춘 동안 조각이 움직이지 않는다", async ({ page }) => {
    await page.goto("/pages/tetrisSingle.html");
    const toggle = page.locator(".pause-toggle");
    const overlay = page.locator(".game-text");

    await page.keyboard.press("KeyP");
    await expect(overlay).toHaveClass(/is-paused/);
    await expect(overlay).toBeVisible();
    await expect(toggle).toHaveText("계속하기");
    const paused = await readTopTreeCells(page);
    await pressGameKey(page, "ArrowLeft");
    await pressGameKey(page, "Space");
    await page.clock.runFor(2_000);
    expect(await readTopTreeCells(page)).toEqual(paused);
    await expect(page.locator(".score")).toHaveText("0");

    await page.keyboard.press("Escape");
    await expect(overlay).not.toBeVisible();
    await toggle.click();
    await expect(overlay).toBeVisible();
    await overlay.getByRole("button", { name: "계속하기" }).click();
    await expect(overlay).not.toBeVisible();

    // 버튼을 누른 직후의 Space가 다시 일시정지하지 않고 하드 드롭으로 들어간다.
    await pressGameKey(page, "Space");
    await expect(page.locator(".score")).not.toHaveText("0");
    await expect(overlay).not.toBeVisible();
});

test("탭이 숨겨지면 자동으로 일시정지한다", async ({ page }) => {
    await page.goto("/pages/tetrisSingle.html");
    await page.evaluate(() => {
        Object.defineProperty(document, "hidden", { configurable: true, value: true });
        document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(page.locator(".game-text")).toHaveClass(/is-paused/);
    await expect(page.locator(".pause-toggle")).toHaveText("계속하기");
});

test("최고 점수는 새 기록만 저장하고 새로고침 뒤에도 남는다", async ({ page }) => {
    await page.goto("/pages/tetrisSingle.html");
    await expect(page.locator('[data-stat="level"]')).toHaveText("1");
    await expect(page.locator('[data-stat="best"]')).toHaveText("0");
    await reachGameOver(page);
    const score = await page.locator(".score").textContent();
    expect(Number(score)).toBeGreaterThan(0);
    await expect(page.locator(".single-result")).toContainText(`${score}점`);
    await expect(page.locator('[data-stat="best"]')).toHaveText(score);

    await page.reload();
    await expect(page.locator('[data-stat="best"]')).toHaveText(score);
    await expect(page.locator(".score")).toHaveText("0");

    await page.evaluate(() => localStorage.setItem("tetris:singleBestScore", "1"));
    await page.reload();
    await reachGameOver(page);
    await expect(page.locator(".single-result")).toContainText("새 최고 점수!");

    await page.evaluate(() => localStorage.setItem("tetris:singleBestScore", "손상된 값"));
    await page.reload();
    await expect(page.locator('[data-stat="best"]')).toHaveText("0");
});

test("single BFCache 복귀는 pagehide cleanup 뒤 reload로 lifecycle을 복원한다", async ({ page }) => {
    const errors = captureBrowserErrors(page);
    await page.goto("/pages/tetrisSingle.html");
    await page.evaluate(() => {
        window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    });
    await Promise.all([
        page.waitForNavigation(),
        page.evaluate(() => {
            window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
        }),
    ]);

    const before = await readTopTreeCells(page);
    await pressGameKey(page, "ArrowLeft");
    const after = await readTopTreeCells(page);
    expect(after).toEqual(before.map(cell => ({ row: cell.row, col: cell.col - 1 })));
    expect(errors).toEqual([]);
});

test("production single artifact는 TSX source와 source map을 제공하지 않는다", async ({ page }) => {
    test.skip(process.env.PLAYWRIGHT_VITE_DEV === "1", "production artifact 전용 검증");
    await page.goto("/pages/tetrisSingle.html");
    const modulePath = await page.locator('script[type="module"]').getAttribute("src");
    expect(modulePath).toBeTruthy();
    expect((await page.request.get("/pages/tetrisSingle.tsx")).status()).toBe(404);
    expect((await page.request.get(`${modulePath}.map`)).status()).toBe(404);
});
