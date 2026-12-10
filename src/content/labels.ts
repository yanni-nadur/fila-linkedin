// -- FUNCTIONS

export function getControlLabel(element: Element): string
{
    let ariaLabel = element.getAttribute("aria-label");
    if (ariaLabel !== null && ariaLabel.trim().length > 0)
    {
        return ariaLabel.trim();
    }
    let text = element.textContent ?? "";
    return text.replace(/\s+/g, " ").trim();
}

// ~~

export function isConnectLabel(label: string): boolean
{
    let text = label.trim().toLowerCase();
    if (text.length === 0)
    {
        return false;
    }
    if (/pendente|pending|conectado|connected|seguindo|following|seguir|follow|mensagem|message/.test(text))
    {
        return false;
    }
    return /conectar|connect|convidar|invite/.test(text);
}

// ~~

export function isPendingLabel(label: string): boolean
{
    return /pendente|pending/i.test(label);
}

// ~~

export function isMoreActionsLabel(label: string): boolean
{
    return /mais a[cç][oõ]es|more actions|open control menu/i.test(label);
}

// ~~

export function isSendWithoutNoteLabel(label: string): boolean
{
    return /sem uma nota|sem nota|without a note|without note/i.test(label);
}

// ~~

export function isPlainSendLabel(label: string): boolean
{
    let text = label.trim().toLowerCase();
    if (text.length === 0)
    {
        return false;
    }
    if (/adicionar nota|add a note|adicionar uma nota|add note|e-mail|email|cancelar|cancel|fechar|dismiss|close|pendente|pending/.test(text))
    {
        return false;
    }
    if (/^(mensagem|message)$|enviar mensagem|send a message|send message/i.test(text))
    {
        return false;
    }
    if (isSendWithoutNoteLabel(text))
    {
        return false;
    }
    return /\benviar\b|\bsend\b/.test(text);
}

// ~~

export function isAddNoteLabel(label: string): boolean
{
    return /adicionar nota|add a note|adicionar uma nota|add note|personalize invite|personalizar convite/i.test(label);
}

// ~~

export function isLimitText(text: string): boolean
{
    return /limite semanal de convites|invitation limit|weekly invitation|limit of invitations|atingiu o limite|reached the weekly/i.test(text);
}

// ~~

export function isEmailRequiredText(text: string): boolean
{
    return /endere[cç]o de e-mail|e-mail para|email address|to verify this member|digite o e-mail/i.test(text);
}

// ~~

export function isDismissLabel(label: string): boolean
{
    return /^(fechar|dismiss|cancelar|cancel|close)$/i.test(label.trim());
}

// ~~

export function isNextPageLabel(label: string): boolean
{
    return /^(avan[cç]ar|pr[oó]xima|next)$/i.test(label.trim());
}
