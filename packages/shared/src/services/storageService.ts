import { getSupabaseClient } from '../auth/supabaseClient';
import { UserRole } from '../types';

export const PRODUCE_PHOTOS_BUCKET = 'produce-photos';

function inferMimeAndExt(uri: string): { contentType: string; ext: string } {
  const dataMatch = uri.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/i);
  if (dataMatch) {
    const mime = dataMatch[1].toLowerCase();
    const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
    return { contentType: mime, ext };
  }
  const lower = uri.toLowerCase();
  if (lower.endsWith('.png')) return { contentType: 'image/png', ext: 'png' };
  if (lower.endsWith('.webp')) return { contentType: 'image/webp', ext: 'webp' };
  return { contentType: 'image/jpeg', ext: 'jpg' };
}

/**
 * Uploads a local photo URI (`file://`, `content://`, `blob:`, or `data:image/...`)
 * to the Supabase Storage `produce-photos` bucket and returns its public URL.
 */
export async function uploadProducePhoto(
  role: UserRole,
  localUri: string,
  itemId: string
): Promise<string> {
  const trimmed = localUri.trim();
  if (!trimmed) {
    throw new Error('Empty photo URI');
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  const client = getSupabaseClient(role);
  if (!client) {
    throw new Error('Supabase is not configured');
  }

  const { contentType, ext } = inferMimeAndExt(trimmed);
  const response = await fetch(trimmed);
  const arrayBuffer = await response.arrayBuffer();

  const safeId = itemId.replace(/[^a-zA-Z0-9_-]/g, '');
  const objectPath = `${role}/${safeId}-${Date.now()}.${ext}`;

  const { error } = await client.storage
    .from(PRODUCE_PHOTOS_BUCKET)
    .upload(objectPath, arrayBuffer, {
      contentType,
      upsert: true,
    });
  if (error) {
    throw error;
  }

  const { data } = client.storage
    .from(PRODUCE_PHOTOS_BUCKET)
    .getPublicUrl(objectPath);

  return data.publicUrl;
}
