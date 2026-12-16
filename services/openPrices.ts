const OPEN_PRICES_BASE_URL = 'https://prices.openfoodfacts.org/api/v1';

export interface OpenPriceRecord {
  id: number;
  product_code: string;
  price: number;
  currency: string;
  location_osm_id?: number;
  location_osm_type?: string;
  date?: string;
}

export async function fetchPricesForBarcode(
  barcode: string,
  limit = 10,
  signal?: AbortSignal
): Promise<OpenPriceRecord[]> {
  const cleanBarcode = barcode.trim();
  if (!cleanBarcode) return [];

  const params = new URLSearchParams({
    product_code: cleanBarcode,
    size: String(limit),
  });

  const response = await fetch(`${OPEN_PRICES_BASE_URL}/prices?${params.toString()}`, {
    signal,
  });

  if (!response.ok) {
    throw new Error(`Open Prices request failed (${response.status})`);
  }

  const data = (await response.json()) as { items?: OpenPriceRecord[] };
  return Array.isArray(data.items) ? data.items : [];
}
