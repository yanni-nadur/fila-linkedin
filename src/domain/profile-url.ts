// -- FUNCTIONS

export function normalizeProfileUrl(href: string): string | null
{
    let match = href.match(/linkedin\.com\/in\/([^/?#]+)/i);
    if (match === null)
    {
        match = href.match(/\/in\/([^/?#]+)/i);
    }
    if (match === null)
    {
        return null;
    }

    let slug = match[1].replace(/\/$/, "");
    if (slug.length === 0)
    {
        return null;
    }
    return `https://www.linkedin.com/in/${slug}`;
}

// ~~

export function getProfileSlug(profileUrl: string): string
{
    let normalized = normalizeProfileUrl(profileUrl);
    if (normalized === null)
    {
        return "";
    }
    let match = normalized.match(/\/in\/([^/]+)$/);
    if (match === null)
    {
        return "";
    }
    return match[1];
}
