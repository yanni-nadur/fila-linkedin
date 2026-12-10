// -- IMPORTS

import { describe, expect, it } from "vitest";
import { getDefaultFilterSettings } from "./filters";
import { matchesFilterKeyword } from "./filters";
import { normalizeFilterSettings } from "./filters";
import { parseKeywordArray } from "./filters";
import { getSearchPlanForDay } from "./searches";

// -- STATEMENTS

describe("filters", function ()
{
    it("reads one term per line", function ()
    {
        expect(parseKeywordArray(" Product Designer \n\nProduct Manager  ")).toEqual([
            "Product Designer",
            "Product Manager"
        ]);
    });

    it("matches the term, including accents, and keeps word boundaries", function ()
    {
        expect(matchesFilterKeyword("Lider Tecnico | Fintech", "Líder Técnico")).toBe(true);
        expect(matchesFilterKeyword("Tech Recruiter | Nubank", "Tech Recruiter")).toBe(true);
        expect(matchesFilterKeyword("Technical Recruiter LATAM", "Tech Recruiter")).toBe(false);
    });

    it("keeps priority order when storage is incomplete or swapped", function ()
    {
        let normalized = normalizeFilterSettings({
            optionArray: [
                {
                    quotaBucket: "techLeader",
                    label: "Design",
                    keywordText: "Product Designer",
                    placeCode: "any",
                    secondDegreeOnly: true
                }
            ]
        });
        let defaults = getDefaultFilterSettings();
        expect(normalized).toHaveLength(3);
        expect(normalized[0].quotaBucket).toBe("recruiterBr");
        expect(normalized[0].label).toBe("Design");
        expect(normalized[0].keywordText).toBe("Product Designer");
        expect(normalized[0].placeCode).toBe("any");
        expect(normalized[0].secondDegreeOnly).toBe(true);
        expect(normalized[1].label).toBe(defaults[1].label);
        expect(normalized[2].quotaBucket).toBe("techLeader");
    });

    it("searches only the filters that have terms", function ()
    {
        let filterArray = getDefaultFilterSettings();
        filterArray[0] = {
            quotaBucket: "recruiterBr",
            label: "Design",
            keywordText: "Product Designer",
            placeCode: "any",
            secondDegreeOnly: true
        };
        filterArray[1] = {
            ...filterArray[1],
            keywordText: "\n  "
        };
        filterArray[2] = {
            ...filterArray[2],
            keywordText: ""
        };
        let today = getSearchPlanForDay(1, filterArray);
        let tomorrow = getSearchPlanForDay(4, filterArray);
        expect(today).toHaveLength(1);
        expect(today[0].quotaBucket).toBe("recruiterBr");
        expect(today[0].label).toBe("Product Designer");
        expect(today[0].url).not.toContain("geoUrn");
        expect(getSearchPlanForDay(1, getDefaultFilterSettings()).map(function (search)
        {
            return search.label;
        })).toEqual([
            "Tech Recruiter",
            "Technical Recruiter LATAM",
            "CTO"
        ]);
        expect(today[0].url).toContain("%5B%22S%22%5D");
        expect(today[0].url).not.toContain("%22O%22");
        expect(tomorrow[0].url).toBe(today[0].url);
    });
});
