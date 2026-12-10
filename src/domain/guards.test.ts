// -- IMPORTS

import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { applyLimitLock } from "./guards";
import { CONNECT_COOLDOWN_MS } from "./guards";
import { countSentOnDate } from "./guards";
import { createEmptyState } from "./guards";
import { evaluateSendGuard } from "./guards";
import { expireStaleQueue } from "./guards";
import { isLimitLockActive } from "./guards";
import { markSent } from "./guards";
import { releaseTodayQueue } from "./guards";
import { withQueuedCards } from "./guards";
import { getQuotaForDay } from "./quota";
import type { QueueEntry } from "./types";

// -- FUNCTIONS

function guardFor(state: ReturnType<typeof createEmptyState>, today: string, nowMs: number)
{
    return evaluateSendGuard(
        state,
        getQuotaForDay(1, state.capStepDown),
        "2026-01-01",
        today,
        nowMs
    );
}

// -- STATEMENTS

describe("guards", function ()
{
    it("blocks a second click during the cooldown and after the daily quota", function ()
    {
        let state = createEmptyState();
        state.warmupStartedOn = "2026-01-01";
        state.lastConnectAt = 10_000;
        let cooling = guardFor(state, "2026-01-01", 10_000 + 1000);
        expect(cooling.ok).toBe(false);
        let ready = guardFor(state, "2026-01-01", 10_000 + CONNECT_COOLDOWN_MS);
        expect(ready.ok).toBe(true);

        for (let index = 0; index < 5; index += 1)
        {
            let profileUrl = `https://www.linkedin.com/in/person-${index}`;
            state = withQueuedCards(state, [{
                profileUrl: profileUrl,
                personName: `Person ${index}`,
                headlineText: "Tech Recruiter",
                locationText: "São Paulo",
                quotaBucket: "recruiterBr",
                score: 8,
                searchUrl: "https://www.linkedin.com/search/results/people/?keywords=test"
            }], "2026-01-01", 3);
            state = markSent(state, profileUrl, "2026-01-01", 20_000 + index);
        }
        expect(countSentOnDate(state, "2026-01-01")).toBe(5);
        expect(guardFor(state, "2026-01-01", 80_000).ok).toBe(false);
    });

    it("locks for seven days and steps the next ceiling down", function ()
    {
        let locked = applyLimitLock(createEmptyState(), "2026-01-01");
        expect(locked.limitLockedUntil).toBe(addDays("2026-01-01", 7));
        expect(locked.capStepDown).toBe(1);
        expect(isLimitLockActive(locked.limitLockedUntil, "2026-01-07")).toBe(true);
        expect(isLimitLockActive(locked.limitLockedUntil, "2026-01-08")).toBe(false);
        expect(guardFor(locked, "2026-01-03", 0).ok).toBe(false);
    });

    it("does not queue the same profile twice", function ()
    {
        let state = createEmptyState();
        let card = {
            profileUrl: "https://www.linkedin.com/in/ana-lima",
            personName: "Ana Lima",
            headlineText: "Tech Recruiter",
            locationText: "São Paulo",
            quotaBucket: "recruiterBr" as const,
            score: 9,
            searchUrl: "https://www.linkedin.com/search/results/people/?keywords=test"
        };
        state = withQueuedCards(state, [card], "2026-01-01", 1);
        state = withQueuedCards(state, [card], "2026-01-01", 2);
        expect(state.todayQueueUrlArray).toEqual([
            "https://www.linkedin.com/in/ana-lima"
        ]);
        let stored: QueueEntry | undefined = state.entryByUrlMap[card.profileUrl];
        expect(stored?.status).toBe("queued");
    });

    it("closes an unfinished queue on the next day and keeps sent invites", function ()
    {
        let state = createEmptyState();
        let card = {
            profileUrl: "https://www.linkedin.com/in/ana-lima",
            personName: "Ana Lima",
            headlineText: "Tech Recruiter",
            locationText: "São Paulo",
            quotaBucket: "recruiterBr" as const,
            score: 9,
            searchUrl: "https://www.linkedin.com/search/results/people/?keywords=test"
        };
        state = withQueuedCards(state, [card], "2026-01-01", 3);
        state = markSent(state, card.profileUrl, "2026-01-01", 1_000);
        let kept = {
            profileUrl: "https://www.linkedin.com/in/bia-nunes",
            personName: "Bia Nunes",
            headlineText: "Tech Recruiter",
            locationText: "São Paulo",
            quotaBucket: "recruiterBr" as const,
            score: 8,
            searchUrl: "https://www.linkedin.com/search/results/people/?keywords=test"
        };
        state = withQueuedCards(state, [kept], "2026-01-01", 3);
        let next = expireStaleQueue(state, "2026-01-02");
        expect(next.entryByUrlMap[card.profileUrl].status).toBe("sent");
        expect(next.entryByUrlMap[kept.profileUrl].status).toBe("skipped");
        expect(next.todayQueueUrlArray).toEqual([]);
        expect(expireStaleQueue(state, "2026-01-01").todayQueueUrlArray).toHaveLength(2);
    });

    it("releases today's suggestions without marking them skipped", function ()
    {
        let state = createEmptyState();
        state.suggestionFilterKey = "mesa-anterior";
        let queued = {
            profileUrl: "https://www.linkedin.com/in/ana-lima",
            personName: "Ana Lima",
            headlineText: "Tech Recruiter",
            locationText: "São Paulo",
            quotaBucket: "recruiterBr" as const,
            score: 9,
            searchUrl: "https://www.linkedin.com/search/results/people/?keywords=test"
        };
        state = withQueuedCards(state, [queued], "2026-01-01", 1);
        state = markSent(state, queued.profileUrl, "2026-01-01", 1_000);
        let waiting = {
            profileUrl: "https://www.linkedin.com/in/bia-nunes",
            personName: "Bia Nunes",
            headlineText: "Tech Recruiter",
            locationText: "São Paulo",
            quotaBucket: "recruiterBr" as const,
            score: 8,
            searchUrl: "https://www.linkedin.com/search/results/people/?keywords=test"
        };
        state = withQueuedCards(state, [waiting], "2026-01-01", 1);
        let next = releaseTodayQueue(state, "2026-01-01");
        expect(next.entryByUrlMap[waiting.profileUrl]).toBeUndefined();
        expect(next.todayQueueUrlArray).not.toContain(waiting.profileUrl);
        expect(next.entryByUrlMap[queued.profileUrl].status).toBe("sent");
        expect(next.suggestionFilterKey).toBe("mesa-anterior");
    });
});
