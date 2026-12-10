// -- IMPORTS

import { getFilterForBucket } from "./filters";
import type { FilterOption } from "./filters";
import { scoreCard } from "./score";
import type { BucketedCard } from "./types";
import type { QuotaBucket } from "./types";
import type { ScoredCard } from "./types";

// -- TYPES

export type RemainingQuota = Record<QuotaBucket, number>;

// -- CONSTANTS

export const SUGGESTION_WINDOW = 6;

// -- FUNCTIONS

function emptyQuota(filterArray: FilterOption[]): RemainingQuota
{
    let quota: RemainingQuota = {};
    for (let filter of filterArray)
    {
        quota[filter.quotaBucket] = 0;
    }
    return quota;
}

// ~~

function collectScoredCards(
    cardArray: BucketedCard[],
    blockedUrlSet: Set<string>,
    filterArray: FilterOption[]
): ScoredCard[]
{
    let scoredArray: ScoredCard[] = [];
    for (let card of cardArray)
    {
        if (blockedUrlSet.has(card.profileUrl))
        {
            continue;
        }
        let filter = getFilterForBucket(filterArray, card.quotaBucket);
        if (filter === null)
        {
            continue;
        }
        let scored = scoreCard(card, filter);
        if (scored.discardReason !== null)
        {
            continue;
        }
        scoredArray.push(scored);
    }

    scoredArray.sort(function (left, right)
    {
        return right.score - left.score;
    });

    return scoredArray;
}

// ~~

export function selectForQuota(
    cardArray: BucketedCard[],
    remainingByBucket: RemainingQuota,
    blockedUrlSet: Set<string>,
    filterArray: FilterOption[]
): ScoredCard[]
{
    let scoredArray = collectScoredCards(cardArray, blockedUrlSet, filterArray);
    let pickedArray: ScoredCard[] = [];
    let countByBucket: RemainingQuota = {};
    for (let quotaBucket of Object.keys(remainingByBucket))
    {
        countByBucket[quotaBucket] = 0;
    }
    let pickedUrlSet = new Set<string>();

    for (let scored of scoredArray)
    {
        if (pickedUrlSet.has(scored.profileUrl))
        {
            continue;
        }
        let bucket = scored.quotaBucket;
        let remaining = remainingByBucket[bucket] ?? 0;
        let used = countByBucket[bucket] ?? 0;
        if (used >= remaining)
        {
            continue;
        }
        pickedArray.push(scored);
        pickedUrlSet.add(scored.profileUrl);
        countByBucket[bucket] = used + 1;
    }

    return pickedArray;
}

// ~~

export function selectTopCards(
    cardArray: BucketedCard[],
    slotCount: number,
    blockedUrlSet: Set<string>,
    filterArray: FilterOption[]
): ScoredCard[]
{
    if (slotCount <= 0)
    {
        return [];
    }

    let scoredArray = collectScoredCards(cardArray, blockedUrlSet, filterArray);
    let pickedArray: ScoredCard[] = [];
    let pickedUrlSet = new Set<string>();
    for (let scored of scoredArray)
    {
        if (pickedArray.length >= slotCount)
        {
            break;
        }
        if (pickedUrlSet.has(scored.profileUrl))
        {
            continue;
        }
        pickedArray.push(scored);
        pickedUrlSet.add(scored.profileUrl);
    }
    return pickedArray;
}

// ~~

export function getOpenSuggestionCount(
    queuedCount: number,
    sentCount: number,
    dailyTotal: number
): number
{
    if (sentCount >= dailyTotal)
    {
        return 0;
    }
    let openCount = SUGGESTION_WINDOW - queuedCount;
    if (openCount < 0)
    {
        return 0;
    }
    return openCount;
}

// ~~

export function getWindowTargetByBucket(filterArray: FilterOption[]): RemainingQuota
{
    let target = emptyQuota(filterArray);
    let enabledArray: FilterOption[] = [];
    for (let filter of filterArray)
    {
        if (filter.enabled)
        {
            enabledArray.push(filter);
        }
    }
    if (enabledArray.length === 0)
    {
        return target;
    }

    let baseShare = Math.floor(SUGGESTION_WINDOW / enabledArray.length);
    let leftoverCount = SUGGESTION_WINDOW - (baseShare * enabledArray.length);
    for (let index = 0; index < enabledArray.length; index += 1)
    {
        let share = baseShare;
        if (index < leftoverCount)
        {
            share += 1;
        }
        target[enabledArray[index].quotaBucket] = share;
    }
    return target;
}

// ~~

export function getOpenByBucket(
    targetByBucket: RemainingQuota,
    queuedByBucket: RemainingQuota
): RemainingQuota
{
    let openByBucket: RemainingQuota = {};
    for (let quotaBucket of Object.keys(targetByBucket))
    {
        openByBucket[quotaBucket] = Math.max(
            0,
            (targetByBucket[quotaBucket] ?? 0) - (queuedByBucket[quotaBucket] ?? 0)
        );
    }
    return openByBucket;
}

// ~~

export function selectForWindow(
    cardArray: BucketedCard[],
    openByBucket: RemainingQuota,
    openCount: number,
    blockedUrlSet: Set<string>,
    filterArray: FilterOption[]
): ScoredCard[]
{
    if (openCount <= 0)
    {
        return [];
    }

    let pickedArray = selectForQuota(
        cardArray,
        openByBucket,
        blockedUrlSet,
        filterArray
    );
    if (pickedArray.length > openCount)
    {
        pickedArray = pickedArray.slice(0, openCount);
    }
    if (pickedArray.length >= openCount)
    {
        return pickedArray;
    }

    let spillBlockedSet = new Set(blockedUrlSet);
    for (let picked of pickedArray)
    {
        spillBlockedSet.add(picked.profileUrl);
    }
    let extraArray = selectTopCards(
        cardArray,
        openCount - pickedArray.length,
        spillBlockedSet,
        filterArray
    );
    return pickedArray.concat(extraArray);
}
