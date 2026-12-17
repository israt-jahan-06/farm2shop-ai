const DEFAULT_MODEL = 'gemini-2.5-flash';
const ALLOWED_MODELS = new Set([
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
]);

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.EXPO_PUBLIC_GEMINI_API_KEY ||
    ''
  ).trim();

  if (!apiKey) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server',
    });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const requestedModel =
    typeof body.model === 'string' && ALLOWED_MODELS.has(body.model.trim())
      ? body.model.trim()
      : DEFAULT_MODEL;

  const payload = {
    contents: Array.isArray(body.contents) ? body.contents : [],
    ...(body.systemInstruction ? { systemInstruction: body.systemInstruction } : {}),
    ...(body.tools ? { tools: body.tools } : {}),
    ...(body.generationConfig ? { generationConfig: body.generationConfig } : {}),
  };

  if (payload.contents.length === 0) {
    return res.status(400).json({ error: 'Missing contents array' });
  }

  const endpoint =
    `https://generativelanguage.googleapis.com/v1beta/models/` +
    `${encodeURIComponent(requestedModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      return res.status(upstream.status).json({
        error: data?.error?.message || `Gemini API returned ${upstream.status}`,
        details: data?.error || null,
      });
    }

    return res.status(200).json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Upstream request failed';
    return res.status(502).json({ error: message });
  }
};
