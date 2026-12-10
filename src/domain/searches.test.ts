// -- IMPORTS

import { describe, expect, it } from "vitest";
import { addFilter } from "./filters";
import { getDefaultFilterSettings } from "./filters";
import { getSearchPlanForDay } from "./searches";
import { withSearchPage } from "./searches";

// -- STATEMENTS

describe("searches", function ()
{
    it("picks one page per quota and rotates the next day", function ()
    {
        let filters = addFilter(addFilter(getDefaultFilterSettings()));
        let today = getSearchPlanForDay(1, filters);
        let tomorrow = getSearchPlanForDay(2, filters);
        expect(today).toHaveLength(3);
        expect(today.map(function (search)
        {
            return search.quotaBucket;
        })).toEqual([
            "filter1",
            "filter2",
            "filter3"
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

    it("adds a page only after the first results page", function ()
    {
        let url = "https://www.linkedin.com/search/results/people/?keywords=CTO&origin=FACETED_SEARCH";
        expect(withSearchPage(url, 1)).not.toContain("page=");
        expect(withSearchPage(url, 2)).toContain("page=2");
    });
});
