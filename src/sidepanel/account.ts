// -- IMPORTS

import { LINKEDIN_TAB_QUERY } from "../domain/linkedin";
import type { ExtensionFailure } from "../messages";
import type { ReadAccountResponse } from "../messages";
import { sendTabMessage } from "./linkedin-tab";

// -- FUNCTIONS

function isAccountResponse(value: unknown): value is ReadAccountResponse
{
    if (typeof value !== "object" || value === null)
    {
        return false;
    }
    let record = value as ReadAccountResponse;
    return record.ok === true && typeof record.premium === "boolean";
}

// ~~

export async function readLinkedInPremium(): Promise<boolean>
{
    let tabArray = await chrome.tabs.query({ url: LINKEDIN_TAB_QUERY });
    for (let tab of tabArray)
    {
        if (tab.id === undefined)
        {
            continue;
        }
        try
        {
            let response: unknown = await chrome.tabs.sendMessage(tab.id, {
                type: "READ_ACCOUNT"
            });
            if (isAccountResponse(response) && response.premium)
            {
                return true;
            }
        }
        catch
        {
            continue;
        }
    }
    return false;
}

// ~~

export async function readPremiumOnTab(tabId: number): Promise<boolean>
{
    try
    {
        let response = await sendTabMessage<ReadAccountResponse | ExtensionFailure>(
            tabId,
            { type: "READ_ACCOUNT" },
            false
        );
        return "premium" in response && response.premium === true;
    }
    catch
    {
        return false;
    }
}
