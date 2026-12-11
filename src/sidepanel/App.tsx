// -- IMPORTS

import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import { getAcceptanceSnapshot } from "../domain/acceptance";
import { getTodayIsoDate } from "../domain/dates";
import { getWarmupDayNumber } from "../domain/dates";
import { countSentOnDate } from "../domain/guards";
import { countSentSince } from "../domain/guards";
import { evaluateSendGuard } from "../domain/guards";
import { getCooldownRemainingMs } from "../domain/guards";
import { isLimitLockActive } from "../domain/guards";
import { addFilter } from "../domain/filters";
import { applyNoteTemplate } from "../domain/filters";
import { canAddFilter } from "../domain/filters";
import { getDefaultFilterSettings } from "../domain/filters";
import { havePositionsChanged } from "../domain/filters";
import { NOTE_TEMPLATE_LIMIT } from "../domain/filters";
import { removeFilter } from "../domain/filters";
import { evaluateNoteGuard } from "../domain/note-quota";
import { FREE_NOTE_MONTHLY_LIMIT } from "../domain/note-quota";
import { isNoteLongEnough } from "../domain/note-quota";
import { countNotesSentInMonth } from "../domain/note-quota";
import type { FilterOption } from "../domain/filters";
import { getQuotaForDay } from "../domain/quota";
import { getWeekStartIsoDate } from "../domain/quota";
import { getOpenSuggestionCount } from "../domain/queue";
import { SUGGESTION_WINDOW } from "../domain/queue";
import { getSearchPlanForDay } from "../domain/searches";
import { readFilterSettings } from "../storage/filters";
import { readNoteTemplate } from "../storage/filters";
import { writeFilterSettings } from "../storage/filters";
import { writeNoteTemplate } from "../storage/filters";
import type { AppState } from "../domain/types";
import type { InviteStatus } from "../domain/types";
import type { QueueEntry } from "../domain/types";
import type { QuotaBucket } from "../domain/types";
import { readLinkedInPremium } from "./account";
import { FilterForm } from "./FilterForm";
import { lookupLinkedInPlaces } from "./places";
import { formatRate } from "./format";
import { getBucketLabel } from "./format";
import { getStatusClass } from "./format";
import { getStatusLabel } from "./format";
import { delay } from "./linkedin-tab";
import { buildTodayQueue } from "./session";
import { connectPerson } from "./session";
import { loadPanelState } from "./session";
import { skipPerson } from "./session";
import { syncAcceptances } from "./session";

// -- TYPES

type PanelTab = "sugestoes" | "posicoes" | "pedidos";

type PedidoFilter = "todos" | "pendente" | "aceito" | "semResposta";

type NoteDraft = {
    profileUrl: string;
    noteText: string;
};

type SuggestionCardProps = {
    entry: QueueEntry;
    index: number;
    bucketLabel: string;
    canConnect: boolean;
    canSendWithNote: boolean;
    canOpenNote: boolean;
    busy: boolean;
    noteEditorOpen: boolean;
    noteDraftText: string;
    noteQuotaLabel: string;
    noteBlockReason: string;
    onOpenNote: (profileUrl: string) => void;
    onNoteDraftChange: (noteText: string) => void;
    onSendWithNote: (profileUrl: string) => void;
    onCancelNote: () => void;
    onSendWithoutNote: (profileUrl: string) => void;
    onSkip: (profileUrl: string) => void;
    onOpen: (profileUrl: string) => void;
};

type PedidoCardProps = {
    entry: QueueEntry;
    index: number;
    bucketLabel: string;
    onOpen: (profileUrl: string) => void;
};

type TabButtonProps = {
    tab: PanelTab;
    selected: boolean;
    label: string;
    count: number;
    countText: string;
    onSelect: (tab: PanelTab) => void;
};

// -- VARIABLES

const NOTICE_VISIBLE_MS = 15000;

let filterSaveChain: Promise<void> = Promise.resolve();

// -- FUNCTIONS

function getActiveQueueArray(
    state: AppState,
    today: string
): QueueEntry[]
{
    if (state.todayQueueOn !== today)
    {
        return [];
    }
    let entryArray: QueueEntry[] = [];
    for (let profileUrl of state.todayQueueUrlArray)
    {
        let entry = state.entryByUrlMap[profileUrl];
        if (entry !== undefined && entry.status === "queued")
        {
            entryArray.push(entry);
        }
    }
    return entryArray;
}

// ~~

function getSentEntryArray(state: AppState): QueueEntry[]
{
    let entryArray: QueueEntry[] = [];
    for (let entry of Object.values(state.entryByUrlMap))
    {
        if (
            entry.status === "sent"
            || entry.status === "pending"
            || entry.status === "accepted"
            || entry.status === "ignored"
        )
        {
            entryArray.push(entry);
        }
    }
    entryArray.sort(function (left, right)
    {
        let leftTime = left.sentOn ?? left.queuedOn;
        let rightTime = right.sentOn ?? right.queuedOn;
        if (leftTime === rightTime)
        {
            return left.personName.localeCompare(right.personName);
        }
        return rightTime.localeCompare(leftTime);
    });
    return entryArray;
}

// ~~

function matchesPedidoFilter(
    status: InviteStatus,
    pedidoFilter: PedidoFilter
): boolean
{
    if (pedidoFilter === "todos")
    {
        return true;
    }
    if (pedidoFilter === "aceito")
    {
        return status === "accepted";
    }
    if (pedidoFilter === "semResposta")
    {
        return status === "ignored";
    }
    return status === "sent" || status === "pending";
}

// ~~

function getNoteQuotaLabel(
    usedCount: number,
    premium: boolean | null
): string
{
    if (premium === true)
    {
        return "LinkedIn Premium: notas ilimitadas neste mês.";
    }
    if (premium === null)
    {
        return `Envios com nota neste mês: ${usedCount}/${FREE_NOTE_MONTHLY_LIMIT}. Conferindo Premium…`;
    }
    return `Envios com nota neste mês: ${usedCount}/${FREE_NOTE_MONTHLY_LIMIT}.`;
}

// ~~

function getNoteQuotaDetail(premium: boolean | null): string
{
    if (premium === true)
    {
        return "Sua conta Premium não tem teto mensal de notas.";
    }
    if (premium === null)
    {
        return "No Free são 3 por mês; no Premium, ilimitadas.";
    }
    return `No Free são ${FREE_NOTE_MONTHLY_LIMIT} por mês; no Premium, ilimitadas.`;
}

// ~~

function openProfile(profileUrl: string)
{
    void chrome.tabs.create({
        url: profileUrl,
        active: true
    });
}

// ~~

function getFetchLabel(
    queuedCount: number,
    busy: boolean
): string
{
    if (busy)
    {
        return "Buscando…";
    }
    if (queuedCount === 0)
    {
        return "Buscar sugestões";
    }
    return "Atualizar sugestões";
}

// ~~

function isStillQueued(
    state: AppState,
    profileUrl: string
): boolean
{
    let entry = state.entryByUrlMap[profileUrl];
    return entry !== undefined && entry.status === "queued";
}

// ~~

async function waitForConnectCooldown(
    lastConnectAt: number | null,
    signal: AbortSignal,
    onWait: (secondCount: number) => void
): Promise<boolean>
{
    while (!signal.aborted)
    {
        let remainingMs = getCooldownRemainingMs(lastConnectAt, Date.now());
        if (remainingMs <= 0)
        {
            return true;
        }
        onWait(Math.ceil(remainingMs / 1000));
        await delay(Math.min(500, remainingMs));
    }
    return false;
}

// ~~

function TabGlyph(props: { tab: PanelTab })
{
    if (props.tab === "sugestoes")
    {
        return (
            <svg className="tab-glyph" viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="6" cy="5" r="2.1" fill="none" stroke="currentColor" strokeWidth="1.4" />
                <path d="M2.2 13.2c.5-2.2 2-3.4 3.8-3.4s3.3 1.2 3.8 3.4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                <circle cx="11.2" cy="5.4" r="1.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
                <path d="M10.2 9.2c1.5.2 2.6 1.1 3.2 2.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
        );
    }
    if (props.tab === "posicoes")
    {
        return (
            <svg className="tab-glyph" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                <circle cx="6" cy="4.5" r="1.5" fill="currentColor" />
                <circle cx="10" cy="8" r="1.5" fill="currentColor" />
                <circle cx="7" cy="11.5" r="1.5" fill="currentColor" />
            </svg>
        );
    }
    return (
        <svg className="tab-glyph" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 8.2 6.2 11.4 13 4.2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

// ~~

function TabButton(props: TabButtonProps)
{
    return (
        <button
            type="button"
            role="tab"
            id={`tab-${props.tab}`}
            aria-selected={props.selected}
            aria-controls={`panel-${props.tab}`}
            aria-label={`${props.label}, ${props.countText}`}
            className={props.selected ? "tab is-active" : "tab"}
            onClick={function ()
            {
                props.onSelect(props.tab);
            }}
        >
            <TabGlyph tab={props.tab} />
            <span className="tab-label">{props.label}</span>
            <span className="tab-count" title={props.countText}>{props.count}</span>
        </button>
    );
}

// ~~

function BrandMark()
{
    return (
        <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 34 34" role="presentation">
                <path
                    d="M11.2 3.2h11.6l8 8v11.6l-8 8H11.2l-8-8V11.2l8-8z"
                    fill="#0c6b4d"
                />
                <path
                    d="M11.5 10.2h4.1c4.8 0 7.7 2.1 7.7 5.6 0 2.2-1.2 3.9-3.3 4.8L24 23.8h-3.7l-3.7-3.4h-1.9v3.4H11.5V10.2zm4.1 7.1h1.3c2 0 3.2-.9 3.2-2.5s-1.2-2.4-3.2-2.4h-1.3v4.9z"
                    fill="#f3fbf7"
                />
            </svg>
        </span>
    );
}

// ~~

function SuggestionCard(props: SuggestionCardProps)
{
    let entry = props.entry;
    let headline = entry.headlineText.length > 0
        ? entry.headlineText
        : "Sem headline no card";
    return (
        <article
            className="person-card"
            style={{ animationDelay: `${props.index * 45}ms` }}
        >
            <div className="person-top">
                <div>
                    <h2>{entry.personName}</h2>
                    <p>{headline}</p>
                    {entry.locationText.length > 0
                        ? <p className="location">{entry.locationText}</p>
                        : null}
                </div>
                <button
                    type="button"
                    className="profile-button"
                    onClick={function ()
                    {
                        props.onOpen(entry.profileUrl);
                    }}
                >
                    Perfil
                </button>
            </div>
            <div className="meta">
                <span className="badge">{props.bucketLabel}</span>
                <span className="badge is-muted">{entry.score} pts</span>
            </div>
            {props.noteEditorOpen
                ? (
                    <div className="note-editor">
                        <label className="field-label" htmlFor={`note-draft-${props.index}`}>
                            Nota deste convite
                        </label>
                        <textarea
                            id={`note-draft-${props.index}`}
                            className="note-template"
                            value={props.noteDraftText}
                            maxLength={NOTE_TEMPLATE_LIMIT}
                            rows={5}
                            disabled={props.busy}
                            placeholder="A nota abre com o texto salvo. Edite se quiser, e deixe mais de 100 caracteres."
                            onChange={function (event)
                            {
                                props.onNoteDraftChange(event.currentTarget.value);
                            }}
                        />
                        <p className={isNoteLongEnough(props.noteDraftText) ? "footnote note-count" : "footnote note-count is-short"}>
                            {props.noteDraftText.trim().length}/{NOTE_TEMPLATE_LIMIT}. A nota precisa ter mais de 100 caracteres.
                        </p>
                        {props.noteBlockReason.length > 0
                            ? <p className="footnote note-count is-short">{props.noteBlockReason}</p>
                            : <p className="footnote">{props.noteQuotaLabel}</p>}
                        <button
                            type="button"
                            className="connect"
                            disabled={!props.canSendWithNote}
                            onClick={function ()
                            {
                                props.onSendWithNote(entry.profileUrl);
                            }}
                        >
                            Envio com nota
                        </button>
                        <div className="actions-row">
                            <button
                                type="button"
                                className="skip"
                                disabled={props.busy}
                                onClick={props.onCancelNote}
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                className="skip"
                                disabled={props.busy}
                                onClick={function ()
                                {
                                    props.onSkip(entry.profileUrl);
                                }}
                            >
                                Pular
                            </button>
                        </div>
                    </div>
                )
                : (
                    <div className="actions-row">
                        <button
                            type="button"
                            className="connect"
                            disabled={!props.canConnect}
                            onClick={function ()
                            {
                                props.onSendWithoutNote(entry.profileUrl);
                            }}
                        >
                            Envio sem nota
                        </button>
                        <button
                            type="button"
                            className="connect is-note"
                            disabled={!props.canOpenNote}
                            onClick={function ()
                            {
                                props.onOpenNote(entry.profileUrl);
                            }}
                        >
                            Envio com nota
                        </button>
                    </div>
                )}
            {props.noteEditorOpen
                ? null
                : (
                    <button
                        type="button"
                        className="skip is-wide"
                        disabled={props.busy}
                        onClick={function ()
                        {
                            props.onSkip(entry.profileUrl);
                        }}
                    >
                        Pular
                    </button>
                )}
        </article>
    );
}

// ~~

function PedidoCard(props: PedidoCardProps)
{
    let entry = props.entry;
    let headline = entry.headlineText.length > 0
        ? entry.headlineText
        : "Sem headline no card";
    return (
        <article
            className="person-card"
            style={{ animationDelay: `${props.index * 45}ms` }}
        >
            <div className="person-top">
                <div>
                    <h2>{entry.personName}</h2>
                    <p>{headline}</p>
                    {entry.locationText.length > 0
                        ? <p className="location">{entry.locationText}</p>
                        : null}
                </div>
                <button
                    type="button"
                    className="profile-button"
                    onClick={function ()
                    {
                        props.onOpen(entry.profileUrl);
                    }}
                >
                    Perfil
                </button>
            </div>
            <div className="meta">
                <span className="badge">{props.bucketLabel}</span>
                <span className={getStatusClass(entry.status)}>{getStatusLabel(entry.status)}</span>
                {entry.sentOn !== null
                    ? <span className="badge is-muted">{entry.sentOn}</span>
                    : null}
            </div>
            {entry.detailText !== null
                ? <p className="detail">{entry.detailText}</p>
                : null}
        </article>
    );
}

// ~~

export function App()
{
    const [state, setState] = useState<AppState | null>(null);
    const [filterArray, setFilterArray] = useState<FilterOption[] | null>(null);
    const [noteTemplateText, setNoteTemplateText] = useState<string | null>(null);
    const [noteDraft, setNoteDraft] = useState<NoteDraft | null>(null);
    const [accountPremium, setAccountPremium] = useState<boolean | null>(null);
    const [panelTab, setPanelTab] = useState<PanelTab>("sugestoes");
    const [pedidoFilter, setPedidoFilter] = useState<PedidoFilter>("todos");
    const [activityText, setActivityText] = useState("");
    const [noticeText, setNoticeText] = useState("");
    const [errorText, setErrorText] = useState("");
    const [busy, setBusy] = useState(false);
    const [searching, setSearching] = useState(false);
    const [autoSending, setAutoSending] = useState(false);
    const searchAbortRef = useRef<AbortController | null>(null);
    const autoSendAbortRef = useRef<AbortController | null>(null);
    const [nowMs, setNowMs] = useState(function ()
    {
        return Date.now();
    });

    useEffect(function ()
    {
        let cancelled = false;
        Promise.all([
            loadPanelState(new Date()),
            readFilterSettings(),
            readNoteTemplate()
        ]).then(function (result)
        {
            if (!cancelled)
            {
                setState(result[0]);
                setFilterArray(result[1]);
                setNoteTemplateText(result[2]);
            }
        }).catch(function (error: unknown)
        {
            if (!cancelled)
            {
                setErrorText(error instanceof Error ? error.message : "Não abri o painel.");
            }
        });
        return function ()
        {
            cancelled = true;
        };
    }, []);

    useEffect(function ()
    {
        let timerId = window.setInterval(function ()
        {
            setNowMs(Date.now());
        }, 500);
        return function ()
        {
            window.clearInterval(timerId);
        };
    }, []);

    useEffect(function ()
    {
        let cancelled = false;
        readLinkedInPremium().then(function (premium)
        {
            if (!cancelled)
            {
                setAccountPremium(premium);
            }
        }).catch(function ()
        {
            if (!cancelled)
            {
                setAccountPremium(false);
            }
        });
        return function ()
        {
            cancelled = true;
        };
    }, []);

    useEffect(function ()
    {
        if (noticeText.length === 0 && errorText.length === 0)
        {
            return;
        }
        let timerId = window.setTimeout(function ()
        {
            setNoticeText("");
            setErrorText("");
        }, NOTICE_VISIBLE_MS);
        return function ()
        {
            window.clearTimeout(timerId);
        };
    }, [noticeText, errorText]);

    let today = getTodayIsoDate(new Date(nowMs));
    let warmupStartedOn = state?.warmupStartedOn ?? today;
    let dayNumber = getWarmupDayNumber(warmupStartedOn, today);
    let capStepDown = state?.capStepDown ?? 0;
    let quota = getQuotaForDay(dayNumber, capStepDown);
    let visibleFilterArray = filterArray ?? getDefaultFilterSettings();
    let searchArray = getSearchPlanForDay(dayNumber, visibleFilterArray);
    let queueArray = state === null ? [] : getActiveQueueArray(state, today);
    let sentArray = state === null ? [] : getSentEntryArray(state);
    let sentTodayCount = state === null ? 0 : countSentOnDate(state, today);
    let weekStart = getWeekStartIsoDate(warmupStartedOn, today);
    let sentWeekCount = state === null ? 0 : countSentSince(state, weekStart, today);
    let acceptance = state === null ? null : getAcceptanceSnapshot(state);
    let guard = state === null
        ? { ok: true as const }
        : evaluateSendGuard(state, quota, weekStart, today, nowMs);
    let cooldownMs = state === null ? 0 : getCooldownRemainingMs(state.lastConnectAt, nowMs);
    let cooldownSecondCount = Math.ceil(cooldownMs / 1000);
    let locked = state !== null && isLimitLockActive(state.limitLockedUntil, today);
    let meterWidth = quota.dailyTotal === 0
        ? 0
        : Math.min(100, (sentTodayCount / quota.dailyTotal) * 100);
    let pausedForReal = state !== null && state.acceptancePaused;
    let openSlotCount = getOpenSuggestionCount(
        queueArray.length,
        sentTodayCount,
        quota.dailyTotal
    );
    let positionsChanged = state !== null
        && havePositionsChanged(state.suggestionFilterKey, visibleFilterArray);
    let canFetchMore = (openSlotCount > 0 || positionsChanged)
        && sentTodayCount < quota.dailyTotal
        && sentWeekCount < quota.weeklyCap
        && !locked
        && !pausedForReal;
    let canAutoSend = state !== null
        && queueArray.length > 0
        && sentTodayCount < quota.dailyTotal
        && sentWeekCount < quota.weeklyCap
        && !locked
        && !pausedForReal;
    let hasStatus = activityText.length > 0
        || noticeText.length > 0
        || errorText.length > 0
        || (state !== null && !guard.ok)
        || cooldownMs > 0
        || locked
        || pausedForReal
        || autoSending;
    let todayKeywordByBucket: Record<QuotaBucket, string | null> = {};
    for (let filter of visibleFilterArray)
    {
        todayKeywordByBucket[filter.quotaBucket] = null;
    }
    for (let search of searchArray)
    {
        todayKeywordByBucket[search.quotaBucket] = search.label;
    }
    let pendingCount = 0;
    let acceptedCount = 0;
    let quietCount = 0;
    for (let entry of sentArray)
    {
        if (entry.status === "accepted")
        {
            acceptedCount += 1;
        }
        else if (entry.status === "ignored")
        {
            quietCount += 1;
        }
        else
        {
            pendingCount += 1;
        }
    }
    let visiblePedidoArray = sentArray.filter(function (entry)
    {
        return matchesPedidoFilter(entry.status, pedidoFilter);
    });
    let mesaFull = queueArray.length >= SUGGESTION_WINDOW
        && sentTodayCount < quota.dailyTotal
        && !positionsChanged;
    let enabledPositionCount = 0;
    for (let filter of visibleFilterArray)
    {
        if (filter.enabled)
        {
            enabledPositionCount += 1;
        }
    }
    let noteUsedCount = state === null ? 0 : countNotesSentInMonth(state, today);
    let noteGuard = evaluateNoteGuard(noteUsedCount, accountPremium !== false);
    let noteQuotaLabel = getNoteQuotaLabel(noteUsedCount, accountPremium);
    let noteBlockReason = noteGuard.ok ? "" : noteGuard.reason;

    async function runAction(action: () => Promise<void>)
    {
        if (busy)
        {
            return;
        }
        setBusy(true);
        setErrorText("");
        setNoticeText("");
        try
        {
            await action();
        }
        catch (error: unknown)
        {
            setActivityText("");
            setErrorText(error instanceof Error ? error.message : "A ação falhou.");
        }
        finally
        {
            setBusy(false);
        }
    }

    function onFilterChange(nextArray: FilterOption[])
    {
        setFilterArray(nextArray);
        filterSaveChain = filterSaveChain.catch(function ()
        {
            return undefined;
        }).then(function ()
        {
            return writeFilterSettings(nextArray);
        }).catch(function (error: unknown)
        {
            setErrorText(error instanceof Error ? error.message : "Não salvei os filtros.");
        });
    }

    function onFilterAdd()
    {
        if (filterArray === null)
        {
            return;
        }
        onFilterChange(addFilter(filterArray));
    }

    function onFilterRemove(index: number)
    {
        if (filterArray === null)
        {
            return;
        }
        onFilterChange(removeFilter(filterArray, index));
    }

    function onFilterSave()
    {
        setPanelTab("sugestoes");
    }

    function onNoteChange(nextNote: string)
    {
        setNoteTemplateText(nextNote);
        filterSaveChain = filterSaveChain.catch(function ()
        {
            return undefined;
        }).then(function ()
        {
            return writeNoteTemplate(nextNote);
        }).catch(function (error: unknown)
        {
            setErrorText(error instanceof Error ? error.message : "Não salvei a nota.");
        });
    }

    function onBuild()
    {
        if (filterArray === null)
        {
            return;
        }
        let selectedFilterArray = filterArray;
        let controller = new AbortController();
        searchAbortRef.current = controller;
        void runAction(async function ()
        {
            setSearching(true);
            try
            {
                let result = await buildTodayQueue(
                    new Date(),
                    setActivityText,
                    selectedFilterArray,
                    controller.signal
                );
                setState(result.state);
                setActivityText("");
                setNoticeText(result.noticeText);
                setPanelTab("sugestoes");
            }
            finally
            {
                setSearching(false);
                if (searchAbortRef.current === controller)
                {
                    searchAbortRef.current = null;
                }
            }
        });
    }

    function onStopSearch()
    {
        let controller = searchAbortRef.current;
        if (controller !== null)
        {
            controller.abort();
        }
    }

    function onStopAutoSend()
    {
        let controller = autoSendAbortRef.current;
        if (controller !== null)
        {
            controller.abort();
        }
    }

    function refreshPremium()
    {
        readLinkedInPremium().then(function (premium)
        {
            setAccountPremium(premium);
        }).catch(function ()
        {
            setAccountPremium(false);
        });
    }

    function onOpenNote(profileUrl: string)
    {
        if (noteTemplateText === null || state === null)
        {
            return;
        }
        if (noteDraft !== null && noteDraft.profileUrl === profileUrl)
        {
            return;
        }
        let entry = state.entryByUrlMap[profileUrl];
        let personName = entry === undefined ? "" : entry.personName;
        setNoteDraft({
            profileUrl: profileUrl,
            noteText: applyNoteTemplate(noteTemplateText, personName)
        });
        refreshPremium();
    }

    function onSendWithoutNote(profileUrl: string)
    {
        void runAction(async function ()
        {
            let result = await connectPerson(profileUrl, new Date(), setActivityText, "");
            setState(result.state);
            setActivityText("");
            setNoticeText(result.noticeText);
            let entry = result.state.entryByUrlMap[profileUrl];
            if (entry === undefined || entry.status !== "queued")
            {
                setNoteDraft(null);
            }
        });
    }

    function onSendAllWithoutNote()
    {
        if (state === null || !canAutoSend)
        {
            return;
        }
        let startState = state;
        let controller = new AbortController();
        autoSendAbortRef.current = controller;
        void runAction(async function ()
        {
            setAutoSending(true);
            setNoteDraft(null);
            let workingState = startState;
            let clearedCount = 0;
            let stopText = "";
            try
            {
                while (!controller.signal.aborted)
                {
                    let activeArray = getActiveQueueArray(
                        workingState,
                        getTodayIsoDate(new Date())
                    );
                    if (activeArray.length === 0)
                    {
                        stopText = clearedCount === 0
                            ? "Ninguém na mesa para enviar."
                            : `Envio automático concluído. ${clearedCount} da mesa processados.`;
                        break;
                    }

                    let ready = await waitForConnectCooldown(
                        workingState.lastConnectAt,
                        controller.signal,
                        function (secondCount)
                        {
                            setActivityText(
                                `Envio automático: aguardando ${secondCount}s antes do próximo…`
                            );
                        }
                    );
                    if (!ready)
                    {
                        stopText = `Envio interrompido. ${clearedCount} da mesa processados.`;
                        break;
                    }

                    let entry = activeArray[0];
                    let result = await connectPerson(
                        entry.profileUrl,
                        new Date(),
                        setActivityText,
                        ""
                    );
                    workingState = result.state;
                    setState(result.state);

                    if (controller.signal.aborted)
                    {
                        stopText = `Envio interrompido. ${clearedCount} da mesa processados.`;
                        break;
                    }

                    if (isStillQueued(workingState, entry.profileUrl))
                    {
                        stopText = result.noticeText;
                        break;
                    }

                    clearedCount += 1;
                    let sendToday = getTodayIsoDate(new Date());
                    let sendDayNumber = getWarmupDayNumber(
                        workingState.warmupStartedOn ?? sendToday,
                        sendToday
                    );
                    let sendQuota = getQuotaForDay(sendDayNumber, workingState.capStepDown);
                    let sendWeekStart = getWeekStartIsoDate(
                        workingState.warmupStartedOn ?? sendToday,
                        sendToday
                    );

                    if (isLimitLockActive(workingState.limitLockedUntil, sendToday))
                    {
                        stopText = result.noticeText;
                        break;
                    }
                    if (countSentOnDate(workingState, sendToday) >= sendQuota.dailyTotal)
                    {
                        stopText = `Cota de hoje fechada. ${clearedCount} da mesa processados.`;
                        break;
                    }
                    if (countSentSince(workingState, sendWeekStart, sendToday) >= sendQuota.weeklyCap)
                    {
                        stopText = `Teto da semana atingido. ${clearedCount} da mesa processados.`;
                        break;
                    }
                    if (workingState.acceptancePaused)
                    {
                        stopText = result.noticeText.length > 0
                            ? result.noticeText
                            : `Fila pausada. ${clearedCount} da mesa processados.`;
                        break;
                    }
                }

                if (controller.signal.aborted && stopText.length === 0)
                {
                    stopText = `Envio interrompido. ${clearedCount} da mesa processados.`;
                }
                if (stopText.length === 0)
                {
                    stopText = `Envio automático concluído. ${clearedCount} da mesa processados.`;
                }
                setActivityText("");
                setNoticeText(stopText);
            }
            finally
            {
                setAutoSending(false);
                if (autoSendAbortRef.current === controller)
                {
                    autoSendAbortRef.current = null;
                }
            }
        });
    }

    function onSendWithNote(profileUrl: string)
    {
        if (noteDraft === null || noteDraft.profileUrl !== profileUrl)
        {
            return;
        }
        let noteText = noteDraft.noteText.trim();
        if (!isNoteLongEnough(noteText))
        {
            setErrorText("A nota precisa ter mais de 100 caracteres.");
            return;
        }
        if (!noteGuard.ok)
        {
            setErrorText(noteGuard.reason);
            return;
        }
        void runAction(async function ()
        {
            let result = await connectPerson(profileUrl, new Date(), setActivityText, noteText);
            setState(result.state);
            setActivityText("");
            setNoticeText(result.noticeText);
            let entry = result.state.entryByUrlMap[profileUrl];
            if (entry === undefined || entry.status !== "queued")
            {
                setNoteDraft(null);
            }
        });
    }

    function onSkip(profileUrl: string)
    {
        void runAction(async function ()
        {
            let next = await skipPerson(profileUrl);
            setState(next);
            setActivityText("");
            setNoticeText("Pulado. Não volta para a mesa.");
            setNoteDraft(function (current)
            {
                if (current !== null && current.profileUrl === profileUrl)
                {
                    return null;
                }
                return current;
            });
        });
    }

    function onSync()
    {
        void runAction(async function ()
        {
            let result = await syncAcceptances(new Date(), setActivityText);
            setState(result.state);
            setActivityText("");
            setNoticeText(result.noticeText);
            setPanelTab("pedidos");
        });
    }

    let emptySuggestionText = "Busque sugestões para montar a mesa de hoje.";
    if (sentTodayCount >= quota.dailyTotal)
    {
        emptySuggestionText = "Cota de hoje fechada. Os convites estão em Pedidos.";
    }
    else if (sentWeekCount >= quota.weeklyCap)
    {
        emptySuggestionText = "O teto da semana já foi usado.";
    }
    else if (locked && state !== null)
    {
        emptySuggestionText = `Travada até ${state.limitLockedUntil}.`;
    }
    else if (state !== null && state.todayQueueOn === today)
    {
        emptySuggestionText = "Ninguém na mesa. Busque mais sugestões.";
    }

    return (
        <main className={searching || autoSending ? "panel is-running" : "panel"}>
            <header className="masthead">
                <div className="brand-row">
                    <BrandMark />
                    <p className="brand">Fila</p>
                </div>
                <h1>Conexões do dia</h1>
                <p className="lede">
                    Dia {dayNumber} · mesa de {SUGGESTION_WINDOW} · 15s entre pedidos
                </p>
            </header>

            <section className="progress" aria-label="Convites de hoje">
                <div className="progress-hero">
                    <div>
                        <p className="progress-kicker">Convites de hoje</p>
                        <p className="progress-figure">
                            {sentTodayCount}
                            <span>/{quota.dailyTotal}</span>
                        </p>
                    </div>
                    <p className="progress-week">Semana {sentWeekCount}/{quota.weeklyCap}</p>
                </div>
                <div className="meter" aria-hidden="true">
                    <span style={{ width: `${meterWidth}%` }} />
                </div>
            </section>

            {hasStatus
                ? (
                    <div className="status-dock" aria-live="polite">
                        {locked && state !== null
                            ? (
                                <p className="banner" role="status">
                                    Travada até {state.limitLockedUntil}.
                                </p>
                            )
                            : null}
                        {pausedForReal
                            ? (
                                <p className="banner" role="status">
                                    Aceite abaixo de 25%. Ajuste os filtros.
                                </p>
                            )
                            : null}
                        {cooldownMs > 0
                            ? (
                                <div className="cooldown-card" role="status">
                                    <div className="cooldown-copy">
                                        <span>Próximo pedido</span>
                                        <strong>{cooldownSecondCount}s</strong>
                                    </div>
                                    <div className="cooldown" aria-hidden="true">
                                        <span style={{ width: `${100 - (cooldownMs / 15000) * 100}%` }} />
                                    </div>
                                </div>
                            )
                            : null}
                        {activityText.length > 0
                            ? <p className="activity" role="status">{activityText}</p>
                            : null}
                        {noticeText.length > 0
                            ? <p className="notice" role="status">{noticeText}</p>
                            : null}
                        {errorText.length > 0
                            ? <p className="error" role="alert">{errorText}</p>
                            : null}
                        {state !== null && !guard.ok && cooldownMs === 0
                            ? <p className="guard">{guard.reason}</p>
                            : null}
                    </div>
                )
                : null}

            <div className="tab-row" role="tablist" aria-label="Áreas do painel">
                <TabButton
                    tab="sugestoes"
                    selected={panelTab === "sugestoes"}
                    label="Sugestões"
                    count={queueArray.length}
                    countText={`${queueArray.length} na mesa`}
                    onSelect={setPanelTab}
                />
                <TabButton
                    tab="posicoes"
                    selected={panelTab === "posicoes"}
                    label="Filtros"
                    count={enabledPositionCount}
                    countText={`${enabledPositionCount} ativos`}
                    onSelect={setPanelTab}
                />
                <TabButton
                    tab="pedidos"
                    selected={panelTab === "pedidos"}
                    label="Pedidos"
                    count={sentArray.length}
                    countText={`${sentArray.length} enviados`}
                    onSelect={setPanelTab}
                />
            </div>

            {panelTab === "sugestoes"
                ? (
                    <div id="panel-sugestoes" role="tabpanel" aria-labelledby="tab-sugestoes">
                        <div className="suggestion-bar">
                            {!searching && !autoSending
                                ? (
                                    <div className="bar-actions">
                                        <button
                                            className={busy ? "primary is-busy" : "primary"}
                                            type="button"
                                            onClick={onBuild}
                                            disabled={busy || state === null || filterArray === null || !canFetchMore}
                                        >
                                            {getFetchLabel(queueArray.length, busy)}
                                        </button>
                                        <button
                                            className="secondary"
                                            type="button"
                                            onClick={onSendAllWithoutNote}
                                            disabled={busy || !canAutoSend}
                                        >
                                            Enviar todos sem nota
                                        </button>
                                    </div>
                                )
                                : null}
                            {mesaFull
                                ? (
                                    <p className="hint">
                                        {SUGGESTION_WINDOW} sugestões na mesa. Envie, use o envio automático ou pule para abrir espaço. Se mudar um filtro, atualizar troca a mesa sem pulá-las.
                                    </p>
                                )
                                : null}
                            {positionsChanged && queueArray.length > 0
                                ? (
                                    <p className="hint">
                                        Os filtros mudaram. Atualizar sugestões troca quem está na mesa, sem marcar ninguém como pulado.
                                    </p>
                                )
                                : null}
                        </div>
                        <section className="mesa" aria-label="Mesa de sugestões">
                            <div className="mesa-copy">
                                <span>Na mesa</span>
                                <strong>{queueArray.length}/{SUGGESTION_WINDOW}</strong>
                            </div>
                            <p>
                                Enviados hoje {sentTodayCount}/{quota.dailyTotal}. Quem recebe convite sai daqui e vai para Pedidos. O envio automático percorre a mesa sem nota, com 15s entre pedidos.
                            </p>
                        </section>

                        <section className="queue" aria-label="Sugestões">
                            {state === null
                                ? <p className="empty">Carregando…</p>
                                : null}
                            {state !== null && queueArray.length === 0
                                ? <p className="empty">{emptySuggestionText}</p>
                                : null}
                            {queueArray.map(function (entry, index)
                            {
                                let canConnect = !busy && guard.ok && noteTemplateText !== null;
                                let editorOpen = noteDraft !== null && noteDraft.profileUrl === entry.profileUrl;
                                let draftText = editorOpen && noteDraft !== null ? noteDraft.noteText : "";
                                let canSendWithNote = canConnect
                                    && editorOpen
                                    && isNoteLongEnough(draftText)
                                    && noteGuard.ok;
                                return (
                                    <SuggestionCard
                                        key={entry.profileUrl}
                                        entry={entry}
                                        index={index}
                                        bucketLabel={getBucketLabel(entry.quotaBucket, visibleFilterArray)}
                                        canConnect={canConnect}
                                        canSendWithNote={canSendWithNote}
                                        canOpenNote={!busy && noteTemplateText !== null}
                                        busy={busy}
                                        noteEditorOpen={editorOpen}
                                        noteDraftText={draftText}
                                        noteQuotaLabel={noteQuotaLabel}
                                        noteBlockReason={noteBlockReason}
                                        onOpenNote={onOpenNote}
                                        onNoteDraftChange={function (noteText)
                                        {
                                            setNoteDraft({
                                                profileUrl: entry.profileUrl,
                                                noteText: noteText
                                            });
                                        }}
                                        onSendWithNote={onSendWithNote}
                                        onCancelNote={function ()
                                        {
                                            setNoteDraft(null);
                                        }}
                                        onSendWithoutNote={onSendWithoutNote}
                                        onSkip={onSkip}
                                        onOpen={openProfile}
                                    />
                                );
                            })}
                        </section>
                    </div>
                )
                : null}

            {panelTab === "posicoes"
                ? (
                    <div id="panel-posicoes" role="tabpanel" aria-labelledby="tab-posicoes">
                        <section className="note-settings" aria-label="Modelo de nota">
                            <h2 className="section-title">Modelo de nota</h2>
                            <p className="hint">
                                {"{nome}"} vira o primeiro nome. No envio, a nota abre preenchida e você pode editar. Precisa ter mais de 100 caracteres.
                            </p>
                            <label className="field-label" htmlFor="note-template">Texto base</label>
                            <textarea
                                id="note-template"
                                className="note-template"
                                value={noteTemplateText ?? ""}
                                maxLength={NOTE_TEMPLATE_LIMIT}
                                rows={4}
                                disabled={busy || noteTemplateText === null}
                                placeholder="Oi {nome}, vi seu trabalho e queria conectar."
                                onChange={function (event)
                                {
                                    onNoteChange(event.currentTarget.value);
                                }}
                            />
                            <p className="footnote note-count">
                                {(noteTemplateText ?? "").length}/{NOTE_TEMPLATE_LIMIT}
                            </p>
                            <div
                                className={accountPremium === true ? "note-month is-premium" : "note-month"}
                                role="status"
                                aria-label="Envios com nota neste mês"
                            >
                                <div className="note-month-copy">
                                    <p className="note-month-kicker">Envios com nota neste mês</p>
                                    <p className="note-month-figure">
                                        {accountPremium === true
                                            ? "Ilimitado"
                                            : (
                                                <>
                                                    {noteUsedCount}
                                                    <span>/{FREE_NOTE_MONTHLY_LIMIT}</span>
                                                </>
                                            )}
                                    </p>
                                </div>
                                {accountPremium === true
                                    ? null
                                    : (
                                        <div className="meter note-month-meter" aria-hidden="true">
                                            <span
                                                style={{
                                                    width: `${Math.min(100, (noteUsedCount / FREE_NOTE_MONTHLY_LIMIT) * 100)}%`
                                                }}
                                            />
                                        </div>
                                    )}
                                <p className="note-month-detail">{getNoteQuotaDetail(accountPremium)}</p>
                            </div>
                        </section>
                        <section className="filter-settings" aria-label="Filtros de busca">
                            <h2 className="section-title">Filtros de busca</h2>
                            <p className="hint positions-lead">
                                Cota de convites hoje: {quota.dailyTotal}. A mesa de {SUGGESTION_WINDOW} sai só dos filtros ativos.
                            </p>
                            <div className="filter-sticky-bar">
                                <button
                                    type="button"
                                    className="primary"
                                    disabled={busy || filterArray === null}
                                    onClick={onFilterSave}
                                >
                                    Salvar filtros
                                </button>
                                <button
                                    type="button"
                                    className="secondary"
                                    disabled={busy || filterArray === null || !canAddFilter(filterArray ?? [])}
                                    onClick={onFilterAdd}
                                >
                                    Adicionar filtro
                                </button>
                            </div>
                            {filterArray !== null
                                ? (
                                    <FilterForm
                                        filterArray={filterArray}
                                        todayKeywordByBucket={todayKeywordByBucket}
                                        disabled={busy}
                                        onChange={onFilterChange}
                                        onRemove={onFilterRemove}
                                        onLookupPlace={lookupLinkedInPlaces}
                                    />
                                )
                                : <p className="empty">Carregando filtros…</p>}
                        </section>
                    </div>
                )
                : null}

            {panelTab === "pedidos"
                ? (
                    <section
                        className="queue"
                        id="panel-pedidos"
                        role="tabpanel"
                        aria-labelledby="tab-pedidos"
                        aria-label="Pedidos de conexão"
                    >
                        <div className="queue-head">
                            <h2>Pedidos</h2>
                            <span className="queue-count">
                                {acceptance === null || acceptance.sentCount === 0
                                    ? "0 enviados"
                                    : `${formatRate(acceptance.rate)} aceite · ${acceptance.acceptedCount}/${acceptance.sentCount}`}
                            </span>
                        </div>
                        <p className="hint">
                            {pendingCount} pendentes · {acceptedCount} aceitos · {quietCount} sem resposta
                        </p>
                        <div className="pedido-filter" role="group" aria-label="Filtrar pedidos">
                            <button
                                type="button"
                                className={pedidoFilter === "todos" ? "is-active" : ""}
                                aria-pressed={pedidoFilter === "todos"}
                                onClick={function ()
                                {
                                    setPedidoFilter("todos");
                                }}
                            >
                                Todos
                            </button>
                            <button
                                type="button"
                                className={pedidoFilter === "pendente" ? "is-active" : ""}
                                aria-pressed={pedidoFilter === "pendente"}
                                onClick={function ()
                                {
                                    setPedidoFilter("pendente");
                                }}
                            >
                                Pendentes
                            </button>
                            <button
                                type="button"
                                className={pedidoFilter === "aceito" ? "is-active" : ""}
                                aria-pressed={pedidoFilter === "aceito"}
                                onClick={function ()
                                {
                                    setPedidoFilter("aceito");
                                }}
                            >
                                Aceitos
                            </button>
                            <button
                                type="button"
                                className={pedidoFilter === "semResposta" ? "is-active" : ""}
                                aria-pressed={pedidoFilter === "semResposta"}
                                onClick={function ()
                                {
                                    setPedidoFilter("semResposta");
                                }}
                            >
                                Sem resposta
                            </button>
                        </div>
                        <button
                            className="secondary"
                            type="button"
                            onClick={onSync}
                            disabled={busy || state === null}
                        >
                            Atualizar status
                        </button>
                        <p className="footnote">
                            Sumiu da lista do LinkedIn = aceito. Três semanas parado = sem resposta.
                        </p>
                        {state === null
                            ? <p className="empty">Carregando…</p>
                            : null}
                        {state !== null && sentArray.length === 0
                            ? <p className="empty">Nenhum pedido enviado ainda.</p>
                            : null}
                        {state !== null && sentArray.length > 0 && visiblePedidoArray.length === 0
                            ? <p className="empty">Nenhum pedido nesse filtro.</p>
                            : null}
                        {visiblePedidoArray.map(function (entry, index)
                        {
                            return (
                                <PedidoCard
                                    key={entry.profileUrl}
                                    entry={entry}
                                    index={index}
                                    bucketLabel={getBucketLabel(entry.quotaBucket, visibleFilterArray)}
                                    onOpen={openProfile}
                                />
                            );
                        })}
                    </section>
                )
                : null}
            {searching || autoSending
                ? (
                    <div className="run-stop-dock">
                        {searching
                            ? (
                                <button
                                    className="secondary stop-search"
                                    type="button"
                                    onClick={onStopSearch}
                                >
                                    Interromper busca
                                </button>
                            )
                            : null}
                        {autoSending
                            ? (
                                <button
                                    className="secondary stop-search"
                                    type="button"
                                    onClick={onStopAutoSend}
                                >
                                    Interromper envio
                                </button>
                            )
                            : null}
                    </div>
                )
                : null}
        </main>
    );
}
