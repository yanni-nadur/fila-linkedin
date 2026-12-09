// -- IMPORTS

import { normalizeProfileUrl } from "../domain/profile-url";
import type { SentInvitation } from "../domain/types";
import type { SentPageSnapshot } from "../messages";
import { getControlLabel } from "./labels";
import { isNextPageLabel } from "./labels";
import { delay } from "./wait";

// -- CONSTANTS

export const INVITATION_SELECTOR_ARRAY = [
    "li.invitation-card",
    ".invitation-card",
    "[data-view-name='invitation-card']"
];

const EMPTY_STATE_PATTERN = /n[aã]o h[aá] convites|nenhum convite enviado|no sent invitation|you have no sent|haven't sent any invitation/i;

const MAX_SENT_PAGE_COUNT = 4;

// -- FUNCTIONS

function uniqueTopLevel(elementArray: Element[]): Element[]
{
    let topLevelArray: Element[] = [];
    for (let element of elementArray)
    {
        let nested = false;
        for (let other of elementArray)
        {
            if (other !== element && other.contains(element))
            {
                nested = true;
                break;
            }
        }
        if (!nested)
        {
            topLevelArray.push(element);
        }
    }
    return topLevelArray;
}

// ~~

export function isSentInvitationsPath(pathname: string): boolean
{
    return pathname.indexOf("/invitation-manager/sent") !== -1;
}

// ~~

export function isEmptySentState(root: ParentNode): boolean
{
    let text = root.textContent ?? "";
    return EMPTY_STATE_PATTERN.test(text);
}

// ~~

function findInvitationElementArray(root: ParentNode): Element[]
{
    let bestArray: Element[] = [];
    for (let selector of INVITATION_SELECTOR_ARRAY)
    {
        let matchArray = uniqueTopLevel(Array.from(root.querySelectorAll(selector)));
        if (matchArray.length > bestArray.length)
        {
            bestArray = matchArray;
        }
    }
    return bestArray;
}

// ~~

export function parseSentInvitations(root: ParentNode): SentInvitation[]
{
    let invitationArray: SentInvitation[] = [];
    let seenUrlSet = new Set<string>();
    for (let element of findInvitationElementArray(root))
    {
        let link = element.querySelector("a[href*='/in/']");
        if (link === null)
        {
            continue;
        }
        let href = link.getAttribute("href");
        if (href === null)
        {
            continue;
        }
        let profileUrl = normalizeProfileUrl(href);
        if (profileUrl === null || seenUrlSet.has(profileUrl))
        {
            continue;
        }
        let nameElement = link.querySelector("span[aria-hidden='true']");
        let personName = (nameElement?.textContent ?? link.textContent ?? "").replace(/\s+/g, " ").trim();
        seenUrlSet.add(profileUrl);
        invitationArray.push({
            profileUrl: profileUrl,
            personName: personName
        });
    }
    return invitationArray;
}

// ~~

function findNextPageButton(root: ParentNode): HTMLElement | null
{
    let controlArray = root.querySelectorAll("button, a");
    for (let control of controlArray)
    {
        if (!(control instanceof HTMLElement))
        {
            continue;
        }
        if (control.getAttribute("disabled") !== null)
        {
            continue;
        }
        if (control.getAttribute("aria-disabled") === "true")
        {
            continue;
        }
        if (isNextPageLabel(getControlLabel(control)))
        {
            return control;
        }
    }
    return null;
}

// ~~

export async function collectSentInvitations(doc: Document): Promise<SentPageSnapshot>
{
    if (!isSentInvitationsPath(doc.location.pathname))
    {
        return {
            onSentPage: false,
            emptyState: false,
            invitationArray: []
        };
    }

    let invitationByUrl = new Map<string, SentInvitation>();
    for (let step = 0; step < MAX_SENT_PAGE_COUNT; step += 1)
    {
        for (let invitation of parseSentInvitations(doc))
        {
            invitationByUrl.set(invitation.profileUrl, invitation);
        }
        if (invitationByUrl.size === 0 && isEmptySentState(doc))
        {
            return {
                onSentPage: true,
                emptyState: true,
                invitationArray: []
            };
        }

        let nextButton = findNextPageButton(doc);
        if (nextButton === null)
        {
            break;
        }
        let sizeBefore = invitationByUrl.size;
        nextButton.click();
        await delay(900);
        for (let invitation of parseSentInvitations(doc))
        {
            invitationByUrl.set(invitation.profileUrl, invitation);
        }
        if (invitationByUrl.size === sizeBefore)
        {
            break;
        }
    }

    return {
        onSentPage: true,
        emptyState: invitationByUrl.size === 0 && isEmptySentState(doc),
        invitationArray: Array.from(invitationByUrl.values())
    };
}
