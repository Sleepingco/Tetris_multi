/**
 * index와 lobby React shell의 event listener 수명과 production artifact 경계를 검증한다.
 *
 * Socket.IO 전송 frame과 브라우저 오류를 먼저 수집한 뒤 reload·BFCache·사용자 상호작용을
 * 실행한다. 두 사용자 시나리오는 독립 context로 session을 격리하고 finally에서 닫아,
 * listener 중복과 token 노출을 실제 브라우저 수명 주기 안에서 확인한다.
 */
const { test, expect } = require("@playwright/test");
const { parseSocketIoFrame } = require("./helpers/multiplayer.js");

function monitorSentSocketEvents(page) {
    const events = [];
    const record = payload => {
        const [eventName] = parseSocketIoFrame(payload) || [];
        if (eventName) events.push(eventName);
    };
    page.on("request", request => {
        if (request.method() !== "POST" || !request.url().includes("/socket.io/")) return;
        request.postData()?.split("\x1e").forEach(record);
    });
    page.on("websocket", webSocket => {
        webSocket.on("framesent", ({ payload }) => record(payload));
    });
    return events;
}

function captureBrowserErrors(page) {
    const consoleMessages = [];
    const errors = [];
    page.on("console", message => {
        consoleMessages.push(message.text());
        if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", error => errors.push(error.message));
    return { consoleMessages, errors };
}

test("React lobby lifecycle은 listener와 초기 room sync를 한 세트만 유지한다", async ({ browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const hostPage = await hostContext.newPage();
    const guestPage = await guestContext.newPage();
    const hostEvents = monitorSentSocketEvents(hostPage);
    const hostErrors = captureBrowserErrors(hostPage);
    const guestErrors = captureBrowserErrors(guestPage);

    try {
        await hostPage.goto("/pages/multiLobby.html");
        await expect(hostPage.locator("#btnCreateRoom")).toBeEnabled();
        await hostPage.locator("#btnCreateRoom").click();
        await expect(hostPage.locator("#roomStatus")).toBeVisible();
        await expect(hostPage.locator("#chatMessages .chat-msg").filter({
            hasText: "방이 생성되었습니다.",
        })).toHaveCount(1);
        const roomId = (await hostPage.locator("#roomCodeText").textContent()).trim();

        hostEvents.length = 0;
        await hostPage.reload();
        await expect(hostPage.locator("#roomCodeText")).toHaveText(roomId);
        await expect.poll(() => hostEvents.filter(event => event === "room:sync").length).toBe(1);
        await hostPage.waitForTimeout(200);
        expect(hostEvents.filter(event => event === "room:sync")).toHaveLength(1);

        await guestPage.goto("/pages/multiLobby.html");
        await guestPage.locator("#roomCodeInput").fill(roomId);
        await guestPage.locator("#btnJoinCode").click();
        await expect(hostPage.locator("#roomPlayerCountText")).toHaveText("2");
        await guestPage.getByRole("radio", { name: "방", exact: true }).check();
        await guestPage.locator("#chatInput").fill("react-lifecycle-message");
        await guestPage.locator("#chatForm").getByRole("button", { name: "전송" }).click();
        await expect(hostPage.locator("#chatMessages .chat-msg").filter({
            hasText: "react-lifecycle-message",
        })).toHaveCount(1);

        const hostToken = await hostPage.evaluate(() => {
            return JSON.parse(sessionStorage.getItem("tetris:playerSession")).token;
        });
        const guestToken = await guestPage.evaluate(() => {
            return JSON.parse(sessionStorage.getItem("tetris:playerSession")).token;
        });
        expect(hostPage.url().includes(hostToken)).toBe(false);
        expect((await hostPage.content()).includes(hostToken)).toBe(false);
        expect(hostErrors.consoleMessages.join("\n").includes(hostToken)).toBe(false);
        expect(guestPage.url().includes(guestToken)).toBe(false);
        expect((await guestPage.content()).includes(guestToken)).toBe(false);
        expect(guestErrors.consoleMessages.join("\n").includes(guestToken)).toBe(false);
        expect(hostErrors.errors).toEqual([]);
        expect(guestErrors.errors).toEqual([]);
    } finally {
        await Promise.allSettled([hostContext.close(), guestContext.close()]);
    }
});

test("index BFCache 복귀는 reload 후 sound toggle listener를 복원한다", async ({ page }) => {
    await page.addInitScript(() => {
        localStorage.setItem("tetrisSoundEnabled", "false");
    });
    await page.goto("/pages/index.html");
    const soundToggle = page.locator("#soundToggle");
    const initialPressed = await soundToggle.getAttribute("aria-pressed");

    await page.evaluate(() => {
        window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    });
    await Promise.all([
        page.waitForNavigation(),
        page.evaluate(() => {
            window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
        }),
    ]);

    await soundToggle.click();
    await expect(soundToggle).not.toHaveAttribute("aria-pressed", initialPressed);
});

test("index는 첫 사용자 상호작용에서 로비 BGM만 한 번 불러온다", async ({ page }) => {
    const audioRequests = [];
    page.on("request", request => {
        if (request.url().endsWith(".m4a")) audioRequests.push(request.url());
    });
    await page.goto("/pages/index.html");
    await expect(page.locator("#soundToggle")).toHaveText("사운드 켜기");
    expect(audioRequests).toHaveLength(0);
    await page.evaluate(() => document.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(audioRequests).toHaveLength(0);

    await page.locator("#nicknameInput").click();
    await expect(page.locator("#soundToggle")).toHaveAttribute("aria-pressed", "true");
    expect(audioRequests).toEqual([expect.stringContaining("tetris_lobby_music")]);
});

test("index sound toggle은 차단된 BGM을 첫 클릭에서 켠다", async ({ page }) => {
    await page.addInitScript(() => {
        localStorage.setItem("tetrisSoundEnabled", "true");
    });
    await page.goto("/pages/index.html");

    const soundToggle = page.locator("#soundToggle");
    await expect(soundToggle).toHaveText("사운드 켜기");
    await expect(soundToggle).toHaveAttribute("aria-pressed", "false");

    await soundToggle.click();
    await expect(soundToggle).toHaveText("사운드 끄기");
    await expect(soundToggle).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(() => localStorage.getItem("tetrisSoundEnabled"))).toBe("true");

    await soundToggle.click();
    await expect(soundToggle).toHaveText("사운드 켜기");
    await expect(soundToggle).toHaveAttribute("aria-pressed", "false");
    expect(await page.evaluate(() => localStorage.getItem("tetrisSoundEnabled"))).toBe("false");
});

test("production React artifact는 TSX source와 source map을 제공하지 않는다", async ({ page }) => {
    test.skip(process.env.PLAYWRIGHT_VITE_DEV === "1", "production artifact 전용 검증");
    await page.goto("/pages/multiLobby.html");
    const modulePath = await page.locator('script[type="module"]').getAttribute("src");
    expect(modulePath).toBeTruthy();
    expect((await page.request.get("/pages/multiLobby.tsx")).status()).toBe(404);
    expect((await page.request.get(`${modulePath}.map`)).status()).toBe(404);
});
