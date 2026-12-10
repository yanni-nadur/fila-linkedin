// -- TYPES

export type QuotaBucket = "recruiterBr" | "recruiterAbroad" | "techLeader";

export type InviteStatus =
    | "queued"
    | "sent"
    | "skipped"
    | "pending"
    | "accepted"
    | "ignored";

export type ParsedCard = {
    profileUrl: string;
    personName: string;
    headlineText: string;
    locationText: string;
    degreeText: string;
    insightText: string;
    searchUrl: string;
};

export type BucketedCard = ParsedCard & {
    quotaBucket: QuotaBucket;
};

export type ScoredCard = BucketedCard & {
    score: number;
    discardReason: string | null;
};

export type QueueEntry = {
    profileUrl: string;
    personName: string;
    headlineText: string;
    locationText: string;
    quotaBucket: QuotaBucket;
    score: number;
    searchUrl: string;
    status: InviteStatus;
    detailText: string | null;
    queuedOn: string;
    sentOn: string | null;
    resolvedOn: string | null;
    seenOnSentPage: boolean;
    sentWithNote: boolean;
};

export type AppState = {
    warmupStartedOn: string | null;
    limitLockedUntil: string | null;
    capStepDown: number;
    lastConnectAt: number | null;
    lastAcceptanceSyncOn: string | null;
    acceptancePaused: boolean;
    entryByUrlMap: Record<string, QueueEntry>;
    todayQueueUrlArray: string[];
    todayQueueOn: string | null;
    searchPagesUsedOn: string | null;
    searchPageCount: number;
    suggestionFilterKey: string | null;
};

export type SentInvitation = {
    profileUrl: string;
    personName: string;
};

export type ConnectResult =
    | { outcome: "sent" }
    | { outcome: "alreadyPending" }
    | { outcome: "limit" }
    | { outcome: "notFound" }
    | { outcome: "skipped"; reason: string; permanent: boolean }
    | { outcome: "noteLimit" };
