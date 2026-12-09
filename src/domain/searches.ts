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
    "Tech Recruiter Full Stack",
    "Tech Recruiter .NET",
    "Tech Recruiter Node",
    "Tech Recruiter React",
    "Tech Recruiter Java",
    "Tech Recruiter TypeScript",
    "Talent Acquisition Full Stack",
    "Talent Acquisition .NET",
    "Talent Acquisition Node",
    "Recrutador de TI Java",
    "Recrutador de TI .NET",
    "Recrutador de TI React"
];

const RECRUITER_ABROAD_KEYWORD_ARRAY = [
    "Technical Recruiter LATAM .NET",
    "Technical Recruiter Brazil Node",
    "Technical Recruiter Latin America React",
    "Technical Recruiter nearshore Full Stack",
    "Technical Recruiter remote .NET",
    "Technical Recruiter LATAM Node"
];

const ENGINEER_KEYWORD_ARRAY = [
    "Desenvolvedor Full Stack TypeScript",
    "Software Engineer React Node",
    "Full Stack .NET",
    "Tech Lead TypeScript",
    "Desenvolvedor Node React",
    "Engenheiro de Software .NET C#",
    "Software Engineer Next.js",
    "Desenvolvedor Angular AWS"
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
    let engineerArray = buildSearchArray(
        ENGINEER_KEYWORD_ARRAY,
        "engineer",
        ["S"],
        BRAZIL_GEO_URN,
        "eng"
    );
    return recruiterBrArray.concat(recruiterAbroadArray, engineerArray);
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
    let engineerArray = catalog.filter(function (search)
    {
        return search.quotaBucket === "engineer";
    });

    let safeDay = dayNumber < 1 ? 1 : dayNumber;
    let recruiterBr = recruiterBrArray[safeDay % recruiterBrArray.length];
    let recruiterAbroad = recruiterAbroadArray[safeDay % recruiterAbroadArray.length];
    let engineer = engineerArray[safeDay % engineerArray.length];
    return [recruiterBr, recruiterAbroad, engineer];
}
