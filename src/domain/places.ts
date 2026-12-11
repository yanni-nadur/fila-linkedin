// -- TYPES

export type PlaceSuggestion = {
    geoUrn: string;
    label: string;
};

// -- CONSTANTS

const PLACE_SUGGESTION_LIMIT = 6;
const GEO_URN_PATTERN = /urn:li:(?:fs_)?geo:(\d+)/i;

// -- FUNCTIONS

function readGeoId(value: string): string | null
{
    let match = value.match(GEO_URN_PATTERN);
    if (match === null)
    {
        return null;
    }
    return match[1];
}

// ~~

function readLabel(record: Record<string, unknown>): string | null
{
    let displayName = record.displayName;
    if (typeof displayName === "string" && displayName.trim().length > 0)
    {
        return displayName.trim();
    }
    let title = record.title;
    if (typeof title === "string" && title.trim().length > 0)
    {
        return title.trim();
    }
    let text = record.text;
    if (typeof text === "string" && text.trim().length > 0)
    {
        return text.trim();
    }
    if (typeof text === "object" && text !== null)
    {
        let nested = (text as { text?: unknown }).text;
        if (typeof nested === "string" && nested.trim().length > 0)
        {
            return nested.trim();
        }
    }
    return null;
}

// ~~

function readGeoIdFromRecord(record: Record<string, unknown>): string | null
{
    let keyArray = [
        "targetUrn",
        "entityUrn",
        "objectUrn",
        "trackingUrn",
        "urn"
    ];
    for (let key of keyArray)
    {
        let value = record[key];
        if (typeof value === "string")
        {
            let geoId = readGeoId(value);
            if (geoId !== null)
            {
                return geoId;
            }
        }
    }
    return null;
}

// ~~

function collectPlaceHitArray(
    value: unknown,
    placeArray: PlaceSuggestion[],
    seenGeoUrnSet: Set<string>
): void
{
    if (placeArray.length >= PLACE_SUGGESTION_LIMIT)
    {
        return;
    }
    if (Array.isArray(value))
    {
        for (let item of value)
        {
            collectPlaceHitArray(item, placeArray, seenGeoUrnSet);
        }
        return;
    }
    if (typeof value !== "object" || value === null)
    {
        return;
    }
    let record = value as Record<string, unknown>;
    let geoUrn = readGeoIdFromRecord(record);
    let label = readLabel(record);
    if (geoUrn !== null && label !== null && !seenGeoUrnSet.has(geoUrn))
    {
        seenGeoUrnSet.add(geoUrn);
        placeArray.push({
            geoUrn: geoUrn,
            label: label
        });
    }
    for (let key of Object.keys(record))
    {
        collectPlaceHitArray(record[key], placeArray, seenGeoUrnSet);
    }
}

// ~~

export function readPlaceHitArray(payload: unknown): PlaceSuggestion[]
{
    let placeArray: PlaceSuggestion[] = [];
    collectPlaceHitArray(payload, placeArray, new Set<string>());
    return placeArray;
}
