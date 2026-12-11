// -- IMPORTS

import { describe, expect, it } from "vitest";
import { isSameLinkedInPage } from "./linkedin-tab";

// -- STATEMENTS

describe("linkedin tab", function ()
{
    it("treats tracking params as the same page and activity as a different one", function ()
    {
        let base = "https://www.linkedin.com/search/results/people/?keywords=CTO&origin=FACETED_SEARCH";
        expect(isSameLinkedInPage(base, `${base}&sid=abc`)).toBe(true);
        expect(isSameLinkedInPage(base, `${base}&page=1`)).toBe(true);
        expect(isSameLinkedInPage(base, `${base}&page=2`)).toBe(false);
        expect(isSameLinkedInPage(
            base,
            `${base}&postedOnLinkedin=%5B%22true%22%5D`
        )).toBe(false);
    });
});
