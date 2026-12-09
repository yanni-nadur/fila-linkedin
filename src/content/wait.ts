// -- FUNCTIONS

export function delay(millisecondCount: number): Promise<void>
{
    return new Promise(function (resolve)
    {
        window.setTimeout(resolve, millisecondCount);
    });
}
