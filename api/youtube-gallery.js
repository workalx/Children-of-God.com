import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { resolveChannel, YoutubeError } from '../server/youtube-feed.js';
import { youtubeGallery } from '../server/youtube-gallery.js';
import { isPreview, previewFirebaseConfig } from '../server/preview-firebase.js';

function firebase() {
  if (getApps().length) return getApps()[0];
  const account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || 'null');
  if (isPreview()) {
    const config = previewFirebaseConfig(process.env.FIREBASE_PREVIEW_WEB_CONFIG);
    if (!config || config.projectId !== account?.project_id) throw new YoutubeError('galleryUnavailable', 503);
  }
  return initializeApp({
    credential: cert(account),
  });
}

function bearer(req) {
  return /^Bearer (\S+)$/.exec(req.headers.authorization || '')?.[1];
}

async function requireAdmin(req, app, db) {
  const token = bearer(req);
  if (!token) throw new YoutubeError('unauthorized', 401);
  let user;
  try { user = await getAuth(app).verifyIdToken(token, true); }
  catch { throw new YoutubeError('unauthorized', 401); }
  if (!(await db.doc('admins/' + user.uid).get()).exists) throw new YoutubeError('forbidden', 403);
}

export async function handleGallery(req, res, mode) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'methodNotAllowed' });
  }
  try {
    if (mode === 'cron' && (req.method !== 'GET' || !process.env.CRON_SECRET ||
        bearer(req) !== process.env.CRON_SECRET)) throw new YoutubeError('unauthorized', 401);
    if ((req.method === 'POST' || mode === 'admin') && !bearer(req)) {
      throw new YoutubeError('unauthorized', 401);
    }

    const app = firebase();
    const db = getFirestore(app);
    const gallery = youtubeGallery(db);
    if (mode === 'cron') {
      const result = await gallery.sync();
      return res.status(result.status === 'syncFailed' ? 502 : 200).json(result);
    }
    if (mode === 'admin' || req.method === 'POST') {
      await requireAdmin(req, app, db);
      if (req.method === 'GET') {
        const { channelId = '' } = await gallery.config();
        return res.json({ channelId });
      }
      const body = req.body;
      if (body?.action === 'save') {
        const channelId = await resolveChannel(body.channel, { key: process.env.YOUTUBE_DATA_API_KEY });
        await gallery.saveChannel(channelId);
        return res.json({ channelId });
      }
      if (body?.action === 'sync') return res.json(await gallery.sync({ force: true }));
      throw new YoutubeError('invalidAction', 400);
    }

    try { await gallery.sync(); }
    catch (error) { console.warn('YouTube gallery refresh failed', error.name); }
    return res.json({ videos: await gallery.list() });
  } catch (error) {
    if (error instanceof YoutubeError) return res.status(error.status).json({ error: error.code });
    console.error('YouTube gallery request failed', error.name);
    return res.status(503).json({ error: 'galleryUnavailable' });
  }
}

export default function handler(req, res) {
  const mode = new URL(req.url, 'http://localhost').searchParams.get('mode') === 'admin' ? 'admin' : 'public';
  return handleGallery(req, res, mode);
}
