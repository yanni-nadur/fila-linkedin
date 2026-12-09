// -- IMPORTS

import { describe, expect, it } from "vitest";
import { getSearchPlanForDay } from "./searches";

// -- STATEMENTS

describe("searches", function ()
{
    it("picks one page per quota and rotates the next day", function ()
    {
        let today = getSearchPlanForDay(1);
        let tomorrow = getSearchPlanForDay(2);
        expect(today).toHaveLength(3);
        expect(today.map(function (search)
        {
            return search.quotaBucket;
        })).toEqual([
            "recruiterBr",
            "recruiterAbroad",
            "techLeader"
        ]);
        expect(new Set(today.map(function (search)
        {
            return search.url;
        })).size).toBe(3);
        expect(today[0].url).not.toBe(tomorrow[0].url);
        expect(today[0].url).toContain("linkedin.com/search/results/people");
        expect(today[2].url).toContain("106057199");
        expect(today[1].url).not.toContain("geoUrn");
    });
});
