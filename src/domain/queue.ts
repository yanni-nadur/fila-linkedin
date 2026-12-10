// -- IMPORTS

import { getFilterForBucket } from "./filters";
import type { FilterOption } from "./filters";
import type { DailyQuota } from "./quota";
import { scoreCard } from "./score";
import type { BucketedCard } from "./types";
import type { QuotaBucket } from "./types";
import type { ScoredCard } from "./types";

// -- TYPES

export type RemainingQuota = Record<QuotaBucket, number>;

// -- CONSTANTS

export const SUGGESTION_WINDOW = 5;

// -- FUNCTIONS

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
    let countByBucket: RemainingQuota = {
        recruiterBr: 0,
        recruiterAbroad: 0,
        techLeader: 0
    };
    let pickedUrlSet = new Set<string>();

    for (let scored of scoredArray)
    {
        if (pickedUrlSet.has(scored.profileUrl))
        {
            continue;
        }
        let bucket = scored.quotaBucket;
        if (countByBucket[bucket] >= remainingByBucket[bucket])
        {
            continue;
        }
        pickedArray.push(scored);
        pickedUrlSet.add(scored.profileUrl);
        countByBucket[bucket] += 1;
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

export function getWindowTargetByBucket(quota: DailyQuota): RemainingQuota
{
    let weightArray = [
        quota.recruiterBr,
        quota.recruiterAbroad,
        quota.techLeader
    ];
    let baseArray = [0, 0, 0];
    if (quota.dailyTotal <= 0)
    {
        return {
            recruiterBr: SUGGESTION_WINDOW,
            recruiterAbroad: 0,
            techLeader: 0
        };
    }

    let fractionArray = [0, 0, 0];
    let usedCount = 0;
    for (let index = 0; index < weightArray.length; index += 1)
    {
        let exact = (weightArray[index] / quota.dailyTotal) * SUGGESTION_WINDOW;
        let base = Math.floor(exact);
        baseArray[index] = base;
        fractionArray[index] = exact - base;
        usedCount += base;
    }

    let leftCount = SUGGESTION_WINDOW - usedCount;
    let orderArray = [0, 1, 2];
    orderArray.sort(function (leftIndex, rightIndex)
    {
        let fractionGap = fractionArray[rightIndex] - fractionArray[leftIndex];
        if (fractionGap !== 0)
        {
            return fractionGap;
        }
        return leftIndex - rightIndex;
    });
    for (let index = 0; index < leftCount; index += 1)
    {
        baseArray[orderArray[index]] += 1;
    }

    return {
        recruiterBr: baseArray[0],
        recruiterAbroad: baseArray[1],
        techLeader: baseArray[2]
    };
}

// ~~

export function getOpenByBucket(
    targetByBucket: RemainingQuota,
    queuedByBucket: RemainingQuota
): RemainingQuota
{
    return {
        recruiterBr: Math.max(0, targetByBucket.recruiterBr - queuedByBucket.recruiterBr),
        recruiterAbroad: Math.max(0, targetByBucket.recruiterAbroad - queuedByBucket.recruiterAbroad),
        techLeader: Math.max(0, targetByBucket.techLeader - queuedByBucket.techLeader)
    };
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
