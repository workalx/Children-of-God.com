import assert from 'node:assert/strict';
import test from 'node:test';
import handler from '../api/youtube-gallery.js';
import cron from '../api/youtube-cron.js';
import { fetchFeed, parseFeed, resolveChannel } from '../server/youtube-feed.js';
import { youtubeGallery } from '../server/youtube-gallery.js';

const channel = 'UC' + 'a'.repeat(22);
const otherChannel = 'UC' + 'b'.repeat(22);
const first = 'abcdefghijk';
const second = '12345678901';
const third = '12345678902';

function rss(ids, channelId = channel) {
  return `<?xml version="1.0" encoding="UTF-8"?>
    <feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015">
      <yt:channelId>${channelId}</yt:channelId>
      ${ids.map(([id, day]) => `<entry>
        <yt:videoId>${id}</yt:videoId><yt:channelId>${channelId}</yt:channelId>
        <title>Музика &amp; спів</title><author><name>Діти Божі</name></author>
        <published>2026-01-${day}T12:00:00+00:00</published>
      </entry>`).join('')}
    </feed>`;
}

function memoryDb() {
  const data = new Map();
  const snapshot = path => ({ exists: data.has(path), data: () => data.get(path) });
  const doc = path => ({ path, get: async () => snapshot(path) });
  let queue = Promise.resolve();
  return {
    doc,
    collection: name => ({
      doc: id => doc(name + '/' + id),
      orderBy: () => ({ get: async () => ({
        docs: [...data.keys()].filter(key => key.startsWith(name + '/')).map(snapshot)
          .sort((a, b) => b.data().publishedAt.localeCompare(a.data().publishedAt)),
      }) }),
    }),
    runTransaction(fn) {
      const result = queue.then(async () => {
        const writes = [];
        const get = ref => snapshot(ref.path);
        const output = await fn({
          get, getAll: (...refs) => refs.map(get),
          set: (ref, value) => writes.push(() => data.set(ref.path, value)),
          update: (ref, value) => writes.push(() => data.set(ref.path, { ...data.get(ref.path), ...value })),
          create: (ref, value) => writes.push(() => {
            assert.equal(data.has(ref.path), false);
            data.set(ref.path, value);
          }),
        });
        writes.forEach(write => write());
        return output;
      });
      queue = result.catch(() => {});
      return result;
    },
  };
}

test('validates channel input and resolves handles only through the official API', async () => {
  assert.equal(await resolveChannel(channel), channel);
  assert.equal(await resolveChannel(`https://www.youtube.com/channel/${channel}/videos?x=1`), channel);
  await assert.rejects(resolveChannel(`https://www.youtube.com.evil.example/channel/${channel}`), { code: 'invalidChannel' });
  await assert.rejects(resolveChannel('https://www.youtube.com/@handle'), { code: 'channelKeyRequired' });
  assert.equal(await resolveChannel('https://www.youtube.com/@handle', {
    key: 'test-key',
    fetcher: async url => {
      assert.equal(url.origin, 'https://www.googleapis.com');
      assert.equal(url.searchParams.get('forHandle'), '@handle');
      return Response.json({ items: [{ id: channel }] });
    },
  }), channel);
});

test('reads RSS metadata, decodes entities and refuses malformed or mismatched feeds', async () => {
  const feed = rss([[first, '01'], [first, '01']]);
  const result = await fetchFeed(channel, async (url, options) => {
    assert.equal(url, `https://www.youtube.com/xml/feeds/videos.xml?channel_id=${channel}`);
    assert.equal(options.redirect, 'error');
    return new Response(feed);
  });
  assert.deepEqual(result, [{
    id: first, title: 'Музика & спів', publishedAt: '2026-01-01T12:00:00.000Z',
    channelId: channel, channelName: 'Діти Божі', channelUrl: 'https://www.youtube.com/channel/' + channel,
    url: 'https://www.youtube.com/watch?v=' + first, thumb: 'https://i.ytimg.com/vi/' + first + '/hqdefault.jpg',
  }]);
  assert.throws(() => parseFeed(feed, otherChannel));
  assert.throws(() => parseFeed(feed.replace('</feed>', ''), channel));
  assert.throws(() => parseFeed(feed.replace('<feed', '<!DOCTYPE feed><feed'), channel));
  const entryOnly = feed.replace(`<yt:channelId>${channel}</yt:channelId>`, '');
  assert.equal(parseFeed(entryOnly, channel).length, 1);
  assert.deepEqual(parseFeed(`<feed xmlns="http://www.w3.org/2005/Atom">
    <link rel="self" href="https://www.youtube.com/xml/feeds/videos.xml?channel_id=${channel}"/>
  </feed>`, channel), []);
  assert.throws(() => parseFeed('<feed xmlns="http://www.w3.org/2005/Atom"/>', channel));
  await assert.rejects(fetchFeed(channel, async () => new Response(null, { status: 503 })));
});

test('imports the first feed, serializes visits, adds only new IDs and retains the archive on failure', async () => {
  let time = 0;
  let checks = 0;
  let entries = [[first, '01'], [second, '02']];
  const gallery = youtubeGallery(memoryDb(), {
    now: () => time,
    loadFeed: async id => {
      checks++;
      if (!entries) throw new Error('network');
      return parseFeed(rss(entries, id), id);
    },
  });
  assert.deepEqual(await gallery.sync(), { status: 'noChannel' });
  await gallery.saveChannel(channel);
  const results = await Promise.all([gallery.sync(), gallery.sync()]);
  assert.equal(results.find(result => result.status === 'synced').added, 2);
  assert.equal(checks, 1);
  assert.equal((await gallery.sync()).status, 'cached');

  entries = [[second, '05'], [third, '03']];
  time += 15 * 60 * 1000;
  assert.deepEqual(await gallery.sync(), { status: 'synced', added: 1 });
  assert.deepEqual(await gallery.sync({ force: true }), { status: 'synced', added: 0 });
  assert.deepEqual((await gallery.list()).map(v => v.id), [third, second, first]);
  assert.equal((await gallery.list())[1].publishedAt, '2026-01-02T12:00:00.000Z');

  entries = null;
  time += 15 * 60 * 1000;
  assert.equal((await gallery.sync()).status, 'syncFailed');
  assert.equal((await gallery.sync()).status, 'cached');
  await assert.rejects(gallery.sync({ force: true }), { code: 'syncFailed' });
  assert.equal((await gallery.list()).length, 3);
});

test('discards an in-flight feed if the administrator changes channels', async () => {
  let respond;
  let started;
  const reading = new Promise(resolve => { started = resolve; });
  const gallery = youtubeGallery(memoryDb(), {
    loadFeed: id => new Promise(resolve => {
      respond = () => resolve(parseFeed(rss([[first, '01']], id), id));
      started();
    }),
  });
  await gallery.saveChannel(channel);
  const oldSync = gallery.sync();
  await reading;
  await gallery.saveChannel(otherChannel);
  respond();
  assert.equal((await oldSync).status, 'superseded');
  assert.deepEqual(await gallery.list(), []);
});

test('rejects unauthorized administrative and cron calls before accessing Firebase', async () => {
  for (const [run, method, url] of [
    [handler, 'POST', '/api/youtube-gallery'],
    [handler, 'GET', '/api/youtube-gallery?mode=admin'],
    [cron, 'GET', '/api/youtube-cron'],
  ]) {
    const res = {
      setHeader() {},
      status(code) { this.statusCode = code; return this; },
      json(body) { return body; },
    };
    assert.deepEqual(await run({ method, url, headers: {} }, res), { error: 'unauthorized' });
    assert.equal(res.statusCode, 401);
  }
});
