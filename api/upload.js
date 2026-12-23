// Issues a short-lived, narrowly scoped token so the browser can upload a pitch deck
// straight to private storage (files are too large to pass through a function).
import { handleUpload } from '@vercel/blob/client';
import { send, body, sameOrigin, MAX_DECK_BYTES } from './_lib.js';

const OK_PATH = /^decks\/[a-z0-9]{16,40}\/[^\/\\]{1,120}\.(pdf|ppt|pptx)$/i;

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  if (!sameOrigin(req)) return send(res, 403, { error: 'Forbidden' });
  try {
    const json = await handleUpload({
      body: body(req),
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        if (!OK_PATH.test(pathname)) throw new Error('Invalid file name');
        return {
          allowedContentTypes: [
            'application/pdf',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          ],
          maximumSizeInBytes: MAX_DECK_BYTES,
          addRandomSuffix: false,
          allowOverwrite: false,
          validUntil: Date.now() + 15 * 60 * 1000,
        };
      },
    });
    return send(res, 200, json);
  } catch (e) {
    console.error(e);
    return send(res, 400, { error: 'Upload could not be started.' });
  }
}
