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
    | "campinas"
    | "custom";

export type DegreeCode = "secondAndThird" | "second" | "third";

export type SearchModeCode = "exact" | "approximate";

export type FilterOption = {
    quotaBucket: QuotaBucket;
    label: string;
    keywordText: string;
    placeCode: FilterPlaceCode;
    customPlaceName: string;
    customGeoUrn: string;
    degreeCode: DegreeCode;
    searchMode: SearchModeCode;
    requireRecentActivity: boolean;
    enabled: boolean;
};

export type RoleTemplate = {
    label: string;
    keywordText: string;
};

export type RoleTemplateGroup = {
    groupName: string;
    templateArray: RoleTemplate[];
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
const CUSTOM_PLACE_LIMIT = 80;
export const NOTE_TEMPLATE_LIMIT = 200;
export const MAX_FILTER_COUNT = 3;
export const FILTER_ID_ARRAY = [
    "filter1",
    "filter2",
    "filter3"
] as const;

const LEGACY_BUCKET_TO_FILTER_ID: Record<string, string> = {
    recruiterBr: "filter1",
    recruiterAbroad: "filter2",
    techLeader: "filter3",
    engineer: "filter3"
};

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
    },
    {
        placeCode: "custom",
        label: "Outro lugar",
        geoUrn: null,
        cityName: null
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

export const ROLE_TEMPLATE_GROUP_ARRAY: RoleTemplateGroup[] = [
    {
        groupName: "Recrutamento",
        templateArray: [
            { label: "Tech Recruiter", keywordText: "Tech Recruiter" },
            { label: "Technical Recruiter", keywordText: "Technical Recruiter" },
            { label: "Talent Acquisition", keywordText: "Talent Acquisition" },
            { label: "Recrutador Tech", keywordText: "Recrutador Tech" },
            { label: "Recrutador de TI", keywordText: "Recrutador de TI" }
        ]
    },
    {
        groupName: "Liderança",
        templateArray: [
            { label: "Tech Lead", keywordText: "Tech Lead" },
            { label: "Engineering Manager", keywordText: "Engineering Manager" },
            { label: "CTO", keywordText: "CTO" },
            { label: "Head of Engineering", keywordText: "Head of Engineering" },
            { label: "Diretor de Tecnologia", keywordText: "Diretor de Tecnologia" },
            { label: "Gerente de Engenharia", keywordText: "Gerente de Engenharia" },
            { label: "Líder Técnico", keywordText: "Líder Técnico" }
        ]
    },
    {
        groupName: "Desenvolvimento",
        templateArray: [
            { label: "Desenvolvedor Java", keywordText: "Desenvolvedor Java" },
            { label: "Desenvolvedor .NET", keywordText: "Desenvolvedor .NET" },
            { label: "Desenvolvedor Node.js", keywordText: "Desenvolvedor Node.js" },
            { label: "Desenvolvedor React", keywordText: "Desenvolvedor React" },
            { label: "Engenheiro de Software", keywordText: "Engenheiro de Software" },
            { label: "Software Engineer", keywordText: "Software Engineer" },
            { label: "Desenvolvedor Full Stack", keywordText: "Desenvolvedor Full Stack" },
            { label: "Arquiteto de Software", keywordText: "Arquiteto de Software" },
            { label: "Data Engineer", keywordText: "Data Engineer" },
            { label: "DevOps", keywordText: "DevOps" }
        ]
    }
];

const FILTER_TEMPLATE_ARRAY: Array<Omit<FilterOption, "quotaBucket">> = [
    {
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
        customPlaceName: "",
        customGeoUrn: "",
        degreeCode: "secondAndThird",
        searchMode: "approximate",
        requireRecentActivity: true,
        enabled: true
    },
    {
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
        customPlaceName: "",
        customGeoUrn: "",
        degreeCode: "secondAndThird",
        searchMode: "approximate",
        requireRecentActivity: true,
        enabled: true
    },
    {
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
        customPlaceName: "",
        customGeoUrn: "",
        degreeCode: "second",
        searchMode: "approximate",
        requireRecentActivity: true,
        enabled: true
    }
];

function blankTemplate(): Omit<FilterOption, "quotaBucket">
{
    return {
        label: "",
        keywordText: "",
        placeCode: "brazil",
        customPlaceName: "",
        customGeoUrn: "",
        degreeCode: "secondAndThird",
        searchMode: "approximate",
        requireRecentActivity: true,
        enabled: true
    };
}

// -- FUNCTIONS

function copyFilter(filter: FilterOption): FilterOption
{
    return {
        quotaBucket: filter.quotaBucket,
        label: filter.label,
        keywordText: filter.keywordText,
        placeCode: filter.placeCode,
        customPlaceName: filter.customPlaceName,
        customGeoUrn: filter.customGeoUrn,
        degreeCode: filter.degreeCode,
        searchMode: filter.searchMode,
        requireRecentActivity: filter.requireRecentActivity,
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
            filter.customPlaceName.trim(),
            filter.customGeoUrn.trim(),
            filter.degreeCode,
            filter.searchMode,
            filter.requireRecentActivity ? "1" : "0",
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

function buildFilter(
    quotaBucket: string,
    template: Omit<FilterOption, "quotaBucket">
): FilterOption
{
    return {
        quotaBucket: quotaBucket,
        label: template.label,
        keywordText: template.keywordText,
        placeCode: template.placeCode,
        customPlaceName: template.customPlaceName,
        customGeoUrn: template.customGeoUrn,
        degreeCode: template.degreeCode,
        searchMode: template.searchMode,
        requireRecentActivity: template.requireRecentActivity,
        enabled: template.enabled
    };
}

// ~~

function templateForIndex(index: number): Omit<FilterOption, "quotaBucket">
{
    if (index < FILTER_TEMPLATE_ARRAY.length)
    {
        let template = FILTER_TEMPLATE_ARRAY[index];
        return {
            label: template.label,
            keywordText: template.keywordText,
            placeCode: template.placeCode,
            customPlaceName: template.customPlaceName,
            customGeoUrn: template.customGeoUrn,
            degreeCode: template.degreeCode,
            searchMode: template.searchMode,
            requireRecentActivity: template.requireRecentActivity,
            enabled: template.enabled
        };
    }
    return blankTemplate();
}

// ~~

export function getDefaultFilterSettings(): FilterOption[]
{
    return [buildFilter(FILTER_ID_ARRAY[0], templateForIndex(0))];
}

// ~~

export function countEnabledFilters(filterArray: FilterOption[]): number
{
    let count = 0;
    for (let filter of filterArray)
    {
        if (filter.enabled)
        {
            count += 1;
        }
    }
    return count;
}

// ~~

function nextFilterId(filterArray: FilterOption[]): string | null
{
    let usedSet = new Set<string>();
    for (let filter of filterArray)
    {
        usedSet.add(filter.quotaBucket);
    }
    for (let filterId of FILTER_ID_ARRAY)
    {
        if (!usedSet.has(filterId))
        {
            return filterId;
        }
    }
    return null;
}

// ~~

export function canAddFilter(filterArray: FilterOption[]): boolean
{
    return filterArray.length < MAX_FILTER_COUNT && nextFilterId(filterArray) !== null;
}

// ~~

export function addFilter(filterArray: FilterOption[]): FilterOption[]
{
    let filterId = nextFilterId(filterArray);
    if (filterId === null || filterArray.length >= MAX_FILTER_COUNT)
    {
        return filterArray.slice();
    }
    let nextArray = filterArray.map(copyFilter);
    nextArray.push(buildFilter(filterId, templateForIndex(nextArray.length)));
    return nextArray;
}

// ~~

export function removeFilter(
    filterArray: FilterOption[],
    index: number
): FilterOption[]
{
    if (filterArray.length <= 1 || index < 0 || index >= filterArray.length)
    {
        return filterArray.map(copyFilter);
    }
    let nextArray: FilterOption[] = [];
    for (let filterIndex = 0; filterIndex < filterArray.length; filterIndex += 1)
    {
        if (filterIndex === index)
        {
            continue;
        }
        nextArray.push(copyFilter(filterArray[filterIndex]));
    }
    return nextArray;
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

export function appendKeywordLine(
    keywordText: string,
    line: string
): string
{
    let nextLine = line.trim().replace(/\s+/g, " ");
    if (nextLine.length === 0)
    {
        return keywordText;
    }
    let keywordArray = parseKeywordArray(keywordText);
    let foldedLine = foldText(nextLine);
    for (let keyword of keywordArray)
    {
        if (foldText(keyword) === foldedLine)
        {
            return keywordText;
        }
    }
    let trimmed = keywordText.replace(/[ \t]+$/g, "").replace(/\n+$/g, "");
    if (trimmed.trim().length === 0)
    {
        return nextLine;
    }
    let nextText = `${trimmed}\n${nextLine}`;
    if (nextText.length > KEYWORD_LIMIT)
    {
        return keywordText;
    }
    return nextText;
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

function readCustomPlaceName(value: unknown): string
{
    return readBoundedText(value, "", CUSTOM_PLACE_LIMIT).trim();
}

// ~~

function readCustomGeoUrn(value: unknown): string
{
    if (typeof value !== "string")
    {
        return "";
    }
    let trimmed = value.trim();
    if (!/^\d{3,20}$/.test(trimmed))
    {
        return "";
    }
    return trimmed;
}

// ~~

function readRecentActivity(
    value: unknown,
    fallback: boolean
): boolean
{
    if (typeof value === "boolean")
    {
        return value;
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

function readFilterId(
    value: unknown,
    fallbackId: string,
    usedSet: Set<string>
): string
{
    let candidate = typeof value === "string" && value.length > 0
        ? (LEGACY_BUCKET_TO_FILTER_ID[value] ?? value)
        : fallbackId;
    if (FILTER_ID_ARRAY.indexOf(candidate as typeof FILTER_ID_ARRAY[number]) === -1)
    {
        candidate = fallbackId;
    }
    if (!usedSet.has(candidate))
    {
        return candidate;
    }
    for (let filterId of FILTER_ID_ARRAY)
    {
        if (!usedSet.has(filterId))
        {
            return filterId;
        }
    }
    return fallbackId;
}

// ~~

function normalizeOption(
    value: unknown,
    index: number,
    usedSet: Set<string>
): FilterOption
{
    let template = templateForIndex(index);
    let fallback = buildFilter(FILTER_ID_ARRAY[Math.min(index, FILTER_ID_ARRAY.length - 1)], template);
    if (typeof value !== "object" || value === null)
    {
        let filterId = readFilterId(undefined, fallback.quotaBucket, usedSet);
        usedSet.add(filterId);
        return buildFilter(filterId, template);
    }
    let record = value as Partial<FilterOption> & {
        secondDegreeOnly?: unknown;
    };
    let filterId = readFilterId(record.quotaBucket, fallback.quotaBucket, usedSet);
    usedSet.add(filterId);
    return {
        quotaBucket: filterId,
        label: readBoundedText(record.label, fallback.label, LABEL_LIMIT),
        keywordText: readBoundedText(record.keywordText, fallback.keywordText, KEYWORD_LIMIT),
        placeCode: readPlaceCode(record.placeCode, fallback.placeCode),
        customPlaceName: readCustomPlaceName(record.customPlaceName),
        customGeoUrn: readCustomGeoUrn(record.customGeoUrn),
        degreeCode: readDegreeCode(
            record.degreeCode,
            record.secondDegreeOnly,
            fallback.degreeCode
        ),
        searchMode: readSearchMode(record.searchMode, fallback.searchMode),
        requireRecentActivity: readRecentActivity(
            record.requireRecentActivity,
            fallback.requireRecentActivity
        ),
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
    if (!Array.isArray(record.optionArray) || record.optionArray.length === 0)
    {
        return defaults;
    }
    let limit = Math.min(record.optionArray.length, MAX_FILTER_COUNT);
    let usedSet = new Set<string>();
    let optionArray: FilterOption[] = [];
    for (let index = 0; index < limit; index += 1)
    {
        optionArray.push(normalizeOption(record.optionArray[index], index, usedSet));
    }
    return optionArray;
}
