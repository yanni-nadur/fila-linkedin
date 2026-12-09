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
            recruiterBr: 3,
            recruiterAbroad: 1,
            techLeader: 1,
            dailyTotal: 5,
            weeklyCap: 40
        });
        expect(getQuotaForDay(8, 0)).toEqual({
            recruiterBr: 4,
            recruiterAbroad: 2,
            techLeader: 2,
            dailyTotal: 8,
            weeklyCap: 50
        });
        expect(getQuotaForDay(15, 0)).toEqual({
            recruiterBr: 5,
            recruiterAbroad: 2,
            techLeader: 3,
            dailyTotal: 10,
            weeklyCap: 50
        });
    });

    it("drops one step after a LinkedIn limit", function ()
    {
        let stepped = getQuotaForDay(15, 1);
        expect(stepped.dailyTotal).toBe(8);
        expect(stepped.recruiterBr).toBe(4);
        expect(stepped.weeklyCap).toBe(40);
        expect(getQuotaForDay(1, 1).weeklyCap).toBe(30);
        expect(getQuotaForDay(3, 0).weeklyCap).toBe(40);
    });

    it("starts each warmup week on the anniversary of the first day", function ()
    {
        expect(getWeekStartIsoDate("2026-01-01", "2026-01-08")).toBe("2026-01-08");
        expect(getWeekStartIsoDate("2026-01-01", "2026-01-15")).toBe("2026-01-15");
    });
});
