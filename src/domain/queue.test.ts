// -- IMPORTS

import { describe, expect, it } from "vitest";
import { getDefaultFilterSettings } from "./filters";
import { getQuotaForDay } from "./quota";
import { getOpenSuggestionCount } from "./queue";
import { getWindowTargetByBucket } from "./queue";
import { selectForQuota } from "./queue";
import { selectForWindow } from "./queue";
import type { BucketedCard } from "./types";

// -- FUNCTIONS

function card(
    slug: string,
    headlineText: string,
    quotaBucket: BucketedCard["quotaBucket"],
    insightText = ""
): BucketedCard
{
    return {
        profileUrl: `https://www.linkedin.com/in/${slug}`,
        personName: slug,
        headlineText: headlineText,
        locationText: quotaBucket === "recruiterAbroad" ? "Lisbon, Portugal" : "São Paulo, Brasil",
        degreeText: "2º",
        insightText: insightText,
        searchUrl: "https://www.linkedin.com/search/results/people/?keywords=test&geoUrn=%5B%22106057199%22%5D",
        quotaBucket: quotaBucket
    };
}

// -- STATEMENTS

describe("queue", function ()
{
    it("fills each quota with the highest score and skips known urls", function ()
    {
        let cardArray = [
            card("low-br", "Recrutador de TI", "recruiterBr"),
            card("high-br", "Tech Recruiter | Nubank", "recruiterBr", "Actively hiring"),
            card("abroad", "Technical Recruiter LATAM remote", "recruiterAbroad"),
            card("leader", "CTO | TypeScript", "techLeader"),
            card("blocked", "Tech Recruiter | iFood", "recruiterBr")
        ];
        let picked = selectForQuota(
            cardArray,
            {
                recruiterBr: 1,
                recruiterAbroad: 1,
                techLeader: 1
            },
            new Set(["https://www.linkedin.com/in/blocked"]),
            getDefaultFilterSettings()
        );
        expect(picked.map(function (item)
        {
            return item.profileUrl;
        })).toEqual([
            "https://www.linkedin.com/in/high-br",
            "https://www.linkedin.com/in/leader",
            "https://www.linkedin.com/in/abroad"
        ]);
    });

    it("keeps a window of five until the daily sends are done", function ()
    {
        expect(getOpenSuggestionCount(0, 0, 5)).toBe(5);
        expect(getOpenSuggestionCount(2, 3, 5)).toBe(3);
        expect(getOpenSuggestionCount(5, 0, 5)).toBe(0);
        expect(getOpenSuggestionCount(2, 5, 5)).toBe(0);
        expect(getWindowTargetByBucket(getQuotaForDay(1, 0), getDefaultFilterSettings())).toEqual({
            recruiterBr: 3,
            recruiterAbroad: 1,
            techLeader: 1
        });
        expect(getWindowTargetByBucket(getQuotaForDay(8, 0), getDefaultFilterSettings())).toEqual({
            recruiterBr: 3,
            recruiterAbroad: 1,
            techLeader: 1
        });
    });

    it("gives all five slots to the only enabled position", function ()
    {
        let filterArray = getDefaultFilterSettings();
        filterArray[1] = {
            ...filterArray[1],
            enabled: false
        };
        filterArray[2] = {
            ...filterArray[2],
            enabled: false
        };
        expect(getWindowTargetByBucket(getQuotaForDay(1, 0), filterArray)).toEqual({
            recruiterBr: 5,
            recruiterAbroad: 0,
            techLeader: 0
        });
        filterArray[0] = {
            ...filterArray[0],
            enabled: false
        };
        expect(getWindowTargetByBucket(getQuotaForDay(1, 0), filterArray)).toEqual({
            recruiterBr: 0,
            recruiterAbroad: 0,
            techLeader: 0
        });
    });

    it("fills open bucket slots and then spills into the rest of the window", function ()
    {
        let cardArray = [
            card("high-br", "Tech Recruiter | Nubank", "recruiterBr", "Actively hiring"),
            card("low-br", "Recrutador de TI", "recruiterBr"),
            card("leader", "CTO | TypeScript", "techLeader")
        ];
        let picked = selectForWindow(
            cardArray,
            {
                recruiterBr: 1,
                recruiterAbroad: 0,
                techLeader: 0
            },
            2,
            new Set(),
            getDefaultFilterSettings()
        );
        expect(picked).toHaveLength(2);
        expect(picked[0].profileUrl).toBe("https://www.linkedin.com/in/high-br");
        expect(picked[1].profileUrl).not.toBe(picked[0].profileUrl);
    });
});
