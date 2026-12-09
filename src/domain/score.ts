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

const TECH_RECRUITER_PATTERN = /tech recruiter|technical recruiter|talent acquisition|recrutador de ti|recrutador tech|tech talent|it recruiter|talent partner/i;

const RECRUITER_SIGNAL_PATTERN = /recruiter|recrutador|recruitment|recrutamento|\btalent\b/i;

const GENERIC_HR_PATTERN = /recursos humanos|human resources|\bhrbp\b|hr generalist|generalista de rh|business partner|people partner|departamento pessoal/i;

const TECH_LEADER_TITLE_PATTERN = /\bcto\b|chief technology|tech(?:nology)? manager|engineering manager|head of engineering|head of technology|head of tech|\bvp\b.? engineering|vice president of engineering|diretor(?:a)? de tecnologia|diretor(?:a)? de engenharia|gerente de tecnologia|gerente de engenharia|tech lead|technical lead|l[ií]der t[eé]cnico|engineering director|director of engineering/i;

const IC_ENGINEER_PATTERN = /software engineer|desenvolvedor|desenvolvedora|engenheir[oa] de software|full[\s-]?stack developer|backend developer|frontend developer|front-end developer/i;

const BRAZIL_GEO_URN = "106057199";

const DISCARD_PATTERN = /estagi[aá]ri|intern\b|trainee|j[uú]nior|\bjunior\b|\bjr\b\.?|comercial|vendedor|sales executive|account executive|mentoria|mentor de carreira|career coach|curso de/i;

const ABROAD_SIGNAL_PATTERN = /latam|latin america|am[eé]rica latina|nearshore|remote|remoto/i;

const SAO_PAULO_NEARBY_PATTERN = /osasco|guarulhos|santo andr[eé]|s[aã]o bernardo|s[aã]o caetano|diadema|mau[aá]|barueri|alphaville|carapicu[ií]ba|tabo[aã]o|cotia|emba[uú]|mogi|suzano|itaquaquecetuba|\bpo[aá]\b|ferraz|ribeir[aã]o pires|santos|campinas|jundia[ií]|s[aã]o jos[eé] dos campos|abc paulista|grande s[aã]o paulo/i;

const BRAZIL_LOCATION_PATTERN = /brasil|brazil|s[aã]o paulo|rio de janeiro|belo horizonte|curitiba|porto alegre|florian[oó]polis|recife|bras[ií]lia|campinas/i;

const HIRING_SIGNAL_PATTERN = /hiring|contratando|we're hiring|estamos contratando|actively hiring|open roles|vagas abertas|recruiting for|looking for (?:engineers?|developers?)/i;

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

function locationPriorityPoints(card: BucketedCard): number
{
    if (card.quotaBucket === "recruiterAbroad")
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
    if (BRAZIL_LOCATION_PATTERN.test(card.locationText) || BRAZIL_LOCATION_PATTERN.test(card.headlineText))
    {
        return 2;
    }
    return 0;
}

// ~~

export function findDiscardReason(card: BucketedCard): string | null
{
    let text = readCardText(card);
    if (DISCARD_PATTERN.test(card.headlineText))
    {
        return "Fora do perfil: júnior, estágio, comercial ou mentoria.";
    }

    if (card.quotaBucket === "techLeader")
    {
        if (RECRUITER_SIGNAL_PATTERN.test(card.headlineText) || GENERIC_HR_PATTERN.test(card.headlineText))
        {
            return "Headline de recrutamento ou RH.";
        }
        if (!TECH_LEADER_TITLE_PATTERN.test(card.headlineText))
        {
            if (IC_ENGINEER_PATTERN.test(card.headlineText))
            {
                return "Perfil de IC, não de liderança.";
            }
            return "Sem cargo de liderança tech (CTO, Tech Lead, EM, Head…).";
        }
        if (isThirdDegreeOrMore(card.degreeText))
        {
            return "Liderança fica restrita a 2º grau.";
        }
        if (!hasBrazilSignal(card))
        {
            return "Liderança fica restrita ao Brasil.";
        }
        return null;
    }

    if (!RECRUITER_SIGNAL_PATTERN.test(text))
    {
        return "Sem sinal de recrutamento.";
    }

    if (card.quotaBucket === "recruiterBr")
    {
        if (!hasBrazilSignal(card))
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
    let includeJava = card.quotaBucket !== "techLeader";
    let stackHitCount = countStackHits(text, includeJava);
    let stackPoints = stackHitCount * 2;
    if (stackPoints > 8)
    {
        stackPoints = 8;
    }

    let score = 0;
    if (card.quotaBucket === "techLeader")
    {
        score += 6;
        score += Math.min(4, stackPoints);
    }
    else
    {
        score += stackPoints;
        if (TECH_RECRUITER_PATTERN.test(text))
        {
            score += 6;
        }
        else if (RECRUITER_SIGNAL_PATTERN.test(text))
        {
            score += 2;
        }
    }

    if (GENERIC_HR_PATTERN.test(text))
    {
        score -= 5;
    }
    if (hasKnownCompany(text))
    {
        score += 3;
    }
    score += locationPriorityPoints(card);
    if (isSecondDegree(card.degreeText))
    {
        score += 2;
    }
    if (hasHiringSignal(card))
    {
        score += 8;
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
        insightText: card.insightText,
        searchUrl: card.searchUrl,
        quotaBucket: card.quotaBucket,
        score: score,
        discardReason: discardReason
    };
}
