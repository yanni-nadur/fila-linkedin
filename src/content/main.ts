// -- IMPORTS

import { connectFromCard } from "./connect-action";
import { collectSentInvitations } from "./invitations-parser";
import { parseSearchCards } from "./search-parser";
import { isExtensionRequest } from "../messages";
import type { ExtensionRequest } from "../messages";

// -- FUNCTIONS

async function handleMessage(message: ExtensionRequest)
{
    if (message.type === "PARSE_SEARCH")
    {
        return {
            ok: true as const,
            cardArray: parseSearchCards(document, window.location.href)
        };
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
    return connectFromCard(message.profileUrl);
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
