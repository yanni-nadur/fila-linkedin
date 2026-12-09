// -- IMPORTS

import type { InviteStatus } from "../domain/types";
import type { QuotaBucket } from "../domain/types";

// -- FUNCTIONS

export function getBucketLabel(quotaBucket: QuotaBucket): string
{
    if (quotaBucket === "recruiterBr")
    {
        return "Recrutador BR";
    }
    if (quotaBucket === "recruiterAbroad")
    {
        return "Recrutador fora";
    }
    return "Liderança tech";
}

// ~~

export function getStatusLabel(status: InviteStatus): string
{
    if (status === "queued")
    {
        return "Na fila";
    }
    if (status === "sent")
    {
        return "Enviado";
    }
    if (status === "skipped")
    {
        return "Pulado";
    }
    if (status === "pending")
    {
        return "Pendente";
    }
    if (status === "accepted")
    {
        return "Aceito";
    }
    return "Ignorado";
}

// ~~

export function formatRate(rate: number): string
{
    return `${Math.round(rate * 100)}%`;
}
