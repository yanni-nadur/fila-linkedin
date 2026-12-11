// -- IMPORTS

import { describe, expect, it } from "vitest";
import { addFilter } from "./filters";
import { appendKeywordLine } from "./filters";
import { applyNoteTemplate } from "./filters";
import { canAddFilter } from "./filters";
import { getDefaultFilterSettings } from "./filters";
import { getPositionSignature } from "./filters";
import { havePositionsChanged } from "./filters";
import { matchesFilterKeyword } from "./filters";
import { MAX_FILTER_COUNT } from "./filters";
import { normalizeFilterSettings } from "./filters";
import { normalizeNoteTemplate } from "./filters";
import { parseKeywordArray } from "./filters";
import { readStoredNoteTemplate } from "./filters";
import { removeFilter } from "./filters";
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

    it("starts with one filter and keeps stored filters without padding", function ()
    {
        let defaults = getDefaultFilterSettings();
        expect(defaults).toHaveLength(1);
        expect(defaults[0].quotaBucket).toBe("filter1");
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
        expect(normalized).toHaveLength(1);
        expect(normalized[0].quotaBucket).toBe("filter3");
        expect(normalized[0].label).toBe("Design");
        expect(normalized[0].keywordText).toBe("Product Designer");
        expect(normalized[0].placeCode).toBe("any");
        expect(normalized[0].degreeCode).toBe("second");
        expect(normalized[0].enabled).toBe(true);
    });

    it("searches only the filters that have terms", function ()
    {
        let filterArray = addFilter(getDefaultFilterSettings());
        filterArray[0] = {
            ...filterArray[0],
            label: "Design",
            keywordText: "Product Designer",
            placeCode: "any",
            degreeCode: "second",
            searchMode: "approximate",
            enabled: true
        };
        filterArray[1] = {
            ...filterArray[1],
            keywordText: "\n  "
        };
        let today = getSearchPlanForDay(1, filterArray);
        let tomorrow = getSearchPlanForDay(4, filterArray);
        expect(today).toHaveLength(1);
        expect(today[0].quotaBucket).toBe("filter1");
        expect(today[0].label).toBe("Product Designer");
        expect(today[0].url).not.toContain("geoUrn");
        expect(getSearchPlanForDay(1, getDefaultFilterSettings()).map(function (search)
        {
            return search.label;
        })).toEqual([
            "Tech Recruiter"
        ]);
        expect(today[0].url).toContain("%5B%22S%22%5D");
        expect(today[0].url).not.toContain("%22O%22");
        expect(tomorrow[0].url).toBe(today[0].url);
    });

    it("skips a disabled filter and searches the chosen city", function ()
    {
        let filterArray = addFilter(getDefaultFilterSettings());
        filterArray[0] = {
            ...filterArray[0],
            placeCode: "saoPaulo",
            enabled: true
        };
        filterArray[1] = {
            ...filterArray[1],
            enabled: false
        };
        let today = getSearchPlanForDay(1, filterArray);
        expect(today).toHaveLength(1);
        expect(today[0].quotaBucket).toBe("filter1");
        expect(today[0].url).toContain("104746682");
        expect(normalizeFilterSettings({
            optionArray: [
                {
                    label: "Minas",
                    keywordText: "Tech Recruiter",
                    placeCode: "beloHorizonte",
                    degreeCode: "third",
                    enabled: false
                }
            ]
        })[0].placeCode).toBe("beloHorizonte");
        expect(normalizeFilterSettings({
            optionArray: [
                {
                    placeCode: "beloHorizonte",
                    degreeCode: "third"
                }
            ]
        })[0].degreeCode).toBe("third");
        let thirdOnly = getDefaultFilterSettings();
        thirdOnly[0] = {
            ...thirdOnly[0],
            degreeCode: "third",
            keywordText: "Tech Recruiter",
            enabled: true
        };
        let thirdUrl = getSearchPlanForDay(1, thirdOnly)[0].url;
        expect(thirdUrl).toContain("%5B%22O%22%5D");
        expect(thirdUrl).not.toContain("%22S%22");
    });

    it("adds and removes filters up to the cap", function ()
    {
        let filterArray = getDefaultFilterSettings();
        expect(canAddFilter(filterArray)).toBe(true);
        filterArray = addFilter(filterArray);
        expect(filterArray).toHaveLength(2);
        expect(filterArray[1].quotaBucket).toBe("filter2");
        while (canAddFilter(filterArray))
        {
            filterArray = addFilter(filterArray);
        }
        expect(filterArray).toHaveLength(MAX_FILTER_COUNT);
        expect(canAddFilter(filterArray)).toBe(false);
        expect(addFilter(filterArray)).toHaveLength(MAX_FILTER_COUNT);
        filterArray = removeFilter(filterArray, 0);
        expect(filterArray).toHaveLength(MAX_FILTER_COUNT - 1);
        expect(removeFilter(getDefaultFilterSettings(), 0)).toHaveLength(1);
    });

    it("treats a filter change as different from the saved mesa", function ()
    {
        let filterArray = getDefaultFilterSettings();
        let savedKey = getPositionSignature(filterArray);
        expect(havePositionsChanged(null, filterArray)).toBe(false);
        expect(havePositionsChanged(savedKey, filterArray)).toBe(false);
        filterArray[0] = {
            ...filterArray[0],
            label: "Outro título"
        };
        expect(havePositionsChanged(savedKey, filterArray)).toBe(true);
        filterArray[0] = {
            ...filterArray[0],
            label: getDefaultFilterSettings()[0].label,
            keywordText: "Novo termo"
        };
        expect(havePositionsChanged(savedKey, filterArray)).toBe(true);
    });

    it("turns {nome} into the first name and stops at 200 characters", function ()
    {
        expect(applyNoteTemplate("Oi {nome}, tudo bem?", "Ana Souza")).toBe("Oi Ana, tudo bem?");
        expect(applyNoteTemplate("   ", "Ana Souza")).toBe("");
        let applied = applyNoteTemplate(`${"a".repeat(190)} {nome}`, "Bernadette");
        expect(applied.length).toBe(200);
        expect(normalizeNoteTemplate("x".repeat(250)).length).toBe(200);
        expect(readStoredNoteTemplate({
            noteTemplateText: "Oi {nome}"
        })).toBe("Oi {nome}");
    });

    it("keeps an exact phrase and an approximate word set apart", function ()
    {
        expect(matchesFilterKeyword("Tech Recruiter | Nubank", "Tech Recruiter", "exact")).toBe(true);
        expect(matchesFilterKeyword("Recruiter de tecnologia Tech", "Tech Recruiter", "exact")).toBe(false);
        expect(matchesFilterKeyword("Recruiter de tecnologia Tech", "Tech Recruiter", "approximate")).toBe(true);
        expect(matchesFilterKeyword("Líder Técnico | Fintech", "Lider Tecnico", "exact")).toBe(true);
    });

    it("quotes only an exact keyword and remembers the chosen mode", function ()
    {
        let filterArray = getDefaultFilterSettings();
        expect(filterArray[0].searchMode).toBe("approximate");
        filterArray[0] = {
            ...filterArray[0],
            keywordText: "Tech Recruiter",
            searchMode: "exact",
            enabled: true
        };
        let exactUrl = getSearchPlanForDay(1, filterArray)[0].url;
        expect(new URL(exactUrl).searchParams.get("keywords")).toBe("\"Tech Recruiter\"");
        let savedKey = getPositionSignature(getDefaultFilterSettings());
        expect(havePositionsChanged(savedKey, filterArray)).toBe(true);
        expect(normalizeFilterSettings({
            optionArray: [
                {
                    searchMode: "exact"
                }
            ]
        })[0].searchMode).toBe("exact");
        filterArray[0] = {
            ...filterArray[0],
            searchMode: "approximate"
        };
        let approximateUrl = getSearchPlanForDay(1, filterArray)[0].url;
        expect(new URL(approximateUrl).searchParams.get("keywords")).toBe("Tech Recruiter");
    });

    it("adds a role template once and asks LinkedIn for recent posts", function ()
    {
        expect(appendKeywordLine("Tech Recruiter", "Tech Lead")).toBe("Tech Recruiter\nTech Lead");
        expect(appendKeywordLine("Tech Recruiter", "tech recruiter")).toBe("Tech Recruiter");
        expect(appendKeywordLine("  \n", "Desenvolvedor Java")).toBe("Desenvolvedor Java");
        let filterArray = getDefaultFilterSettings();
        expect(filterArray[0].requireRecentActivity).toBe(true);
        expect(getSearchPlanForDay(1, filterArray)[0].url).toContain("postedOnLinkedin");
        filterArray[0] = {
            ...filterArray[0],
            requireRecentActivity: false
        };
        expect(getSearchPlanForDay(1, filterArray)[0].url).not.toContain("postedOnLinkedin");
        expect(normalizeFilterSettings({
            optionArray: [
                {
                    requireRecentActivity: false
                }
            ]
        })[0].requireRecentActivity).toBe(false);
    });

    it("uses a custom geo id when the place was confirmed", function ()
    {
        let filterArray = getDefaultFilterSettings();
        filterArray[0] = {
            ...filterArray[0],
            placeCode: "custom",
            customPlaceName: "Lisboa, Portugal",
            customGeoUrn: "100364837",
            keywordText: "Tech Recruiter",
            enabled: true
        };
        let url = getSearchPlanForDay(1, filterArray)[0].url;
        expect(url).toContain("100364837");
        expect(normalizeFilterSettings({
            optionArray: [
                {
                    placeCode: "custom",
                    customPlaceName: "  Lisboa  ",
                    customGeoUrn: "100364837"
                }
            ]
        })[0].customPlaceName).toBe("Lisboa");
        expect(normalizeFilterSettings({
            optionArray: [
                {
                    customGeoUrn: "not-an-id"
                }
            ]
        })[0].customGeoUrn).toBe("");
    });
});
