// -- IMPORTS

import { createEmptyState } from "../domain/guards";
import type { AppState } from "../domain/types";

// -- CONSTANTS

const STORAGE_KEY = "filaState";

// -- FUNCTIONS

function isAppState(value: unknown): value is AppState
{
    if (typeof value !== "object" || value === null)
    {
        return false;
    }
    let record = value as AppState;
    return typeof record.entryByUrlMap === "object"
        && record.entryByUrlMap !== null
        && Array.isArray(record.todayQueueUrlArray);
}

// ~~

export async function readState(): Promise<AppState>
{
    let stored = await chrome.storage.local.get(STORAGE_KEY);
    let value = stored[STORAGE_KEY];
    if (!isAppState(value))
    {
        return createEmptyState();
    }
    return value;
}

// ~~

export async function writeState(state: AppState): Promise<void>
{
    await chrome.storage.local.set({
        [STORAGE_KEY]: state
    });
}
