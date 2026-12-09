// -- IMPORTS

import { applyAcceptanceSync } from "../domain/acceptance";
import { getAcceptanceSnapshot } from "../domain/acceptance";
import { shouldPauseForAcceptance } from "../domain/acceptance";
import { getTodayIsoDate } from "../domain/dates";
import { getWarmupDayNumber } from "../domain/dates";
import { applyLimitLock } from "../domain/guards";
import { clearSearchBudget } from "../domain/guards";
import { countQueuedOnDate } from "../domain/guards";
import { DAILY_SEARCH_PAGE_CAP } from "../domain/guards";
import { ensureWarmup } from "../domain/guards";
import { expireStaleQueue } from "../domain/guards";
import { evaluateSendGuard } from "../domain/guards";
import { getBlockedUrlSet } from "../domain/guards";
import { getRemainingByBucket } from "../domain/guards";
import { isLimitLockActive } from "../domain/guards";
import { markAlreadyPending } from "../domain/guards";
import { markSent } from "../domain/guards";
import { markSkipped } from "../domain/guards";
import { withQueuedCards } from "../domain/guards";
import { SENT_INVITATIONS_URL } from "../domain/linkedin";
import { getQuotaForDay } from "../domain/quota";
import { getWeekStartIsoDate } from "../domain/quota";
import { selectForQuota } from "../domain/queue";
import { getSearchPlanForDay } from "../domain/searches";
import type { BucketedCard } from "../domain/types";
import type { AppState } from "../domain/types";
import type { ExtensionFailure } from "../messages";
import type { ParseInvitationsResponse } from "../messages";
import type { ParseSearchResponse } from "../messages";
import type { ConnectResponse } from "../messages";
import { readState } from "../storage/log";
import { writeState } from "../storage/log";
import { ensureLinkedInTab } from "./linkedin-tab";
import { navigateTab } from "./linkedin-tab";
import { sendTabMessage } from "./linkedin-tab";

// -- TYPES

export type SessionNotice = {
    state: AppState;
    noticeText: string;
};

// -- FUNCTIONS

function isFailure(value: unknown): value is ExtensionFailure
{
    if (typeof value !== "object" || value === null)
    {
        return false;
    }
    let record = value as ExtensionFailure;
    return record.ok === false && typeof record.error === "string";
}

// ~~

function explainBuildBlock(
    state: AppState,
    today: string
): string | null
{
    if (state.acceptancePaused || shouldPauseForAcceptance(state, today))
    {
        return "A taxa de aceite ficou abaixo de 25%. A fila não monta outra busca até isso mudar.";
    }
    if (isLimitLockActive(state.limitLockedUntil, today))
    {
        return `Fila travada até ${state.limitLockedUntil}. O LinkedIn mostrou limite de convites.`;
    }
    if (
        state.searchPagesUsedOn === today
        && state.searchPageCount >= DAILY_SEARCH_PAGE_CAP
        && countQueuedOnDate(state, today) > 0
    )
    {
        return "As 3 páginas de busca de hoje já foram usadas.";
    }
    return null;
}

// ~~

export async function loadPanelState(now: Date): Promise<AppState>
{
    let today = getTodayIsoDate(now);
    let state = expireStaleQueue(ensureWarmup(await readState(), now), today);
    if (
        state.searchPagesUsedOn === today
        && state.searchPageCount >= DAILY_SEARCH_PAGE_CAP
        && countQueuedOnDate(state, today) === 0
    )
    {
        state = clearSearchBudget(state);
    }
    await writeState(state);
    return state;
}

// ~~

export async function buildTodayQueue(
    now: Date,
    onActivity: (activityText: string) => void
): Promise<SessionNotice>
{
    let today = getTodayIsoDate(now);
    let state = expireStaleQueue(ensureWarmup(await readState(), now), today);
    if (countQueuedOnDate(state, today) === 0)
    {
        state = clearSearchBudget(state);
    }
    await writeState(state);
    if (state.warmupStartedOn === null)
    {
        throw new Error("Não foi possível iniciar o aquecimento.");
    }

    let blockedText = explainBuildBlock(state, today);
    if (blockedText !== null)
    {
        return {
            state: state,
            noticeText: blockedText
        };
    }

    let dayNumber = getWarmupDayNumber(state.warmupStartedOn, today);
    let quota = getQuotaForDay(dayNumber, state.capStepDown);
    let usedCount = state.searchPagesUsedOn === today ? state.searchPageCount : 0;
    let searchArray = getSearchPlanForDay(dayNumber).slice(usedCount);
    if (searchArray.length === 0)
    {
        return {
            state: state,
            noticeText: "As 3 páginas de busca de hoje já foram usadas."
        };
    }
    let tabId = await ensureLinkedInTab(searchArray[0].url);
    let working = state;

    for (let index = 0; index < searchArray.length; index += 1)
    {
        let remaining = getRemainingByBucket(working, quota, today);
        let remainingTotal = remaining.recruiterBr + remaining.recruiterAbroad + remaining.techLeader;
        if (remainingTotal === 0)
        {
            working = {
                ...working,
                searchPagesUsedOn: today,
                searchPageCount: DAILY_SEARCH_PAGE_CAP
            };
            await writeState(working);
            break;
        }

        let search = searchArray[index];
        let pageNumber = usedCount + index + 1;
        onActivity(`Lendo busca ${pageNumber} de ${DAILY_SEARCH_PAGE_CAP}: ${search.label}`);
        await navigateTab(tabId, search.url);
        let response = await sendTabMessage<ParseSearchResponse | ExtensionFailure>(
            tabId,
            { type: "PARSE_SEARCH" },
            true
        );
        if (isFailure(response))
        {
            await writeState(working);
            throw new Error(response.error);
        }
        if (response.cardArray.length === 0 && !response.emptyState)
        {
            await writeState(working);
            throw new Error(
                `Não li nenhum card em “${search.label}”. Recarregue a aba do LinkedIn e tente montar a fila de novo.`
            );
        }

        let bucketedArray: BucketedCard[] = [];
        for (let card of response.cardArray)
        {
            bucketedArray.push({
                profileUrl: card.profileUrl,
                personName: card.personName,
                headlineText: card.headlineText,
                locationText: card.locationText,
                degreeText: card.degreeText,
                insightText: card.insightText,
                searchUrl: search.url,
                quotaBucket: search.quotaBucket
            });
        }
        let pickedArray = selectForQuota(
            bucketedArray,
            remaining,
            getBlockedUrlSet(working)
        );
        working = withQueuedCards(working, pickedArray, today, pageNumber);
        await writeState(working);
    }

    let queuedCount = countQueuedOnDate(working, today);
    if (queuedCount === 0)
    {
        working = clearSearchBudget(working);
        await writeState(working);
        return {
            state: working,
            noticeText: "Nenhuma pessoa qualificada nessas páginas. As buscas não foram consumidas — tente de novo."
        };
    }
    return {
        state: working,
        noticeText: `Fila pronta. ${queuedCount} convite(s) esperando o seu clique.`
    };
}

// ~~

export async function connectPerson(
    profileUrl: string,
    now: Date,
    onActivity: (activityText: string) => void
): Promise<SessionNotice>
{
    let state = ensureWarmup(await readState(), now);
    let today = getTodayIsoDate(now);
    let warmupStartedOn = state.warmupStartedOn ?? today;
    let dayNumber = getWarmupDayNumber(warmupStartedOn, today);
    let quota = getQuotaForDay(dayNumber, state.capStepDown);
    let weekStart = getWeekStartIsoDate(warmupStartedOn, today);
    let guard = evaluateSendGuard(state, quota, weekStart, today, now.getTime());
    if (!guard.ok)
    {
        return {
            state: state,
            noticeText: guard.reason
        };
    }

    let entry = state.entryByUrlMap[profileUrl];
    if (entry === undefined || entry.status !== "queued")
    {
        return {
            state: state,
            noticeText: "Essa pessoa não está mais na fila."
        };
    }

    onActivity(`Abrindo a busca de ${entry.personName}…`);
    let tabId = await ensureLinkedInTab(entry.searchUrl);
    await navigateTab(tabId, entry.searchUrl);
    onActivity(`Confirmando o convite de ${entry.personName} sem nota…`);
    let response = await sendTabMessage<ConnectResponse | ExtensionFailure>(
        tabId,
        {
            type: "CONNECT",
            profileUrl: profileUrl
        },
        false
    );
    if (isFailure(response))
    {
        throw new Error(response.error);
    }

    let next = state;
    let noticeText = "";
    if (response.outcome === "sent")
    {
        next = markSent(state, profileUrl, today, Date.now());
        noticeText = `Convite enviado para ${entry.personName}, sem nota.`;
    }
    else if (response.outcome === "alreadyPending")
    {
        next = markAlreadyPending(state, profileUrl);
        noticeText = `${entry.personName} já estava pendente.`;
    }
    else if (response.outcome === "limit")
    {
        next = applyLimitLock(state, today);
        noticeText = `O LinkedIn mostrou limite. Fila travada até ${next.limitLockedUntil}. O teto seguinte desce um degrau.`;
    }
    else if (response.outcome === "notFound")
    {
        noticeText = "Não achei o card nessa busca. Nada foi marcado. Role a página e tente de novo.";
    }
    else if (response.outcome === "skipped")
    {
        if (response.permanent)
        {
            next = markSkipped(state, profileUrl, response.reason);
        }
        noticeText = response.reason;
    }

    await writeState(next);
    return {
        state: next,
        noticeText: noticeText
    };
}

// ~~

export async function skipPerson(profileUrl: string): Promise<AppState>
{
    let state = await readState();
    let next = markSkipped(state, profileUrl, "Pulado por você.");
    await writeState(next);
    return next;
}

// ~~

export async function syncAcceptances(
    now: Date,
    onActivity: (activityText: string) => void
): Promise<SessionNotice>
{
    let state = ensureWarmup(await readState(), now);
    await writeState(state);
    let today = getTodayIsoDate(now);
    onActivity("Lendo convites enviados…");
    let tabId = await ensureLinkedInTab(SENT_INVITATIONS_URL);
    await navigateTab(tabId, SENT_INVITATIONS_URL);
    let response = await sendTabMessage<ParseInvitationsResponse | ExtensionFailure>(
        tabId,
        { type: "PARSE_INVITATIONS" },
        true
    );
    if (isFailure(response))
    {
        throw new Error(response.error);
    }
    if (!response.onSentPage)
    {
        throw new Error("Não cheguei na página de convites enviados.");
    }
    if (response.invitationArray.length === 0 && !response.emptyState)
    {
        throw new Error("Não li convites nessa página. O histórico não foi alterado.");
    }

    let pendingUrlArray: string[] = [];
    for (let invitation of response.invitationArray)
    {
        pendingUrlArray.push(invitation.profileUrl);
    }
    let next = applyAcceptanceSync(state, pendingUrlArray, today);
    await writeState(next);
    let snapshot = getAcceptanceSnapshot(next);
    let noticeText = next.acceptancePaused
        ? "Taxa de aceite abaixo de 25% depois de 30 envios. A fila parou. Ajuste a busca antes de subir o volume."
        : `Aceites atualizados: ${snapshot.acceptedCount} de ${snapshot.sentCount} enviados.`;
    return {
        state: next,
        noticeText: noticeText
    };
}
