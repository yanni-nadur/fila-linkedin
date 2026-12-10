// -- IMPORTS

import { shouldPauseForAcceptance } from "./acceptance";
import { addDays } from "./dates";
import { getTodayIsoDate } from "./dates";
import type { DailyQuota } from "./quota";
import type { AppState } from "./types";
import type { QueueEntry } from "./types";

// -- CONSTANTS

export const CONNECT_COOLDOWN_MS = 15000;
export const LIMIT_LOCK_DAY_COUNT = 7;

// -- TYPES

export type SendGuard =
    | { ok: true }
    | { ok: false; reason: string };

// -- FUNCTIONS

export function createEmptyState(): AppState
{
    return {
        warmupStartedOn: null,
        limitLockedUntil: null,
        capStepDown: 0,
        lastConnectAt: null,
        lastAcceptanceSyncOn: null,
        acceptancePaused: false,
        entryByUrlMap: {},
        todayQueueUrlArray: [],
        todayQueueOn: null,
        searchPagesUsedOn: null,
        searchPageCount: 0,
        suggestionFilterKey: null
    };
}

// ~~

export function isLimitLockActive(
    limitLockedUntil: string | null,
    today: string
): boolean
{
    if (limitLockedUntil === null)
    {
        return false;
    }
    return today < limitLockedUntil;
}

// ~~

export function countSentOnDate(
    state: AppState,
    isoDate: string
): number
{
    let count = 0;
    for (let entry of Object.values(state.entryByUrlMap))
    {
        if (entry.sentOn === isoDate)
        {
            count += 1;
        }
    }
    return count;
}

// ~~

export function countSentSince(
    state: AppState,
    startIsoDate: string,
    endIsoDate: string
): number
{
    let count = 0;
    for (let entry of Object.values(state.entryByUrlMap))
    {
        if (entry.sentOn === null)
        {
            continue;
        }
        if (entry.sentOn >= startIsoDate && entry.sentOn <= endIsoDate)
        {
            count += 1;
        }
    }
    return count;
}

// ~~

export function getCooldownRemainingMs(
    lastConnectAt: number | null,
    nowMs: number
): number
{
    if (lastConnectAt === null)
    {
        return 0;
    }
    let elapsedMs = nowMs - lastConnectAt;
    if (elapsedMs >= CONNECT_COOLDOWN_MS)
    {
        return 0;
    }
    return CONNECT_COOLDOWN_MS - elapsedMs;
}

// ~~

export function evaluateSendGuard(
    state: AppState,
    quota: DailyQuota,
    weekStartIsoDate: string,
    today: string,
    nowMs: number
): SendGuard
{
    if (state.acceptancePaused || shouldPauseForAcceptance(state, today))
    {
        return {
            ok: false,
            reason: "A taxa de aceite ficou abaixo de 25%. Ajuste a busca antes de subir o volume."
        };
    }
    if (isLimitLockActive(state.limitLockedUntil, today))
    {
        return {
            ok: false,
            reason: `O LinkedIn mostrou limite de convites. A fila fica travada até ${state.limitLockedUntil}.`
        };
    }

    let cooldownMs = getCooldownRemainingMs(state.lastConnectAt, nowMs);
    if (cooldownMs > 0)
    {
        let secondCount = Math.ceil(cooldownMs / 1000);
        return {
            ok: false,
            reason: `Espere ${secondCount}s antes do próximo convite.`
        };
    }
    if (countSentOnDate(state, today) >= quota.dailyTotal)
    {
        return {
            ok: false,
            reason: "A cota de hoje já foi usada."
        };
    }
    if (countSentSince(state, weekStartIsoDate, today) >= quota.weeklyCap)
    {
        return {
            ok: false,
            reason: "O teto da semana já foi usado."
        };
    }
    return { ok: true };
}

// ~~

export function applyLimitLock(
    state: AppState,
    today: string
): AppState
{
    return {
        ...state,
        limitLockedUntil: addDays(today, LIMIT_LOCK_DAY_COUNT),
        capStepDown: state.capStepDown + 1
    };
}

// ~~

export function getBlockedUrlSet(state: AppState): Set<string>
{
    return new Set(Object.keys(state.entryByUrlMap));
}

// ~~

export function getRemainingByBucket(
    state: AppState,
    quotaByBucket: Record<string, number>,
    today: string
): Record<string, number>
{
    let used: Record<string, number> = {};
    for (let quotaBucket of Object.keys(quotaByBucket))
    {
        used[quotaBucket] = 0;
    }

    for (let entry of Object.values(state.entryByUrlMap))
    {
        if (quotaByBucket[entry.quotaBucket] === undefined)
        {
            continue;
        }
        if (entry.sentOn === today)
        {
            used[entry.quotaBucket] += 1;
            continue;
        }
        if (entry.status === "queued" && entry.queuedOn === today)
        {
            used[entry.quotaBucket] += 1;
        }
    }

    let remaining: Record<string, number> = {};
    for (let quotaBucket of Object.keys(quotaByBucket))
    {
        remaining[quotaBucket] = Math.max(0, quotaByBucket[quotaBucket] - used[quotaBucket]);
    }
    return remaining;
}

// ~~

export function countQueuedOnDate(
    state: AppState,
    today: string
): number
{
    let count = 0;
    for (let entry of Object.values(state.entryByUrlMap))
    {
        if (entry.status === "queued" && entry.queuedOn === today)
        {
            count += 1;
        }
    }
    return count;
}

// ~~

export function countQueuedByBucket(
    state: AppState,
    today: string
): Record<string, number>
{
    let countByBucket: Record<string, number> = {};
    for (let entry of Object.values(state.entryByUrlMap))
    {
        if (entry.status === "queued" && entry.queuedOn === today)
        {
            let current = countByBucket[entry.quotaBucket] ?? 0;
            countByBucket[entry.quotaBucket] = current + 1;
        }
    }
    return countByBucket;
}

// ~~

export function clearSearchBudget(state: AppState): AppState
{
    return {
        ...state,
        searchPagesUsedOn: null,
        searchPageCount: 0
    };
}

// ~~

export function withQueuedCards(
    state: AppState,
    cardArray: Array<{
        profileUrl: string;
        personName: string;
        headlineText: string;
        locationText: string;
        quotaBucket: QueueEntry["quotaBucket"];
        score: number;
        searchUrl: string;
    }>,
    today: string,
    searchPageCount: number
): AppState
{
    let entryByUrlMap: Record<string, QueueEntry> = {
        ...state.entryByUrlMap
    };
    let todayQueueUrlArray = state.todayQueueOn === today
        ? state.todayQueueUrlArray.slice()
        : [];

    for (let card of cardArray)
    {
        if (entryByUrlMap[card.profileUrl] !== undefined)
        {
            continue;
        }
        entryByUrlMap[card.profileUrl] = {
            profileUrl: card.profileUrl,
            personName: card.personName,
            headlineText: card.headlineText,
            locationText: card.locationText,
            quotaBucket: card.quotaBucket,
            score: card.score,
            searchUrl: card.searchUrl,
            status: "queued",
            detailText: null,
            queuedOn: today,
            sentOn: null,
            resolvedOn: null,
            seenOnSentPage: false,
            sentWithNote: false
        };
        todayQueueUrlArray.push(card.profileUrl);
    }

    return {
        ...state,
        entryByUrlMap: entryByUrlMap,
        todayQueueUrlArray: todayQueueUrlArray,
        todayQueueOn: today,
        searchPagesUsedOn: today,
        searchPageCount: searchPageCount
    };
}

// ~~

export function withEntryPatch(
    state: AppState,
    profileUrl: string,
    patch: Partial<QueueEntry>
): AppState
{
    let current = state.entryByUrlMap[profileUrl];
    if (current === undefined)
    {
        return state;
    }
    return {
        ...state,
        entryByUrlMap: {
            ...state.entryByUrlMap,
            [profileUrl]: {
                ...current,
                ...patch
            }
        }
    };
}

// ~~

export function markSent(
    state: AppState,
    profileUrl: string,
    today: string,
    nowMs: number,
    sentWithNote: boolean = false
): AppState
{
    let next = withEntryPatch(state, profileUrl, {
        status: "sent",
        sentOn: today,
        detailText: null,
        sentWithNote: sentWithNote
    });
    return {
        ...next,
        lastConnectAt: nowMs
    };
}

// ~~

export function markSkipped(
    state: AppState,
    profileUrl: string,
    detailText: string
): AppState
{
    let next = withEntryPatch(state, profileUrl, {
        status: "skipped",
        detailText: detailText
    });
    return {
        ...next,
        todayQueueUrlArray: next.todayQueueUrlArray.filter(function (queuedUrl)
        {
            return queuedUrl !== profileUrl;
        })
    };
}

// ~~

export function markAlreadyPending(
    state: AppState,
    profileUrl: string
): AppState
{
    return withEntryPatch(state, profileUrl, {
        status: "pending",
        detailText: "Já estava pendente no LinkedIn.",
        sentOn: null
    });
}

// ~~

export function expireStaleQueue(
    state: AppState,
    today: string
): AppState
{
    if (state.todayQueueOn === null || state.todayQueueOn === today)
    {
        return state;
    }

    let entryByUrlMap: Record<string, QueueEntry> = {
        ...state.entryByUrlMap
    };
    for (let profileUrl of state.todayQueueUrlArray)
    {
        let entry = entryByUrlMap[profileUrl];
        if (entry !== undefined && entry.status === "queued")
        {
            entryByUrlMap[profileUrl] = {
                ...entry,
                status: "skipped",
                detailText: "A fila desse dia fechou sem convite."
            };
        }
    }

    return {
        ...state,
        entryByUrlMap: entryByUrlMap,
        todayQueueUrlArray: [],
        todayQueueOn: null,
        suggestionFilterKey: null
    };
}

// ~~

export function withSuggestionFilterKey(
    state: AppState,
    suggestionFilterKey: string
): AppState
{
    return {
        ...state,
        suggestionFilterKey: suggestionFilterKey
    };
}

// ~~

export function releaseTodayQueue(
    state: AppState,
    today: string
): AppState
{
    let entryByUrlMap: Record<string, QueueEntry> = {
        ...state.entryByUrlMap
    };
    for (let [profileUrl, entry] of Object.entries(entryByUrlMap))
    {
        if (entry.status === "queued" && entry.queuedOn === today)
        {
            delete entryByUrlMap[profileUrl];
        }
    }
    return {
        ...state,
        entryByUrlMap: entryByUrlMap,
        todayQueueUrlArray: state.todayQueueUrlArray.filter(function (profileUrl)
        {
            return entryByUrlMap[profileUrl] !== undefined;
        })
    };
}

// ~~

export function ensureWarmup(
    state: AppState,
    now: Date
): AppState
{
    if (state.warmupStartedOn !== null)
    {
        return state;
    }
    return {
        ...state,
        warmupStartedOn: getTodayIsoDate(now)
    };
}
