// -- IMPORTS

import { getProfileSlug } from "../domain/profile-url";
import { normalizeProfileUrl } from "../domain/profile-url";
import type { ParsedCard } from "../domain/types";

// -- CONSTANTS

export const RESULT_SELECTOR_ARRAY = [
    "li.reusable-search__result-container",
    "[data-view-name='search-entity-result-universal-template']",
    "div.entity-result"
];

const PROFILE_LINK_SELECTOR = "a[href*='/in/']";
const NAME_SELECTOR = "span[aria-hidden='true']";
const HEADLINE_SELECTOR = ".entity-result__primary-subtitle";
const LOCATION_SELECTOR = ".entity-result__secondary-subtitle";
const DEGREE_SELECTOR = ".entity-result__badge-text, .distance-badge";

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

export function findResultElementArray(root: ParentNode): Element[]
{
    let bestArray: Element[] = [];
    for (let selector of RESULT_SELECTOR_ARRAY)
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

function readText(element: Element | null): string
{
    if (element === null)
    {
        return "";
    }
    return element.textContent.replace(/\s+/g, " ").trim();
}

// ~~

function parseResultElement(
    element: Element,
    searchUrl: string
): ParsedCard | null
{
    let link = element.querySelector(PROFILE_LINK_SELECTOR);
    if (link === null)
    {
        return null;
    }
    let href = link.getAttribute("href");
    if (href === null)
    {
        return null;
    }
    let profileUrl = normalizeProfileUrl(href);
    if (profileUrl === null)
    {
        return null;
    }

    let personName = readText(link.querySelector(NAME_SELECTOR));
    if (personName.length === 0)
    {
        personName = readText(link);
    }
    personName = personName.replace(/[•·].*$/, "").trim();
    if (personName.length === 0)
    {
        return null;
    }

    let degreeText = readText(element.querySelector(DEGREE_SELECTOR));
    if (degreeText.length === 0)
    {
        let degreeMatch = element.textContent.match(/[123]\s*(?:º|°|o|nd|rd|st)/i);
        degreeText = degreeMatch === null ? "" : degreeMatch[0];
    }

    return {
        profileUrl: profileUrl,
        personName: personName,
        headlineText: readText(element.querySelector(HEADLINE_SELECTOR)),
        locationText: readText(element.querySelector(LOCATION_SELECTOR)),
        degreeText: degreeText,
        searchUrl: searchUrl
    };
}

// ~~

export function parseSearchCards(
    root: ParentNode,
    searchUrl: string
): ParsedCard[]
{
    let cardArray: ParsedCard[] = [];
    let seenUrlSet = new Set<string>();
    for (let element of findResultElementArray(root))
    {
        let card = parseResultElement(element, searchUrl);
        if (card === null || seenUrlSet.has(card.profileUrl))
        {
            continue;
        }
        seenUrlSet.add(card.profileUrl);
        cardArray.push(card);
    }
    return cardArray;
}

// ~~

export function findResultElementByProfileUrl(
    root: ParentNode,
    profileUrl: string
): HTMLElement | null
{
    let slug = getProfileSlug(profileUrl);
    if (slug.length === 0)
    {
        return null;
    }
    let escapedSlug = CSS.escape(slug);
    for (let element of findResultElementArray(root))
    {
        if (!(element instanceof HTMLElement))
        {
            continue;
        }
        if (element.querySelector(`a[href*="/in/${escapedSlug}"]`) !== null)
        {
            return element;
        }
    }
    return null;
}
