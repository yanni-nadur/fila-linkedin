// -- IMPORTS

import { describe, expect, it } from "vitest";
import { applyAcceptanceSync } from "./acceptance";
import { shouldPauseForAcceptance } from "./acceptance";
import { createEmptyState } from "./guards";
import type { AppState } from "./types";
import type { InviteStatus } from "./types";
import type { QueueEntry } from "./types";

// -- FUNCTIONS

function entry(
    slug: string,
    status: InviteStatus,
    sentOn: string | null,
    seenOnSentPage: boolean
): QueueEntry
{
    return {
        profileUrl: `https://www.linkedin.com/in/${slug}`,
        personName: slug,
        headlineText: "Tech Recruiter",
        locationText: "São Paulo, Brasil",
        quotaBucket: "recruiterBr",
        score: 10,
        searchUrl: "https://www.linkedin.com/search/results/people/?keywords=test",
        status: status,
        detailText: null,
        queuedOn: sentOn ?? "2026-01-01",
        sentOn: sentOn,
        resolvedOn: null,
        seenOnSentPage: seenOnSentPage,
        sentWithNote: false
    };
}

function stateWith(entryArray: QueueEntry[], lastAcceptanceSyncOn: string | null): AppState
{
    let state = createEmptyState();
    state.warmupStartedOn = "2026-01-01";
    state.lastAcceptanceSyncOn = lastAcceptanceSyncOn;
    for (let item of entryArray)
    {
        state.entryByUrlMap[item.profileUrl] = item;
    }
    return state;
}

// -- STATEMENTS

describe("acceptance", function ()
{
    it("marks someone as accepted only after they were seen pending and then left", function ()
    {
        let first = stateWith([
            entry("ana-lima", "sent", "2026-01-02", false)
        ], null);
        let seen = applyAcceptanceSync(
            first,
            ["https://www.linkedin.com/in/ana-lima"],
            "2026-01-03"
        );
        expect(seen.entryByUrlMap["https://www.linkedin.com/in/ana-lima"].status).toBe("pending");

        let accepted = applyAcceptanceSync(seen, [], "2026-01-10");
        expect(accepted.entryByUrlMap["https://www.linkedin.com/in/ana-lima"].status).toBe("accepted");
    });

    it("does not treat an unseen invite as accepted on a partial read", function ()
    {
        let state = stateWith([
            entry("ana-lima", "sent", "2026-01-02", false)
        ], null);
        let next = applyAcceptanceSync(state, [], "2026-01-10", false);
        expect(next.entryByUrlMap["https://www.linkedin.com/in/ana-lima"].status).toBe("sent");
    });

    it("treats an unseen invite as accepted when the sent list is empty", function ()
    {
        let state = stateWith([
            entry("ana-lima", "sent", "2026-01-02", false)
        ], null);
        let next = applyAcceptanceSync(state, [], "2026-01-10", true);
        expect(next.entryByUrlMap["https://www.linkedin.com/in/ana-lima"].status).toBe("accepted");
    });

    it("ignores an invite that is still pending after three weeks", function ()
    {
        let state = stateWith([
            entry("ana-lima", "pending", "2026-01-01", true)
        ], "2026-01-01");
        let next = applyAcceptanceSync(
            state,
            ["https://www.linkedin.com/in/ana-lima"],
            "2026-01-22"
        );
        expect(next.entryByUrlMap["https://www.linkedin.com/in/ana-lima"].status).toBe("ignored");
    });

    it("pauses only after 30 aged sends and a sync below 25 percent", function ()
    {
        let entryArray: QueueEntry[] = [];
        for (let index = 0; index < 30; index += 1)
        {
            let status: InviteStatus = index < 5 ? "accepted" : "sent";
            entryArray.push(entry(`person-${index}`, status, "2026-01-01", true));
        }
        let synced = stateWith(entryArray, "2026-01-20");
        expect(shouldPauseForAcceptance(synced, "2026-01-15")).toBe(true);
        expect(shouldPauseForAcceptance(synced, "2026-01-10")).toBe(false);

        let fresh = stateWith(entryArray, null);
        expect(shouldPauseForAcceptance(fresh, "2026-01-20")).toBe(false);

        let healthy = entryArray.slice();
        for (let index = 0; index < 12; index += 1)
        {
            healthy[index] = entry(`person-${index}`, "accepted", "2026-01-01", true);
        }
        expect(shouldPauseForAcceptance(stateWith(healthy, "2026-01-20"), "2026-01-20")).toBe(false);
    });
});
