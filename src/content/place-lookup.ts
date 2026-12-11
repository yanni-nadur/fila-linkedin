// -- IMPORTS

import { readPlaceHitArray } from "../domain/places";
import type { PlaceSuggestion } from "../domain/places";

// -- FUNCTIONS

function readCsrfToken(): string
{
    let match = document.cookie.match(/(?:^|;)\s*JSESSIONID="?([^";]+)"?/);
    if (match === null)
    {
        return "";
    }
    return match[1];
}

// ~~

export async function lookupGeoPlaces(queryText: string): Promise<PlaceSuggestion[]>
{
    let query = queryText.trim();
    if (query.length < 2)
    {
        return [];
    }
    let csrfToken = readCsrfToken();
    if (csrfToken.length === 0)
    {
        throw new Error("Abra o LinkedIn e entre na sua conta para buscar o lugar.");
    }
    let url = `https://www.linkedin.com/voyager/api/typeahead/hitsV2?keywords=${encodeURIComponent(query)}&origin=OTHER&q=type&type=GEO`;
    let response = await fetch(url, {
        credentials: "include",
        headers: {
            accept: "application/vnd.linkedin.normalized+json+2.1",
            "csrf-token": csrfToken,
            "x-restli-protocol-version": "2.0.0"
        }
    });
    if (!response.ok)
    {
        throw new Error("O LinkedIn não devolveu lugares para essa busca.");
    }
    let payload: unknown = await response.json();
    return readPlaceHitArray(payload);
}
