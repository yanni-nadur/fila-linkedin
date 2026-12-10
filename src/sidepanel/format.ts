// -- IMPORTS

import type { FilterOption } from "../domain/filters";
import type { InviteStatus } from "../domain/types";
import type { QuotaBucket } from "../domain/types";

// -- FUNCTIONS

export function getBucketLabel(
    quotaBucket: QuotaBucket,
    filterArray: FilterOption[]
): string
{
    for (let filter of filterArray)
    {
        if (filter.quotaBucket === quotaBucket)
        {
            let label = filter.label.trim();
            if (label.length > 0)
            {
                return label;
            }
        }
    }
    if (quotaBucket === "recruiterBr")
    {
        return "Prioridade 1";
    }
    if (quotaBucket === "recruiterAbroad")
    {
        return "Prioridade 2";
    }
    return "Prioridade 3";
}

// ~~

export function getStatusLabel(status: InviteStatus): string
{
    if (status === "queued")
    {
        return "Na fila";
    }
    if (status === "sent" || status === "pending")
    {
        return "Pendente";
    }
    if (status === "skipped")
    {
        return "Pulado";
    }
    if (status === "accepted")
    {
        return "Aceito";
    }
    return "Sem resposta";
}

// ~~

export function getStatusClass(status: InviteStatus): string
{
    if (status === "accepted")
    {
        return "badge is-accepted";
    }
    if (status === "ignored")
    {
        return "badge is-quiet";
    }
    if (status === "sent" || status === "pending")
    {
        return "badge is-pending";
    }
    return "badge is-muted";
}

// ~~

export function formatRate(rate: number): string
{
    return `${Math.round(rate * 100)}%`;
}
