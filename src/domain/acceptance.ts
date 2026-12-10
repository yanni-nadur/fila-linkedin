// -- IMPORTS

import { getDaySpan } from "./dates";
import type { AppState } from "./types";
import type { QueueEntry } from "./types";

// -- CONSTANTS

export const ACCEPTANCE_MIN_SENT_COUNT = 30;
export const ACCEPTANCE_MIN_RATE = 0.25;
export const ACCEPTANCE_MIN_AGE_DAY_COUNT = 14;
export const IGNORE_AFTER_DAY_COUNT = 21;

// -- TYPES

export type AcceptanceSnapshot = {
    sentCount: number;
    acceptedCount: number;
    ignoredCount: number;
    unresolvedCount: number;
    rate: number;
    oldestSentOn: string | null;
};

// -- FUNCTIONS

function isTrackedSend(entry: QueueEntry): boolean
{
    if (entry.sentOn === null)
    {
        return false;
    }
    return entry.status !== "skipped";
}

// ~~

export function getAcceptanceSnapshot(state: AppState): AcceptanceSnapshot
{
    let sentCount = 0;
    let acceptedCount = 0;
    let ignoredCount = 0;
    let unresolvedCount = 0;
    let oldestSentOn: string | null = null;

    for (let entry of Object.values(state.entryByUrlMap))
    {
        if (!isTrackedSend(entry))
        {
            continue;
        }
        sentCount += 1;
        if (oldestSentOn === null || (entry.sentOn !== null && entry.sentOn < oldestSentOn))
        {
            oldestSentOn = entry.sentOn;
        }
        if (entry.status === "accepted")
        {
            acceptedCount += 1;
        }
        else if (entry.status === "ignored")
        {
            ignoredCount += 1;
        }
        else
        {
            unresolvedCount += 1;
        }
    }

    let rate = sentCount === 0 ? 1 : acceptedCount / sentCount;
    return {
        sentCount: sentCount,
        acceptedCount: acceptedCount,
        ignoredCount: ignoredCount,
        unresolvedCount: unresolvedCount,
        rate: rate,
        oldestSentOn: oldestSentOn
    };
}

// ~~

export function shouldPauseForAcceptance(
    state: AppState,
    today: string
): boolean
{
    if (state.lastAcceptanceSyncOn === null)
    {
        return false;
    }

    let snapshot = getAcceptanceSnapshot(state);
    if (snapshot.sentCount < ACCEPTANCE_MIN_SENT_COUNT)
    {
        return false;
    }
    if (snapshot.oldestSentOn === null)
    {
        return false;
    }
    if (getDaySpan(snapshot.oldestSentOn, today) < ACCEPTANCE_MIN_AGE_DAY_COUNT)
    {
        return false;
    }
    return snapshot.rate < ACCEPTANCE_MIN_RATE;
}

// ~~

export function applyAcceptanceSync(
    state: AppState,
    pendingUrlArray: string[],
    today: string,
    emptyState = false
): AppState
{
    let pendingUrlSet = new Set(pendingUrlArray);
    let entryByUrlMap: Record<string, QueueEntry> = {
        ...state.entryByUrlMap
    };

    for (let profileUrl of Object.keys(entryByUrlMap))
    {
        let entry = entryByUrlMap[profileUrl];
        if (entry.status !== "sent" && entry.status !== "pending")
        {
            continue;
        }
        if (entry.sentOn === null)
        {
            if (pendingUrlSet.has(profileUrl))
            {
                entryByUrlMap[profileUrl] = {
                    ...entry,
                    seenOnSentPage: true
                };
            }
            continue;
        }

        if (pendingUrlSet.has(profileUrl))
        {
            let ageDayCount = getDaySpan(entry.sentOn, today);
            if (ageDayCount >= IGNORE_AFTER_DAY_COUNT)
            {
                entryByUrlMap[profileUrl] = {
                    ...entry,
                    status: "ignored",
                    resolvedOn: today,
                    seenOnSentPage: true
                };
            }
            else
            {
                entryByUrlMap[profileUrl] = {
                    ...entry,
                    status: "pending",
                    seenOnSentPage: true
                };
            }
            continue;
        }

        // Empty list is a full read; otherwise only mark people we already saw pending.
        if (entry.seenOnSentPage || emptyState)
        {
            entryByUrlMap[profileUrl] = {
                ...entry,
                status: "accepted",
                resolvedOn: today
            };
        }
    }

    let nextState: AppState = {
        ...state,
        entryByUrlMap: entryByUrlMap,
        lastAcceptanceSyncOn: today,
        acceptancePaused: false
    };
    nextState.acceptancePaused = shouldPauseForAcceptance(nextState, today);
    return nextState;
}
