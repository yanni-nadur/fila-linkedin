// -- IMPORTS

import type { QuotaBucket } from "./types";

// -- TYPES

export type FilterPlaceCode = "brazil" | "outsideBrazil" | "any";

export type FilterOption = {
    quotaBucket: QuotaBucket;
    label: string;
    keywordText: string;
    placeCode: FilterPlaceCode;
    secondDegreeOnly: boolean;
};

// -- CONSTANTS

const LABEL_LIMIT = 48;
const KEYWORD_LIMIT = 1500;

const TOKEN_STOPWORD_SET = new Set([
    "and",
    "com",
    "das",
    "dos",
    "for",
    "from",
    "para",
    "por",
    "the",
    "with"
]);

const DEFAULT_FILTER_ARRAY: FilterOption[] = [
    {
        quotaBucket: "recruiterBr",
        label: "Recrutador tech BR",
        keywordText: [
            "Tech Recruiter",
            "Talent Acquisition",
            "Technical Recruiter",
            "Tech Recruiter São Paulo",
            "Talent Acquisition São Paulo",
            "Recrutador Tech",
            "Recrutador de TI",
            "Tech Talent Acquisition"
        ].join("\n"),
        placeCode: "brazil",
        secondDegreeOnly: false
    },
    {
        quotaBucket: "recruiterAbroad",
        label: "Recrutador LATAM",
        keywordText: [
            "Technical Recruiter LATAM",
            "Technical Recruiter Brazil",
            "Technical Recruiter Latin America",
            "Technical Recruiter nearshore",
            "Technical Recruiter remote",
            "Tech Recruiter LATAM",
            "Talent Acquisition LATAM"
        ].join("\n"),
        placeCode: "outsideBrazil",
        secondDegreeOnly: false
    },
    {
        quotaBucket: "techLeader",
        label: "Liderança tech",
        keywordText: [
            "CTO",
            "Tech Lead",
            "Engineering Manager",
            "Head of Engineering",
            "Tech Manager",
            "VP Engineering",
            "Diretor de Tecnologia",
            "Gerente de Engenharia",
            "Líder Técnico"
        ].join("\n"),
        placeCode: "brazil",
        secondDegreeOnly: true
    }
];

// -- FUNCTIONS

function copyFilter(filter: FilterOption): FilterOption
{
    return {
        quotaBucket: filter.quotaBucket,
        label: filter.label,
        keywordText: filter.keywordText,
        placeCode: filter.placeCode,
        secondDegreeOnly: filter.secondDegreeOnly
    };
}

// ~~

export function getDefaultFilterSettings(): FilterOption[]
{
    let optionArray: FilterOption[] = [];
    for (let filter of DEFAULT_FILTER_ARRAY)
    {
        optionArray.push(copyFilter(filter));
    }
    return optionArray;
}

// ~~

export function getFilterForBucket(
    filterArray: FilterOption[],
    quotaBucket: QuotaBucket
): FilterOption | null
{
    for (let filter of filterArray)
    {
        if (filter.quotaBucket === quotaBucket)
        {
            return filter;
        }
    }
    return null;
}

// ~~

export function parseKeywordArray(keywordText: string): string[]
{
    let lineArray = keywordText.split(/\r?\n/);
    let keywordArray: string[] = [];
    for (let line of lineArray)
    {
        let keyword = line.trim().replace(/\s+/g, " ");
        if (keyword.length > 0)
        {
            keywordArray.push(keyword);
        }
    }
    return keywordArray;
}

// ~~

function foldText(text: string): string
{
    return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// ~~

function readTokenArray(keyword: string): string[]
{
    let folded = foldText(keyword);
    let rawArray = folded.split(/[^a-z0-9]+/);
    let tokenArray: string[] = [];
    for (let token of rawArray)
    {
        if (token.length < 3 || TOKEN_STOPWORD_SET.has(token))
        {
            continue;
        }
        tokenArray.push(token);
    }
    return tokenArray;
}

// ~~

function containsToken(
    foldedText: string,
    token: string
): boolean
{
    let source = `(^|[^a-z0-9])${token}([^a-z0-9]|$)`;
    return new RegExp(source, "i").test(foldedText);
}

// ~~

function keywordMatches(
    foldedCardText: string,
    keyword: string
): boolean
{
    let tokenArray = readTokenArray(keyword);
    if (tokenArray.length === 0)
    {
        return false;
    }
    for (let token of tokenArray)
    {
        if (!containsToken(foldedCardText, token))
        {
            return false;
        }
    }
    return true;
}

// ~~

export function matchesFilterKeyword(
    cardText: string,
    keywordText: string
): boolean
{
    let keywordArray = parseKeywordArray(keywordText);
    if (keywordArray.length === 0)
    {
        return false;
    }
    let foldedCardText = foldText(cardText);
    for (let keyword of keywordArray)
    {
        if (keywordMatches(foldedCardText, keyword))
        {
            return true;
        }
    }
    return false;
}

// ~~

function readBoundedText(
    value: unknown,
    fallback: string,
    limit: number
): string
{
    if (typeof value !== "string")
    {
        return fallback;
    }
    let text = value.replace(/\r\n/g, "\n");
    if (text.length > limit)
    {
        return text.slice(0, limit);
    }
    return text;
}

// ~~

function readPlaceCode(
    value: unknown,
    fallback: FilterPlaceCode
): FilterPlaceCode
{
    if (value === "brazil" || value === "outsideBrazil" || value === "any")
    {
        return value;
    }
    return fallback;
}

// ~~

function normalizeOption(
    value: unknown,
    fallback: FilterOption
): FilterOption
{
    if (typeof value !== "object" || value === null)
    {
        return copyFilter(fallback);
    }
    let record = value as Partial<FilterOption>;
    return {
        quotaBucket: fallback.quotaBucket,
        label: readBoundedText(record.label, fallback.label, LABEL_LIMIT),
        keywordText: readBoundedText(record.keywordText, fallback.keywordText, KEYWORD_LIMIT),
        placeCode: readPlaceCode(record.placeCode, fallback.placeCode),
        secondDegreeOnly: typeof record.secondDegreeOnly === "boolean"
            ? record.secondDegreeOnly
            : fallback.secondDegreeOnly
    };
}

// ~~

export function normalizeFilterSettings(value: unknown): FilterOption[]
{
    let defaults = getDefaultFilterSettings();
    if (typeof value !== "object" || value === null)
    {
        return defaults;
    }
    let record = value as { optionArray?: unknown };
    if (!Array.isArray(record.optionArray))
    {
        return defaults;
    }
    let optionArray: FilterOption[] = [];
    for (let index = 0; index < defaults.length; index += 1)
    {
        optionArray.push(normalizeOption(record.optionArray[index], defaults[index]));
    }
    return optionArray;
}
