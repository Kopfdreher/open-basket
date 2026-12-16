import {
  GreenScoreGradeSchema,
  NovaGroupSchema,
  NutriScoreGradeSchema,
  type GreenScoreGrade,
  type NovaGroup,
  type NutriScoreGrade,
} from '@/domain/schemas';

const OFF_BASE_URL = 'https://world.openfoodfacts.org';
const USER_AGENT = 'OpenBasket/1.0 (https://github.com/open-basket)';

export interface OpenFoodFactsProduct {
  barcode: string;
  productName: string;
  brands?: string;
  imageUrl?: string;
  nutriScore?: NutriScoreGrade;
  novaGroup?: NovaGroup;
  greenScore?: GreenScoreGrade;
  categories?: string[];
}

interface RawOffProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  image_front_small_url?: string;
  image_url?: string;
  nutriscore_grade?: string;
  nova_group?: number;
  ecoscore_grade?: string;
  categories_tags?: string[];
}

function parseGrade<T extends NutriScoreGrade | GreenScoreGrade>(
  raw: string | undefined,
  schema: typeof NutriScoreGradeSchema | typeof GreenScoreGradeSchema
): T | undefined {
  if (!raw) return undefined;
  const normalized = raw.toLowerCase().trim();
  const parsed = schema.safeParse(normalized);
  return parsed.success ? (parsed.data as T) : undefined;
}

function parseNova(raw: number | undefined): NovaGroup | undefined {
  if (raw === undefined || raw === null) return undefined;
  const parsed = NovaGroupSchema.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
}

function mapRawProduct(raw: RawOffProduct, fallbackBarcode = ''): OpenFoodFactsProduct | null {
  const barcode = raw.code || fallbackBarcode;
  const productName = raw.product_name || raw.product_name_en;
  if (!barcode || !productName) return null;

  return {
    barcode,
    productName,
    brands: raw.brands || undefined,
    imageUrl: raw.image_front_small_url || raw.image_url || undefined,
    nutriScore: parseGrade<NutriScoreGrade>(raw.nutriscore_grade, NutriScoreGradeSchema),
    novaGroup: parseNova(raw.nova_group),
    greenScore: parseGrade<GreenScoreGrade>(raw.ecoscore_grade, GreenScoreGradeSchema),
    categories: raw.categories_tags,
  };
}

export async function fetchProductByBarcode(
  barcode: string,
  signal?: AbortSignal
): Promise<OpenFoodFactsProduct | null> {
  const cleanBarcode = barcode.trim();
  if (!cleanBarcode) return null;

  const url = `${OFF_BASE_URL}/api/v2/product/${encodeURIComponent(cleanBarcode)}.json?fields=code,product_name,product_name_en,brands,image_front_small_url,image_url,nutriscore_grade,nova_group,ecoscore_grade,categories_tags`;
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Open Food Facts request failed (${response.status})`);
  }

  const data = (await response.json()) as { status?: number; product?: RawOffProduct };
  if (data.status !== 1 || !data.product) {
    return null;
  }

  return mapRawProduct(data.product, cleanBarcode);
}

export async function searchProductsByName(
  query: string,
  pageSize = 10,
  signal?: AbortSignal
): Promise<OpenFoodFactsProduct[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  const params = new URLSearchParams({
    search_terms: cleanQuery,
    search_simple: '1',
    action: 'process',
    json: '1',
    page_size: String(pageSize),
    fields:
      'code,product_name,product_name_en,brands,image_front_small_url,image_url,nutriscore_grade,nova_group,ecoscore_grade,categories_tags',
  });

  const response = await fetch(`${OFF_BASE_URL}/cgi/search.pl?${params.toString()}`, {
    headers: { 'User-Agent': USER_AGENT },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Open Food Facts search failed (${response.status})`);
  }

  const data = (await response.json()) as { products?: RawOffProduct[] };
  if (!Array.isArray(data.products)) {
    return [];
  }

  return data.products
    .map((p) => mapRawProduct(p))
    .filter((p): p is OpenFoodFactsProduct => p !== null);
}
