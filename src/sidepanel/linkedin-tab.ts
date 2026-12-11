// -- IMPORTS

import { LINKEDIN_TAB_QUERY } from "../domain/linkedin";
import type { ExtensionRequest } from "../messages";

// -- FUNCTIONS

export function delay(millisecondCount: number): Promise<void>
{
    return new Promise(function (resolve)
    {
        window.setTimeout(resolve, millisecondCount);
    });
}

// ~~

const VOLATILE_SEARCH_PARAM_ARRAY = [
    "sid",
    "sessionId",
    "lipi",
    "trk"
];

function canonicalPageKey(urlText: string): string | null
{
    try
    {
        let url = new URL(urlText);
        let parameter = new URLSearchParams();
        for (let [key, value] of url.searchParams.entries())
        {
            if (VOLATILE_SEARCH_PARAM_ARRAY.indexOf(key) !== -1)
            {
                continue;
            }
            if (key === "page" && (value === "1" || value.length === 0))
            {
                continue;
            }
            parameter.append(key, value);
        }
        parameter.sort();
        return `${url.origin}${url.pathname}?${parameter.toString()}`;
    }
    catch
    {
        return null;
    }
}

// ~~

export function isSameLinkedInPage(
    left: string,
    right: string
): boolean
{
    let leftKey = canonicalPageKey(left);
    let rightKey = canonicalPageKey(right);
    if (leftKey === null || rightKey === null)
    {
        return left === right;
    }
    return leftKey === rightKey;
}

// ~~

export function waitForTabComplete(tabId: number): Promise<void>
{
    return new Promise(function (resolve)
    {
        let settled = false;
        function finish()
        {
            if (settled)
            {
                return;
            }
            settled = true;
            chrome.tabs.onUpdated.removeListener(listener);
            resolve();
        }

        function listener(
            updatedTabId: number,
            info: chrome.tabs.OnUpdatedInfo
        )
        {
            if (updatedTabId === tabId && info.status === "complete")
            {
                finish();
            }
        }

        chrome.tabs.onUpdated.addListener(listener);
        chrome.tabs.get(tabId).then(function (tab)
        {
            if (tab.status === "complete")
            {
                finish();
            }
        }).catch(function ()
        {
            finish();
        });
    });
}

// ~~

export async function ensureLinkedInTab(url: string): Promise<number>
{
    let tabArray = await chrome.tabs.query({ url: LINKEDIN_TAB_QUERY });
    for (let tab of tabArray)
    {
        if (tab.id !== undefined)
        {
            await chrome.tabs.update(tab.id, { active: true });
            return tab.id;
        }
    }

    let created = await chrome.tabs.create({
        url: url,
        active: true
    });
    if (created.id === undefined)
    {
        throw new Error("Não foi possível abrir uma aba do LinkedIn.");
    }
    await waitForTabComplete(created.id);
    await delay(800);
    return created.id;
}

// ~~

export async function navigateTab(
    tabId: number,
    url: string
): Promise<void>
{
    let tab = await chrome.tabs.get(tabId);
    let currentUrl = tab.url ?? "";
    if (tab.status === "complete" && isSameLinkedInPage(currentUrl, url))
    {
        await delay(700);
        return;
    }
    await chrome.tabs.update(tabId, {
        url: url,
        active: true
    });
    await waitForTabComplete(tabId);
    await delay(1800);
}

// ~~

export async function sendTabMessage<T>(
    tabId: number,
    message: ExtensionRequest,
    allowReload: boolean
): Promise<T>
{
    let lastErrorText = "A página do LinkedIn não respondeu.";
    let reloaded = false;
    for (let attempt = 0; attempt < 8; attempt += 1)
    {
        try
        {
            let response: unknown = await chrome.tabs.sendMessage(tabId, message);
            if (response !== undefined)
            {
                return response as T;
            }
        }
        catch (error)
        {
            if (error instanceof Error && error.message.length > 0)
            {
                lastErrorText = error.message;
            }
            if (allowReload && !reloaded && attempt >= 2)
            {
                reloaded = true;
                await chrome.tabs.reload(tabId);
                await waitForTabComplete(tabId);
                await delay(1200);
                continue;
            }
        }
        await delay(450);
    }
    throw new Error(lastErrorText);
}
