const ALLOWED_LANGS = new Set(['bn', 'en']);

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rawLang = typeof req.query.lang === 'string' ? req.query.lang.trim().toLowerCase() : 'bn';
  const lang = ALLOWED_LANGS.has(rawLang) ? rawLang : 'bn';
  const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  if (!rawQuery) {
    return res.status(400).json({ error: 'Missing q query parameter' });
  }

  const text = rawQuery.slice(0, 200);
  const clients = ['tw-ob', 'gtx'];

  for (const client of clients) {
    const upstreamUrl =
      `https://translate.googleapis.com/translate_tts` +
      `?ie=UTF-8&client=${client}&tl=${encodeURIComponent(lang)}&q=${encodeURIComponent(text)}`;

    try {
      const upstream = await fetch(upstreamUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'audio/mpeg, audio/*;q=0.9, */*;q=0.8',
        },
        referrerPolicy: 'no-referrer',
      });

      if (!upstream.ok) {
        continue;
      }

      const arrayBuffer = await upstream.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      if (buffer.length === 0) {
        continue;
      }

      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.status(200).send(buffer);
    } catch {
      // Try next upstream client
    }
  }

  return res.status(502).json({ error: 'Unable to synthesize TTS audio' });
};
