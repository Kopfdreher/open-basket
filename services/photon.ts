import type { ShopLocation } from '@/domain/schemas';

const PHOTON_BASE_URL = 'https://photon.komoot.io/api/';

interface PhotonFeature {
  geometry?: {
    coordinates?: [number, number];
  };
  properties?: {
    osm_id?: number;
    osm_type?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    postcode?: string;
    city?: string;
    country?: string;
  };
}

export async function searchShops(
  query: string,
  options?: { limit?: number; lat?: number; lon?: number; signal?: AbortSignal }
): Promise<ShopLocation[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  const params = new URLSearchParams({
    q: cleanQuery,
    limit: String(options?.limit ?? 8),
  });

  if (options?.lat !== undefined && options?.lon !== undefined) {
    params.set('lat', String(options.lat));
    params.set('lon', String(options.lon));
  }

  const response = await fetch(`${PHOTON_BASE_URL}?${params.toString()}`, {
    signal: options?.signal,
  });

  if (!response.ok) {
    throw new Error(`Photon shop search failed (${response.status})`);
  }

  const data = (await response.json()) as { features?: PhotonFeature[] };
  if (!Array.isArray(data.features)) {
    return [];
  }

  const results: ShopLocation[] = [];
  for (const feature of data.features) {
    const props = feature.properties;
    if (!props?.name) continue;

    const streetParts = [props.street, props.housenumber].filter(Boolean).join(' ');
    const addressParts = [streetParts, props.postcode, props.city].filter(Boolean);
    const coords = feature.geometry?.coordinates;

    results.push({
      name: props.name,
      osmId: props.osm_id !== undefined ? String(props.osm_id) : undefined,
      osmType: props.osm_type,
      address: addressParts.length > 0 ? addressParts.join(', ') : undefined,
      city: props.city,
      country: props.country,
      longitude: coords?.[0],
      latitude: coords?.[1],
    });
  }

  return results;
}
