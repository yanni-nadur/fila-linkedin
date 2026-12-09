// -- IMPORTS

import { addDays } from "./dates";
import { getWarmupDayNumber } from "./dates";

// -- TYPES

export type DailyQuota = {
    recruiterBr: number;
    recruiterAbroad: number;
    techLeader: number;
    dailyTotal: number;
    weeklyCap: number;
};

type PhaseQuota = {
    recruiterBr: number;
    recruiterAbroad: number;
    techLeader: number;
    dailyTotal: number;
};

// -- CONSTANTS

const PHASE_QUOTA_ARRAY: PhaseQuota[] = [
    {
        recruiterBr: 3,
        recruiterAbroad: 1,
        techLeader: 1,
        dailyTotal: 5
    },
    {
        recruiterBr: 4,
        recruiterAbroad: 2,
        techLeader: 2,
        dailyTotal: 8
    },
    {
        recruiterBr: 5,
        recruiterAbroad: 2,
        techLeader: 3,
        dailyTotal: 10
    }
];

const FIRST_WEEK_CAP = 40;
const LATER_WEEK_CAP = 50;
const WEEKLY_CAP_FLOOR = 25;
const WEEKLY_CAP_STEP = 10;

// -- FUNCTIONS

export function getPhaseIndex(dayNumber: number): number
{
    if (dayNumber <= 7)
    {
        return 0;
    }
    if (dayNumber <= 14)
    {
        return 1;
    }
    return 2;
}

// ~~

export function getWeekIndex(dayNumber: number): number
{
    if (dayNumber < 1)
    {
        return 0;
    }
    return Math.floor((dayNumber - 1) / 7);
}

// ~~

export function getWeekStartIsoDate(
    warmupStartedOn: string,
    today: string
): string
{
    let dayNumber = getWarmupDayNumber(warmupStartedOn, today);
    let weekIndex = getWeekIndex(dayNumber);
    return addDays(warmupStartedOn, weekIndex * 7);
}

// ~~

export function getQuotaForDay(
    dayNumber: number,
    capStepDown: number
): DailyQuota
{
    let phaseIndex = getPhaseIndex(dayNumber) - capStepDown;
    if (phaseIndex < 0)
    {
        phaseIndex = 0;
    }
    if (phaseIndex > PHASE_QUOTA_ARRAY.length - 1)
    {
        phaseIndex = PHASE_QUOTA_ARRAY.length - 1;
    }

    let phase = PHASE_QUOTA_ARRAY[phaseIndex];
    let weekIndex = getWeekIndex(dayNumber);
    let weeklyBase = weekIndex === 0 ? FIRST_WEEK_CAP : LATER_WEEK_CAP;
    let weeklyCap = weeklyBase - (capStepDown * WEEKLY_CAP_STEP);
    if (weeklyCap < WEEKLY_CAP_FLOOR)
    {
        weeklyCap = WEEKLY_CAP_FLOOR;
    }

    return {
        recruiterBr: phase.recruiterBr,
        recruiterAbroad: phase.recruiterAbroad,
        techLeader: phase.techLeader,
        dailyTotal: phase.dailyTotal,
        weeklyCap: weeklyCap
    };
}
