export type LotQrData = {
  canonicalId: string;
  lotCode: string;
  qrPayload: string;
  sig: string;
};

export type QrVerificationResult = {
  valid: boolean;
  reason?:
    | 'empty'
    | 'invalid_format'
    | 'wrong_order'
    | 'invalid_signature'
    | 'weight_mismatch';
  lotCode?: string;
  parsedId?: string;
  parsedKg?: number;
  parsedCrop?: string;
};

/**
 * Normalizes order/trip IDs across Farmer (`f-b-...`), Rider (`rt-f-b-...`),
 * and Buyer (`b-...`) into one canonical order key.
 */
export function getCanonicalOrderKey(id: string): string {
  return id.trim().replace(/^rt-f-/, '').replace(/^rt-/, '').replace(/^f-/, '');
}

/**
 * Deterministic 8-hex FNV-1a verification signature for a lot.
 */
export function computeLotSignature(canonicalId: string, kg: number): string {
  const input = `ANKUR|${canonicalId}|${Math.max(0, Math.round(kg))}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

export function generateLotQrData(params: {
  orderId: string;
  crop: string;
  kg: number;
}): LotQrData {
  const canonicalId = getCanonicalOrderKey(params.orderId);
  const safeKg = Math.max(1, Math.round(params.kg));
  const sig = computeLotSignature(canonicalId, safeKg);
  const shortOrder = canonicalId.slice(-4).toUpperCase().padStart(4, '0');
  const lotCode = `ANK-${shortOrder}-${sig.slice(0, 4)}`;
  const encodedCrop = encodeURIComponent(params.crop.trim() || 'Produce');
  const qrPayload = `ankur://lot?id=${encodeURIComponent(
    canonicalId
  )}&code=${encodeURIComponent(lotCode)}&crop=${encodedCrop}&kg=${safeKg}&sig=${sig}`;

  return {
    canonicalId,
    lotCode,
    qrPayload,
    sig,
  };
}

function parseQueryParams(query: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of query.split('&')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = decodeURIComponent(part.slice(0, idx)).trim();
    const v = decodeURIComponent(part.slice(idx + 1)).trim();
    if (k) out[k] = v;
  }
  return out;
}

/**
 * Verifies either a full scanned QR URI (`ankur://lot?...`), a JSON string,
 * or a human-readable Lot Code (`ANK-XXXX-YYYY`) against the expected order.
 */
export function verifyLotQrInput(
  rawInput: string,
  expected: { orderId: string; kg: number }
): QrVerificationResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: false, reason: 'empty' };
  }

  const expectedData = generateLotQrData({
    orderId: expected.orderId,
    crop: 'Produce',
    kg: expected.kg,
  });

  // 1. Short lot code format: ANK-XXXX-YYYY
  if (/^ANK-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(trimmed)) {
    const normalized = trimmed.toUpperCase();
    const [, orderPart, sigPart] = normalized.split('-');
    const expectedOrderPart = expectedData.lotCode.split('-')[1];
    if (orderPart !== expectedOrderPart) {
      return { valid: false, reason: 'wrong_order', lotCode: normalized };
    }
    if (sigPart !== expectedData.sig.slice(0, 4)) {
      return { valid: false, reason: 'invalid_signature', lotCode: normalized };
    }
    return {
      valid: true,
      lotCode: normalized,
      parsedId: expectedData.canonicalId,
      parsedKg: expected.kg,
    };
  }

  // 2. URI format: ankur://lot?id=...&code=...&crop=...&kg=...&sig=...
  if (trimmed.toLowerCase().startsWith('ankur://lot?')) {
    const q = trimmed.slice('ankur://lot?'.length);
    const params = parseQueryParams(q);
    if (!params.id || !params.sig || !params.kg) {
      return { valid: false, reason: 'invalid_format' };
    }
    const parsedId = getCanonicalOrderKey(params.id);
    const parsedKg = parseInt(params.kg, 10);
    if (parsedId !== expectedData.canonicalId) {
      return {
        valid: false,
        reason: 'wrong_order',
        parsedId,
        lotCode: params.code,
      };
    }
    if (!Number.isFinite(parsedKg) || parsedKg !== Math.round(expected.kg)) {
      return {
        valid: false,
        reason: 'weight_mismatch',
        parsedId,
        parsedKg,
        lotCode: params.code,
      };
    }
    const recomputedSig = computeLotSignature(parsedId, parsedKg);
    if (params.sig.toUpperCase() !== recomputedSig) {
      return {
        valid: false,
        reason: 'invalid_signature',
        parsedId,
        parsedKg,
        lotCode: params.code,
      };
    }
    return {
      valid: true,
      lotCode: params.code || expectedData.lotCode,
      parsedId,
      parsedKg,
      parsedCrop: params.crop,
    };
  }

  // 3. JSON payload fallback
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        id?: string;
        code?: string;
        kg?: number;
        sig?: string;
        crop?: string;
      };
      if (!parsed.id || !parsed.sig || typeof parsed.kg !== 'number') {
        return { valid: false, reason: 'invalid_format' };
      }
      const parsedId = getCanonicalOrderKey(parsed.id);
      if (parsedId !== expectedData.canonicalId) {
        return { valid: false, reason: 'wrong_order', parsedId };
      }
      const recomputedSig = computeLotSignature(parsedId, parsed.kg);
      if (parsed.sig.toUpperCase() !== recomputedSig) {
        return { valid: false, reason: 'invalid_signature', parsedId };
      }
      return {
        valid: true,
        lotCode: parsed.code || expectedData.lotCode,
        parsedId,
        parsedKg: parsed.kg,
        parsedCrop: parsed.crop,
      };
    } catch {
      return { valid: false, reason: 'invalid_format' };
    }
  }

  return { valid: false, reason: 'invalid_format' };
}
