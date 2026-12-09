// -- IMPORTS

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

const TECH_RECRUITER_PATTERN = /tech recruiter|technical recruiter|talent acquisition|recrutador de ti|tech talent|it recruiter|recrutador tech|talent partner/i;

const RECRUITER_SIGNAL_PATTERN = /recruiter|recrutador|recruitment|recrutamento|\btalent\b/i;

const GENERIC_HR_PATTERN = /recursos humanos|human resources|\bhrbp\b|hr generalist|generalista de rh|business partner|people partner|departamento pessoal/i;

const ENGINEER_TITLE_PATTERN = /desenvolvedor|desenvolvedora|software engineer|full[\s-]?stack|tech lead|engenheir[oa] de software|backend|front[\s-]?end/i;

const SENIORITY_PATTERN = /pleno|s[eê]nior|senior|tech lead|staff|principal|especialista/i;

const DISCARD_PATTERN = /estagi[aá]ri|intern\b|trainee|j[uú]nior|\bjunior\b|\bjr\b\.?|comercial|vendedor|sales executive|account executive|mentoria|mentor de carreira|career coach|curso de/i;

const ABROAD_SIGNAL_PATTERN = /latam|latin america|am[eé]rica latina|nearshore|remote|remoto/i;

const BRAZIL_LOCATION_PATTERN = /brasil|brazil|s[aã]o paulo|rio de janeiro|belo horizonte|curitiba|porto alegre|florian[oó]polis|recife|bras[ií]lia|campinas/i;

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
    return `${card.personName} ${card.headlineText} ${card.locationText}`;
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

export function findDiscardReason(card: BucketedCard): string | null
{
    let text = readCardText(card);
    if (DISCARD_PATTERN.test(text))
    {
        return "Fora do perfil: júnior, estágio, comercial ou mentoria.";
    }

    if (card.quotaBucket === "engineer")
    {
        if (RECRUITER_SIGNAL_PATTERN.test(card.headlineText) || GENERIC_HR_PATTERN.test(card.headlineText))
        {
            return "Headline de recrutamento ou RH.";
        }
        if (!ENGINEER_TITLE_PATTERN.test(card.headlineText))
        {
            return "Sem cargo de engenharia.";
        }
        if (!SENIORITY_PATTERN.test(card.headlineText))
        {
            return "Sem senioridade de pleno, sênior ou tech lead.";
        }
        if (countStackHits(text, false) === 0)
        {
            return "Sem interseção de stack.";
        }
        if (isThirdDegreeOrMore(card.degreeText))
        {
            return "Engenharia fica restrita a 2º grau.";
        }
        if (!BRAZIL_LOCATION_PATTERN.test(card.locationText) && !BRAZIL_LOCATION_PATTERN.test(card.headlineText))
        {
            return "Engenharia fica restrita ao Brasil.";
        }
        return null;
    }

    if (!RECRUITER_SIGNAL_PATTERN.test(text))
    {
        return "Sem sinal de recrutamento.";
    }

    if (card.quotaBucket === "recruiterBr")
    {
        if (!BRAZIL_LOCATION_PATTERN.test(card.locationText) && !BRAZIL_LOCATION_PATTERN.test(card.headlineText))
        {
            return "Recrutador sem sinal de Brasil.";
        }
        return null;
    }

    let hasAbroadSignal = ABROAD_SIGNAL_PATTERN.test(text);
    let locatedInBrazil = BRAZIL_LOCATION_PATTERN.test(card.locationText);
    if (locatedInBrazil && !hasAbroadSignal)
    {
        return "Parece recrutador no Brasil, não fora.";
    }
    if (!hasAbroadSignal && !/brazil|brasil/i.test(text))
    {
        return "Sem sinal de LATAM, Brazil, nearshore ou remote.";
    }
    return null;
}

// ~~

export function computeScore(card: BucketedCard): number
{
    let text = readCardText(card);
    let includeJava = card.quotaBucket !== "engineer";
    let stackHitCount = countStackHits(text, includeJava);
    let stackPoints = stackHitCount * 2;
    if (stackPoints > 8)
    {
        stackPoints = 8;
    }

    let score = stackPoints;
    if (TECH_RECRUITER_PATTERN.test(text))
    {
        score += 5;
    }
    else if (RECRUITER_SIGNAL_PATTERN.test(text))
    {
        score += 2;
    }
    if (GENERIC_HR_PATTERN.test(text))
    {
        score -= 5;
    }
    if (hasKnownCompany(text))
    {
        score += 3;
    }
    if (card.quotaBucket !== "recruiterAbroad" && BRAZIL_LOCATION_PATTERN.test(text))
    {
        score += 2;
    }
    if (isSecondDegree(card.degreeText))
    {
        score += 2;
    }
    if (card.quotaBucket === "engineer" && SENIORITY_PATTERN.test(card.headlineText))
    {
        score += 2;
    }
    if (card.quotaBucket === "recruiterAbroad" && ABROAD_SIGNAL_PATTERN.test(text))
    {
        score += 3;
    }
    return score;
}

// ~~

export function scoreCard(card: BucketedCard): ScoredCard
{
    let discardReason = findDiscardReason(card);
    let score = discardReason === null ? computeScore(card) : 0;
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
        searchUrl: card.searchUrl,
        quotaBucket: card.quotaBucket,
        score: score,
        discardReason: discardReason
    };
}
