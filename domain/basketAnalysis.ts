import produceReference from './produceReference.json';
import type {
  BasketItem,
  BasketScoreSummary,
  GreenScoreGrade,
  NovaGroup,
  NutriScoreGrade,
} from './schemas';

export interface ProduceReferenceEntry {
  id: string;
  name: string;
  aliases: string[];
  nutriScore: NutriScoreGrade;
  novaGroup: NovaGroup;
  greenScore: GreenScoreGrade;
}

const PRODUCE_LIST = produceReference as ProduceReferenceEntry[];

const GRADE_TO_SCORE: Record<NutriScoreGrade, number> = {
  a: 5,
  b: 4,
  c: 3,
  d: 2,
  e: 1,
};

export function gradeToNumeric(grade: NutriScoreGrade | GreenScoreGrade): number {
  return GRADE_TO_SCORE[grade];
}

export function numericToGrade(value: number): NutriScoreGrade {
  if (value >= 4.5) return 'a';
  if (value >= 3.5) return 'b';
  if (value >= 2.5) return 'c';
  if (value >= 1.5) return 'd';
  return 'e';
}

export function normalizeProductName(rawName: string): string {
  return rawName
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchProduceItem(rawName: string): ProduceReferenceEntry | null {
  const normalized = normalizeProductName(rawName);
  if (!normalized) return null;

  for (const entry of PRODUCE_LIST) {
    for (const alias of entry.aliases) {
      const normalizedAlias = normalizeProductName(alias);
      if (
        normalized === normalizedAlias ||
        normalized.split(' ').includes(normalizedAlias)
      ) {
        return entry;
      }
    }
  }

  return null;
}

export function enrichItemWithProduce(item: BasketItem): BasketItem {
  if (item.matchSource !== 'unmatched' && (item.nutriScore || item.novaGroup || item.greenScore)) {
    return item;
  }

  const produce = matchProduceItem(item.rawName);
  if (!produce) {
    return item;
  }

  return {
    ...item,
    normalizedName: produce.name,
    nutriScore: item.nutriScore ?? produce.nutriScore,
    novaGroup: item.novaGroup ?? produce.novaGroup,
    greenScore: item.greenScore ?? produce.greenScore,
    matchSource: 'produce_reference',
    isProduce: true,
  };
}

export function analyzeBasket(items: BasketItem[]): BasketScoreSummary {
  const totalItems = items.length;

  const nutriScoreDistribution: Record<NutriScoreGrade, number> = {
    a: 0,
    b: 0,
    c: 0,
    d: 0,
    e: 0,
  };
  const novaDistribution: Record<'1' | '2' | '3' | '4', number> = {
    '1': 0,
    '2': 0,
    '3': 0,
    '4': 0,
  };
  const greenScoreDistribution: Record<GreenScoreGrade, number> = {
    a: 0,
    b: 0,
    c: 0,
    d: 0,
    e: 0,
  };

  let matchedItems = 0;
  let nutriSum = 0;
  let nutriWeight = 0;
  let novaSum = 0;
  let novaWeight = 0;
  let greenSum = 0;
  let greenWeight = 0;

  for (const item of items) {
    const weight = item.quantity > 0 ? item.quantity : 1;
    const hasAnyScore = Boolean(item.nutriScore || item.novaGroup || item.greenScore);
    if (hasAnyScore) {
      matchedItems += 1;
    }

    if (item.nutriScore) {
      nutriScoreDistribution[item.nutriScore] += 1;
      nutriSum += gradeToNumeric(item.nutriScore) * weight;
      nutriWeight += weight;
    }

    if (item.novaGroup) {
      const key = String(item.novaGroup) as '1' | '2' | '3' | '4';
      novaDistribution[key] += 1;
      novaSum += item.novaGroup * weight;
      novaWeight += weight;
    }

    if (item.greenScore) {
      greenScoreDistribution[item.greenScore] += 1;
      greenSum += gradeToNumeric(item.greenScore) * weight;
      greenWeight += weight;
    }
  }

  const nutriScoreAverage = nutriWeight > 0 ? Number((nutriSum / nutriWeight).toFixed(2)) : null;
  const novaAverage = novaWeight > 0 ? Number((novaSum / novaWeight).toFixed(2)) : null;
  const greenScoreAverage = greenWeight > 0 ? Number((greenSum / greenWeight).toFixed(2)) : null;

  const nutriScoreGrade = nutriScoreAverage !== null ? numericToGrade(nutriScoreAverage) : null;
  const greenScoreGrade = greenScoreAverage !== null ? numericToGrade(greenScoreAverage) : null;

  const overallScore = computeOverallScore(nutriScoreAverage, novaAverage, greenScoreAverage);

  return {
    totalItems,
    matchedItems,
    coverageRatio: totalItems > 0 ? Number((matchedItems / totalItems).toFixed(2)) : 0,
    nutriScoreAverage,
    nutriScoreGrade,
    novaAverage,
    greenScoreAverage,
    greenScoreGrade,
    nutriScoreDistribution,
    novaDistribution,
    greenScoreDistribution,
    overallScore,
  };
}

function computeOverallScore(
  nutriAvg: number | null,
  novaAvg: number | null,
  greenAvg: number | null
): number | null {
  const components: { score: number; weight: number }[] = [];

  if (nutriAvg !== null) {
    components.push({ score: ((nutriAvg - 1) / 4) * 100, weight: 0.45 });
  }
  if (novaAvg !== null) {
    components.push({ score: ((4 - novaAvg) / 3) * 100, weight: 0.3 });
  }
  if (greenAvg !== null) {
    components.push({ score: ((greenAvg - 1) / 4) * 100, weight: 0.25 });
  }

  if (components.length === 0) return null;

  const totalWeight = components.reduce((acc, c) => acc + c.weight, 0);
  const weightedSum = components.reduce((acc, c) => acc + c.score * c.weight, 0);

  return Math.round(weightedSum / totalWeight);
}
