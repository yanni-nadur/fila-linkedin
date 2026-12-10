// -- IMPORTS

import type { AppState } from "./types";

// -- TYPES

export type NoteAllowance = "open" | "closed" | "unknown";

export type NoteGuard =
    | { ok: true }
    | { ok: false; reason: string };

// -- CONSTANTS

export const FREE_NOTE_MONTHLY_LIMIT = 3;
export const NOTE_MINIMUM_LENGTH = 100;

const UNLIMITED_PATTERN = /notas? ilimitad|convites personalizados ilimitad|unlimited (personalized )?invitations|unlimited notes/i;

const CLOSED_PATTERN = /voc[eê] usou (todas|todos)|used all|no personalized invitations left|limite mensal de notas|monthly limit for personalized|n[aã]o (pode|é possível) adicionar uma nota|can(?:not|'t) add a note|(?:^|\D)0\s*(?:notas?|convites personalizados|personalized invitations?).{0,24}(?:restantes|remaining|left)|(?:restantes|remaining|left)(?:\D{0,8})0(?!\d)/i;

// -- FUNCTIONS

export function isNoteLongEnough(noteText: string): boolean
{
    return noteText.trim().length > NOTE_MINIMUM_LENGTH;
}

// ~~

export function countNotesSentInMonth(
    state: AppState,
    today: string
): number
{
    let monthKey = today.slice(0, 7);
    let count = 0;
    for (let entry of Object.values(state.entryByUrlMap))
    {
        if (entry.sentWithNote !== true || entry.sentOn === null)
        {
            continue;
        }
        if (entry.sentOn.slice(0, 7) === monthKey)
        {
            count += 1;
        }
    }
    return count;
}

// ~~

export function evaluateNoteGuard(
    usedCount: number,
    premium: boolean
): NoteGuard
{
    if (premium)
    {
        return { ok: true };
    }
    if (usedCount >= FREE_NOTE_MONTHLY_LIMIT)
    {
        return {
            ok: false,
            reason: "As 3 notas do Free deste mês já foram usadas."
        };
    }
    return { ok: true };
}

// ~~

function readRemainingCount(text: string): number | null
{
    let patternArray = [
        /(\d+)\s*(?:de|of)\s*\d+\s*(?:notas?|convites? personalizados?|personalized invitations?)/i,
        /(\d+)\s*(?:notas?|convites? personalizados?|personalized invitations?)\s*(?:restantes|remaining|left)/i,
        /(?:restantes|remaining|left)\D{0,12}(\d+)/i
    ];
    for (let pattern of patternArray)
    {
        let match = pattern.exec(text);
        if (match !== null)
        {
            return Number(match[1]);
        }
    }
    return null;
}

// ~~

export function readNoteAllowance(dialogText: string): NoteAllowance
{
    let text = dialogText.replace(/\s+/g, " ").trim();
    if (text.length === 0)
    {
        return "unknown";
    }
    if (UNLIMITED_PATTERN.test(text))
    {
        return "open";
    }
    if (CLOSED_PATTERN.test(text))
    {
        return "closed";
    }
    let remaining = readRemainingCount(text);
    if (remaining === null)
    {
        return "unknown";
    }
    if (remaining <= 0)
    {
        return "closed";
    }
    return "open";
}
