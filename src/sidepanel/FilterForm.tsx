// -- IMPORTS

import type { DegreeCode } from "../domain/filters";
import type { FilterOption } from "../domain/filters";
import type { FilterPlaceCode } from "../domain/filters";
import { PLACE_DEFINITION_ARRAY } from "../domain/filters";
import type { QuotaBucket } from "../domain/types";

// -- TYPES

type FilterFormProps = {
    filterArray: FilterOption[];
    todayKeywordByBucket: Record<QuotaBucket, string | null>;
    disabled: boolean;
    onChange: (filterArray: FilterOption[]) => void;
};

type FilterPatch = Pick<FilterOption, "label" | "keywordText" | "placeCode" | "degreeCode" | "enabled">;

type DegreeChoice = {
    degreeCode: DegreeCode;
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
        degreeCode: patch.degreeCode,
        enabled: patch.enabled
    };
    return nextArray;
}

// ~~

export function FilterForm(props: FilterFormProps)
{
    let filterArray = props.filterArray;

    function emit(
        index: number,
        patch: FilterPatch
    )
    {
        props.onChange(replaceFilter(filterArray, index, patch));
    }

    return (
        <section className="filters" aria-label="Posições">
            <p className="hint">
                Três posições, da mais importante para a menos. Só as ativas entram na mesa.
            </p>
            <p className="field-help degree-glossary">
                1º grau já é sua conexão e não entra na busca. 2º grau tem pelo menos uma conexão em comum. 3º grau não tem conexão em comum.
            </p>
            <div className="filter-list">
                {filterArray.map(function (filter, index)
                {
                    let priorityNumber = index + 1;
                    let todayKeyword = props.todayKeywordByBucket[filter.quotaBucket];
                    return (
                        <article
                            className={filter.enabled ? "filter-card" : "filter-card is-off"}
                            key={filter.quotaBucket}
                        >
                            <div className="filter-head">
                                <span className="priority-index" aria-hidden="true">{priorityNumber}</span>
                                <span className="position-name">Posição {priorityNumber}</span>
                                <label className="check is-inline">
                                    <input
                                        type="checkbox"
                                        checked={filter.enabled}
                                        disabled={props.disabled}
                                        onChange={function (event)
                                        {
                                            emit(index, {
                                                label: filter.label,
                                                keywordText: filter.keywordText,
                                                placeCode: filter.placeCode,
                                                degreeCode: filter.degreeCode,
                                                enabled: event.currentTarget.checked
                                            });
                                        }}
                                    />
                                    Ativa
                                </label>
                            </div>
                            <label className="field-label" htmlFor={`filter-title-${index}`}>
                                Título
                            </label>
                            <p className="field-help" id={`filter-title-help-${index}`}>
                                Nome só seu, para reconhecer esta posição. Não entra na busca do LinkedIn.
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
                                        label: event.currentTarget.value,
                                        keywordText: filter.keywordText,
                                        placeCode: filter.placeCode,
                                        degreeCode: filter.degreeCode,
                                        enabled: filter.enabled
                                    });
                                }}
                            />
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
                                        label: filter.label,
                                        keywordText: event.currentTarget.value,
                                        placeCode: filter.placeCode,
                                        degreeCode: filter.degreeCode,
                                        enabled: filter.enabled
                                    });
                                }}
                            />
                            {todayKeyword !== null && todayKeyword.length > 0
                                ? <p className="today-keyword">Busca de hoje: {todayKeyword}</p>
                                : null}
                            <label className="place-field">
                                <span>Onde</span>
                                <select
                                    aria-label={`Onde buscar a posição ${priorityNumber}`}
                                    value={filter.placeCode}
                                    disabled={props.disabled}
                                    onChange={function (event)
                                    {
                                        let placeCode = event.currentTarget.value as FilterPlaceCode;
                                        emit(index, {
                                            label: filter.label,
                                            keywordText: filter.keywordText,
                                            placeCode: placeCode,
                                            degreeCode: filter.degreeCode,
                                            enabled: filter.enabled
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
                                                        label: filter.label,
                                                        keywordText: filter.keywordText,
                                                        placeCode: filter.placeCode,
                                                        degreeCode: choice.degreeCode,
                                                        enabled: filter.enabled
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
                        </article>
                    );
                })}
            </div>
            <p className="footnote">
                Salvo na hora. Se uma posição mudar, Atualizar sugestões troca a mesa mesmo com 5 pessoas, sem pulá-las.
            </p>
        </section>
    );
}
