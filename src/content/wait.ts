// -- FUNCTIONS

export function delay(millisecondCount: number): Promise<void>
{
    return new Promise(function (resolve)
    {
        window.setTimeout(resolve, millisecondCount);
    });
}

// ~~

export async function waitForCondition(
    isReady: () => boolean,
    attemptCount: number,
    delayMs: number
): Promise<boolean>
{
    for (let attempt = 0; attempt < attemptCount; attempt += 1)
    {
        if (isReady())
        {
            return true;
        }
        await delay(delayMs);
    }
    return isReady();
}
