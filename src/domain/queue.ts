// -- IMPORTS

import { scoreCard } from "./score";
import type { BucketedCard } from "./types";
import type { QuotaBucket } from "./types";
import type { ScoredCard } from "./types";

// -- TYPES

export type RemainingQuota = Record<QuotaBucket, number>;

// -- FUNCTIONS

export function selectForQuota(
    cardArray: BucketedCard[],
    remainingByBucket: RemainingQuota,
    blockedUrlSet: Set<string>
): ScoredCard[]
{
    let scoredArray: ScoredCard[] = [];
    for (let card of cardArray)
    {
        if (blockedUrlSet.has(card.profileUrl))
        {
            continue;
        }
        let scored = scoreCard(card);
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
