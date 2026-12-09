// -- IMPORTS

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

const RECRUITER_BR_KEYWORD_ARRAY = [
    "Tech Recruiter",
    "Talent Acquisition",
    "Technical Recruiter",
    "Tech Recruiter São Paulo",
    "Talent Acquisition São Paulo",
    "Recrutador Tech",
    "Recrutador de TI",
    "Tech Talent Acquisition"
];

const RECRUITER_ABROAD_KEYWORD_ARRAY = [
    "Technical Recruiter LATAM",
    "Technical Recruiter Brazil",
    "Technical Recruiter Latin America",
    "Technical Recruiter nearshore",
    "Technical Recruiter remote",
    "Tech Recruiter LATAM",
    "Talent Acquisition LATAM"
];

const TECH_LEADER_KEYWORD_ARRAY = [
    "CTO",
    "Tech Lead",
    "Engineering Manager",
    "Head of Engineering",
    "Tech Manager",
    "VP Engineering",
    "Diretor de Tecnologia",
    "Gerente de Engenharia",
    "Líder Técnico"
];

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

function buildSearchArray(
    keywordArray: string[],
    quotaBucket: QuotaBucket,
    networkCodeArray: string[],
    geoUrn: string | null,
    idPrefix: string
): SearchDefinition[]
{
    let searchArray: SearchDefinition[] = [];
    for (let index = 0; index < keywordArray.length; index += 1)
    {
        let keywordText = keywordArray[index];
        searchArray.push({
            id: `${idPrefix}-${index}`,
            quotaBucket: quotaBucket,
            label: keywordText,
            url: buildPeopleSearchUrl(keywordText, networkCodeArray, geoUrn)
        });
    }
    return searchArray;
}

// ~~

export function getSearchCatalog(): SearchDefinition[]
{
    let recruiterBrArray = buildSearchArray(
        RECRUITER_BR_KEYWORD_ARRAY,
        "recruiterBr",
        ["S", "O"],
        BRAZIL_GEO_URN,
        "br"
    );
    let recruiterAbroadArray = buildSearchArray(
        RECRUITER_ABROAD_KEYWORD_ARRAY,
        "recruiterAbroad",
        ["S", "O"],
        null,
        "abroad"
    );
    let techLeaderArray = buildSearchArray(
        TECH_LEADER_KEYWORD_ARRAY,
        "techLeader",
        ["S"],
        BRAZIL_GEO_URN,
        "leader"
    );
    return recruiterBrArray.concat(recruiterAbroadArray, techLeaderArray);
}

// ~~

export function getSearchPlanForDay(dayNumber: number): SearchDefinition[]
{
    let catalog = getSearchCatalog();
    let recruiterBrArray = catalog.filter(function (search)
    {
        return search.quotaBucket === "recruiterBr";
    });
    let recruiterAbroadArray = catalog.filter(function (search)
    {
        return search.quotaBucket === "recruiterAbroad";
    });
    let techLeaderArray = catalog.filter(function (search)
    {
        return search.quotaBucket === "techLeader";
    });

    let safeDay = dayNumber < 1 ? 1 : dayNumber;
    let recruiterBr = recruiterBrArray[safeDay % recruiterBrArray.length];
    let recruiterAbroad = recruiterAbroadArray[safeDay % recruiterAbroadArray.length];
    let techLeader = techLeaderArray[safeDay % techLeaderArray.length];
    return [recruiterBr, recruiterAbroad, techLeader];
}
