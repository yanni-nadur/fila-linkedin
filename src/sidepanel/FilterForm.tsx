// -- IMPORTS

import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import { appendKeywordLine } from "../domain/filters";
import type { DegreeCode } from "../domain/filters";
import type { FilterOption } from "../domain/filters";
import type { FilterPlaceCode } from "../domain/filters";
import type { SearchModeCode } from "../domain/filters";
import { MAX_FILTER_COUNT } from "../domain/filters";
import { PLACE_DEFINITION_ARRAY } from "../domain/filters";
import { ROLE_TEMPLATE_GROUP_ARRAY } from "../domain/filters";
import type { PlaceSuggestion } from "../domain/places";
import { SUGGESTION_WINDOW } from "../domain/queue";
import type { QuotaBucket } from "../domain/types";

// -- TYPES

type FilterFormProps = {
    filterArray: FilterOption[];
    todayKeywordByBucket: Record<QuotaBucket, string | null>;
    disabled: boolean;
    onChange: (filterArray: FilterOption[]) => void;
    onRemove: (index: number) => void;
    onLookupPlace: (queryText: string) => Promise<PlaceSuggestion[]>;
};

type FilterPatch = Pick<
    FilterOption,
    "label" | "keywordText" | "placeCode" | "customPlaceName" | "customGeoUrn" | "degreeCode" | "searchMode" | "requireRecentActivity" | "enabled"
>;

type DegreeChoice = {
    degreeCode: DegreeCode;
    label: string;
    detail: string;
};

type SearchChoice = {
    searchMode: SearchModeCode;
    label: string;
    detail: string;
};

// -- CONSTANTS

const LABEL_LIMIT = 48;
const KEYWORD_LIMIT = 1500;

const DEGREE_CHOICE_ARRAY: DegreeChoice[] = [
    {
        degreeCode: "secondAndThird",
        label: "2º e 3º",
        detail: "Quem ainda não é sua conexão"
    },
    {
        degreeCode: "second",
        label: "Só 2º",
        detail: "Só quem tem alguém em comum com você"
    },
    {
        degreeCode: "third",
        label: "Só 3º",
        detail: "Só quem não tem conexão em comum"
    }
];

const SEARCH_CHOICE_ARRAY: SearchChoice[] = [
    {
        searchMode: "exact",
        label: "Exata",
        detail: "O termo inteiro, na mesma ordem"
    },
    {
        searchMode: "approximate",
        label: "Aproximada",
        detail: "As palavras importantes, em qualquer ordem"
    }
];

// -- FUNCTIONS

function replaceFilter(
    filterArray: FilterOption[],
    index: number,
    patch: FilterPatch
): FilterOption[]
{
    let nextArray = filterArray.slice();
    let current = filterArray[index];
    nextArray[index] = {
        quotaBucket: current.quotaBucket,
        label: patch.label,
        keywordText: patch.keywordText,
        placeCode: patch.placeCode,
        customPlaceName: patch.customPlaceName,
        customGeoUrn: patch.customGeoUrn,
        degreeCode: patch.degreeCode,
        searchMode: patch.searchMode,
        requireRecentActivity: patch.requireRecentActivity,
        enabled: patch.enabled
    };
    return nextArray;
}

// ~~

function countEnabled(filterArray: FilterOption[]): number
{
    let count = 0;
    for (let filter of filterArray)
    {
        if (filter.enabled)
        {
            count += 1;
        }
    }
    return count;
}

// ~~

function shareForIndex(
    enabledCount: number,
    enabledIndex: number
): number
{
    if (enabledCount <= 0)
    {
        return 0;
    }
    let baseShare = Math.floor(SUGGESTION_WINDOW / enabledCount);
    let leftoverCount = SUGGESTION_WINDOW - (baseShare * enabledCount);
    if (enabledIndex < leftoverCount)
    {
        return baseShare + 1;
    }
    return baseShare;
}

// ~~

export function FilterForm(props: FilterFormProps)
{
    let filterArray = props.filterArray;
    let enabledCount = countEnabled(filterArray);
    let enabledIndex = 0;
    const [suggestionByIndex, setSuggestionByIndex] = useState<Record<number, PlaceSuggestion[]>>({});
    const [lookupErrorByIndex, setLookupErrorByIndex] = useState<Record<number, string>>({});
    const lookupTimerByIndexRef = useRef<Record<number, number>>({});
    const lookupSerialByIndexRef = useRef<Record<number, number>>({});

    useEffect(function ()
    {
        return function ()
        {
            for (let timerId of Object.values(lookupTimerByIndexRef.current))
            {
                window.clearTimeout(timerId);
            }
        };
    }, []);

    function emit(
        index: number,
        patch: Partial<FilterPatch>
    )
    {
        let current = filterArray[index];
        props.onChange(replaceFilter(filterArray, index, {
            label: patch.label === undefined ? current.label : patch.label,
            keywordText: patch.keywordText === undefined ? current.keywordText : patch.keywordText,
            placeCode: patch.placeCode === undefined ? current.placeCode : patch.placeCode,
            customPlaceName: patch.customPlaceName === undefined ? current.customPlaceName : patch.customPlaceName,
            customGeoUrn: patch.customGeoUrn === undefined ? current.customGeoUrn : patch.customGeoUrn,
            degreeCode: patch.degreeCode === undefined ? current.degreeCode : patch.degreeCode,
            searchMode: patch.searchMode === undefined ? current.searchMode : patch.searchMode,
            requireRecentActivity: patch.requireRecentActivity === undefined
                ? current.requireRecentActivity
                : patch.requireRecentActivity,
            enabled: patch.enabled === undefined ? current.enabled : patch.enabled
        }));
    }

    function rememberSuggestions(
        index: number,
        suggestionArray: PlaceSuggestion[]
    )
    {
        setSuggestionByIndex(function (current)
        {
            return {
                ...current,
                [index]: suggestionArray
            };
        });
    }

    function rememberLookupError(
        index: number,
        errorText: string
    )
    {
        setLookupErrorByIndex(function (current)
        {
            return {
                ...current,
                [index]: errorText
            };
        });
    }

    function schedulePlaceLookup(
        index: number,
        queryText: string
    )
    {
        let existingTimerId = lookupTimerByIndexRef.current[index];
        if (existingTimerId !== undefined)
        {
            window.clearTimeout(existingTimerId);
        }
        let trimmed = queryText.trim();
        if (trimmed.length < 2)
        {
            rememberSuggestions(index, []);
            rememberLookupError(index, "");
            return;
        }
        lookupTimerByIndexRef.current[index] = window.setTimeout(function ()
        {
            let serial = (lookupSerialByIndexRef.current[index] ?? 0) + 1;
            lookupSerialByIndexRef.current[index] = serial;
            props.onLookupPlace(trimmed).then(function (placeArray)
            {
                if (lookupSerialByIndexRef.current[index] !== serial)
                {
                    return;
                }
                rememberSuggestions(index, placeArray);
                rememberLookupError(
                    index,
                    placeArray.length === 0 ? "Nenhum lugar com esse nome." : ""
                );
            }).catch(function (error: unknown)
            {
                if (lookupSerialByIndexRef.current[index] !== serial)
                {
                    return;
                }
                rememberSuggestions(index, []);
                rememberLookupError(
                    index,
                    error instanceof Error ? error.message : "Não busquei o lugar."
                );
            });
        }, 350);
    }

    return (
        <section className="filters" aria-label="Lista de filtros">
            <p className="hint">
                Comece com 1 e adicione até {MAX_FILTER_COUNT}. A mesa de {SUGGESTION_WINDOW} divide igualmente entre os ativos.
            </p>
            <p className="field-help degree-glossary">
                1º grau já é sua conexão e não entra na busca. 2º grau tem pelo menos uma conexão em comum. 3º grau não tem conexão em comum.
            </p>
            <div className="filter-list">
                {filterArray.map(function (filter, index)
                {
                    let priorityNumber = index + 1;
                    let todayKeyword = props.todayKeywordByBucket[filter.quotaBucket] ?? null;
                    let suggestionArray = suggestionByIndex[index] ?? [];
                    let lookupErrorText = lookupErrorByIndex[index] ?? "";
                    let shareCount = 0;
                    if (filter.enabled)
                    {
                        shareCount = shareForIndex(enabledCount, enabledIndex);
                        enabledIndex += 1;
                    }
                    return (
                        <article
                            className={filter.enabled ? "filter-card" : "filter-card is-off"}
                            key={filter.quotaBucket}
                        >
                            <div className="filter-head">
                                <span className="priority-index" aria-hidden="true">{priorityNumber}</span>
                                <span className="position-name">Filtro {priorityNumber}</span>
                                <label className="check is-inline">
                                    <input
                                        type="checkbox"
                                        checked={filter.enabled}
                                        disabled={props.disabled}
                                        onChange={function (event)
                                        {
                                            emit(index, {
                                                enabled: event.currentTarget.checked
                                            });
                                        }}
                                    />
                                    Ativo
                                </label>
                            </div>
                            {filter.enabled
                                ? (
                                    <p className="today-keyword">
                                        Na mesa: {shareCount} de {SUGGESTION_WINDOW}
                                    </p>
                                )
                                : null}
                            <label className="field-label" htmlFor={`filter-title-${index}`}>
                                Título
                            </label>
                            <p className="field-help" id={`filter-title-help-${index}`}>
                                Nome só seu, para reconhecer este filtro. Não entra na busca do LinkedIn.
                            </p>
                            <input
                                id={`filter-title-${index}`}
                                type="text"
                                aria-describedby={`filter-title-help-${index}`}
                                value={filter.label}
                                maxLength={LABEL_LIMIT}
                                disabled={props.disabled}
                                placeholder="Ex.: Recrutador tech BR"
                                onChange={function (event)
                                {
                                    emit(index, {
                                        label: event.currentTarget.value
                                    });
                                }}
                            />
                            <label className="field-label" htmlFor={`filter-role-${index}`}>
                                Cargos
                            </label>
                            <p className="field-help" id={`filter-role-help-${index}`}>
                                Escolha um modelo para acrescentar uma linha nos termos. Dá para escolher vários.
                            </p>
                            <select
                                id={`filter-role-${index}`}
                                aria-describedby={`filter-role-help-${index}`}
                                value=""
                                disabled={props.disabled}
                                onChange={function (event)
                                {
                                    let keywordText = event.currentTarget.value;
                                    if (keywordText.length === 0)
                                    {
                                        return;
                                    }
                                    emit(index, {
                                        keywordText: appendKeywordLine(filter.keywordText, keywordText)
                                    });
                                }}
                            >
                                <option value="">Adicionar cargo…</option>
                                {ROLE_TEMPLATE_GROUP_ARRAY.map(function (group)
                                {
                                    return (
                                        <optgroup label={group.groupName} key={group.groupName}>
                                            {group.templateArray.map(function (template)
                                            {
                                                return (
                                                    <option value={template.keywordText} key={template.keywordText}>
                                                        {template.label}
                                                    </option>
                                                );
                                            })}
                                        </optgroup>
                                    );
                                })}
                            </select>
                            <label className="field-label" htmlFor={`filter-terms-${index}`}>
                                Termos
                            </label>
                            <p className="field-help" id={`filter-terms-help-${index}`}>
                                O que o LinkedIn pesquisa. Um termo por linha. Cada dia a busca usa a linha seguinte.
                            </p>
                            <textarea
                                id={`filter-terms-${index}`}
                                aria-describedby={`filter-terms-help-${index}`}
                                value={filter.keywordText}
                                maxLength={KEYWORD_LIMIT}
                                rows={4}
                                disabled={props.disabled}
                                placeholder={"Tech Recruiter\nTalent Acquisition"}
                                onChange={function (event)
                                {
                                    emit(index, {
                                        keywordText: event.currentTarget.value
                                    });
                                }}
                            />
                            {todayKeyword !== null && todayKeyword.length > 0
                                ? (
                                    <p className="today-keyword">
                                        Busca de hoje, {filter.searchMode === "exact" ? "exata" : "aproximada"}: {todayKeyword}
                                    </p>
                                )
                                : null}
                            <p className="field-label" id={`filter-search-label-${index}`}>
                                Busca
                            </p>
                            <div
                                className="degree-options search-mode"
                                role="radiogroup"
                                aria-labelledby={`filter-search-label-${index}`}
                            >
                                {SEARCH_CHOICE_ARRAY.map(function (choice)
                                {
                                    let selected = filter.searchMode === choice.searchMode;
                                    return (
                                        <label
                                            className={selected ? "degree-option is-selected" : "degree-option"}
                                            key={choice.searchMode}
                                        >
                                            <input
                                                type="radio"
                                                name={`search-${filter.quotaBucket}`}
                                                value={choice.searchMode}
                                                checked={selected}
                                                disabled={props.disabled}
                                                onChange={function ()
                                                {
                                                    emit(index, {
                                                        searchMode: choice.searchMode
                                                    });
                                                }}
                                            />
                                            <span className="degree-copy">
                                                <strong>{choice.label}</strong>
                                                <span>{choice.detail}</span>
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                            <label className="place-field">
                                <span>Onde</span>
                                <select
                                    aria-label={`Onde buscar o filtro ${priorityNumber}`}
                                    value={filter.placeCode}
                                    disabled={props.disabled}
                                    onChange={function (event)
                                    {
                                        emit(index, {
                                            placeCode: event.currentTarget.value as FilterPlaceCode
                                        });
                                    }}
                                >
                                    {PLACE_DEFINITION_ARRAY.map(function (place)
                                    {
                                        return (
                                            <option value={place.placeCode} key={place.placeCode}>
                                                {place.label}
                                            </option>
                                        );
                                    })}
                                </select>
                            </label>
                            {filter.placeCode === "custom"
                                ? (
                                    <div className="custom-place">
                                        <label className="field-label" htmlFor={`filter-place-${index}`}>
                                            Lugar
                                        </label>
                                        <p className="field-help" id={`filter-place-help-${index}`}>
                                            Digite e escolha um lugar da lista do LinkedIn. A busca usa o código desse lugar.
                                        </p>
                                        <input
                                            id={`filter-place-${index}`}
                                            type="text"
                                            aria-describedby={`filter-place-help-${index}`}
                                            value={filter.customPlaceName}
                                            maxLength={80}
                                            disabled={props.disabled}
                                            placeholder="Ex.: Lisboa"
                                            onChange={function (event)
                                            {
                                                let placeName = event.currentTarget.value;
                                                emit(index, {
                                                    customPlaceName: placeName,
                                                    customGeoUrn: ""
                                                });
                                                schedulePlaceLookup(index, placeName);
                                            }}
                                        />
                                        {filter.customGeoUrn.length > 0
                                            ? <p className="today-keyword">Lugar confirmado no LinkedIn.</p>
                                            : null}
                                        {lookupErrorText.length > 0
                                            ? <p className="field-help">{lookupErrorText}</p>
                                            : null}
                                        {suggestionArray.length > 0
                                            ? (
                                                <div className="place-suggestion-list">
                                                    {suggestionArray.map(function (suggestion)
                                                    {
                                                        return (
                                                            <button
                                                                type="button"
                                                                className="place-suggestion"
                                                                key={suggestion.geoUrn}
                                                                disabled={props.disabled}
                                                                onClick={function ()
                                                                {
                                                                    emit(index, {
                                                                        customPlaceName: suggestion.label,
                                                                        customGeoUrn: suggestion.geoUrn
                                                                    });
                                                                    rememberSuggestions(index, []);
                                                                    rememberLookupError(index, "");
                                                                }}
                                                            >
                                                                {suggestion.label}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            )
                                            : null}
                                    </div>
                                )
                                : null}
                            <p className="field-label" id={`filter-degree-label-${index}`}>
                                Grau
                            </p>
                            <div
                                className="degree-options"
                                role="radiogroup"
                                aria-labelledby={`filter-degree-label-${index}`}
                            >
                                {DEGREE_CHOICE_ARRAY.map(function (choice)
                                {
                                    let selected = filter.degreeCode === choice.degreeCode;
                                    return (
                                        <label
                                            className={selected ? "degree-option is-selected" : "degree-option"}
                                            key={choice.degreeCode}
                                        >
                                            <input
                                                type="radio"
                                                name={`degree-${filter.quotaBucket}`}
                                                value={choice.degreeCode}
                                                checked={selected}
                                                disabled={props.disabled}
                                                onChange={function ()
                                                {
                                                    emit(index, {
                                                        degreeCode: choice.degreeCode
                                                    });
                                                }}
                                            />
                                            <span className="degree-copy">
                                                <strong>{choice.label}</strong>
                                                <span>{choice.detail}</span>
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                            <label className="check is-block">
                                <input
                                    type="checkbox"
                                    checked={filter.requireRecentActivity}
                                    disabled={props.disabled}
                                    onChange={function (event)
                                    {
                                        emit(index, {
                                            requireRecentActivity: event.currentTarget.checked
                                        });
                                    }}
                                />
                                Ativo recentemente
                            </label>
                            <p className="field-help">
                                A busca pede quem publicou no LinkedIn nos últimos 30 dias. Um card parado há meses fica de fora.
                            </p>
                            {filterArray.length > 1
                                ? (
                                    <button
                                        type="button"
                                        className="skip is-wide"
                                        disabled={props.disabled}
                                        onClick={function ()
                                        {
                                            props.onRemove(index);
                                        }}
                                    >
                                        Remover filtro
                                    </button>
                                )
                                : null}
                        </article>
                    );
                })}
            </div>
            <p className="footnote">
                Salvo na hora. Com {enabledCount || 1} filtro{enabledCount === 1 ? "" : "s"} ativo{enabledCount === 1 ? "" : "s"}, cada um leva {enabledCount > 0 ? shareForIndex(enabledCount, 0) : 0} lugar{shareForIndex(enabledCount || 1, 0) === 1 ? "" : "es"} na mesa de {SUGGESTION_WINDOW}.
            </p>
        </section>
    );
}
