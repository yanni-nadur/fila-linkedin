// -- IMPORTS

import { normalizeFilterSettings } from "../domain/filters";
import type { FilterOption } from "../domain/filters";

// -- CONSTANTS

const STORAGE_KEY = "filaFilters";

// -- FUNCTIONS

export async function readFilterSettings(): Promise<FilterOption[]>
{
    let stored = await chrome.storage.local.get(STORAGE_KEY);
    return normalizeFilterSettings(stored[STORAGE_KEY]);
}

// ~~

export async function writeFilterSettings(filterArray: FilterOption[]): Promise<void>
{
    let optionArray = normalizeFilterSettings({
        optionArray: filterArray
    });
    await chrome.storage.local.set({
        [STORAGE_KEY]: {
            optionArray: optionArray
        }
    });
}
