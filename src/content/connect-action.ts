// -- IMPORTS

import type { ConnectResult } from "../domain/types";
import { findResultElementByProfileUrl } from "./search-parser";
import { getControlLabel } from "./labels";
import { isAddNoteLabel } from "./labels";
import { isConnectLabel } from "./labels";
import { isDismissLabel } from "./labels";
import { isEmailRequiredText } from "./labels";
import { isLimitText } from "./labels";
import { isMoreActionsLabel } from "./labels";
import { isPendingLabel } from "./labels";
import { isPlainSendLabel } from "./labels";
import { isSendWithoutNoteLabel } from "./labels";
import { delay } from "./wait";

// -- CONSTANTS

const MENU_SELECTOR = "[role='menu'], .artdeco-dropdown__content--is-open";
const DIALOG_SELECTOR = [
    "[role='dialog']",
    "dialog[open]",
    ".artdeco-modal",
    ".send-invite",
    "[data-test-modal]",
    ".artdeco-modal-overlay .artdeco-modal"
].join(", ");
const DIALOG_WAIT_MS = 6000;
const CLOSE_WAIT_MS = 5000;

// -- FUNCTIONS

function findLabeledControl(
    root: ParentNode,
    matchLabel: (label: string) => boolean
): HTMLElement | null
{
    let controlArray = root.querySelectorAll("button, a, [role='button'], [role='menuitem']");
    for (let control of controlArray)
    {
        if (!(control instanceof HTMLElement))
        {
            continue;
        }
        if (matchLabel(getControlLabel(control)))
        {
            return control;
        }
    }
    return null;
}

// ~~

export function findSendButton(root: ParentNode): HTMLElement | null
{
    let controlArray = root.querySelectorAll("button, a, [role='button']");
    let plainSend: HTMLElement | null = null;
    let primarySend: HTMLElement | null = null;
    for (let control of controlArray)
    {
        if (!(control instanceof HTMLElement))
        {
            continue;
        }
        if (control instanceof HTMLButtonElement && control.disabled)
        {
            continue;
        }
        let label = getControlLabel(control);
        if (isAddNoteLabel(label))
        {
            continue;
        }
        if (isSendWithoutNoteLabel(label))
        {
            return control;
        }
        if (isPlainSendLabel(label))
        {
            if (plainSend === null)
            {
                plainSend = control;
            }
            if (control.className.indexOf("artdeco-button--primary") !== -1)
            {
                primarySend = control;
            }
        }
    }
    if (primarySend !== null)
    {
        return primarySend;
    }
    if (plainSend !== null)
    {
        return plainSend;
    }

    let primary = root.querySelector("button.artdeco-button--primary");
    if (primary instanceof HTMLElement)
    {
        let label = getControlLabel(primary);
        if (!isAddNoteLabel(label) && !isDismissLabel(label) && !isPendingLabel(label))
        {
            return primary;
        }
    }
    return null;
}

// ~~

function cardShowsPending(card: HTMLElement): boolean
{
    return findLabeledControl(card, isPendingLabel) !== null;
}

// ~~

function findOpenDialog(): HTMLElement | null
{
    let dialogArray = document.querySelectorAll(DIALOG_SELECTOR);
    for (let dialog of dialogArray)
    {
        if (!(dialog instanceof HTMLElement))
        {
            continue;
        }
        let style = window.getComputedStyle(dialog);
        if (style.display === "none" || style.visibility === "hidden")
        {
            continue;
        }
        return dialog;
    }
    return null;
}

// ~~

function pageShowsLimit(): boolean
{
    let alert = document.querySelector("[role='alert']");
    if (alert !== null && isLimitText(alert.textContent ?? ""))
    {
        return true;
    }
    let dialog = findOpenDialog();
    if (dialog !== null && isLimitText(dialog.innerText))
    {
        return true;
    }
    return false;
}

// ~~

function closeDialog(dialog: HTMLElement): void
{
    let dismiss = findLabeledControl(dialog, isDismissLabel);
    if (dismiss !== null)
    {
        dismiss.click();
        return;
    }
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
}

// ~~

function clearNoteField(dialog: HTMLElement): void
{
    let fieldArray = dialog.querySelectorAll("textarea, input[type='text']");
    for (let field of fieldArray)
    {
        if (!(field instanceof HTMLTextAreaElement) && !(field instanceof HTMLInputElement))
        {
            continue;
        }
        let prototype = field instanceof HTMLTextAreaElement
            ? window.HTMLTextAreaElement.prototype
            : window.HTMLInputElement.prototype;
        let descriptor = Object.getOwnPropertyDescriptor(prototype, "value");
        if (descriptor !== undefined && descriptor.set !== undefined)
        {
            descriptor.set.call(field, "");
        }
        else
        {
            field.value = "";
        }
        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.dispatchEvent(new Event("change", { bubbles: true }));
    }
}

// ~~

async function waitForDialog(): Promise<HTMLElement | null>
{
    let startedAt = Date.now();
    while (Date.now() - startedAt < DIALOG_WAIT_MS)
    {
        let dialog = findOpenDialog();
        if (dialog !== null)
        {
            await delay(200);
            return findOpenDialog() ?? dialog;
        }
        if (pageShowsLimit())
        {
            return null;
        }
        await delay(120);
    }
    return findOpenDialog();
}

// ~~

async function waitForDialogToClose(dialog: HTMLElement): Promise<void>
{
    let startedAt = Date.now();
    while (Date.now() - startedAt < CLOSE_WAIT_MS)
    {
        if (!dialog.isConnected)
        {
            return;
        }
        let style = window.getComputedStyle(dialog);
        if (style.display === "none" || style.visibility === "hidden")
        {
            return;
        }
        await delay(120);
    }
}

// ~~

async function invitationLooksSent(card: HTMLElement): Promise<boolean>
{
    await delay(400);
    if (cardShowsPending(card))
    {
        return true;
    }
    if (findLabeledControl(card, isConnectLabel) === null && findLabeledControl(card, isPendingLabel) !== null)
    {
        return true;
    }
    let toastArray = document.querySelectorAll("[role='alert'], .artdeco-toast-item, .artdeco-toast");
    for (let toast of toastArray)
    {
        let text = (toast.textContent ?? "").toLowerCase();
        if (/convite enviado|invitation sent|sent/.test(text) && !/não|not|failed|erro|error/.test(text))
        {
            return true;
        }
    }
    return false;
}

// ~~

async function clickConnect(card: HTMLElement): Promise<"clicked" | "missing">
{
    let direct = findLabeledControl(card, isConnectLabel);
    if (direct !== null)
    {
        direct.click();
        return "clicked";
    }

    let more = findLabeledControl(card, isMoreActionsLabel);
    if (more === null)
    {
        return "missing";
    }
    more.click();
    await delay(250);
    let menu = document.querySelector(MENU_SELECTOR);
    if (menu === null)
    {
        return "missing";
    }
    let menuItem = findLabeledControl(menu, isConnectLabel);
    if (menuItem === null)
    {
        return "missing";
    }
    menuItem.click();
    return "clicked";
}

// ~~

async function findCardWithScroll(profileUrl: string): Promise<HTMLElement | null>
{
    for (let step = 0; step < 8; step += 1)
    {
        let card = findResultElementByProfileUrl(document, profileUrl);
        if (card !== null)
        {
            card.scrollIntoView({ block: "center" });
            await delay(200);
            return card;
        }
        window.scrollTo(0, document.body.scrollHeight);
        await delay(400);
    }
    return findResultElementByProfileUrl(document, profileUrl);
}

// ~~

async function sendInviteWithoutNote(dialog: HTMLElement): Promise<"sent" | "missing" | "limit" | "email">
{
    let dialogText = dialog.innerText;
    if (isLimitText(dialogText))
    {
        closeDialog(dialog);
        return "limit";
    }
    if (dialog.querySelector("input[type='email']") !== null || isEmailRequiredText(dialogText))
    {
        closeDialog(dialog);
        return "email";
    }

    clearNoteField(dialog);
    await delay(150);

    let withoutNote = findLabeledControl(dialog, isSendWithoutNoteLabel);
    if (withoutNote !== null)
    {
        withoutNote.click();
        return "sent";
    }

    let sendButton = findSendButton(dialog);
    if (sendButton === null)
    {
        return "missing";
    }
    sendButton.click();
    return "sent";
}

// ~~

export async function connectFromCard(profileUrl: string): Promise<ConnectResult>
{
    let card = await findCardWithScroll(profileUrl);
    if (card === null)
    {
        return { outcome: "notFound" };
    }
    if (cardShowsPending(card))
    {
        return { outcome: "alreadyPending" };
    }

    let clicked = await clickConnect(card);
    if (clicked === "missing")
    {
        return {
            outcome: "skipped",
            reason: "Sem botão Conectar neste card.",
            permanent: false
        };
    }

    let dialog = await waitForDialog();
    if (dialog === null)
    {
        if (pageShowsLimit())
        {
            return { outcome: "limit" };
        }
        if (await invitationLooksSent(card))
        {
            return { outcome: "sent" };
        }
        return {
            outcome: "skipped",
            reason: "O LinkedIn não abriu o convite.",
            permanent: false
        };
    }

    let sendOutcome = await sendInviteWithoutNote(dialog);
    if (sendOutcome === "limit")
    {
        return { outcome: "limit" };
    }
    if (sendOutcome === "email")
    {
        return {
            outcome: "skipped",
            reason: "O LinkedIn pediu e-mail. Convite não enviado.",
            permanent: true
        };
    }
    if (sendOutcome === "missing")
    {
        closeDialog(dialog);
        return {
            outcome: "skipped",
            reason: "Não achei o botão de enviar sem nota.",
            permanent: false
        };
    }

    await waitForDialogToClose(dialog);
    if (pageShowsLimit())
    {
        return { outcome: "limit" };
    }
    if (dialog.isConnected)
    {
        let stillOpen = window.getComputedStyle(dialog);
        if (stillOpen.display !== "none" && stillOpen.visibility !== "hidden")
        {
            if (isLimitText(dialog.innerText))
            {
                closeDialog(dialog);
                return { outcome: "limit" };
            }
            if (await invitationLooksSent(card))
            {
                closeDialog(dialog);
                return { outcome: "sent" };
            }
            closeDialog(dialog);
            return {
                outcome: "skipped",
                reason: "O envio não confirmou. Nada foi marcado como enviado.",
                permanent: false
            };
        }
    }
    return { outcome: "sent" };
}
