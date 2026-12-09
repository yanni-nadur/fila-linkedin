// -- IMPORTS

import { useEffect } from "react";
import { useState } from "react";
import { getAcceptanceSnapshot } from "../domain/acceptance";
import { getTodayIsoDate } from "../domain/dates";
import { getWarmupDayNumber } from "../domain/dates";
import { countSentOnDate } from "../domain/guards";
import { countSentSince } from "../domain/guards";
import { evaluateSendGuard } from "../domain/guards";
import { getCooldownRemainingMs } from "../domain/guards";
import { isLimitLockActive } from "../domain/guards";
import { getQuotaForDay } from "../domain/quota";
import { getWeekStartIsoDate } from "../domain/quota";
import { getSearchPlanForDay } from "../domain/searches";
import type { AppState } from "../domain/types";
import type { QueueEntry } from "../domain/types";
import { formatRate } from "./format";
import { getBucketLabel } from "./format";
import { getStatusLabel } from "./format";
import { buildTodayQueue } from "./session";
import { connectPerson } from "./session";
import { loadPanelState } from "./session";
import { skipPerson } from "./session";
import { syncAcceptances } from "./session";

// -- FUNCTIONS

function getQueueArray(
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
        if (entry !== undefined)
        {
            entryArray.push(entry);
        }
    }
    return entryArray;
}

// ~~

export function App()
{
    const [state, setState] = useState<AppState | null>(null);
    const [activityText, setActivityText] = useState("");
    const [noticeText, setNoticeText] = useState("");
    const [errorText, setErrorText] = useState("");
    const [busy, setBusy] = useState(false);
    const [nowMs, setNowMs] = useState(function ()
    {
        return Date.now();
    });

    useEffect(function ()
    {
        let cancelled = false;
        loadPanelState(new Date()).then(function (next)
        {
            if (!cancelled)
            {
                setState(next);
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

    let today = getTodayIsoDate(new Date(nowMs));
    let warmupStartedOn = state?.warmupStartedOn ?? today;
    let dayNumber = getWarmupDayNumber(warmupStartedOn, today);
    let capStepDown = state?.capStepDown ?? 0;
    let quota = getQuotaForDay(dayNumber, capStepDown);
    let searchArray = getSearchPlanForDay(dayNumber);
    let queueArray = state === null ? [] : getQueueArray(state, today);
    let sentTodayCount = state === null ? 0 : countSentOnDate(state, today);
    let weekStart = getWeekStartIsoDate(warmupStartedOn, today);
    let sentWeekCount = state === null ? 0 : countSentSince(state, weekStart, today);
    let acceptance = state === null ? null : getAcceptanceSnapshot(state);
    let guard = state === null
        ? { ok: true as const }
        : evaluateSendGuard(state, quota, weekStart, today, nowMs);
    let cooldownMs = state === null ? 0 : getCooldownRemainingMs(state.lastConnectAt, nowMs);
    let locked = state !== null && isLimitLockActive(state.limitLockedUntil, today);
    let meterWidth = quota.dailyTotal === 0 ? 0 : Math.min(100, (sentTodayCount / quota.dailyTotal) * 100);
    let searchLabel = searchArray.map(function (search)
    {
        return search.label;
    }).join(" · ");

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

    function onBuild()
    {
        void runAction(async function ()
        {
            let result = await buildTodayQueue(new Date(), setActivityText);
            setState(result.state);
            setActivityText("");
            setNoticeText(result.noticeText);
        });
    }

    function onConnect(profileUrl: string)
    {
        void runAction(async function ()
        {
            let result = await connectPerson(profileUrl, new Date(), setActivityText);
            setState(result.state);
            setActivityText("");
            setNoticeText(result.noticeText);
        });
    }

    function onSkip(profileUrl: string)
    {
        void runAction(async function ()
        {
            let next = await skipPerson(profileUrl);
            setState(next);
            setActivityText("");
            setNoticeText("Pessoa pulada. Ela não volta para a fila.");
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
        });
    }

    let pausedForReal = state !== null && state.acceptancePaused;

    return (
        <main className="panel">
            <header className="masthead">
                <p className="brand">Fila</p>
                <h1>Conexões do dia</h1>
                <p className="lede">
                    Dia {dayNumber} · cota {quota.dailyTotal}. Um clique por pessoa, sem nota.
                </p>
            </header>

            <section className="progress" aria-label="Volume de hoje">
                <div className="progress-copy">
                    <span>Hoje {sentTodayCount}/{quota.dailyTotal}</span>
                    <span>Semana {sentWeekCount}/{quota.weeklyCap}</span>
                </div>
                <div className="meter" aria-hidden="true">
                    <span style={{ width: `${meterWidth}%` }} />
                </div>
                <p className="mix">
                    {quota.recruiterBr} recrutadores BR · {quota.recruiterAbroad} fora · {quota.techLeader} liderança
                </p>
            </section>

            {locked && state !== null
                ? (
                    <p className="banner" role="status">
                        Travada até {state.limitLockedUntil}. O teto seguinte já desceu um degrau.
                    </p>
                )
                : null}

            {pausedForReal
                ? (
                    <p className="banner" role="status">
                        Taxa de aceite abaixo de 25% depois de 30 envios. Ajuste a busca antes de subir o volume.
                    </p>
                )
                : null}

            {acceptance !== null && acceptance.sentCount > 0
                ? (
                    <p className="rate">
                        Aceite {formatRate(acceptance.rate)} · {acceptance.acceptedCount} aceitos, {acceptance.ignoredCount} ignorados, {acceptance.unresolvedCount} em aberto
                    </p>
                )
                : null}

            <button
                className="primary"
                type="button"
                onClick={onBuild}
                disabled={busy || state === null}
            >
                Montar fila de hoje
            </button>
            <p className="searches">{searchLabel}</p>

            {activityText.length > 0
                ? <p className="activity" role="status">{activityText}</p>
                : null}
            {noticeText.length > 0
                ? <p className="notice" role="status">{noticeText}</p>
                : null}
            {errorText.length > 0
                ? <p className="error" role="alert">{errorText}</p>
                : null}
            {!guard.ok
                ? <p className="guard">{guard.reason}</p>
                : null}
            {cooldownMs > 0
                ? (
                    <div className="cooldown" aria-hidden="true">
                        <span style={{ width: `${100 - (cooldownMs / 15000) * 100}%` }} />
                    </div>
                )
                : null}

            <section className="queue" aria-label="Fila de hoje">
                {state === null
                    ? <p className="empty">Carregando a fila…</p>
                    : null}
                {state !== null && queueArray.length === 0
                    ? (
                        <p className="empty">
                            {state.todayQueueOn === today
                                ? "A montagem rodou, mas ninguém entrou na fila. Clique de novo em Montar fila de hoje."
                                : "A fila de hoje ainda não foi montada. Clique em Montar fila de hoje."}
                        </p>
                    )
                    : null}
                {queueArray.map(function (entry, index)
                {
                    let canConnect = !busy
                        && entry.status === "queued"
                        && guard.ok;
                    return (
                        <article
                            className="queue-row"
                            key={entry.profileUrl}
                            style={{ animationDelay: `${index * 45}ms` }}
                        >
                            <div>
                                <h2>{entry.personName}</h2>
                                <p>{entry.headlineText.length > 0 ? entry.headlineText : "Sem headline no card"}</p>
                                <p className="meta">
                                    {getBucketLabel(entry.quotaBucket)} · {entry.score} pts · {getStatusLabel(entry.status)}
                                </p>
                                {entry.detailText !== null
                                    ? <p className="detail">{entry.detailText}</p>
                                    : null}
                            </div>
                            {entry.status === "queued"
                                ? (
                                    <div className="actions">
                                        <button
                                            type="button"
                                            className="connect"
                                            disabled={!canConnect}
                                            onClick={function ()
                                            {
                                                onConnect(entry.profileUrl);
                                            }}
                                        >
                                            Conectar
                                        </button>
                                        <button
                                            type="button"
                                            className="skip"
                                            disabled={busy}
                                            onClick={function ()
                                            {
                                                onSkip(entry.profileUrl);
                                            }}
                                        >
                                            Pular
                                        </button>
                                    </div>
                                )
                                : null}
                        </article>
                    );
                })}
            </section>

            <button
                className="secondary"
                type="button"
                onClick={onSync}
                disabled={busy || state === null}
            >
                Atualizar aceites
            </button>
            <p className="footnote">
                Abre a lista de convites enviados. Quem saiu de pendente conta como aceite. Quem segue lá depois de três semanas conta como ignorado.
            </p>
        </main>
    );
}
