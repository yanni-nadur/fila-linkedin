// -- IMPORTS

import { describe, expect, it } from "vitest";
import { readPlaceHitArray } from "./places";

// -- STATEMENTS

describe("places", function ()
{
    it("reads a geo id and a label from a typeahead payload", function ()
    {
        let placeArray = readPlaceHitArray({
            elements: [
                {
                    text: {
                        text: "Lisboa, Portugal"
                    },
                    targetUrn: "urn:li:geo:100364837"
                },
                {
                    displayName: "Lisbon, Portugal",
                    entityUrn: "urn:li:fs_geo:100364837"
                },
                {
                    displayName: "Portugal",
                    entityUrn: "urn:li:geo:100364837-extra"
                },
                {
                    displayName: "Porto, Portugal",
                    entityUrn: "urn:li:geo:106227581"
                }
            ]
        });
        expect(placeArray).toEqual([
            {
                geoUrn: "100364837",
                label: "Lisboa, Portugal"
            },
            {
                geoUrn: "106227581",
                label: "Porto, Portugal"
            }
        ]);
    });
});
