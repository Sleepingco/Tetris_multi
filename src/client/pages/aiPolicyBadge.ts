import type { ServerToClientParsedPayload } from "../../shared/socketContractTypes";

export type Badge = { text: string; title?: string };
type PveAiPolicy = ServerToClientParsedPayload<"pve:ai-policy">;

/** 서버가 실제로 사용할 정책을 알려 주기 전까지 보여 줄 AI 이름이다. */
export function pendingAiBadge(aiPolicy: PveAiPolicy["policyRequested"] | null): Badge {
    if (aiPolicy === "human_imitation_cnn") return { text: "CNN P4 · 준비 중" };
    if (aiPolicy === "human_imitation") return { text: "사람 모방 AI · 준비 중" };
    if (aiPolicy === "placement_v4") return { text: "실험 AI · 준비 중" };
    return { text: "AI 상대 · 휴리스틱" };
}

/** 요청한 정책과 실제 사용 정책이 다르면 대체 이유까지 표시한다. */
export function aiPolicyBadge(policy: PveAiPolicy): Badge {
    const imitationLabel = policy.policyRequested === "human_imitation_cnn" ? "CNN P4" : "사람 모방 AI";
    if (policy.policyUsed === "human_imitation" || policy.policyUsed === "human_imitation_cnn") {
        return { text: `${imitationLabel} · 동작 중` };
    }
    if (policy.policyRequested === "human_imitation" || policy.policyRequested === "human_imitation_cnn") {
        return {
            text: `${imitationLabel} · 휴리스틱 전환`,
            title: policy.fallbackReason === "HUMAN_IMITATION_BUSY"
                ? "다른 경기에서 이미 사용 중"
                : "모델을 사용할 수 없어 전환",
        };
    }
    if (policy.policyUsed === "placement_v4") return { text: "실험 AI · 동작 중" };

    const text = policy.policyRequested === "placement_v4" ? "실험 AI · 휴리스틱 전환" : "AI 상대 · 휴리스틱";
    if (!policy.fallbackReason) return { text };
    return {
        text,
        title: policy.fallbackReason === "RULESET_INCOMPATIBLE"
            ? "새 규칙 미지원 · 휴리스틱 사용"
            : "모델을 사용할 수 없어 전환",
    };
}
