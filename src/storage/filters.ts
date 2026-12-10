// -- IMPORTS

import { normalizeFilterSettings } from "../domain/filters";
import { normalizeNoteTemplate } from "../domain/filters";
import { readStoredNoteTemplate } from "../domain/filters";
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

export async function readNoteTemplate(): Promise<string>
{
    let stored = await chrome.storage.local.get(STORAGE_KEY);
    return readStoredNoteTemplate(stored[STORAGE_KEY]);
}

// ~~

export async function writeFilterSettings(filterArray: FilterOption[]): Promise<void>
{
    let stored = await chrome.storage.local.get(STORAGE_KEY);
    let optionArray = normalizeFilterSettings({
        optionArray: filterArray
    });
    await chrome.storage.local.set({
        [STORAGE_KEY]: {
            optionArray: optionArray,
            noteTemplateText: readStoredNoteTemplate(stored[STORAGE_KEY])
        }
    });
}

// ~~

export async function writeNoteTemplate(noteTemplateText: string): Promise<void>
{
    let stored = await chrome.storage.local.get(STORAGE_KEY);
    let optionArray = normalizeFilterSettings(stored[STORAGE_KEY]);
    await chrome.storage.local.set({
        [STORAGE_KEY]: {
            optionArray: optionArray,
            noteTemplateText: normalizeNoteTemplate(noteTemplateText)
        }
    });
}
