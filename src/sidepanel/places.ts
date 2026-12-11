// -- IMPORTS

import { LINKEDIN_TAB_QUERY } from "../domain/linkedin";
import type { PlaceSuggestion } from "../domain/places";
import type { ExtensionFailure } from "../messages";
import type { LookupPlacesResponse } from "../messages";
import { sendTabMessage } from "./linkedin-tab";

// -- FUNCTIONS

export async function lookupLinkedInPlaces(queryText: string): Promise<PlaceSuggestion[]>
{
    let tabArray = await chrome.tabs.query({
        url: LINKEDIN_TAB_QUERY
    });
    let tabId: number | null = null;
    for (let tab of tabArray)
    {
        if (tab.id !== undefined)
        {
            tabId = tab.id;
            break;
        }
    }
    if (tabId === null)
    {
        throw new Error("Abra o LinkedIn para buscar o lugar.");
    }
    let response = await sendTabMessage<LookupPlacesResponse | ExtensionFailure>(
        tabId,
        {
            type: "LOOKUP_PLACES",
            queryText: queryText
        },
        false
    );
    if (!response.ok)
    {
        throw new Error(response.error);
    }
    return response.placeArray;
}
