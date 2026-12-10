// -- IMPORTS

import type { FilterOption } from "../domain/filters";
import type { FilterPlaceCode } from "../domain/filters";
import type { QuotaBucket } from "../domain/types";

// -- TYPES

type FilterFormProps = {
    filterArray: FilterOption[];
    todayKeywordByBucket: Record<QuotaBucket, string | null>;
    disabled: boolean;
    onChange: (filterArray: FilterOption[]) => void;
};

// -- CONSTANTS

const LABEL_LIMIT = 48;
const KEYWORD_LIMIT = 1500;

// -- FUNCTIONS

function replaceFilter(
    filterArray: FilterOption[],
    index: number,
    patch: Pick<FilterOption, "label" | "keywordText" | "placeCode" | "secondDegreeOnly">
): FilterOption[]
{
    let nextArray = filterArray.slice();
    let current = filterArray[index];
    nextArray[index] = {
        quotaBucket: current.quotaBucket,
        label: patch.label,
        keywordText: patch.keywordText,
        placeCode: patch.placeCode,
        secondDegreeOnly: patch.secondDegreeOnly
    };
    return nextArray;
}

// ~~

export function FilterForm(props: FilterFormProps)
{
    let filterArray = props.filterArray;

    function emit(
        index: number,
        patch: Pick<FilterOption, "label" | "keywordText" | "placeCode" | "secondDegreeOnly">
    )
    {
        props.onChange(replaceFilter(filterArray, index, patch));
    }

    return (
        <section className="filters" aria-label="Posições">
            <p className="hint">
                Três buscas, da mais importante para a menos. Um termo por linha; a busca do dia gira nessa lista.
            </p>
            <div className="filter-list">
                {filterArray.map(function (filter, index)
                {
                    let priorityNumber = index + 1;
                    let todayKeyword = props.todayKeywordByBucket[filter.quotaBucket];
                    return (
                        <article className="filter-card" key={filter.quotaBucket}>
                            <div className="filter-head">
                                <span className="priority-index" aria-hidden="true">{priorityNumber}</span>
                                <input
                                    type="text"
                                    aria-label={`Nome da prioridade ${priorityNumber}`}
                                    value={filter.label}
                                    maxLength={LABEL_LIMIT}
                                    disabled={props.disabled}
                                    placeholder="Nome do filtro"
                                    onChange={function (event)
                                    {
                                        emit(index, {
                                            label: event.currentTarget.value,
                                            keywordText: filter.keywordText,
                                            placeCode: filter.placeCode,
                                            secondDegreeOnly: filter.secondDegreeOnly
                                        });
                                    }}
                                />
                            </div>
                            {todayKeyword !== null && todayKeyword.length > 0
                                ? <p className="today-keyword">Busca de hoje: {todayKeyword}</p>
                                : null}
                            <label className="field-label" htmlFor={`filter-terms-${index}`}>
                                Termos
                            </label>
                            <textarea
                                id={`filter-terms-${index}`}
                                value={filter.keywordText}
                                maxLength={KEYWORD_LIMIT}
                                rows={3}
                                disabled={props.disabled}
                                placeholder="Um termo por linha"
                                onChange={function (event)
                                {
                                    emit(index, {
                                        label: filter.label,
                                        keywordText: event.currentTarget.value,
                                        placeCode: filter.placeCode,
                                        secondDegreeOnly: filter.secondDegreeOnly
                                    });
                                }}
                            />
                            <div className="filter-controls">
                                <label className="place-field">
                                    <span>Onde</span>
                                    <select
                                        aria-label={`Onde buscar a prioridade ${priorityNumber}`}
                                        value={filter.placeCode}
                                        disabled={props.disabled}
                                        onChange={function (event)
                                        {
                                            let placeCode = event.currentTarget.value as FilterPlaceCode;
                                            emit(index, {
                                                label: filter.label,
                                                keywordText: filter.keywordText,
                                                placeCode: placeCode,
                                                secondDegreeOnly: filter.secondDegreeOnly
                                            });
                                        }}
                                    >
                                        <option value="brazil">Brasil</option>
                                        <option value="outsideBrazil">Fora do Brasil</option>
                                        <option value="any">Qualquer lugar</option>
                                    </select>
                                </label>
                                <label className="check">
                                    <input
                                        type="checkbox"
                                        checked={filter.secondDegreeOnly}
                                        disabled={props.disabled}
                                        onChange={function (event)
                                        {
                                            emit(index, {
                                                label: filter.label,
                                                keywordText: filter.keywordText,
                                                placeCode: filter.placeCode,
                                                secondDegreeOnly: event.currentTarget.checked
                                            });
                                        }}
                                    />
                                    Só 2º grau
                                </label>
                            </div>
                        </article>
                    );
                })}
            </div>
            <p className="footnote">A próxima busca em Sugestões usa o que está salvo aqui.</p>
        </section>
    );
}
