// -- IMPORTS

import { describe, expect, it } from "vitest";
import { findSendButton } from "./connect-action";
import { isAddNoteLabel } from "./labels";
import { isConnectLabel } from "./labels";
import { isLimitText } from "./labels";
import { isPlainSendLabel } from "./labels";
import { isSendWithoutNoteLabel } from "./labels";

// -- STATEMENTS

describe("connect labels", function ()
{
    it("sends without a note and ignores the note button", function ()
    {
        expect(isSendWithoutNoteLabel("Enviar sem nota")).toBe(true);
        expect(isSendWithoutNoteLabel("Send without a note")).toBe(true);
        expect(isAddNoteLabel("Adicionar nota")).toBe(true);
        expect(isPlainSendLabel("Enviar")).toBe(true);
        expect(isPlainSendLabel("Enviar agora")).toBe(true);
        expect(isPlainSendLabel("Enviar convite")).toBe(true);
        expect(isPlainSendLabel("Send invitation")).toBe(true);
        expect(isPlainSendLabel("Adicionar nota")).toBe(false);
        expect(isConnectLabel("Conectar")).toBe(true);
        expect(isConnectLabel("Convidar Ana para se conectar")).toBe(true);
        expect(isConnectLabel("Pendente")).toBe(false);
        expect(isLimitText("Você atingiu o limite semanal de convites")).toBe(true);

        document.body.innerHTML = "<div id='dialog'><button>Adicionar nota</button><button>Enviar sem nota</button></div>";
        let dialog = document.getElementById("dialog");
        expect(dialog).not.toBeNull();
        if (dialog !== null)
        {
            expect(findSendButton(dialog)?.textContent).toBe("Enviar sem nota");
        }

        document.body.innerHTML = "<div id='plain'><button>Adicionar nota</button><button aria-label='Enviar convite'>Enviar</button></div>";
        let plain = document.getElementById("plain");
        if (plain !== null)
        {
            expect(findSendButton(plain)?.getAttribute("aria-label")).toBe("Enviar convite");
        }

        document.body.innerHTML = "<div id='now'><button class='artdeco-button--primary'>Enviar agora</button></div>";
        let now = document.getElementById("now");
        if (now !== null)
        {
            expect(findSendButton(now)?.textContent).toBe("Enviar agora");
        }

        document.body.innerHTML = "<div id='note-only'><button>Adicionar nota</button></div>";
        let noteOnly = document.getElementById("note-only");
        if (noteOnly !== null)
        {
            expect(findSendButton(noteOnly)).toBeNull();
        }
    });
});
