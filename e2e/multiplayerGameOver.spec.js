/**
 * 서버가 결정한 game-over 이후 같은 두 플레이어가 방을 재사용할 수 있는지 검증한다.
 *
 * 두 BrowserContext로 PVP 경기를 준비하고 Host를 빠르게 top-out시킨 뒤, 양쪽 결과 화면과
 * 로비 복귀 상태를 확인한다. 중간 assertion이 실패해도 finally에서 두 context를 닫는다.
 */
const { test, expect } = require("@playwright/test");
const { monitorPlacementLogs } = require("./helpers/placementLogs.js");
const {
    MULTI_LOBBY_URL,
    createPlayerPages,
    enterTwoPlayerMatch,
    hardDropUntilMatchFinishes,
} = require("./helpers/multiplayer.js");

test("server game over 이후 두 플레이어가 로비로 돌아오면 재시작할 수 있다", async ({ browser }, testInfo) => {
    const players = await createPlayerPages(browser);
    const { hostPage, guestPage } = players;
    const logs = monitorPlacementLogs(hostPage);

    try {
        await enterTwoPlayerMatch(hostPage, guestPage);
        await hardDropUntilMatchFinishes(hostPage, 1);

        const hostLobbyButton = hostPage.locator(
            '.game-text[data-player="1"] .match-lobby-btn',
        );
        const guestLobbyButton = guestPage.locator(
            '.game-text[data-player="2"] .match-lobby-btn',
        );

        await expect(hostPage.locator('.game-text[data-player="1"] > span')).toHaveText("패배");
        await expect(hostPage.locator('.game-text[data-player="2"] > span')).toHaveText("승리");
        await expect(guestPage.locator('.game-text[data-player="1"] > span')).toHaveText("패배");
        await expect(guestPage.locator('.game-text[data-player="2"] > span')).toHaveText("승리");
        await expect(hostLobbyButton).toBeVisible();
        await expect(guestLobbyButton).toBeVisible();
        await logs.verifyAndWrite(testInfo, "multi");

        await Promise.all([
            hostPage.waitForURL(MULTI_LOBBY_URL),
            guestPage.waitForURL(MULTI_LOBBY_URL),
            hostLobbyButton.click(),
            guestLobbyButton.click(),
        ]);

        await expect(hostPage.locator("#roomStateText")).toHaveText("대기 중");
        await expect(guestPage.locator("#roomStateText")).toHaveText("대기 중");
        await expect(hostPage.locator("#roomPlayerCountText")).toHaveText("2");
        await expect(hostPage.locator("#btnPrimaryAction")).toBeEnabled();
        await expect(guestPage.locator("#btnPrimaryAction")).toBeDisabled();
    } finally {
        logs.dispose();
        await players.close();
    }
});

test("결과 화면은 서버 기록을 비교해 보여 주고 양쪽이 동의하면 같은 방에서 바로 재대결한다", async ({ browser }) => {
    const players = await createPlayerPages(browser);
    const { hostPage, guestPage } = players;
    const hostResult = hostPage.locator('.game-text[data-player="1"]');
    const guestResult = guestPage.locator('.game-text[data-player="2"]');

    try {
        const roomId = await enterTwoPlayerMatch(hostPage, guestPage);
        await hardDropUntilMatchFinishes(hostPage, 1);

        await expect(hostResult.locator(".match-summary caption")).toHaveText(/^경기 시간 \d+:\d\d$/);
        await expect(hostResult.locator(".match-summary tbody th")).toHaveText(["점수", "지운 줄", "보낸 공격", "초당 배치"]);
        // 같은 기록을 각자 자기 것부터 보여 주므로 두 화면의 열은 서로 뒤집힌 값이어야 한다.
        const readRows = result => result.locator(".match-summary tbody tr").evaluateAll(rows => (
            rows.map(row => [...row.querySelectorAll("td")].map(cell => cell.textContent))
        ));
        const hostRows = await readRows(hostResult);
        expect(await readRows(guestResult)).toEqual(hostRows.map(([mine, opponent]) => [opponent, mine]));
        expect(Number(hostRows[0][0])).toBeGreaterThan(0);
        expect(Number(hostRows[3][0])).toBeGreaterThan(0);
        await expect(guestResult.locator(".match-summary")).toHaveCount(1);
        await expect(hostPage.locator(".match-summary")).toHaveCount(1);

        await hostResult.locator(".match-rematch-btn").click();
        await expect(hostResult.locator(".match-rematch-btn")).toBeDisabled();
        await expect(hostResult.locator(".match-rematch-status")).toHaveText("상대의 응답을 기다리는 중입니다.");
        await expect(guestResult.locator(".match-rematch-status")).toHaveText("상대가 재대결을 원합니다.");

        await guestResult.locator(".match-rematch-btn").click();
        for (const page of [hostPage, guestPage]) {
            await expect(page.locator(".match-summary")).toHaveCount(0);
            await expect(page.locator("#roomCodeText")).toContainText(roomId);
            await expect(page.locator('.game-text[data-player="1"]')).toBeHidden({ timeout: 10_000 });
            await expect(page.locator('.player-column[data-player="1"] .score')).toHaveText("0");
        }
    } finally {
        await players.close();
    }
});

test("상대가 로비로 돌아가면 재대결 버튼을 없애고 이유를 알린다", async ({ browser }) => {
    const players = await createPlayerPages(browser);
    const { hostPage, guestPage } = players;
    const hostResult = hostPage.locator('.game-text[data-player="1"]');

    try {
        await enterTwoPlayerMatch(hostPage, guestPage);
        await hardDropUntilMatchFinishes(hostPage, 1);
        await hostResult.locator(".match-rematch-btn").click();
        await guestPage.locator('.game-text[data-player="2"] .match-lobby-btn').click();

        await expect(hostResult.locator(".match-rematch-status")).toHaveText("상대가 로비로 돌아갔습니다.");
        await expect(hostResult.locator(".match-rematch-btn")).toHaveCount(0);
        await hostResult.locator(".match-lobby-btn").click();
        await expect(hostPage.locator("#roomStateText")).toHaveText("대기 중");
        await expect(hostPage.locator("#btnPrimaryAction")).toBeEnabled();
    } finally {
        await players.close();
    }
});
