import { randomUUID } from 'node:crypto';
import { fetchFeed, YoutubeError } from './youtube-feed.js';

const freshness = 15 * 60 * 1000;
const leaseDuration = 30 * 1000;

export function youtubeGallery(db, { loadFeed = fetchFeed, now = Date.now } = {}) {
  const settings = db.doc('siteSettings/youtubeGallery');
  const videos = db.collection('youtubeVideos');
  const config = async () => (await settings.get()).data() || {};

  async function saveChannel(channelId) {
    await db.runTransaction(async tx => {
      const previous = (await tx.get(settings)).data();
      if (previous?.channelId !== channelId) tx.set(settings, { channelId });
    });
  }

  async function sync({ force = false } = {}) {
    const token = randomUUID();
    // Most visits only need a read. The transaction arbitrates across Vercel instances.
    const skip = state => {
      if (!state?.channelId) return 'noChannel';
      if (state.leaseUntil > now()) return 'inProgress';
      if (!force && state.nextCheckAt > now()) return 'cached';
      return null;
    };
    const reason = skip(await config());
    if (reason) return { status: reason };
    const claim = await db.runTransaction(async tx => {
      const state = (await tx.get(settings)).data();
      const status = skip(state);
      if (status) return { status };
      tx.update(settings, { token, leaseUntil: now() + leaseDuration });
      return { channelId: state.channelId };
    });
    if (!claim.channelId) return claim;

    try {
      const batch = await loadFeed(claim.channelId);
      return await db.runTransaction(async tx => {
        const state = (await tx.get(settings)).data();
        if (state?.token !== token) return { status: 'superseded' };
        const refs = batch.map(video => videos.doc(video.id));
        const existing = refs.length ? await tx.getAll(...refs) : [];
        let added = 0;
        refs.forEach((ref, i) => {
          if (existing[i].exists) return;
          tx.create(ref, batch[i]);
          added++;
        });
        const checkedAt = now();
        tx.update(settings, { token: null, leaseUntil: 0, checkedAt, nextCheckAt: checkedAt + freshness });
        return { status: 'synced', added };
      });
    } catch (error) {
      await db.runTransaction(async tx => {
        const state = (await tx.get(settings)).data();
        if (state?.token === token) tx.update(settings, {
          token: null, leaseUntil: 0, nextCheckAt: now() + freshness,
        });
      });
      if (force) throw new YoutubeError('syncFailed', 502);
      console.warn('YouTube RSS synchronization failed', error.name);
      return { status: 'syncFailed' };
    }
  }

  async function list() {
    return (await videos.orderBy('publishedAt', 'desc').get()).docs.map(doc => doc.data());
  }

  return { config, saveChannel, sync, list };
}
