// -- IMPORTS

import { lookupGeoPlaces } from "./place-lookup";
import { readLinkedInAccount } from "./account";
import { connectFromCard } from "./connect-action";
import { collectSentInvitations } from "./invitations-parser";
import { countVisibleProfileLinks } from "./search-parser";
import { findResultElementArray } from "./search-parser";
import { isEmptySearchState } from "./search-parser";
import { parseSearchCards } from "./search-parser";
import { delay } from "./wait";
import { waitForCondition } from "./wait";
import { isExtensionRequest } from "../messages";
import type { ExtensionRequest } from "../messages";

// -- FUNCTIONS

async function parseSearchPage()
{
    await waitForCondition(function ()
    {
        return findResultElementArray(document).length > 0
            || countVisibleProfileLinks(document) > 0
            || isEmptySearchState(document);
    }, 40, 250);
    await delay(400);

    return {
        ok: true as const,
        cardArray: parseSearchCards(document, window.location.href),
        emptyState: isEmptySearchState(document)
    };
}

// ~~

async function handleMessage(message: ExtensionRequest)
{
    if (message.type === "PARSE_SEARCH")
    {
        return parseSearchPage();
    }
    if (message.type === "PARSE_INVITATIONS")
    {
        let snapshot = await collectSentInvitations(document);
        return {
            ok: true as const,
            onSentPage: snapshot.onSentPage,
            emptyState: snapshot.emptyState,
            invitationArray: snapshot.invitationArray
        };
    }
    if (message.type === "READ_ACCOUNT")
    {
        let account = await readLinkedInAccount();
        return {
            ok: true as const,
            premium: account.premium
        };
    }
    if (message.type === "LOOKUP_PLACES")
    {
        try
        {
            let placeArray = await lookupGeoPlaces(message.queryText);
            return {
                ok: true as const,
                placeArray: placeArray
            };
        }
        catch (error: unknown)
        {
            return {
                ok: false as const,
                error: error instanceof Error ? error.message : "Não busquei o lugar."
            };
        }
    }
    return connectFromCard(message.profileUrl, message.noteText ?? "");
}

// -- STATEMENTS

chrome.runtime.onMessage.addListener(function (message, _sender, sendResponse)
{
    if (!isExtensionRequest(message))
    {
        return false;
    }
    handleMessage(message).then(function (response)
    {
        sendResponse(response);
    }).catch(function ()
    {
        sendResponse({
            ok: false,
            error: "Falha ao ler a página do LinkedIn."
        });
    });
    return true;
});
