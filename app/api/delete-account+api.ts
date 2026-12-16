import { createClient } from '@supabase/supabase-js';

const RECEIPT_IMAGES_BUCKET = 'receipt-images';

function getBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

export async function DELETE(request: Request) {
  try {
    const token = getBearerToken(request);
    if (!token) {
      return Response.json({ error: 'Missing or invalid Authorization header.' }, { status: 401 });
    }

    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseKey || !serviceRoleKey) {
      return Response.json({ error: 'Server Supabase configuration is missing.' }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData.user) {
      return Response.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const userId = authData.user.id;
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Clean up all user objects in the private receipt-images bucket.
    while (true) {
      const { data: files, error: listError } = await supabaseAdmin.storage
        .from(RECEIPT_IMAGES_BUCKET)
        .list(userId, { limit: 100 });

      if (listError) {
        return Response.json(
          { error: 'Failed to list receipt images for cleanup.', details: listError.message },
          { status: 500 },
        );
      }

      if (!files || files.length === 0) {
        break;
      }

      const paths = files.map((file) => `${userId}/${file.name}`);
      const { error: removeError } = await supabaseAdmin.storage
        .from(RECEIPT_IMAGES_BUCKET)
        .remove(paths);

      if (removeError) {
        return Response.json(
          { error: 'Failed to delete receipt images.', details: removeError.message },
          { status: 500 },
        );
      }

      if (files.length < 100) {
        break;
      }
    }

    const { error: deleteUserError } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (deleteUserError) {
      return Response.json(
        { error: 'Failed to delete user account.', details: deleteUserError.message },
        { status: 500 },
      );
    }

    return Response.json({ success: true }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error.';
    return Response.json({ error: message }, { status: 500 });
  }
}
