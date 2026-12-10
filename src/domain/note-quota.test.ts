// -- IMPORTS

import { describe, expect, it } from "vitest";
import { createEmptyState } from "./guards";
import { markSent } from "./guards";
import { withQueuedCards } from "./guards";
import { countNotesSentInMonth } from "./note-quota";
import { evaluateNoteGuard } from "./note-quota";
import { isNoteLongEnough } from "./note-quota";
import { readNoteAllowance } from "./note-quota";

// -- FUNCTIONS

function queueAndSend(
    state: ReturnType<typeof createEmptyState>,
    slug: string,
    sentOn: string,
    sentWithNote: boolean
)
{
    let profileUrl = `https://www.linkedin.com/in/${slug}`;
    let queued = withQueuedCards(state, [{
        profileUrl: profileUrl,
        personName: slug,
        headlineText: "Tech Recruiter",
        locationText: "São Paulo",
        quotaBucket: "recruiterBr",
        score: 8,
        searchUrl: "https://www.linkedin.com/search/results/people/?keywords=test"
    }], sentOn, 1);
    return markSent(queued, profileUrl, sentOn, 1_000, sentWithNote);
}

// -- STATEMENTS

describe("note quota", function ()
{
    it("asks for more than 100 characters", function ()
    {
        expect(isNoteLongEnough("a".repeat(100))).toBe(false);
        expect(isNoteLongEnough(`  ${"a".repeat(101)}  `)).toBe(true);
    });

    it("counts only notes sent in the current month", function ()
    {
        let state = createEmptyState();
        state = queueAndSend(state, "ana", "2026-12-02", true);
        state = queueAndSend(state, "bia", "2026-12-03", false);
        state = queueAndSend(state, "caio", "2026-11-20", true);
        expect(countNotesSentInMonth(state, "2026-12-10")).toBe(1);
    });

    it("stops the free plan at 3 notes and leaves premium open", function ()
    {
        expect(evaluateNoteGuard(2, false).ok).toBe(true);
        expect(evaluateNoteGuard(3, false).ok).toBe(false);
        expect(evaluateNoteGuard(9, true).ok).toBe(true);
    });

    it("reads the note allowance shown by LinkedIn", function ()
    {
        expect(readNoteAllowance("")).toBe("unknown");
        expect(readNoteAllowance("Personalized invitations unlimited notes with Premium")).toBe("open");
        expect(readNoteAllowance("Você tem 2 convites personalizados restantes este mês.")).toBe("open");
        expect(readNoteAllowance("0 notas restantes neste mês.")).toBe("closed");
        expect(readNoteAllowance("Você usou todas as notas personalizadas deste mês.")).toBe("closed");
    });
});
