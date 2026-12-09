// -- IMPORTS

import { getProfileSlug } from "../domain/profile-url";
import { normalizeProfileUrl } from "../domain/profile-url";
import type { ParsedCard } from "../domain/types";

// -- CONSTANTS

export const RESULT_SELECTOR_ARRAY = [
    "li.reusable-search__result-container",
    "[data-view-name='search-entity-result-universal-template']",
    "[data-chameleon-result-urn]",
    "div.entity-result",
    "li[class*='result']",
    "div[data-view-name*='search-entity']"
];

const PROFILE_LINK_SELECTOR = "a[href*='/in/']";
const NAME_SELECTOR = "span[aria-hidden='true']";
const HEADLINE_SELECTOR = [
    ".entity-result__primary-subtitle",
    "[class*='entity-result__primary-subtitle']",
    ".linked-area .t-14.t-black.t-normal",
    "div.t-14.t-black.t-normal"
].join(", ");
const LOCATION_SELECTOR = [
    ".entity-result__secondary-subtitle",
    "[class*='entity-result__secondary-subtitle']",
    ".linked-area .t-14.t-normal:not(.t-black)",
    "div.t-14.t-normal"
].join(", ");
const DEGREE_SELECTOR = ".entity-result__badge-text, .distance-badge, .entity-result__badge .t-12, span.distance-badge";
const INSIGHT_SELECTOR = [
    ".entity-result__insights",
    ".entity-result__simple-insight",
    "[class*='entity-result__insight']",
    "[class*='insight-text']"
].join(", ");
const SKIP_LINE_PATTERN = /^(conectar|connect|seguir|follow|mensagem|message|pendente|pending|empresa atual|current company|•|·)$/i;
const EMPTY_SEARCH_PATTERN = /nenhum resultado|no results? found|0 resultados|we didn.?t find|n[aã]o encontramos/i;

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

function isNoiseProfileLink(link: Element): boolean
{
    return link.closest("header, footer, nav, aside, [data-global-nav-link], .global-nav, .msg-overlay-list-bubble") !== null;
}

// ~~

function climbToResultCard(link: Element): Element
{
    let closestListItem = link.closest("li");
    if (closestListItem !== null)
    {
        return closestListItem;
    }
    let closestView = link.closest("[data-view-name], [data-chameleon-result-urn], [componentkey]");
    if (closestView !== null)
    {
        return closestView;
    }

    let current: Element | null = link;
    for (let depth = 0; depth < 10 && current !== null; depth += 1)
    {
        let parent: HTMLElement | null = current.parentElement;
        if (parent === null)
        {
            break;
        }
        let profileLinkCount = 0;
        let seenSlugSet = new Set<string>();
        for (let nestedLink of parent.querySelectorAll(PROFILE_LINK_SELECTOR))
        {
            if (isNoiseProfileLink(nestedLink))
            {
                continue;
            }
            let href = nestedLink.getAttribute("href");
            if (href === null)
            {
                continue;
            }
            let profileUrl = normalizeProfileUrl(href);
            if (profileUrl === null)
            {
                continue;
            }
            let slug = getProfileSlug(profileUrl);
            if (slug.length === 0 || seenSlugSet.has(slug))
            {
                continue;
            }
            seenSlugSet.add(slug);
            profileLinkCount += 1;
        }
        if (profileLinkCount > 1)
        {
            return current;
        }
        let hasAction = parent.querySelector("button, [role='button']") !== null;
        if (hasAction && profileLinkCount === 1 && parent !== document.body)
        {
            current = parent;
            continue;
        }
        current = parent;
    }
    return link.parentElement ?? link;
}

// ~~

function findResultElementArrayFromProfileLinks(root: ParentNode): Element[]
{
    let searchRoot: ParentNode = root;
    if (root instanceof Document || root instanceof Element)
    {
        let main = root.querySelector("main");
        if (main !== null)
        {
            searchRoot = main;
        }
    }

    let cardBySlugMap = new Map<string, Element>();
    for (let link of Array.from(searchRoot.querySelectorAll(PROFILE_LINK_SELECTOR)))
    {
        if (isNoiseProfileLink(link))
        {
            continue;
        }
        let href = link.getAttribute("href");
        if (href === null)
        {
            continue;
        }
        let profileUrl = normalizeProfileUrl(href);
        if (profileUrl === null)
        {
            continue;
        }
        let slug = getProfileSlug(profileUrl);
        if (slug.length === 0 || cardBySlugMap.has(slug))
        {
            continue;
        }
        cardBySlugMap.set(slug, climbToResultCard(link));
    }
    return Array.from(cardBySlugMap.values());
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
    if (bestArray.length > 0)
    {
        return bestArray;
    }
    return findResultElementArrayFromProfileLinks(root);
}

// ~~

export function countVisibleProfileLinks(root: ParentNode): number
{
    let searchRoot: ParentNode = root;
    if (root instanceof Document || root instanceof Element)
    {
        let main = root.querySelector("main");
        if (main !== null)
        {
            searchRoot = main;
        }
    }
    let slugSet = new Set<string>();
    for (let link of Array.from(searchRoot.querySelectorAll(PROFILE_LINK_SELECTOR)))
    {
        if (isNoiseProfileLink(link))
        {
            continue;
        }
        let href = link.getAttribute("href");
        if (href === null)
        {
            continue;
        }
        let profileUrl = normalizeProfileUrl(href);
        if (profileUrl === null)
        {
            continue;
        }
        let slug = getProfileSlug(profileUrl);
        if (slug.length > 0)
        {
            slugSet.add(slug);
        }
    }
    return slugSet.size;
}

// ~~

function readText(element: Element | null): string
{
    if (element === null)
    {
        return "";
    }
    return (element.textContent ?? "").replace(/\s+/g, " ").trim();
}

// ~~

function readFirstDistinctText(
    element: Element,
    selector: string,
    skipTextSet: Set<string>
): string
{
    let matchArray = Array.from(element.querySelectorAll(selector));
    for (let match of matchArray)
    {
        let text = readText(match);
        if (text.length === 0)
        {
            continue;
        }
        if (skipTextSet.has(text))
        {
            continue;
        }
        return text;
    }
    return "";
}

// ~~

function collectCardLineArray(element: Element): string[]
{
    let lineArray: string[] = [];
    let seenSet = new Set<string>();
    let blockArray = element.querySelectorAll("a, span, div, p, button");
    for (let block of blockArray)
    {
        if (block.querySelector(PROFILE_LINK_SELECTOR) !== null && block.tagName !== "A")
        {
            continue;
        }
        let childElementCount = block.childElementCount;
        if (childElementCount > 3)
        {
            continue;
        }
        let text = readText(block);
        if (text.length < 2 || text.length > 180)
        {
            continue;
        }
        if (SKIP_LINE_PATTERN.test(text) || seenSet.has(text))
        {
            continue;
        }
        seenSet.add(text);
        lineArray.push(text);
    }
    return lineArray;
}

// ~~

function fillMissingFieldsFromLines(
    card: ParsedCard,
    element: Element
): ParsedCard
{
    if (card.headlineText.length > 0 && card.locationText.length > 0)
    {
        return card;
    }

    let lineArray = collectCardLineArray(element);
    let headlineText = card.headlineText;
    let locationText = card.locationText;
    let insightText = card.insightText;
    let degreeText = card.degreeText;

    for (let line of lineArray)
    {
        if (line === card.personName || line.indexOf(card.personName) === 0)
        {
            let degreeMatch = line.match(/[123]\s*(?:º|°|o|nd|rd|st)/i);
            if (degreeMatch !== null && degreeText.length === 0)
            {
                degreeText = degreeMatch[0];
            }
            continue;
        }
        if (SKIP_LINE_PATTERN.test(line))
        {
            continue;
        }
        if (/empresa atual|current company/i.test(line))
        {
            if (insightText.length === 0)
            {
                insightText = line;
            }
            continue;
        }
        if (/hiring|contratando/i.test(line) && insightText.length === 0)
        {
            insightText = line;
            continue;
        }
        if (headlineText.length === 0)
        {
            headlineText = line.replace(/\s*[•·]\s*[123]\s*(?:º|°|o|nd|rd|st).*$/i, "").trim();
            continue;
        }
        if (locationText.length === 0 && /brasil|brazil|paulo|lisboa|portugal|remote|remoto|,/i.test(line))
        {
            locationText = line;
            continue;
        }
        if (insightText.length === 0)
        {
            insightText = line;
        }
    }

    return {
        ...card,
        headlineText: headlineText,
        locationText: locationText,
        degreeText: degreeText,
        insightText: insightText
    };
}

// ~~

export function isEmptySearchState(root: ParentNode): boolean
{
    let text = root.textContent ?? "";
    return EMPTY_SEARCH_PATTERN.test(text);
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

    let skipTextSet = new Set<string>([personName]);
    let degreeText = readText(element.querySelector(DEGREE_SELECTOR));
    if (degreeText.length === 0)
    {
        let degreeMatch = (element.textContent ?? "").match(/[123]\s*(?:º|°|o|nd|rd|st)/i);
        degreeText = degreeMatch === null ? "" : degreeMatch[0];
    }
    if (degreeText.length > 0)
    {
        skipTextSet.add(degreeText);
    }

    let headlineText = readFirstDistinctText(element, HEADLINE_SELECTOR, skipTextSet);
    if (headlineText.length > 0)
    {
        skipTextSet.add(headlineText);
    }
    let locationText = readFirstDistinctText(element, LOCATION_SELECTOR, skipTextSet);
    if (locationText.length > 0)
    {
        skipTextSet.add(locationText);
    }
    let insightText = readFirstDistinctText(element, INSIGHT_SELECTOR, skipTextSet);

    let card: ParsedCard = {
        profileUrl: profileUrl,
        personName: personName,
        headlineText: headlineText,
        locationText: locationText,
        degreeText: degreeText,
        insightText: insightText,
        searchUrl: searchUrl
    };
    return fillMissingFieldsFromLines(card, element);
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
