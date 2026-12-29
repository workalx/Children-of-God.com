import { SaxesParser } from 'saxes';

const channelPattern = /^UC[A-Za-z0-9_-]{22}$/;
const videoPattern = /^[A-Za-z0-9_-]{11}$/;
const youtube = 'https://www.youtube.com';
const atom = 'http://www.w3.org/2005/Atom';
const yt = 'http://www.youtube.com/xml/schemas/2015';

export class YoutubeError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export async function resolveChannel(value, { key, fetcher = fetch } = {}) {
  if (typeof value !== 'string' || value.length > 512) throw new YoutubeError('invalidChannel', 400);
  value = value.trim();
  if (channelPattern.test(value)) return value;

  let url;
  try { url = new URL(value); } catch {}
  if (!url || url.protocol !== 'https:' || url.port || url.username || url.password ||
      !['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) {
    throw new YoutubeError('invalidChannel', 400);
  }
  const path = url.pathname.match(/^\/(channel\/[^/]+|@[^/]+|user\/[^/]+)(?:\/(?:featured|videos|shorts|streams|playlists|community|about))?\/?$/)?.[1];
  if (!path) throw new YoutubeError('invalidChannel', 400);
  if (path.startsWith('channel/')) {
    const id = path.slice(8);
    if (channelPattern.test(id)) return id;
    throw new YoutubeError('invalidChannel', 400);
  }
  if (!key) throw new YoutubeError('channelKeyRequired', 400);
  let name;
  try { name = decodeURIComponent(path.startsWith('@') ? path : path.slice(5)); } catch {}
  if (!name || !/^[\p{L}\p{M}\p{N}@_.·-]{1,101}$/u.test(name)) throw new YoutubeError('invalidChannel', 400);
  const api = new URL('https://www.googleapis.com/youtube/v3/channels');
  api.searchParams.set('part', 'id');
  api.searchParams.set(path.startsWith('@') ? 'forHandle' : 'forUsername', name);
  api.searchParams.set('key', key);
  try {
    const response = await fetcher(api, { redirect: 'error', signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error();
    const id = (await response.json()).items?.[0]?.id;
    if (channelPattern.test(id || '')) return id;
  } catch {
    throw new YoutubeError('channelLookupFailed', 502);
  }
  throw new YoutubeError('channelNotFound', 400);
}

export function parseFeed(xml, channelId) {
  const parser = new SaxesParser({ xmlns: true });
  const stack = [];
  const entries = [];
  let entry;
  let feedId;
  let selfChannelId;
  let validRoot = false;
  const is = (tag, uri, name) => tag?.uri === uri && tag.local === name;

  parser.on('doctype', () => { throw new Error('Unexpected DOCTYPE'); });
  parser.on('opentag', tag => {
    stack.push({ ...tag, text: '' });
    if (stack.length === 1) validRoot = is(tag, atom, 'feed');
    if (stack.length === 2 && is(tag, atom, 'entry')) entry = {};
  });
  const append = value => { if (stack.length) stack.at(-1).text += value; };
  parser.on('text', append);
  parser.on('cdata', append);
  parser.on('closetag', () => {
    const depth = stack.length;
    const tag = stack.pop();
    const value = tag.text.trim();
    if (depth === 2 && is(tag, yt, 'channelId')) feedId = value;
    if (depth === 2 && is(tag, atom, 'link') && tag.attributes.rel?.value === 'self') {
      try {
        const self = new URL(tag.attributes.href?.value);
        if (self.origin === youtube && self.pathname === '/xml/feeds/videos.xml') {
          selfChannelId = self.searchParams.get('channel_id');
        }
      } catch {}
    }
    if (!entry) return;
    if (depth === 3 && is(tag, yt, 'videoId')) entry.id = value;
    if (depth === 3 && is(tag, yt, 'channelId')) entry.channelId = value;
    if (depth === 3 && is(tag, atom, 'title')) entry.title = value;
    if (depth === 3 && is(tag, atom, 'published')) entry.publishedAt = value;
    if (depth === 4 && is(stack.at(-1), atom, 'author') && is(tag, atom, 'name')) entry.channelName = value;
    if (depth === 2) {
      const { id, title, publishedAt, channelName } = entry;
      const date = Date.parse(publishedAt);
      if (videoPattern.test(id || '') && entry.channelId === channelId && title && channelName && Number.isFinite(date)) {
        entries.push({
          id, title, channelId, channelName, publishedAt: new Date(date).toISOString(),
          url: youtube + '/watch?v=' + id,
          channelUrl: youtube + '/channel/' + channelId,
          thumb: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg',
        });
      }
      entry = null;
    }
  });
  parser.write(xml).close();
  if (!validRoot || (feedId && feedId !== channelId) || (selfChannelId && selfChannelId !== channelId) ||
      (!entries.length && feedId !== channelId && selfChannelId !== channelId)) {
    throw new Error('Unexpected YouTube feed');
  }
  return [...new Map(entries.map(entry => [entry.id, entry])).values()];
}

export async function fetchFeed(channelId, fetcher = fetch) {
  if (!channelPattern.test(channelId)) throw new Error('Invalid stored channel ID');
  const response = await fetcher(youtube + '/xml/feeds/videos.xml?channel_id=' + channelId, {
    redirect: 'error', signal: AbortSignal.timeout(7000),
  });
  if (!response.ok || !response.body) throw new Error('YouTube RSS unavailable');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let xml = '';
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > 512 * 1024) throw new Error('YouTube RSS exceeded maximum size');
    xml += decoder.decode(chunk, { stream: true });
  }
  return parseFeed(xml + decoder.decode(), channelId);
}
