// -- IMPORTS

import { describe, expect, it } from "vitest";
import fixtureHtml from "../fixtures/search-card.html?raw";
import { parseSearchCards } from "./search-parser";

// -- STATEMENTS

describe("search parser", function ()
{
    it("reads the card fields and normalizes the profile url", function ()
    {
        let host = document.createElement("div");
        host.innerHTML = fixtureHtml;
        let cardArray = parseSearchCards(
            host,
            "https://www.linkedin.com/search/results/people/?keywords=test"
        );
        expect(cardArray).toHaveLength(6);
        expect(cardArray[0]).toMatchObject({
            personName: "Ana Lima",
            headlineText: "Tech Recruiter .NET | Nubank",
            locationText: "São Paulo, Brasil",
            degreeText: "2º",
            profileUrl: "https://www.linkedin.com/in/ana-lima"
        });
        expect(cardArray[2].profileUrl).toBe("https://www.linkedin.com/in/carla-souza");
    });
});
