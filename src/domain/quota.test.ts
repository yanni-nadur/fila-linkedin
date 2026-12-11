// -- IMPORTS

import { describe, expect, it } from "vitest";
import { getQuotaForDay } from "./quota";
import { getWarmupDayNumber } from "./dates";
import { getWeekStartIsoDate } from "./quota";

// -- STATEMENTS

describe("quota", function ()
{
    it("counts the warmup from the first day", function ()
    {
        expect(getWarmupDayNumber("2026-01-01", "2026-01-01")).toBe(1);
        expect(getWarmupDayNumber("2026-01-01", "2026-01-07")).toBe(7);
        expect(getWarmupDayNumber("2026-01-01", "2026-01-08")).toBe(8);
        expect(getWarmupDayNumber("2026-01-01", "2026-01-15")).toBe(15);
    });

    it("uses the warmup ladder and the weekly ceiling", function ()
    {
        expect(getQuotaForDay(1, 0)).toEqual({
            recruiterBr: 4,
            recruiterAbroad: 1,
            techLeader: 1,
            dailyTotal: 6,
            weeklyCap: 42
        });
        expect(getQuotaForDay(8, 0)).toEqual({
            recruiterBr: 5,
            recruiterAbroad: 2,
            techLeader: 2,
            dailyTotal: 9,
            weeklyCap: 63
        });
        expect(getQuotaForDay(15, 0)).toEqual({
            recruiterBr: 6,
            recruiterAbroad: 3,
            techLeader: 3,
            dailyTotal: 12,
            weeklyCap: 84
        });
    });

    it("drops one step after a LinkedIn limit", function ()
    {
        let stepped = getQuotaForDay(15, 1);
        expect(stepped.dailyTotal).toBe(9);
        expect(stepped.recruiterBr).toBe(5);
        expect(stepped.weeklyCap).toBe(53);
        expect(getQuotaForDay(1, 1).weeklyCap).toBe(32);
        expect(getQuotaForDay(3, 0).weeklyCap).toBe(42);
    });

    it("starts each warmup week on the anniversary of the first day", function ()
    {
        expect(getWeekStartIsoDate("2026-01-01", "2026-01-08")).toBe("2026-01-08");
        expect(getWeekStartIsoDate("2026-01-01", "2026-01-15")).toBe("2026-01-15");
    });
});
