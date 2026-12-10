// -- FUNCTIONS

function readCsrfToken(): string | null
{
    let match = document.cookie.match(/(?:^|;)\s*JSESSIONID=([^;]+)/);
    if (match === null)
    {
        return null;
    }
    let token = decodeURIComponent(match[1].trim());
    if (token.startsWith("\""))
    {
        token = token.slice(1);
    }
    if (token.endsWith("\""))
    {
        token = token.slice(0, -1);
    }
    if (token.length === 0)
    {
        return null;
    }
    return token;
}

// ~~

async function readPremiumSubscriber(): Promise<boolean>
{
    let csrfToken = readCsrfToken();
    if (csrfToken === null)
    {
        return false;
    }
    try
    {
        let response = await fetch("https://www.linkedin.com/voyager/api/me", {
            credentials: "include",
            headers: {
                "accept": "application/vnd.linkedin.normalized+json+2.1",
                "csrf-token": csrfToken,
                "x-restli-protocol-version": "2.0.0"
            }
        });
        if (!response.ok)
        {
            return false;
        }
        let body = await response.text();
        return /"premiumSubscriber"\s*:\s*true/.test(body);
    }
    catch
    {
        return false;
    }
}

// ~~

export function pageShowsPremium(root: ParentNode): boolean
{
    if (root.querySelector(".premium-icon, .nav-item__premium-icon, [data-test-icon='premium-chip']") !== null)
    {
        return true;
    }
    if (root.querySelector("a[href*='/premium/my-premium']") !== null)
    {
        return true;
    }
    let menu = root.querySelector(".global-nav__me, .global-nav__me-content");
    if (menu === null)
    {
        return false;
    }
    let text = (menu.textContent ?? "").replace(/\s+/g, " ").toLowerCase();
    if (/experimente o premium|try premium|reativar o premium|reactivate premium/.test(text))
    {
        return false;
    }
    return /\bpremium\b/.test(text);
}

// ~~

export async function readLinkedInAccount(): Promise<{ premium: boolean }>
{
    if (pageShowsPremium(document))
    {
        return { premium: true };
    }
    let premium = await readPremiumSubscriber();
    return { premium: premium };
}
