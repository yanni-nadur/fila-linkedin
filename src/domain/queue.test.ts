// -- IMPORTS

import { describe, expect, it } from "vitest";
import { selectForQuota } from "./queue";
import type { BucketedCard } from "./types";

// -- FUNCTIONS

function card(
    slug: string,
    headlineText: string,
    quotaBucket: BucketedCard["quotaBucket"]
): BucketedCard
{
    return {
        profileUrl: `https://www.linkedin.com/in/${slug}`,
        personName: slug,
        headlineText: headlineText,
        locationText: quotaBucket === "recruiterAbroad" ? "Lisbon, Portugal" : "São Paulo, Brasil",
        degreeText: "2º",
        searchUrl: "https://www.linkedin.com/search/results/people/?keywords=test",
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
            card("high-br", "Tech Recruiter TypeScript | Nubank", "recruiterBr"),
            card("abroad", "Technical Recruiter LATAM remote Node", "recruiterAbroad"),
            card("engineer", "Senior Software Engineer React TypeScript", "engineer"),
            card("blocked", "Tech Recruiter Java | iFood", "recruiterBr")
        ];
        let picked = selectForQuota(
            cardArray,
            {
                recruiterBr: 1,
                recruiterAbroad: 1,
                engineer: 1
            },
            new Set(["https://www.linkedin.com/in/blocked"])
        );
        expect(picked.map(function (item)
        {
            return item.profileUrl;
        })).toEqual([
            "https://www.linkedin.com/in/high-br",
            "https://www.linkedin.com/in/abroad",
            "https://www.linkedin.com/in/engineer"
        ]);
    });
});
