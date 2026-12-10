// -- IMPORTS

import { describe, expect, it } from "vitest";
import { findInviteDialog } from "./connect-action";
import { findPlainSendButton } from "./connect-action";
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
        expect(isSendWithoutNoteLabel("Enviar sem uma nota")).toBe(true);
        expect(isSendWithoutNoteLabel("Send without a note")).toBe(true);
        expect(isPlainSendLabel("Enviar sem uma nota")).toBe(false);
        expect(isPlainSendLabel("Send now")).toBe(true);
        expect(isAddNoteLabel("Adicionar nota")).toBe(true);
        expect(isAddNoteLabel("Adicionar uma nota")).toBe(true);
        expect(isAddNoteLabel("Personalize invite")).toBe(true);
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
            expect(findPlainSendButton(plain)?.getAttribute("aria-label")).toBe("Enviar convite");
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
            expect(findPlainSendButton(noteOnly)).toBeNull();
        }

        document.body.innerHTML = "<div id='disabled-send'><button aria-disabled='true'>Enviar sem nota</button><button>Enviar</button></div>";
        let disabledSend = document.getElementById("disabled-send");
        if (disabledSend !== null)
        {
            expect(findSendButton(disabledSend)?.textContent).toBe("Enviar");
        }

        document.body.innerHTML = [
            "<div id='note-send'>",
            "<textarea name='message'></textarea>",
            "<button aria-disabled='true' aria-label='Enviar convite'>Enviar</button>",
            "</div>"
        ].join("");
        let noteSend = document.getElementById("note-send");
        expect(noteSend).not.toBeNull();
        if (noteSend !== null)
        {
            expect(findPlainSendButton(noteSend)).toBeNull();
            let disabled = noteSend.querySelector("button");
            if (disabled instanceof HTMLElement)
            {
                disabled.removeAttribute("aria-disabled");
            }
            expect(findPlainSendButton(noteSend)?.getAttribute("aria-label")).toBe("Enviar convite");
        }

        document.body.innerHTML = [
            "<div class='msg-overlay' role='dialog'><button>Enviar</button></div>",
            "<div class='send-invite' role='dialog' id='invite'><button>Adicionar nota</button><button>Enviar sem uma nota</button></div>"
        ].join("");
        let invite = findInviteDialog();
        expect(invite?.id).toBe("invite");
        if (invite !== null)
        {
            expect(findSendButton(invite)?.textContent).toBe("Enviar sem uma nota");
        }
    });
});
