// -- IMPORTS

import type { FilterOption } from "./filters";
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

const BRAZIL_GEO_URN = "106057199";

// -- FUNCTIONS

export function buildPeopleSearchUrl(
    keywordText: string,
    networkCodeArray: string[],
    geoUrn: string | null
): string
{
    let parameter = new URLSearchParams();
    parameter.set("keywords", keywordText);
    parameter.set("network", JSON.stringify(networkCodeArray));
    parameter.set("origin", "FACETED_SEARCH");
    if (geoUrn !== null)
    {
        parameter.set("geoUrn", JSON.stringify([geoUrn]));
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
    if (filter.secondDegreeOnly)
    {
        return ["S"];
    }
    return ["S", "O"];
}

// ~~

function getGeoUrn(filter: FilterOption): string | null
{
    if (filter.placeCode === "brazil")
    {
        return BRAZIL_GEO_URN;
    }
    return null;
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
                getGeoUrn(filter)
            )
        });
    }
    return searchArray;
}
