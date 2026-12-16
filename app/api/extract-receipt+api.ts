import { createClient } from '@supabase/supabase-js';
import { ExtractedReceiptSchema } from '../../domain/schemas';

const OPEN_PRICES_BASE_URL =
  process.env.OPEN_PRICES_API_URL || 'https://prices.openfoodfacts.org/api/v1';

interface OpenPricesProofResponse {
  id?: number;
  location_osm_id?: number;
  location_osm_type?: string;
  date?: string;
  currency?: string;
}

interface OpenPricesReceiptItem {
  id?: number;
  predicted_name?: string;
  product_name?: string;
  price?: number;
  quantity?: number;
}

interface OpenPricesReceiptItemsResponse {
  items?: OpenPricesReceiptItem[];
}

function getBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

async function extractImageBlob(
  request: Request,
): Promise<{ blob: Blob; filename: string } | { error: string; status: number }> {
  const contentType = request.headers.get('content-type') ?? '';

  if (contentType.includes('multipart/form-data')) {
    const formData = (await request.formData()) as unknown as {
      get(name: string): Blob | string | null;
    };
    const file = formData.get('image');
    if (!file || typeof file === 'string') {
      return { error: 'Missing "image" file in form data.', status: 400 };
    }
    if (file.size === 0) {
      return { error: 'Uploaded image is empty.', status: 400 };
    }
    return { blob: file, filename: 'receipt.jpg' };
  }

  if (contentType.includes('application/json')) {
    const body = (await request.json()) as { imageBase64?: unknown; mimeType?: unknown };
    if (typeof body.imageBase64 !== 'string' || body.imageBase64.length === 0) {
      return { error: 'Missing "imageBase64" in JSON body.', status: 400 };
    }
    const base64Data = body.imageBase64.includes(',')
      ? body.imageBase64.split(',')[1]
      : body.imageBase64;
    const binary = atob(base64Data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const mimeType =
      typeof body.mimeType === 'string' && body.mimeType.length > 0 ? body.mimeType : 'image/jpeg';
    return { blob: new Blob([bytes], { type: mimeType }), filename: 'receipt.jpg' };
  }

  return {
    error: 'Unsupported Content-Type. Use multipart/form-data or application/json.',
    status: 415,
  };
}

export async function POST(request: Request) {
  try {
    const token = getBearerToken(request);
    if (!token) {
      return Response.json({ error: 'Missing or invalid Authorization header.' }, { status: 401 });
    }

    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !supabaseKey) {
      return Response.json({ error: 'Server Supabase configuration is missing.' }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData.user) {
      return Response.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const openPricesToken =
      request.headers.get('x-open-prices-token') || process.env.OPEN_PRICES_TOKEN;
    if (!openPricesToken) {
      return Response.json(
        { error: 'Open Prices token is not configured (OPEN_PRICES_TOKEN missing).' },
        { status: 500 },
      );
    }

    const imageResult = await extractImageBlob(request);
    if ('error' in imageResult) {
      return Response.json({ error: imageResult.error }, { status: imageResult.status });
    }

    const uploadForm = new FormData();
    uploadForm.append('file', imageResult.blob, imageResult.filename);
    uploadForm.append('type', 'RECEIPT');
    uploadForm.append('ready_for_price_tag_validation', 'false');

    const proofResponse = await fetch(`${OPEN_PRICES_BASE_URL}/proofs/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openPricesToken}`,
      },
      body: uploadForm,
    });

    if (!proofResponse.ok) {
      const errText = await proofResponse.text();
      return Response.json(
        { error: 'Open Prices proof upload failed.', details: errText },
        { status: 502 },
      );
    }

    const proof = (await proofResponse.json()) as OpenPricesProofResponse;
    if (!proof.id) {
      return Response.json(
        { error: 'Open Prices proof upload did not return a proof ID.' },
        { status: 502 },
      );
    }

    const itemsResponse = await fetch(
      `${OPEN_PRICES_BASE_URL}/receipt-items?proof_id=${encodeURIComponent(String(proof.id))}&page=1&size=100`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${openPricesToken}`,
        },
      },
    );

    if (!itemsResponse.ok) {
      const errText = await itemsResponse.text();
      return Response.json(
        { error: 'Failed to fetch extracted receipt items from Open Prices.', details: errText },
        { status: 502 },
      );
    }

    const itemsData = (await itemsResponse.json()) as OpenPricesReceiptItemsResponse;
    const rawItems = Array.isArray(itemsData.items) ? itemsData.items : [];

    const normalized = {
      purchaseDate: proof.date ?? undefined,
      currency: proof.currency || 'EUR',
      items: rawItems
        .map((item) => {
          const rawName = (item.product_name || item.predicted_name || '').trim();
          const quantity = typeof item.quantity === 'number' && item.quantity > 0 ? item.quantity : 1;
          const unitPrice = typeof item.price === 'number' && item.price >= 0 ? item.price : undefined;
          return {
            rawName,
            quantity,
            unitPrice,
            totalPrice: unitPrice !== undefined ? Number((unitPrice * quantity).toFixed(2)) : undefined,
          };
        })
        .filter((item) => item.rawName.length > 0),
    };

    const validated = ExtractedReceiptSchema.safeParse(normalized);
    if (!validated.success) {
      return Response.json(
        {
          error: 'Extracted receipt failed schema validation.',
          issues: validated.error.flatten(),
        },
        { status: 422 },
      );
    }

    return Response.json(
      {
        proofId: proof.id,
        receipt: validated.data,
      },
      { status: 200 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error.';
    return Response.json({ error: message }, { status: 500 });
  }
}
