// -- IMPORTS

import { describe, expect, it } from "vitest";
import fixtureHtml from "../fixtures/search-card.html?raw";
import { parseSearchCards } from "../content/search-parser";
import { scoreCard } from "./score";
import type { QuotaBucket } from "./types";

// -- FUNCTIONS

function scoreFixture(
    slug: string,
    quotaBucket: QuotaBucket
)
{
    let host = document.createElement("div");
    host.innerHTML = fixtureHtml;
    let cardArray = parseSearchCards(host, "https://www.linkedin.com/search/results/people/?keywords=test");
    let parsed = cardArray.find(function (card)
    {
        return card.profileUrl.indexOf(slug) !== -1;
    });
    if (parsed === undefined)
    {
        throw new Error(`Card ausente: ${slug}`);
    }
    return scoreCard({
        ...parsed,
        quotaBucket: quotaBucket
    });
}

// -- STATEMENTS

describe("score", function ()
{
    it("keeps a Brazil tech recruiter at a product company", function ()
    {
        let scored = scoreFixture("ana-lima", "recruiterBr");
        expect(scored.discardReason).toBeNull();
        expect(scored.score).toBeGreaterThanOrEqual(12);
    });

    it("drops generic HR and junior profiles", function ()
    {
        expect(scoreFixture("bruno-costa", "recruiterBr").discardReason).not.toBeNull();
        expect(scoreFixture("diego-alves", "engineer").discardReason).toMatch(/júnior|estágio|comercial|mentoria/i);
    });

    it("keeps a senior engineer on the stack and an abroad recruiter", function ()
    {
        let engineer = scoreFixture("carla-souza", "engineer");
        expect(engineer.discardReason).toBeNull();
        expect(engineer.score).toBeGreaterThanOrEqual(10);
        expect(engineer.profileUrl).toBe("https://www.linkedin.com/in/carla-souza");

        let abroad = scoreFixture("eva-rossi", "recruiterAbroad");
        expect(abroad.discardReason).toBeNull();
        expect(abroad.score).toBeGreaterThanOrEqual(8);
    });

    it("does not treat a Brazil recruiter as the abroad quota", function ()
    {
        expect(scoreFixture("paulo-mendes", "recruiterAbroad").discardReason).toMatch(/Brasil/i);
    });
});
