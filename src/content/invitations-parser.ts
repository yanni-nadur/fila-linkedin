// -- IMPORTS

import { normalizeProfileUrl } from "../domain/profile-url";
import type { SentInvitation } from "../domain/types";
import type { SentPageSnapshot } from "../messages";
import { getControlLabel } from "./labels";
import { isNextPageLabel } from "./labels";
import { delay } from "./wait";
import { waitForCondition } from "./wait";

// -- CONSTANTS

export const INVITATION_SELECTOR_ARRAY = [
    "li.invitation-card",
    ".invitation-card",
    "[data-view-name='invitation-card']",
    ".invitation-card__action-container",
    "li.mn-invitation-list__item",
    ".mn-invitation-list li",
    "[componentkey*='invitation']",
    "main [role='listitem']"
];

const WITHDRAW_CONTROL_SELECTOR = "button, a, [role='button']";

const EMPTY_STATE_PATTERN = /n[aã]o h[aá] convites|nenhum convite enviado|no sent invitation|you have no sent|haven't sent any invitation|no pending invitations/i;

const WITHDRAW_LABEL_PATTERN = /withdraw|retirar|cancelar convite|reverter/i;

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
    return pathname.indexOf("/invitation-manager/sent") !== -1
        || pathname.indexOf("/mynetwork/invitation-manager/sent") !== -1;
}

// ~~

export function isEmptySentState(root: ParentNode): boolean
{
    let text = root.textContent ?? "";
    return EMPTY_STATE_PATTERN.test(text);
}

// ~~

function hasWithdrawControl(element: Element): boolean
{
    let controlArray = element.querySelectorAll(WITHDRAW_CONTROL_SELECTOR);
    for (let control of controlArray)
    {
        if (WITHDRAW_LABEL_PATTERN.test(getControlLabel(control)))
        {
            return true;
        }
    }
    return false;
}

// ~~

function findInvitationElementArray(root: ParentNode): Element[]
{
    let bestArray: Element[] = [];
    for (let selector of INVITATION_SELECTOR_ARRAY)
    {
        let matchArray = uniqueTopLevel(Array.from(root.querySelectorAll(selector)));
        let invitationArray: Element[] = [];
        for (let element of matchArray)
        {
            if (element.querySelector("a[href*='/in/']") === null)
            {
                continue;
            }
            if (
                selector === "main [role='listitem']"
                && !hasWithdrawControl(element)
            )
            {
                continue;
            }
            invitationArray.push(element);
        }
        if (invitationArray.length > bestArray.length)
        {
            bestArray = invitationArray;
        }
    }

    if (bestArray.length > 0)
    {
        return bestArray;
    }

    let fallbackArray: Element[] = [];
    let controlArray = root.querySelectorAll(WITHDRAW_CONTROL_SELECTOR);
    for (let control of controlArray)
    {
        if (!WITHDRAW_LABEL_PATTERN.test(getControlLabel(control)))
        {
            continue;
        }
        let host = control.closest("li, [role='listitem'], article, section, div");
        if (host === null || host.querySelector("a[href*='/in/']") === null)
        {
            continue;
        }
        fallbackArray.push(host);
    }
    return uniqueTopLevel(fallbackArray);
}

// ~~

function readPersonName(
    element: Element,
    link: Element
): string
{
    let titleElement = element.querySelector(
        ".invitation-card__title, .artdeco-entity-lockup__title, strong"
    );
    let personName = (titleElement?.textContent ?? "").replace(/\s+/g, " ").trim();
    if (personName.length > 0)
    {
        return personName;
    }
    let nameElement = link.querySelector("span[aria-hidden='true']");
    personName = (nameElement?.textContent ?? link.textContent ?? "").replace(/\s+/g, " ").trim();
    return personName;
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
        let personName = readPersonName(element, link);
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

export function hasSentPageContent(root: ParentNode): boolean
{
    return parseSentInvitations(root).length > 0 || isEmptySentState(root);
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

    await waitForCondition(function ()
    {
        return hasSentPageContent(doc);
    }, 40, 250);
    await delay(400);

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
        await waitForCondition(function ()
        {
            return parseSentInvitations(doc).length > 0 || isEmptySentState(doc);
        }, 20, 200);
        await delay(500);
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
