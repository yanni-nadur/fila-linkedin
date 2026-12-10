// -- IMPORTS

import { describe, expect, it } from "vitest";
import { pageShowsPremium } from "./account";

// -- STATEMENTS

describe("premium marker", function ()
{
    it("treats the premium badge and my-premium link as premium", function ()
    {
        let host = document.createElement("div");
        host.innerHTML = "<a href='/premium/my-premium'>Premium</a>";
        expect(pageShowsPremium(host)).toBe(true);
        host.innerHTML = "<span class='premium-icon'></span>";
        expect(pageShowsPremium(host)).toBe(true);
    });

    it("keeps the free upsell on the free plan", function ()
    {
        let host = document.createElement("div");
        host.innerHTML = "<div class='global-nav__me'>Experimente o Premium</div>";
        expect(pageShowsPremium(host)).toBe(false);
        host.innerHTML = "<div class='global-nav__me'>Recursos Premium</div>";
        expect(pageShowsPremium(host)).toBe(true);
    });
});
