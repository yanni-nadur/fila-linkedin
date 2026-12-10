// -- IMPORTS

import { readNoteAllowance } from "../domain/note-quota";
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

function isControlDisabled(control: HTMLElement): boolean
{
    if (control.getAttribute("aria-disabled") === "true")
    {
        return true;
    }
    if (control instanceof HTMLButtonElement && control.disabled)
    {
        return true;
    }
    return false;
}

// ~~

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
        if (isControlDisabled(control))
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
        if (isControlDisabled(control))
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

export function findPlainSendButton(root: ParentNode): HTMLElement | null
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
        if (isControlDisabled(control))
        {
            continue;
        }
        if (!isPlainSendLabel(getControlLabel(control)))
        {
            continue;
        }
        if (plainSend === null)
        {
            plainSend = control;
        }
        if (control.className.indexOf("artdeco-button--primary") !== -1)
        {
            primarySend = control;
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

    for (let control of controlArray)
    {
        if (!(control instanceof HTMLElement) || isControlDisabled(control))
        {
            continue;
        }
        let ariaLabel = (control.getAttribute("aria-label") ?? "").toLowerCase();
        if (
            ariaLabel.indexOf("enviar convite") === -1
            && ariaLabel.indexOf("send invitation") === -1
            && ariaLabel.indexOf("send now") === -1
            && ariaLabel.indexOf("enviar agora") === -1
        )
        {
            continue;
        }
        if (isAddNoteLabel(ariaLabel) || isSendWithoutNoteLabel(ariaLabel) || isDismissLabel(ariaLabel))
        {
            continue;
        }
        return control;
    }
    return null;
}

// ~~

function pressControl(control: HTMLElement): void
{
    let view = control.ownerDocument.defaultView ?? window;
    control.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, view: view }));
    control.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: view }));
    control.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, view: view }));
    control.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: view }));
    control.click();
}

// ~~

function cardShowsPending(card: HTMLElement): boolean
{
    return findLabeledControl(card, isPendingLabel) !== null;
}

// ~~

function isMessageSurface(element: HTMLElement): boolean
{
    let overlay = element.closest(
        ".msg-overlay, .msg-overlay-list-bubble, .msg-overlay-conversation-bubble, .msg-convo-wrapper, .msg-form"
    );
    if (overlay !== null)
    {
        return true;
    }
    let className = element.className;
    if (typeof className !== "string")
    {
        return false;
    }
    return className.indexOf("msg-overlay") !== -1
        || className.indexOf("msg-form") !== -1
        || className.indexOf("msg-convo") !== -1;
}

// ~~

function isHidden(element: HTMLElement): boolean
{
    let style = window.getComputedStyle(element);
    return style.display === "none" || style.visibility === "hidden";
}

// ~~

function collectDialogArray(): HTMLElement[]
{
    let dialogArray = document.querySelectorAll(DIALOG_SELECTOR);
    let visibleArray: HTMLElement[] = [];
    for (let dialog of dialogArray)
    {
        if (!(dialog instanceof HTMLElement))
        {
            continue;
        }
        if (isMessageSurface(dialog))
        {
            continue;
        }
        if (isHidden(dialog))
        {
            continue;
        }
        visibleArray.push(dialog);
    }
    return visibleArray;
}

// ~~

function looksLikeInviteDialog(dialog: HTMLElement): boolean
{
    if (dialog.classList.contains("send-invite"))
    {
        return true;
    }
    if (dialog.querySelector(".send-invite") !== null)
    {
        return true;
    }
    if (findLabeledControl(dialog, isSendWithoutNoteLabel) !== null)
    {
        return true;
    }
    if (findLabeledControl(dialog, isAddNoteLabel) !== null)
    {
        return true;
    }
    return /convite|invitation/i.test(dialog.innerText);
}

// ~~

export function findInviteDialog(): HTMLElement | null
{
    let dialogArray = collectDialogArray();
    for (let dialog of dialogArray)
    {
        if (looksLikeInviteDialog(dialog))
        {
            return dialog;
        }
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
    for (let dialog of collectDialogArray())
    {
        if (isLimitText(dialog.innerText))
        {
            return true;
        }
    }
    return false;
}

// ~~

function closeDialog(dialog: HTMLElement): void
{
    let dismiss = findLabeledControl(dialog, isDismissLabel);
    if (dismiss !== null)
    {
        pressControl(dismiss);
        return;
    }
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
}

// ~~

function writeFieldValue(
    field: HTMLTextAreaElement | HTMLInputElement,
    value: string
): void
{
    field.focus();
    field.select();
    let inserted = false;
    try
    {
        inserted = document.execCommand("insertText", false, value);
    }
    catch
    {
        inserted = false;
    }
    if (!inserted || field.value !== value)
    {
        let prototype = field instanceof HTMLTextAreaElement
            ? window.HTMLTextAreaElement.prototype
            : window.HTMLInputElement.prototype;
        let descriptor = Object.getOwnPropertyDescriptor(prototype, "value");
        if (descriptor !== undefined && descriptor.set !== undefined)
        {
            descriptor.set.call(field, value);
        }
        else
        {
            field.value = value;
        }
        try
        {
            field.dispatchEvent(new InputEvent("input", {
                bubbles: true,
                cancelable: true,
                data: value,
                inputType: "insertText"
            }));
        }
        catch
        {
            field.dispatchEvent(new Event("input", { bubbles: true }));
        }
    }
    field.dispatchEvent(new Event("change", { bubbles: true }));
}

// ~~

async function waitForDialog(): Promise<HTMLElement | null>
{
    let startedAt = Date.now();
    while (Date.now() - startedAt < DIALOG_WAIT_MS)
    {
        let dialog = findInviteDialog();
        if (dialog !== null)
        {
            await delay(200);
            return findInviteDialog() ?? dialog;
        }
        if (pageShowsLimit())
        {
            return null;
        }
        await delay(120);
    }
    return findInviteDialog();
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
        pressControl(direct);
        return "clicked";
    }

    let more = findLabeledControl(card, isMoreActionsLabel);
    if (more === null)
    {
        return "missing";
    }
    pressControl(more);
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
    pressControl(menuItem);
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

function readInviteBlock(dialog: HTMLElement): "limit" | "email" | null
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
    return null;
}

// ~~

async function sendInviteWithoutNote(dialog: HTMLElement): Promise<"sent" | "missing" | "limit" | "email">
{
    let blocked = readInviteBlock(dialog);
    if (blocked !== null)
    {
        return blocked;
    }

    let withoutNote = findLabeledControl(dialog, isSendWithoutNoteLabel);
    if (withoutNote !== null)
    {
        pressControl(withoutNote);
        return "sent";
    }

    let sendButton = findSendButton(dialog);
    if (sendButton === null)
    {
        return "missing";
    }
    pressControl(sendButton);
    return "sent";
}

// ~~

function isInMessagingDock(element: HTMLElement): boolean
{
    return element.closest(
        ".msg-overlay-list-bubble, .msg-overlay-conversation-bubble, .msg-convo-wrapper, .msg-overlay-list-bubble__convo-card"
    ) !== null;
}

// ~~

function isInviteNoteField(element: HTMLElement): boolean
{
    if (isInMessagingDock(element) || isHidden(element))
    {
        return false;
    }
    if (element instanceof HTMLTextAreaElement)
    {
        return true;
    }
    if (element instanceof HTMLInputElement)
    {
        let inputType = element.type.toLowerCase();
        return inputType === "text" || inputType === "";
    }
    if (element.getAttribute("contenteditable") === "true")
    {
        return true;
    }
    return element.getAttribute("role") === "textbox";
}

// ~~

function noteFieldRank(element: HTMLElement): number
{
    let name = (element.getAttribute("name") ?? "").toLowerCase();
    let id = element.id.toLowerCase();
    let label = (
        (element.getAttribute("aria-label") ?? "")
        + " "
        + (element.getAttribute("placeholder") ?? "")
    ).toLowerCase();
    if (name === "message" || id.indexOf("custom-message") !== -1)
    {
        return 0;
    }
    if (/nota|note|mensagem personalizada|custom message/.test(label))
    {
        return 1;
    }
    if (element.closest(".send-invite, [class*='send-invite'], [class*='custom-message']") !== null)
    {
        return 2;
    }
    if (element.closest(".artdeco-modal, [role='dialog'], dialog, [data-test-modal]") !== null)
    {
        return 3;
    }
    return 9;
}

// ~~

export function findNoteField(root: ParentNode = document): HTMLElement | null
{
    let selector = [
        "textarea",
        "[contenteditable='true']",
        "[role='textbox']",
        "input[type='text']"
    ].join(", ");
    let best: HTMLElement | null = null;
    let bestRank = 9;
    let nodeList = root.querySelectorAll(selector);
    for (let node of nodeList)
    {
        if (!(node instanceof HTMLElement) || !isInviteNoteField(node))
        {
            continue;
        }
        let rank = noteFieldRank(node);
        if (rank < bestRank)
        {
            best = node;
            bestRank = rank;
        }
    }
    if (best !== null)
    {
        return best;
    }
    if (root !== document)
    {
        return findNoteField(document);
    }
    return null;
}

// ~~

function readNoteValue(field: HTMLElement): string
{
    if (field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement)
    {
        return field.value;
    }
    return (field.innerText || field.textContent || "").replace(/\u00a0/g, " ").trim();
}

// ~~

function writeNoteValue(
    field: HTMLElement,
    value: string
): void
{
    if (field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement)
    {
        writeFieldValue(field, value);
        return;
    }

    field.focus();
    let view = field.ownerDocument;
    let selection = view.getSelection();
    let range = view.createRange();
    range.selectNodeContents(field);
    if (selection !== null)
    {
        selection.removeAllRanges();
        selection.addRange(range);
    }
    let inserted = false;
    try
    {
        inserted = view.execCommand("insertText", false, value);
    }
    catch
    {
        inserted = false;
    }
    if (!inserted || readNoteValue(field) !== value)
    {
        field.textContent = value;
        field.dispatchEvent(new InputEvent("input", {
            bubbles: true,
            cancelable: true,
            data: value,
            inputType: "insertText"
        }));
    }
}

// ~~

function noteDialogAround(field: HTMLElement): HTMLElement | null
{
    let closest = field.closest("[role='dialog'], dialog, .artdeco-modal, .send-invite, [data-test-modal]");
    if (closest instanceof HTMLElement)
    {
        return closest;
    }
    return findInviteDialog();
}

// ~~

async function waitForNoteField(): Promise<HTMLElement | null>
{
    let startedAt = Date.now();
    while (Date.now() - startedAt < DIALOG_WAIT_MS)
    {
        let field = findNoteField(document);
        if (field !== null)
        {
            return field;
        }
        await delay(120);
    }
    return null;
}

// ~~

async function waitForNoteSendButton(dialog: HTMLElement): Promise<HTMLElement | null>
{
    let startedAt = Date.now();
    while (Date.now() - startedAt < DIALOG_WAIT_MS)
    {
        let current = findInviteDialog() ?? dialog;
        let sendButton = findPlainSendButton(current);
        if (sendButton === null)
        {
            sendButton = findSendButton(current);
            if (sendButton !== null && isSendWithoutNoteLabel(getControlLabel(sendButton)))
            {
                sendButton = null;
            }
        }
        if (sendButton !== null && !isControlDisabled(sendButton))
        {
            return sendButton;
        }
        await delay(120);
    }
    return null;
}

// ~~

async function sendInviteWithNote(
    dialog: HTMLElement,
    noteText: string
): Promise<"sent" | "missingField" | "missingSend" | "limit" | "email" | "noteLimit">
{
    let blocked = readInviteBlock(dialog);
    if (blocked !== null)
    {
        return blocked;
    }
    if (readNoteAllowance(dialog.innerText) === "closed")
    {
        closeDialog(dialog);
        return "noteLimit";
    }

    let addNote = findLabeledControl(dialog, isAddNoteLabel);
    if (addNote !== null)
    {
        pressControl(addNote);
        await delay(350);
    }

    let field = await waitForNoteField();
    if (field === null)
    {
        let current = findInviteDialog() ?? dialog;
        if (readNoteAllowance(current.innerText) === "closed")
        {
            closeDialog(current);
            return "noteLimit";
        }
        return "missingField";
    }

    let noted = noteDialogAround(field) ?? findInviteDialog() ?? dialog;
    if (readNoteAllowance(noted.innerText) === "closed")
    {
        closeDialog(noted);
        return "noteLimit";
    }
    writeNoteValue(field, noteText);
    await delay(250);

    let liveField = findNoteField(document) ?? field;
    if (readNoteValue(liveField).trim() !== noteText.trim())
    {
        writeNoteValue(liveField, noteText);
        await delay(200);
    }

    let sendButton = await waitForNoteSendButton(noted);
    if (sendButton === null)
    {
        return "missingSend";
    }
    pressControl(sendButton);
    return "sent";
}

// ~~

export async function connectFromCard(
    profileUrl: string,
    noteText: string
): Promise<ConnectResult>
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

    let rawNote = typeof noteText === "string" ? noteText : "";
    let trimmedNote = rawNote.trim();
    if (trimmedNote.length > 200)
    {
        trimmedNote = trimmedNote.slice(0, 200);
    }
    let sendOutcome = trimmedNote.length === 0
        ? await sendInviteWithoutNote(dialog)
        : await sendInviteWithNote(dialog, trimmedNote);
    if (sendOutcome === "limit")
    {
        return { outcome: "limit" };
    }
    if (sendOutcome === "noteLimit")
    {
        return { outcome: "noteLimit" };
    }
    if (sendOutcome === "email")
    {
        return {
            outcome: "skipped",
            reason: "O LinkedIn pediu e-mail. Convite não enviado.",
            permanent: true
        };
    }
    if (sendOutcome === "missing" || sendOutcome === "missingField" || sendOutcome === "missingSend")
    {
        closeDialog(dialog);
        let reason = "Não achei o botão de enviar sem nota.";
        if (sendOutcome === "missingField")
        {
            reason = "Não achei o campo da nota no LinkedIn.";
        }
        else if (sendOutcome === "missingSend")
        {
            reason = "Não achei o botão de enviar a nota.";
        }
        return {
            outcome: "skipped",
            reason: reason,
            permanent: false
        };
    }

    let activeDialog = findInviteDialog() ?? dialog;
    await waitForDialogToClose(activeDialog);
    if (pageShowsLimit())
    {
        return { outcome: "limit" };
    }
    if (activeDialog.isConnected)
    {
        let stillOpen = window.getComputedStyle(activeDialog);
        if (stillOpen.display !== "none" && stillOpen.visibility !== "hidden")
        {
            if (isLimitText(activeDialog.innerText))
            {
                closeDialog(activeDialog);
                return { outcome: "limit" };
            }
            if (await invitationLooksSent(card))
            {
                closeDialog(activeDialog);
                return { outcome: "sent" };
            }
            closeDialog(activeDialog);
            return {
                outcome: "skipped",
                reason: "O envio não confirmou. Nada foi marcado como enviado.",
                permanent: false
            };
        }
    }
    return { outcome: "sent" };
}
