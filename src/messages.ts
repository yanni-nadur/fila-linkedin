// -- IMPORTS

import type { PlaceSuggestion } from "./domain/places";
import type { ConnectResult } from "./domain/types";
import type { ParsedCard } from "./domain/types";
import type { SentInvitation } from "./domain/types";

// -- TYPES

export type ParseSearchRequest = {
    type: "PARSE_SEARCH";
};

export type ConnectRequest = {
    type: "CONNECT";
    profileUrl: string;
    noteText?: string;
};

export type ParseInvitationsRequest = {
    type: "PARSE_INVITATIONS";
};

export type ReadAccountRequest = {
    type: "READ_ACCOUNT";
};

export type LookupPlacesRequest = {
    type: "LOOKUP_PLACES";
    queryText: string;
};

export type ExtensionRequest =
    | ParseSearchRequest
    | ConnectRequest
    | ParseInvitationsRequest
    | ReadAccountRequest
    | LookupPlacesRequest;

export type ParseSearchResponse = {
    ok: true;
    cardArray: ParsedCard[];
    emptyState: boolean;
};

export type SentPageSnapshot = {
    onSentPage: boolean;
    emptyState: boolean;
    invitationArray: SentInvitation[];
};

export type ParseInvitationsResponse = SentPageSnapshot & {
    ok: true;
};

export type ExtensionFailure = {
    ok: false;
    error: string;
};

export type ConnectResponse = ConnectResult;

export type ReadAccountResponse = {
    ok: true;
    premium: boolean;
};

export type LookupPlacesResponse = {
    ok: true;
    placeArray: PlaceSuggestion[];
};

// -- FUNCTIONS

export function isExtensionRequest(value: unknown): value is ExtensionRequest
{
    if (typeof value !== "object" || value === null || !("type" in value))
    {
        return false;
    }
    let typeName = value.type;
    return typeName === "PARSE_SEARCH"
        || typeName === "CONNECT"
        || typeName === "PARSE_INVITATIONS"
        || typeName === "READ_ACCOUNT"
        || typeName === "LOOKUP_PLACES";
}
