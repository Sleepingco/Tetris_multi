import type { ServerToClientParsedPayload } from "../../../shared/socketContractTypes";

export type MatchSummary = NonNullable<ServerToClientParsedPayload<"match:finish">["summary"]>;
/** 재대결 버튼 상태다. 양쪽 동의 여부는 서버가 결정하고 여기서는 받은 결과만 표시한다. */
export type RematchState = {
    requested: boolean;
    opponent: "undecided" | "ready" | "lobby" | "left";
    message: string | null;
};

function formatDuration(durationMs: number): string {
    const seconds = Math.floor(durationMs / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function piecesPerSecond(pieces: number, durationMs: number): string {
    return durationMs > 0 ? (pieces / (durationMs / 1000)).toFixed(2) : "0.00";
}

/** 서버가 확정한 양쪽 기록을 내 기록부터 비교해서 보여 준다. */
export function MatchSummaryTable({ summary, myPlayerId }: { summary: MatchSummary; myPlayerId: string }) {
    const mine = summary.players.find(player => player.playerId === myPlayerId);
    const opponent = summary.players.find(player => player.playerId !== myPlayerId);
    if (!mine || !opponent) return null;

    const rows = [
        ["점수", mine.score, opponent.score],
        ["지운 줄", mine.lines, opponent.lines],
        ["보낸 공격", mine.sentLines, opponent.sentLines],
        ["초당 배치", piecesPerSecond(mine.pieces, summary.durationMs), piecesPerSecond(opponent.pieces, summary.durationMs)],
    ];
    return (
        <table className="match-summary">
            <caption>경기 시간 {formatDuration(summary.durationMs)}</caption>
            <thead>
                <tr><td /><th scope="col">나</th><th scope="col">상대</th></tr>
            </thead>
            <tbody>
                {rows.map(([label, myValue, opponentValue]) => (
                    <tr key={label}>
                        <th scope="row">{label}</th>
                        <td>{myValue}</td>
                        <td>{opponentValue}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

export function RematchControl({ state, onRematch }: { state: RematchState; onRematch: () => void }) {
    const available = state.opponent === "undecided" || state.opponent === "ready";
    const status = state.message
        ?? (state.opponent === "left" ? "상대가 방을 나갔습니다."
            : state.opponent === "lobby" ? "상대가 로비로 돌아갔습니다."
                : state.requested ? "상대의 응답을 기다리는 중입니다."
                    : state.opponent === "ready" ? "상대가 재대결을 원합니다." : null);
    return (
        <>
            {available && (
                <button className="match-rematch-btn" type="button" disabled={state.requested} onClick={onRematch}>
                    {state.requested ? "재대결 요청함" : "재대결"}
                </button>
            )}
            {status && <p className="match-rematch-status">{status}</p>}
        </>
    );
}
