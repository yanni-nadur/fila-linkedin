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
const DIALOG_WAIT_MS = 4000;
const CLOSE_WAIT_MS = 4000;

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
    let controlArray = root.querySelectorAll("button, [role='button']");
    let plainSend: HTMLElement | null = null;
    for (let control of controlArray)
    {
        if (!(control instanceof HTMLElement))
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
            plainSend = control;
        }
    }
    return plainSend;
}

// ~~

function cardShowsPending(card: HTMLElement): boolean
{
    return findLabeledControl(card, isPendingLabel) !== null;
}

// ~~

function findOpenDialog(): HTMLElement | null
{
    let dialog = document.querySelector("[role='dialog'], dialog[open]");
    if (dialog instanceof HTMLElement)
    {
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
    let field = dialog.querySelector("textarea");
    if (!(field instanceof HTMLTextAreaElement))
    {
        return;
    }
    let descriptor = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value");
    if (descriptor !== undefined && descriptor.set !== undefined)
    {
        descriptor.set.call(field, "");
    }
    else
    {
        field.value = "";
    }
    field.dispatchEvent(new Event("input", { bubbles: true }));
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
            return dialog;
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
        await delay(120);
    }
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
    for (let step = 0; step < 6; step += 1)
    {
        let card = findResultElementByProfileUrl(document, profileUrl);
        if (card !== null)
        {
            card.scrollIntoView({ block: "center" });
            return card;
        }
        window.scrollTo(0, document.body.scrollHeight);
        await delay(350);
    }
    return findResultElementByProfileUrl(document, profileUrl);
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
        return {
            outcome: "skipped",
            reason: "O LinkedIn não abriu o convite.",
            permanent: false
        };
    }

    let dialogText = dialog.innerText;
    if (isLimitText(dialogText))
    {
        closeDialog(dialog);
        return { outcome: "limit" };
    }
    if (dialog.querySelector("input[type='email']") !== null || isEmailRequiredText(dialogText))
    {
        closeDialog(dialog);
        return {
            outcome: "skipped",
            reason: "O LinkedIn pediu e-mail. Convite não enviado.",
            permanent: true
        };
    }

    clearNoteField(dialog);
    let sendButton = findSendButton(dialog);
    if (sendButton === null)
    {
        closeDialog(dialog);
        return {
            outcome: "skipped",
            reason: "Não achei Enviar sem nota.",
            permanent: false
        };
    }

    sendButton.click();
    await waitForDialogToClose(dialog);
    if (pageShowsLimit())
    {
        return { outcome: "limit" };
    }
    if (dialog.isConnected && isLimitText(dialog.innerText))
    {
        closeDialog(dialog);
        return { outcome: "limit" };
    }
    if (dialog.isConnected)
    {
        closeDialog(dialog);
        return {
            outcome: "skipped",
            reason: "O envio não confirmou. Nada foi marcado como enviado.",
            permanent: false
        };
    }
    return { outcome: "sent" };
}
