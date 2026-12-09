// -- FUNCTIONS

export function getTodayIsoDate(now: Date): string
{
    let year = now.getFullYear();
    let month = String(now.getMonth() + 1).padStart(2, "0");
    let day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

// ~~

export function parseIsoDate(isoDate: string): Date
{
    let partArray = isoDate.split("-");
    let year = Number(partArray[0]);
    let monthIndex = Number(partArray[1]) - 1;
    let day = Number(partArray[2]);
    return new Date(year, monthIndex, day);
}

// ~~

export function addDays(
    isoDate: string,
    dayCount: number
): string
{
    let date = parseIsoDate(isoDate);
    date.setDate(date.getDate() + dayCount);
    return getTodayIsoDate(date);
}

// ~~

export function getDaySpan(
    startIsoDate: string,
    endIsoDate: string
): number
{
    let start = parseIsoDate(startIsoDate);
    let end = parseIsoDate(endIsoDate);
    let millisecondSpan = end.getTime() - start.getTime();
    return Math.round(millisecondSpan / 86400000);
}

// ~~

export function getWarmupDayNumber(
    warmupStartedOn: string,
    today: string
): number
{
    let span = getDaySpan(warmupStartedOn, today);
    if (span < 0)
    {
        return 1;
    }
    return span + 1;
}
