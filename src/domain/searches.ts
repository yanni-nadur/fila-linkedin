// -- IMPORTS

import type { FilterOption } from "./filters";
import type { SearchModeCode } from "./filters";
import { getPlaceDefinition } from "./filters";
import { parseKeywordArray } from "./filters";
import type { QuotaBucket } from "./types";

// -- TYPES

export type SearchDefinition = {
    id: string;
    quotaBucket: QuotaBucket;
    label: string;
    url: string;
};

// -- CONSTANTS

// -- FUNCTIONS

function keywordForLinkedIn(
    keywordText: string,
    searchMode: SearchModeCode
): string
{
    if (searchMode !== "exact")
    {
        return keywordText;
    }
    let phrase = keywordText.replace(/"/g, "").trim();
    return `"${phrase}"`;
}

// ~~

export function buildPeopleSearchUrl(
    keywordText: string,
    networkCodeArray: string[],
    geoUrn: string | null,
    searchMode: SearchModeCode = "approximate",
    requireRecentActivity = false
): string
{
    let parameter = new URLSearchParams();
    parameter.set("keywords", keywordForLinkedIn(keywordText, searchMode));
    parameter.set("network", JSON.stringify(networkCodeArray));
    parameter.set("origin", "FACETED_SEARCH");
    if (geoUrn !== null)
    {
        parameter.set("geoUrn", JSON.stringify([geoUrn]));
    }
    if (requireRecentActivity)
    {
        parameter.set("postedOnLinkedin", JSON.stringify(["true"]));
    }
    return `https://www.linkedin.com/search/results/people/?${parameter.toString()}`;
}

// ~~

export function withSearchPage(
    url: string,
    pageNumber: number
): string
{
    let parsed = new URL(url);
    if (pageNumber > 1)
    {
        parsed.searchParams.set("page", String(pageNumber));
    }
    else
    {
        parsed.searchParams.delete("page");
    }
    return parsed.toString();
}

// ~~

function getNetworkCodeArray(filter: FilterOption): string[]
{
    if (filter.degreeCode === "second")
    {
        return ["S"];
    }
    if (filter.degreeCode === "third")
    {
        return ["O"];
    }
    return ["S", "O"];
}

// ~~

function getGeoUrn(filter: FilterOption): string | null
{
    if (filter.placeCode === "custom")
    {
        let geoUrn = filter.customGeoUrn.trim();
        if (geoUrn.length === 0)
        {
            return null;
        }
        return geoUrn;
    }
    return getPlaceDefinition(filter.placeCode).geoUrn;
}

// ~~

export function getSearchPlanForDay(
    dayNumber: number,
    filterArray: FilterOption[]
): SearchDefinition[]
{
    let safeDay = dayNumber < 1 ? 1 : dayNumber;
    let searchArray: SearchDefinition[] = [];
    for (let filter of filterArray)
    {
        if (!filter.enabled)
        {
            continue;
        }
        let keywordArray = parseKeywordArray(filter.keywordText);
        if (keywordArray.length === 0)
        {
            continue;
        }
        let keywordIndex = (safeDay - 1) % keywordArray.length;
        let keywordText = keywordArray[keywordIndex];
        searchArray.push({
            id: `${filter.quotaBucket}-${keywordIndex}`,
            quotaBucket: filter.quotaBucket,
            label: keywordText,
            url: buildPeopleSearchUrl(
                keywordText,
                getNetworkCodeArray(filter),
                getGeoUrn(filter),
                filter.searchMode,
                filter.requireRecentActivity
            )
        });
    }
    return searchArray;
}
