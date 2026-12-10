// -- IMPORTS

import { applyAcceptanceSync } from "../domain/acceptance";
import { getAcceptanceSnapshot } from "../domain/acceptance";
import { shouldPauseForAcceptance } from "../domain/acceptance";
import { getTodayIsoDate } from "../domain/dates";
import { getWarmupDayNumber } from "../domain/dates";
import { applyLimitLock } from "../domain/guards";
import { clearSearchBudget } from "../domain/guards";
import { countQueuedByBucket } from "../domain/guards";
import { countQueuedOnDate } from "../domain/guards";
import { countSentOnDate } from "../domain/guards";
import { countSentSince } from "../domain/guards";
import { ensureWarmup } from "../domain/guards";
import { expireStaleQueue } from "../domain/guards";
import { evaluateSendGuard } from "../domain/guards";
import { getBlockedUrlSet } from "../domain/guards";
import { isLimitLockActive } from "../domain/guards";
import { markAlreadyPending } from "../domain/guards";
import { markSent } from "../domain/guards";
import { markSkipped } from "../domain/guards";
import { releaseTodayQueue } from "../domain/guards";
import { withQueuedCards } from "../domain/guards";
import { withSuggestionFilterKey } from "../domain/guards";
import { SENT_INVITATIONS_URL } from "../domain/linkedin";
import type { FilterOption } from "../domain/filters";
import { getPositionSignature } from "../domain/filters";
import { hasEnabledFilter } from "../domain/filters";
import { havePositionsChanged } from "../domain/filters";
import { countNotesSentInMonth } from "../domain/note-quota";
import { evaluateNoteGuard } from "../domain/note-quota";
import { isNoteLongEnough } from "../domain/note-quota";
import { getQuotaForDay } from "../domain/quota";
import { getWeekStartIsoDate } from "../domain/quota";
import { getOpenByBucket } from "../domain/queue";
import { getOpenSuggestionCount } from "../domain/queue";
import { getWindowTargetByBucket } from "../domain/queue";
import { selectForQuota } from "../domain/queue";
import { selectTopCards } from "../domain/queue";
import { SUGGESTION_WINDOW } from "../domain/queue";
import { getSearchPlanForDay } from "../domain/searches";
import { withSearchPage } from "../domain/searches";
import type { BucketedCard } from "../domain/types";
import type { AppState } from "../domain/types";
import type { ExtensionFailure } from "../messages";
import type { ParseInvitationsResponse } from "../messages";
import type { ParseSearchResponse } from "../messages";
import type { ConnectResponse } from "../messages";
import { readFilterSettings } from "../storage/filters";
import { readState } from "../storage/log";
import { writeState } from "../storage/log";
import { readPremiumOnTab } from "./account";
import { ensureLinkedInTab } from "./linkedin-tab";
import { navigateTab } from "./linkedin-tab";
import { sendTabMessage } from "./linkedin-tab";

// -- TYPES

export type SessionNotice = {
    state: AppState;
    noticeText: string;
};

// -- CONSTANTS

const MAX_RESULT_PAGE = 4;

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
        return "Aceite abaixo de 25%. Ajuste os filtros antes de montar de novo.";
    }
    if (isLimitLockActive(state.limitLockedUntil, today))
    {
        return `Travada até ${state.limitLockedUntil} por limite do LinkedIn.`;
    }
    return null;
}

// ~~

export async function loadPanelState(now: Date): Promise<AppState>
{
    let today = getTodayIsoDate(now);
    let state = expireStaleQueue(ensureWarmup(await readState(), now), today);
    if (
        state.suggestionFilterKey === null
        && countQueuedOnDate(state, today) > 0
    )
    {
        let filterArray = await readFilterSettings();
        state = withSuggestionFilterKey(state, getPositionSignature(filterArray));
    }
    await writeState(state);
    return state;
}

// ~~

function throwIfAborted(signal: AbortSignal | undefined): void
{
    if (signal !== undefined && signal.aborted)
    {
        let abortError = new Error("Busca interrompida.");
        abortError.name = "AbortError";
        throw abortError;
    }
}

// ~~

export async function buildTodayQueue(
    now: Date,
    onActivity: (activityText: string) => void,
    filterArray: FilterOption[],
    signal?: AbortSignal
): Promise<SessionNotice>
{
    let today = getTodayIsoDate(now);
    let state = clearSearchBudget(expireStaleQueue(ensureWarmup(await readState(), now), today));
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
    let sentCount = countSentOnDate(state, today);
    if (sentCount >= quota.dailyTotal)
    {
        return {
            state: state,
            noticeText: "Cota de hoje já foi usada."
        };
    }

    let weekStart = getWeekStartIsoDate(state.warmupStartedOn, today);
    if (countSentSince(state, weekStart, today) >= quota.weeklyCap)
    {
        return {
            state: state,
            noticeText: "O teto da semana já foi usado."
        };
    }

    let queuedAtStart = countQueuedOnDate(state, today);
    let openAtStart = getOpenSuggestionCount(queuedAtStart, sentCount, quota.dailyTotal);
    let filterKey = getPositionSignature(filterArray);
    let positionsChanged = havePositionsChanged(state.suggestionFilterKey, filterArray);
    if (openAtStart === 0 && !positionsChanged)
    {
        return {
            state: state,
            noticeText: `A mesa já tem ${SUGGESTION_WINDOW} sugestões. Envie ou pule alguém para abrir espaço, ou mude um filtro para atualizar.`
        };
    }

    let planArray = getSearchPlanForDay(dayNumber, filterArray);
    if (planArray.length === 0)
    {
        return {
            state: state,
            noticeText: hasEnabledFilter(filterArray)
                ? "Preencha pelo menos um filtro."
                : "Ative pelo menos um filtro."
        };
    }

    let tabId = await ensureLinkedInTab(withSearchPage(planArray[0].url, 1));
    let mesaSnapshot = state;
    let replacedQueue = false;
    let working = state;
    if (positionsChanged && queuedAtStart > 0)
    {
        working = releaseTodayQueue(state, today);
        replacedQueue = true;
    }

    async function failSearch(errorText: string): Promise<never>
    {
        if (replacedQueue && countQueuedOnDate(working, today) === 0)
        {
            working = mesaSnapshot;
        }
        await writeState(working);
        throw new Error(errorText);
    }

    async function finishInterruptedSearch(): Promise<SessionNotice>
    {
        let queuedCount = countQueuedOnDate(working, today);
        let addedCount = replacedQueue
            ? queuedCount
            : queuedCount - queuedAtStart;
        if (addedCount <= 0 && replacedQueue)
        {
            working = mesaSnapshot;
            await writeState(working);
            return {
                state: working,
                noticeText: "Busca interrompida. A mesa anterior foi mantida."
            };
        }
        if (addedCount > 0)
        {
            working = withSuggestionFilterKey(working, filterKey);
        }
        await writeState(working);
        if (queuedCount === 0)
        {
            return {
                state: working,
                noticeText: "Busca interrompida. Ninguém entrou na mesa."
            };
        }
        return {
            state: working,
            noticeText: `Busca interrompida. ${queuedCount} na mesa.`
        };
    }

    async function readSearchPage(
        pageNumber: number,
        anyBucket: boolean
    ): Promise<{ sawCard: boolean; addedCount: number }>
    {
        let sawCard = false;
        let addedCount = 0;
        for (let index = 0; index < planArray.length; index += 1)
        {
            throwIfAborted(signal);
            let openCount = getOpenSuggestionCount(
                countQueuedOnDate(working, today),
                countSentOnDate(working, today),
                quota.dailyTotal
            );
            if (openCount === 0)
            {
                break;
            }

            let search = planArray[index];
            let searchUrl = withSearchPage(search.url, pageNumber);
            onActivity(`Página ${pageNumber}: ${search.label}`);
            await navigateTab(tabId, searchUrl);
            throwIfAborted(signal);
            let response = await sendTabMessage<ParseSearchResponse | ExtensionFailure>(
                tabId,
                { type: "PARSE_SEARCH" },
                true
            );
            if (isFailure(response))
            {
                return failSearch(response.error);
            }
            if (response.cardArray.length === 0 && !response.emptyState && pageNumber === 1)
            {
                return failSearch(
                    `Não li cards em “${search.label}”. Recarregue a aba do LinkedIn e tente de novo.`
                );
            }
            if (response.cardArray.length === 0)
            {
                continue;
            }

            sawCard = true;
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
                    searchUrl: searchUrl,
                    quotaBucket: search.quotaBucket
                });
            }

            let blockedUrlSet = getBlockedUrlSet(working);
            let pickedArray = anyBucket
                ? selectTopCards(bucketedArray, openCount, blockedUrlSet, filterArray)
                : selectForQuota(
                    bucketedArray,
                    getOpenByBucket(
                        getWindowTargetByBucket(filterArray),
                        countQueuedByBucket(working, today)
                    ),
                    blockedUrlSet,
                    filterArray
                );
            if (pickedArray.length > openCount)
            {
                pickedArray = pickedArray.slice(0, openCount);
            }
            if (pickedArray.length === 0)
            {
                continue;
            }

            working = withQueuedCards(working, pickedArray, today, pageNumber);
            await writeState(working);
            addedCount += pickedArray.length;
        }

        return {
            sawCard: sawCard,
            addedCount: addedCount
        };
    }

    try
    {
        for (let pageNumber = 1; pageNumber <= MAX_RESULT_PAGE; pageNumber += 1)
        {
            throwIfAborted(signal);
            let openCount = getOpenSuggestionCount(
                countQueuedOnDate(working, today),
                countSentOnDate(working, today),
                quota.dailyTotal
            );
            if (openCount === 0)
            {
                break;
            }

            let bucketPass = await readSearchPage(pageNumber, false);
            openCount = getOpenSuggestionCount(
                countQueuedOnDate(working, today),
                countSentOnDate(working, today),
                quota.dailyTotal
            );
            let anyPass = openCount === 0
                ? { sawCard: false, addedCount: 0 }
                : await readSearchPage(pageNumber, true);
            if (!bucketPass.sawCard && !anyPass.sawCard)
            {
                break;
            }
        }
    }
    catch (error: unknown)
    {
        if (error instanceof Error && error.name === "AbortError")
        {
            return await finishInterruptedSearch();
        }
        throw error;
    }

    let queuedCount = countQueuedOnDate(working, today);
    let addedCount = replacedQueue
        ? queuedCount
        : queuedCount - queuedAtStart;
    if (addedCount <= 0)
    {
        if (replacedQueue)
        {
            working = mesaSnapshot;
            await writeState(working);
            return {
                state: working,
                noticeText: "Ninguém novo com esses filtros. A mesa continua igual, e ninguém foi pulado."
            };
        }
        working = clearSearchBudget(working);
        await writeState(working);
        return {
            state: working,
            noticeText: "Ninguém novo nessas páginas. Ajuste os filtros ou tente de novo."
        };
    }
    working = withSuggestionFilterKey(working, filterKey);
    await writeState(working);
    if (replacedQueue)
    {
        if (addedCount === 1)
        {
            return {
                state: working,
                noticeText: "Mesa atualizada com 1 sugestão. As anteriores saíram sem serem puladas."
            };
        }
        return {
            state: working,
            noticeText: `Mesa atualizada com ${addedCount} sugestões. As anteriores saíram sem serem puladas.`
        };
    }
    if (addedCount === 1)
    {
        return {
            state: working,
            noticeText: `1 sugestão nova. ${queuedCount} na mesa.`
        };
    }
    return {
        state: working,
        noticeText: `${addedCount} sugestões novas. ${queuedCount} na mesa.`
    };
}

// ~~

export async function connectPerson(
    profileUrl: string,
    now: Date,
    onActivity: (activityText: string) => void,
    noteText: string = ""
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

    let trimmedNote = noteText.trim();
    if (trimmedNote.length > 0 && !isNoteLongEnough(trimmedNote))
    {
        return {
            state: state,
            noticeText: "A nota precisa ter mais de 100 caracteres."
        };
    }

    onActivity(`Abrindo a busca de ${entry.personName}…`);
    let tabId = await ensureLinkedInTab(entry.searchUrl);
    await navigateTab(tabId, entry.searchUrl);
    if (trimmedNote.length > 0)
    {
        let premium = await readPremiumOnTab(tabId);
        let noteGuard = evaluateNoteGuard(countNotesSentInMonth(state, today), premium);
        if (!noteGuard.ok)
        {
            return {
                state: state,
                noticeText: noteGuard.reason
            };
        }
    }
    onActivity(
        trimmedNote.length > 0
            ? `Confirmando o convite de ${entry.personName} com nota…`
            : `Confirmando o convite de ${entry.personName} sem nota…`
    );
    let response = await sendTabMessage<ConnectResponse | ExtensionFailure>(
        tabId,
        {
            type: "CONNECT",
            profileUrl: profileUrl,
            noteText: trimmedNote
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
        next = markSent(state, profileUrl, today, Date.now(), trimmedNote.length > 0);
        noticeText = trimmedNote.length > 0
            ? `Convite enviado para ${entry.personName}, com nota.`
            : `Convite enviado para ${entry.personName}, sem nota.`;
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
    else if (response.outcome === "noteLimit")
    {
        noticeText = "O LinkedIn indicou que as notas deste mês já foram usadas.";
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
        throw new Error("Abra a aba de convites enviados no LinkedIn e tente de novo.");
    }
    if (response.invitationArray.length === 0 && !response.emptyState)
    {
        throw new Error(
            "Não li a lista de enviados. Abra My Network → Enviados, espere carregar e tente de novo."
        );
    }

    let pendingUrlArray: string[] = [];
    for (let invitation of response.invitationArray)
    {
        pendingUrlArray.push(invitation.profileUrl);
    }
    let next = applyAcceptanceSync(state, pendingUrlArray, today, response.emptyState);
    await writeState(next);
    let snapshot = getAcceptanceSnapshot(next);
    let noticeText = next.acceptancePaused
        ? "Aceite abaixo de 25%. Ajuste os filtros antes de subir o volume."
        : `Atualizado: ${snapshot.acceptedCount} aceitos · ${snapshot.unresolvedCount} em aberto.`;
    return {
        state: next,
        noticeText: noticeText
    };
}
