// -- IMPORTS

import type { QuotaBucket } from "./types";

// -- TYPES

export type FilterPlaceCode =
    | "brazil"
    | "outsideBrazil"
    | "any"
    | "saoPaulo"
    | "beloHorizonte"
    | "rioDeJaneiro"
    | "curitiba"
    | "portoAlegre"
    | "brasilia"
    | "recife"
    | "florianopolis"
    | "campinas";

export type DegreeCode = "secondAndThird" | "second" | "third";

export type SearchModeCode = "exact" | "approximate";

export type FilterOption = {
    quotaBucket: QuotaBucket;
    label: string;
    keywordText: string;
    placeCode: FilterPlaceCode;
    degreeCode: DegreeCode;
    searchMode: SearchModeCode;
    enabled: boolean;
};

export type PlaceDefinition = {
    placeCode: FilterPlaceCode;
    label: string;
    geoUrn: string | null;
    cityName: string | null;
};

// -- CONSTANTS

const LABEL_LIMIT = 48;
const KEYWORD_LIMIT = 1500;
export const NOTE_TEMPLATE_LIMIT = 200;

// City geoUrn values are the city itself, from LinkedIn's location typeahead, not the greater area.
export const PLACE_DEFINITION_ARRAY: PlaceDefinition[] = [
    {
        placeCode: "brazil",
        label: "Brasil",
        geoUrn: "106057199",
        cityName: null
    },
    {
        placeCode: "outsideBrazil",
        label: "Fora do Brasil",
        geoUrn: null,
        cityName: null
    },
    {
        placeCode: "any",
        label: "Qualquer lugar",
        geoUrn: null,
        cityName: null
    },
    {
        placeCode: "saoPaulo",
        label: "São Paulo",
        geoUrn: "104746682",
        cityName: "sao paulo"
    },
    {
        placeCode: "beloHorizonte",
        label: "Belo Horizonte",
        geoUrn: "105818291",
        cityName: "belo horizonte"
    },
    {
        placeCode: "rioDeJaneiro",
        label: "Rio de Janeiro",
        geoUrn: "106701406",
        cityName: "rio de janeiro"
    },
    {
        placeCode: "curitiba",
        label: "Curitiba",
        geoUrn: "103501557",
        cityName: "curitiba"
    },
    {
        placeCode: "portoAlegre",
        label: "Porto Alegre",
        geoUrn: "102556749",
        cityName: "porto alegre"
    },
    {
        placeCode: "brasilia",
        label: "Brasília",
        geoUrn: "104413988",
        cityName: "brasilia"
    },
    {
        placeCode: "recife",
        label: "Recife",
        geoUrn: "106236613",
        cityName: "recife"
    },
    {
        placeCode: "florianopolis",
        label: "Florianópolis",
        geoUrn: "106636575",
        cityName: "florianopolis"
    },
    {
        placeCode: "campinas",
        label: "Campinas",
        geoUrn: "103451405",
        cityName: "campinas"
    }
];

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
        degreeCode: "secondAndThird",
        searchMode: "approximate",
        enabled: true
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
        degreeCode: "secondAndThird",
        searchMode: "approximate",
        enabled: true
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
        degreeCode: "second",
        searchMode: "approximate",
        enabled: true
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
        degreeCode: filter.degreeCode,
        searchMode: filter.searchMode,
        enabled: filter.enabled
    };
}

// ~~

export function getPlaceDefinition(placeCode: FilterPlaceCode): PlaceDefinition
{
    for (let place of PLACE_DEFINITION_ARRAY)
    {
        if (place.placeCode === placeCode)
        {
            return place;
        }
    }
    return PLACE_DEFINITION_ARRAY[0];
}

// ~~

export function hasEnabledFilter(filterArray: FilterOption[]): boolean
{
    for (let filter of filterArray)
    {
        if (filter.enabled)
        {
            return true;
        }
    }
    return false;
}

// ~~

export function normalizeNoteTemplate(value: unknown): string
{
    if (typeof value !== "string")
    {
        return "";
    }
    let text = value.replace(/\r\n/g, "\n");
    if (text.length > NOTE_TEMPLATE_LIMIT)
    {
        return text.slice(0, NOTE_TEMPLATE_LIMIT);
    }
    return text;
}

// ~~

export function readStoredNoteTemplate(value: unknown): string
{
    if (typeof value !== "object" || value === null)
    {
        return "";
    }
    let record = value as { noteTemplateText?: unknown };
    return normalizeNoteTemplate(record.noteTemplateText);
}

// ~~

export function applyNoteTemplate(
    templateText: string,
    personName: string
): string
{
    let trimmedName = personName.trim();
    let firstName = "";
    if (trimmedName.length > 0)
    {
        let namePartArray = trimmedName.split(/\s+/);
        firstName = namePartArray[0];
    }
    let noteText = templateText.replaceAll("{nome}", firstName).trim();
    if (noteText.length > NOTE_TEMPLATE_LIMIT)
    {
        return noteText.slice(0, NOTE_TEMPLATE_LIMIT);
    }
    return noteText;
}

// ~~

export function getPositionSignature(filterArray: FilterOption[]): string
{
    let partArray: string[] = [];
    for (let filter of filterArray)
    {
        partArray.push([
            filter.quotaBucket,
            filter.label.trim(),
            filter.keywordText.replace(/\r\n/g, "\n").trim(),
            filter.placeCode,
            filter.degreeCode,
            filter.searchMode,
            filter.enabled ? "1" : "0"
        ].join("\u001f"));
    }
    return partArray.join("\u001e");
}

// ~~

export function havePositionsChanged(
    savedKey: string | null | undefined,
    filterArray: FilterOption[]
): boolean
{
    if (savedKey === null || savedKey === undefined)
    {
        return false;
    }
    return savedKey !== getPositionSignature(filterArray);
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

function escapeRegExp(text: string): string
{
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ~~

function keywordMatchesExact(
    foldedCardText: string,
    keyword: string
): boolean
{
    let phrase = foldText(keyword).replace(/\s+/g, " ").trim();
    if (phrase.length === 0)
    {
        return false;
    }
    let source = `(^|[^a-z0-9])${escapeRegExp(phrase)}([^a-z0-9]|$)`;
    return new RegExp(source, "i").test(foldedCardText);
}

// ~~

export function matchesFilterKeyword(
    cardText: string,
    keywordText: string,
    searchMode: SearchModeCode = "approximate"
): boolean
{
    let keywordArray = parseKeywordArray(keywordText);
    if (keywordArray.length === 0)
    {
        return false;
    }
    let foldedCardText = foldText(cardText).replace(/\s+/g, " ");
    for (let keyword of keywordArray)
    {
        let matched = searchMode === "exact"
            ? keywordMatchesExact(foldedCardText, keyword)
            : keywordMatches(foldedCardText, keyword);
        if (matched)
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

function readDegreeCode(
    degreeValue: unknown,
    legacySecondDegreeOnly: unknown,
    fallback: DegreeCode
): DegreeCode
{
    if (
        degreeValue === "second"
        || degreeValue === "third"
        || degreeValue === "secondAndThird"
    )
    {
        return degreeValue;
    }
    if (legacySecondDegreeOnly === true)
    {
        return "second";
    }
    if (legacySecondDegreeOnly === false)
    {
        return "secondAndThird";
    }
    return fallback;
}

// ~~

function readPlaceCode(
    value: unknown,
    fallback: FilterPlaceCode
): FilterPlaceCode
{
    if (typeof value !== "string")
    {
        return fallback;
    }
    for (let place of PLACE_DEFINITION_ARRAY)
    {
        if (place.placeCode === value)
        {
            return place.placeCode;
        }
    }
    return fallback;
}

// ~~

function readSearchMode(
    value: unknown,
    fallback: SearchModeCode
): SearchModeCode
{
    if (value === "exact" || value === "approximate")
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
    let record = value as Partial<FilterOption> & {
        secondDegreeOnly?: unknown;
    };
    return {
        quotaBucket: fallback.quotaBucket,
        label: readBoundedText(record.label, fallback.label, LABEL_LIMIT),
        keywordText: readBoundedText(record.keywordText, fallback.keywordText, KEYWORD_LIMIT),
        placeCode: readPlaceCode(record.placeCode, fallback.placeCode),
        degreeCode: readDegreeCode(
            record.degreeCode,
            record.secondDegreeOnly,
            fallback.degreeCode
        ),
        searchMode: readSearchMode(record.searchMode, fallback.searchMode),
        enabled: typeof record.enabled === "boolean"
            ? record.enabled
            : fallback.enabled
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
