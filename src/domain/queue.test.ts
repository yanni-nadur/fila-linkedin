// -- IMPORTS

import { describe, expect, it } from "vitest";
import { addFilter } from "./filters";
import { getDefaultFilterSettings } from "./filters";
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
        locationText: quotaBucket === "filter2" ? "Lisbon, Portugal" : "São Paulo, Brasil",
        degreeText: "2º",
        insightText: insightText,
        searchUrl: "https://www.linkedin.com/search/results/people/?keywords=test&geoUrn=%5B%22106057199%22%5D",
        quotaBucket: quotaBucket
    };
}

// ~~

function twoFilterSettings()
{
    let filterArray = addFilter(getDefaultFilterSettings());
    filterArray[0] = {
        ...filterArray[0],
        keywordText: "Tech Recruiter\nRecrutador de TI",
        placeCode: "brazil",
        enabled: true
    };
    filterArray[1] = {
        ...filterArray[1],
        keywordText: "Technical Recruiter LATAM\nCTO",
        placeCode: "any",
        degreeCode: "secondAndThird",
        enabled: true
    };
    return filterArray;
}

// -- STATEMENTS

describe("queue", function ()
{
    it("fills each quota with the highest score and skips known urls", function ()
    {
        let filterArray = twoFilterSettings();
        let cardArray = [
            card("low-br", "Recrutador de TI", "filter1"),
            card("high-br", "Tech Recruiter | Nubank", "filter1", "Actively hiring"),
            card("abroad", "Technical Recruiter LATAM remote", "filter2"),
            card("blocked", "Tech Recruiter | iFood", "filter1")
        ];
        let picked = selectForQuota(
            cardArray,
            {
                filter1: 1,
                filter2: 1
            },
            new Set(["https://www.linkedin.com/in/blocked"]),
            filterArray
        );
        expect(picked.map(function (item)
        {
            return item.profileUrl;
        })).toEqual([
            "https://www.linkedin.com/in/high-br",
            "https://www.linkedin.com/in/abroad"
        ]);
    });

    it("keeps a window of six and divides it across enabled filters", function ()
    {
        expect(getOpenSuggestionCount(0, 0, 5)).toBe(6);
        expect(getOpenSuggestionCount(2, 3, 5)).toBe(4);
        expect(getOpenSuggestionCount(6, 0, 5)).toBe(0);
        expect(getOpenSuggestionCount(2, 5, 5)).toBe(0);
        expect(getWindowTargetByBucket(getDefaultFilterSettings())).toEqual({
            filter1: 6
        });
        expect(getWindowTargetByBucket(twoFilterSettings())).toEqual({
            filter1: 3,
            filter2: 3
        });
    });

    it("gives leftover seats to the first enabled filters", function ()
    {
        let filterArray = addFilter(addFilter(addFilter(getDefaultFilterSettings())));
        expect(getWindowTargetByBucket(filterArray)).toEqual({
            filter1: 2,
            filter2: 2,
            filter3: 1,
            filter4: 1
        });
        filterArray[0] = {
            ...filterArray[0],
            enabled: false
        };
        expect(getWindowTargetByBucket(filterArray)).toEqual({
            filter1: 0,
            filter2: 2,
            filter3: 2,
            filter4: 2
        });
    });

    it("fills open bucket slots and then spills into the rest of the window", function ()
    {
        let filterArray = getDefaultFilterSettings();
        let cardArray = [
            card("high-br", "Tech Recruiter | Nubank", "filter1", "Actively hiring"),
            card("low-br", "Recrutador de TI", "filter1"),
            card("leader", "CTO | TypeScript", "filter1")
        ];
        let picked = selectForWindow(
            cardArray,
            {
                filter1: 1
            },
            2,
            new Set(),
            filterArray
        );
        expect(picked).toHaveLength(2);
        expect(picked[0].profileUrl).toBe("https://www.linkedin.com/in/high-br");
        expect(picked[1].profileUrl).not.toBe(picked[0].profileUrl);
    });
});
