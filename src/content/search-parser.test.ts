// -- IMPORTS

import { describe, expect, it } from "vitest";
import fixtureHtml from "../fixtures/search-card.html?raw";
import modernFixtureHtml from "../fixtures/search-card-modern.html?raw";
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
            headlineText: "Tech Recruiter | Nubank",
            locationText: "São Paulo, Brasil",
            degreeText: "2º",
            insightText: "Actively hiring",
            profileUrl: "https://www.linkedin.com/in/ana-lima"
        });
        expect(cardArray[2].profileUrl).toBe("https://www.linkedin.com/in/carla-souza");
    });

    it("reads modern LinkedIn markup without entity-result classes", function ()
    {
        let host = document.createElement("div");
        host.innerHTML = modernFixtureHtml;
        let cardArray = parseSearchCards(
            host,
            "https://www.linkedin.com/search/results/people/?keywords=Talent%20Acquisition"
        );
        expect(cardArray).toHaveLength(3);
        expect(cardArray[0]).toMatchObject({
            personName: "Mariana M.",
            headlineText: "Talent Acquisition | Recrutamento & Seleção | LATAM",
            locationText: "Osasco, São Paulo, Brasil",
            profileUrl: "https://www.linkedin.com/in/mariana-m"
        });
        expect(cardArray[1].profileUrl).toBe("https://www.linkedin.com/in/rebeca-j");
        expect(cardArray[2].headlineText).toMatch(/Tech Recruiter/i);
    });
});
