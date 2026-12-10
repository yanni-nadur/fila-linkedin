// -- IMPORTS

import { describe, expect, it } from "vitest";
import fixtureHtml from "../fixtures/sent-invitation.html?raw";
import modernFixtureHtml from "../fixtures/sent-invitation-modern.html?raw";
import { isEmptySentState } from "./invitations-parser";
import { parseSentInvitations } from "./invitations-parser";

// -- STATEMENTS

describe("invitations parser", function ()
{
    it("reads pending profiles from the sent page", function ()
    {
        let host = document.createElement("div");
        host.innerHTML = fixtureHtml;
        expect(parseSentInvitations(host)).toEqual([
            {
                profileUrl: "https://www.linkedin.com/in/ana-lima",
                personName: "Ana Lima"
            },
            {
                profileUrl: "https://www.linkedin.com/in/carla-souza",
                personName: "Carla Souza"
            }
        ]);
    });

    it("reads modern cards from withdraw controls", function ()
    {
        let host = document.createElement("div");
        host.innerHTML = modernFixtureHtml;
        expect(parseSentInvitations(host)).toEqual([
            {
                profileUrl: "https://www.linkedin.com/in/ana-lima",
                personName: "Ana Lima"
            },
            {
                profileUrl: "https://www.linkedin.com/in/carla-souza",
                personName: "Carla Souza"
            }
        ]);
    });

    it("recognizes an explicit empty sent list", function ()
    {
        let host = document.createElement("div");
        host.innerHTML = "<main><h2>Não há convites enviados</h2></main>";
        expect(isEmptySentState(host)).toBe(true);
        expect(parseSentInvitations(host)).toEqual([]);
    });
});
