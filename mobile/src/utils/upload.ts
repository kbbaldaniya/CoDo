import { cloudinaryConfig } from '../firebase/app';
import { ApiError } from '../api/client';

/**
 * Photos go to Cloudinary's free tier (Firebase Storage needs the paid plan).
 * Uses an *unsigned upload preset*, so no secret key lives in the app; see
 * FIREBASE_SETUP.md for the two-minute setup. Returns the photo's https URL.
 */
export async function uploadImage(base64Jpeg: string, folder: 'tasks' | 'profiles' | 'groups') {
  const { cloudName, uploadPreset } = cloudinaryConfig;
  if (!cloudName || !uploadPreset) {
    throw new ApiError('Photo uploads are not set up yet.', 'UPLOADS_DISABLED', 503);
  }

  const form = new FormData();
  form.append('file', `data:image/jpeg;base64,${base64Jpeg}`);
  form.append('upload_preset', uploadPreset);
  form.append('folder', `codo/${folder}`);

  let response: Response;
  try {
    response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: 'POST',
      body: form,
    });
  } catch {
    throw ApiError.network();
  }
  const body = (await response.json().catch(() => null)) as
    | { secure_url?: string; error?: { message?: string } }
    | null;
  if (!response.ok || !body?.secure_url) {
    throw new ApiError(
      body?.error?.message ?? 'The photo could not be uploaded. Please try again.',
      'UPLOAD_FAILED',
      response.status || 500,
    );
  }
  return body.secure_url;
}
