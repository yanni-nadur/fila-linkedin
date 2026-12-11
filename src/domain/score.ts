// -- IMPORTS

import { getPlaceDefinition } from "./filters";
import { matchesFilterKeyword } from "./filters";
import type { FilterOption } from "./filters";
import type { FilterPlaceCode } from "./filters";
import type { BucketedCard } from "./types";
import type { ScoredCard } from "./types";

// -- CONSTANTS

export const MINIMUM_SCORE = 5;

const STACK_PATTERN_ARRAY: RegExp[] = [
    /\btypescript\b/i,
    /\bnext\.?js\b/i,
    /\bnode\.?js\b/i,
    /\bnodejs\b/i,
    /\bnode\b/i,
    /\breact\b/i,
    /\.net\b/i,
    /\bdotnet\b/i,
    /c#/i,
    /\bangular\b/i,
    /\baws\b/i
];

const JAVA_PATTERN = /\bjava\b/i;

const GENERIC_HR_PATTERN = /recursos humanos|human resources|\bhrbp\b|hr generalist|generalista de rh|business partner|people partner|departamento pessoal/i;

const BRAZIL_GEO_URN = "106057199";

const DISCARD_PATTERN = /estagi[aá]ri|intern\b|trainee|j[uú]nior|\bjunior\b|\bjr\b\.?|comercial|vendedor|sales executive|account executive|mentoria|mentor de carreira|career coach|curso de/i;

const ABROAD_SIGNAL_PATTERN = /latam|latin america|am[eé]rica latina|nearshore|remote|remoto/i;

const SAO_PAULO_NEARBY_PATTERN = /osasco|guarulhos|santo andr[eé]|s[aã]o bernardo|s[aã]o caetano|diadema|mau[aá]|barueri|alphaville|carapicu[ií]ba|tabo[aã]o|cotia|emba[uú]|mogi|suzano|itaquaquecetuba|\bpo[aá]\b|ferraz|ribeir[aã]o pires|santos|campinas|jundia[ií]|s[aã]o jos[eé] dos campos|abc paulista|grande s[aã]o paulo/i;

const BRAZIL_LOCATION_PATTERN = /brasil|brazil|s[aã]o paulo|rio de janeiro|belo horizonte|curitiba|porto alegre|florian[oó]polis|recife|bras[ií]lia|campinas/i;

const HIRING_SIGNAL_PATTERN = /hiring|contratando|we're hiring|estamos contratando|actively hiring|open roles|vagas abertas|recruiting for|looking for (?:engineers?|developers?)/i;

const RECENT_ACTIVITY_PATTERN = /posted|publicou|compartilhou|comentou|curtiu|shared a post|commented|reacted|\b(hoje|ontem|today|yesterday)\b|\b\d+\s+(hora|horas|hour|hours|dia|dias|day|days|semana|semanas|week|weeks|h|hr|sem)\b/i;

const STALE_ACTIVITY_PATTERN = /\b\d+\s+(ano|anos|year|years)\b|\b([2-9]|\d{2,})\s+(m[eê]s|meses|month|months)\b/i;

const COMPANY_PATTERN_ARRAY: RegExp[] = [
    /\bnubank\b/i,
    /\bifood\b/i,
    /mercado livre/i,
    /\binter\b/i,
    /\bstone\b/i,
    /ita[uú]/i,
    /\bxp\b/i,
    /quinto\s?andar/i,
    /\bdock\b/i,
    /\bebanx\b/i,
    /\bpicpay\b/i,
    /\bcreditas\b/i,
    /\bvtex\b/i,
    /\bwildlife\b/i,
    /\bwellhub\b/i,
    /\bhotmart\b/i,
    /\bci&t\b/i,
    /\btotvs\b/i
];

// -- FUNCTIONS

function readCardText(card: BucketedCard): string
{
    return `${card.personName} ${card.headlineText} ${card.locationText} ${card.insightText}`;
}

// ~~

function isFirstDegree(degreeText: string): boolean
{
    return /(?:^|[^0-9])1\s*(?:º|°|o|st)(?!\d)|primeiro/i.test(degreeText);
}

// ~~

function isSecondDegree(degreeText: string): boolean
{
    return /2\s*(º|°|o|nd)|segundo/i.test(degreeText);
}

// ~~

function isThirdDegreeOrMore(degreeText: string): boolean
{
    return /3\s*(º|°|o|rd)|terceiro|\b3rd\b/i.test(degreeText);
}

// ~~

function countStackHits(
    text: string,
    includeJava: boolean
): number
{
    let working = text;
    let hitCount = 0;
    for (let pattern of STACK_PATTERN_ARRAY)
    {
        if (pattern.test(working))
        {
            hitCount += 1;
            working = working.replace(pattern, " ");
        }
    }
    if (includeJava && JAVA_PATTERN.test(working))
    {
        hitCount += 1;
    }
    return hitCount;
}

// ~~

function hasKnownCompany(text: string): boolean
{
    for (let pattern of COMPANY_PATTERN_ARRAY)
    {
        if (pattern.test(text))
        {
            return true;
        }
    }
    return false;
}

// ~~

function searchTargetsBrazil(searchUrl: string): boolean
{
    return searchUrl.indexOf(BRAZIL_GEO_URN) !== -1;
}

// ~~

function hasBrazilSignal(card: BucketedCard): boolean
{
    return BRAZIL_LOCATION_PATTERN.test(card.locationText)
        || BRAZIL_LOCATION_PATTERN.test(card.headlineText)
        || searchTargetsBrazil(card.searchUrl);
}

// ~~

function hasHiringSignal(card: BucketedCard): boolean
{
    return HIRING_SIGNAL_PATTERN.test(card.headlineText)
        || HIRING_SIGNAL_PATTERN.test(card.insightText);
}

// ~~

export function isSaoPauloCapitalLocation(locationText: string): boolean
{
    let text = locationText.trim();
    if (text.length === 0)
    {
        return false;
    }
    if (SAO_PAULO_NEARBY_PATTERN.test(text))
    {
        return false;
    }
    if (/^s[aã]o paulo$/i.test(text))
    {
        return true;
    }
    return /s[aã]o paulo,\s*(s[aã]o paulo|brasil|brazil)\b/i.test(text);
}

// ~~

export function isSaoPauloNearbyLocation(locationText: string): boolean
{
    if (isSaoPauloCapitalLocation(locationText))
    {
        return false;
    }
    return SAO_PAULO_NEARBY_PATTERN.test(locationText)
        || /s[aã]o paulo/i.test(locationText);
}

// ~~

function isLocatedInBrazil(card: BucketedCard): boolean
{
    return BRAZIL_LOCATION_PATTERN.test(card.locationText)
        || BRAZIL_LOCATION_PATTERN.test(card.headlineText);
}

// ~~

function foldLocation(text: string): string
{
    return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// ~~

function locationContainsCustomPlace(
    locationText: string,
    placeName: string
): boolean
{
    let primary = placeName.split(",")[0] ?? placeName;
    let foldedPlace = foldLocation(primary).trim();
    if (foldedPlace.length < 3)
    {
        return false;
    }
    return foldLocation(locationText).indexOf(foldedPlace) !== -1;
}

// ~~

function hasRecentActivitySignal(card: BucketedCard): boolean
{
    return RECENT_ACTIVITY_PATTERN.test(card.insightText)
        || HIRING_SIGNAL_PATTERN.test(card.insightText)
        || HIRING_SIGNAL_PATTERN.test(card.headlineText);
}

// ~~

function hasStaleActivitySignal(insightText: string): boolean
{
    return STALE_ACTIVITY_PATTERN.test(insightText);
}

// ~~

function readPrimaryPlaceName(locationText: string): string
{
    let primary = locationText.split(",")[0] ?? "";
    return primary
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

// ~~

function matchesChosenCity(
    locationText: string,
    placeCode: FilterPlaceCode
): boolean
{
    if (placeCode === "saoPaulo")
    {
        return isSaoPauloCapitalLocation(locationText);
    }
    let place = getPlaceDefinition(placeCode);
    if (place.cityName === null)
    {
        return true;
    }
    return readPrimaryPlaceName(locationText) === place.cityName;
}

// ~~

function locationPriorityPoints(
    card: BucketedCard,
    filter: FilterOption
): number
{
    if (filter.placeCode !== "brazil")
    {
        return 0;
    }
    if (isSaoPauloCapitalLocation(card.locationText))
    {
        return 8;
    }
    if (isSaoPauloNearbyLocation(card.locationText))
    {
        return 4;
    }
    if (isLocatedInBrazil(card))
    {
        return 2;
    }
    return 0;
}

// ~~

export function findDiscardReason(
    card: BucketedCard,
    filter: FilterOption
): string | null
{
    let asksForDiscardedProfile = DISCARD_PATTERN.test(filter.keywordText);
    if (!asksForDiscardedProfile && DISCARD_PATTERN.test(card.headlineText))
    {
        return "Fora do perfil: júnior, estágio, comercial ou mentoria.";
    }

    if (filter.placeCode === "brazil" && !hasBrazilSignal(card))
    {
        return "Sem sinal de Brasil.";
    }
    if (filter.placeCode === "outsideBrazil" && isLocatedInBrazil(card))
    {
        return "Parece estar no Brasil.";
    }
    if (
        filter.placeCode === "custom"
        && filter.customGeoUrn.trim().length === 0
        && filter.customPlaceName.trim().length > 0
        && !locationContainsCustomPlace(card.locationText, filter.customPlaceName)
    )
    {
        return "Fora do lugar pedido.";
    }
    if (filter.requireRecentActivity && hasStaleActivitySignal(card.insightText))
    {
        return "Sem atividade recente.";
    }
    let place = getPlaceDefinition(filter.placeCode);
    if (place.cityName !== null && !matchesChosenCity(card.locationText, filter.placeCode))
    {
        return "Fora da cidade pedida.";
    }
    if (isFirstDegree(card.degreeText))
    {
        return "Já é 1º grau: essa pessoa já é sua conexão.";
    }
    if (filter.degreeCode === "second" && isThirdDegreeOrMore(card.degreeText))
    {
        return "Este filtro fica só no 2º grau.";
    }
    if (filter.degreeCode === "third" && isSecondDegree(card.degreeText))
    {
        return "Este filtro fica só no 3º grau.";
    }
    if (!matchesFilterKeyword(readCardText(card), filter.keywordText, filter.searchMode))
    {
        return "Não combina com o filtro.";
    }
    return null;
}

// ~~

export function computeScore(
    card: BucketedCard,
    filter: FilterOption
): number
{
    let text = readCardText(card);
    let stackHitCount = countStackHits(text, true);
    let stackPoints = stackHitCount * 2;
    if (stackPoints > 8)
    {
        stackPoints = 8;
    }

    let score = 6 + stackPoints;
    if (GENERIC_HR_PATTERN.test(text) && !GENERIC_HR_PATTERN.test(filter.keywordText))
    {
        score -= 5;
    }
    if (hasKnownCompany(text))
    {
        score += 3;
    }
    score += locationPriorityPoints(card, filter);
    if (isSecondDegree(card.degreeText))
    {
        score += 2;
    }
    if (hasHiringSignal(card))
    {
        score += 8;
    }
    if (filter.requireRecentActivity && hasRecentActivitySignal(card) && !hasHiringSignal(card))
    {
        score += 4;
    }
    if (filter.placeCode === "outsideBrazil" && ABROAD_SIGNAL_PATTERN.test(text))
    {
        score += 3;
    }
    return score;
}

// ~~

export function scoreCard(
    card: BucketedCard,
    filter: FilterOption
): ScoredCard
{
    let discardReason = findDiscardReason(card, filter);
    let score = discardReason === null ? computeScore(card, filter) : 0;
    if (discardReason === null && score < MINIMUM_SCORE)
    {
        discardReason = "Pontuação baixa para a cota.";
    }
    return {
        profileUrl: card.profileUrl,
        personName: card.personName,
        headlineText: card.headlineText,
        locationText: card.locationText,
        degreeText: card.degreeText,
        insightText: card.insightText,
        searchUrl: card.searchUrl,
        quotaBucket: card.quotaBucket,
        score: score,
        discardReason: discardReason
    };
}
