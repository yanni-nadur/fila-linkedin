// -- IMPORTS

import { describe, expect, it } from "vitest";
import fixtureHtml from "../fixtures/search-card.html?raw";
import { parseSearchCards } from "../content/search-parser";
import { getDefaultFilterSettings } from "./filters";
import { getFilterForBucket } from "./filters";
import type { FilterOption } from "./filters";
import { isSaoPauloCapitalLocation } from "./score";
import { isSaoPauloNearbyLocation } from "./score";
import { scoreCard } from "./score";
import type { QuotaBucket } from "./types";

// -- FUNCTIONS

function filterFor(quotaBucket: QuotaBucket): FilterOption
{
    let filter = getFilterForBucket(getDefaultFilterSettings(), quotaBucket);
    if (filter === null)
    {
        throw new Error("Filtro ausente.");
    }
    return filter;
}

// ~~

function scoreFixture(
    slug: string,
    quotaBucket: QuotaBucket
)
{
    let host = document.createElement("div");
    host.innerHTML = fixtureHtml;
    let cardArray = parseSearchCards(host, "https://www.linkedin.com/search/results/people/?keywords=test&geoUrn=%5B%22106057199%22%5D");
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
    }, filterFor(quotaBucket));
}

// -- STATEMENTS

describe("score", function ()
{
    it("keeps a Brazil tech recruiter in São Paulo and boosts hiring signals", function ()
    {
        let scored = scoreFixture("ana-lima", "recruiterBr");
        expect(scored.discardReason).toBeNull();
        expect(scored.score).toBeGreaterThanOrEqual(16);
        expect(scored.insightText.toLowerCase()).toContain("hiring");
    });

    it("drops generic HR and junior profiles", function ()
    {
        expect(scoreFixture("bruno-costa", "recruiterBr").discardReason).not.toBeNull();
        expect(scoreFixture("diego-alves", "techLeader").discardReason).toMatch(/júnior|estágio|comercial|mentoria/i);
    });

    it("keeps tech leadership and an abroad recruiter, not plain ICs", function ()
    {
        let leader = scoreFixture("carla-souza", "techLeader");
        expect(leader.discardReason).toBeNull();
        expect(leader.score).toBeGreaterThanOrEqual(10);
        expect(leader.profileUrl).toBe("https://www.linkedin.com/in/carla-souza");

        let abroad = scoreFixture("eva-rossi", "recruiterAbroad");
        expect(abroad.discardReason).toBeNull();
        expect(abroad.score).toBeGreaterThanOrEqual(8);

        let ic = scoreCard({
            profileUrl: "https://www.linkedin.com/in/dev-ic",
            personName: "Dev IC",
            headlineText: "Software Engineer | React + Node.js",
            locationText: "São Paulo, Brasil",
            degreeText: "2º",
            insightText: "",
            searchUrl: "https://www.linkedin.com/search/results/people/?geoUrn=%5B%22106057199%22%5D",
            quotaBucket: "techLeader"
        }, filterFor("techLeader"));
        expect(ic.discardReason).toMatch(/filtro/i);
    });

    it("keeps a plain Tech Recruiter without stack words and ignores Junior in the name", function ()
    {
        let recruiter = scoreFixture("paulo-mendes", "recruiterBr");
        expect(recruiter.discardReason).toBeNull();
        expect(recruiter.score).toBeGreaterThanOrEqual(5);

        let scored = scoreCard({
            profileUrl: "https://www.linkedin.com/in/aleksander-junior",
            personName: "Aleksander Junior",
            headlineText: "CTO | Fintech",
            locationText: "São Paulo, Brasil",
            degreeText: "2º",
            insightText: "",
            searchUrl: "https://www.linkedin.com/search/results/people/?geoUrn=%5B%22106057199%22%5D",
            quotaBucket: "techLeader"
        }, filterFor("techLeader"));
        expect(scored.discardReason).toBeNull();
        expect(scored.score).toBeGreaterThanOrEqual(5);
    });

    it("does not treat a Brazil recruiter as the abroad quota", function ()
    {
        expect(scoreFixture("paulo-mendes", "recruiterAbroad").discardReason).toMatch(/Brasil/i);
    });

    it("ranks São Paulo capital above nearby cities, without discarding them", function ()
    {
        expect(isSaoPauloCapitalLocation("São Paulo, Brasil")).toBe(true);
        expect(isSaoPauloCapitalLocation("São Paulo, São Paulo, Brasil")).toBe(true);
        expect(isSaoPauloCapitalLocation("Osasco, São Paulo, Brasil")).toBe(false);
        expect(isSaoPauloNearbyLocation("Osasco, São Paulo, Brasil")).toBe(true);
        expect(isSaoPauloNearbyLocation("Carapicuíba, São Paulo, Brasil")).toBe(true);

        let capital = scoreCard({
            profileUrl: "https://www.linkedin.com/in/sp-capital",
            personName: "SP Capital",
            headlineText: "Tech Recruiter",
            locationText: "São Paulo, Brasil",
            degreeText: "2º",
            insightText: "",
            searchUrl: "https://www.linkedin.com/search/results/people/?geoUrn=%5B%22106057199%22%5D",
            quotaBucket: "recruiterBr"
        }, filterFor("recruiterBr"));
        let nearby = scoreCard({
            profileUrl: "https://www.linkedin.com/in/sp-nearby",
            personName: "SP Nearby",
            headlineText: "Tech Recruiter",
            locationText: "Osasco, São Paulo, Brasil",
            degreeText: "2º",
            insightText: "",
            searchUrl: "https://www.linkedin.com/search/results/people/?geoUrn=%5B%22106057199%22%5D",
            quotaBucket: "recruiterBr"
        }, filterFor("recruiterBr"));
        expect(capital.discardReason).toBeNull();
        expect(nearby.discardReason).toBeNull();
        expect(capital.score).toBeGreaterThan(nearby.score);
    });

    it("follows a custom filter for another area", function ()
    {
        let designerFilter: FilterOption = {
            quotaBucket: "recruiterBr",
            label: "Product design",
            keywordText: "Product Designer",
            placeCode: "brazil",
            secondDegreeOnly: false
        };
        let kept = scoreCard({
            profileUrl: "https://www.linkedin.com/in/ada-design",
            personName: "Ada Design",
            headlineText: "Product Designer | Nubank",
            locationText: "São Paulo, Brasil",
            degreeText: "2º",
            insightText: "",
            searchUrl: "https://www.linkedin.com/search/results/people/?keywords=Product%20Designer&geoUrn=%5B%22106057199%22%5D",
            quotaBucket: "recruiterBr"
        }, designerFilter);
        let recruiter = scoreCard({
            profileUrl: "https://www.linkedin.com/in/tech-recruiter",
            personName: "Tech Recruiter",
            headlineText: "Tech Recruiter | Nubank",
            locationText: "São Paulo, Brasil",
            degreeText: "2º",
            insightText: "",
            searchUrl: "https://www.linkedin.com/search/results/people/?keywords=Product%20Designer&geoUrn=%5B%22106057199%22%5D",
            quotaBucket: "recruiterBr"
        }, designerFilter);
        let abroad = scoreCard({
            profileUrl: "https://www.linkedin.com/in/lisbon-design",
            personName: "Lisbon Design",
            headlineText: "Product Designer",
            locationText: "Lisbon, Portugal",
            degreeText: "2º",
            insightText: "",
            searchUrl: "https://www.linkedin.com/search/results/people/?keywords=Product%20Designer",
            quotaBucket: "recruiterBr"
        }, designerFilter);
        expect(kept.discardReason).toBeNull();
        expect(kept.score).toBeGreaterThanOrEqual(5);
        expect(recruiter.discardReason).toMatch(/filtro/i);
        expect(abroad.discardReason).toMatch(/Brasil/i);
    });

    it("keeps a junior when the filter itself asks for that profile", function ()
    {
        let juniorFilter: FilterOption = {
            quotaBucket: "techLeader",
            label: "Júnior",
            keywordText: "Desenvolvedor Júnior",
            placeCode: "brazil",
            secondDegreeOnly: false
        };
        let scored = scoreCard({
            profileUrl: "https://www.linkedin.com/in/junior-dev",
            personName: "Ana Costa",
            headlineText: "Desenvolvedor Júnior Java",
            locationText: "São Paulo, Brasil",
            degreeText: "2º",
            insightText: "",
            searchUrl: "https://www.linkedin.com/search/results/people/?geoUrn=%5B%22106057199%22%5D",
            quotaBucket: "techLeader"
        }, juniorFilter);
        expect(scored.discardReason).toBeNull();
    });
});
