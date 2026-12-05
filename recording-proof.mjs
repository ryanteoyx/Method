import { randomBytes } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

const TWO_HOURS = 2 * 60 * 60 * 1000;

function invalidProof(message) {
  return Object.assign(new Error(message), { http: 422 });
}

/**
 * The browser receives a random handle. Evidence stays on the server that
 * analyzed the video, alongside the app's in-memory review sessions.
 */
export function createRecordingProofStore({ ttlMs = TWO_HOURS, maxEntries = 256, now = Date.now } = {}) {
  if (!Number.isFinite(ttlMs) || ttlMs <= 0 || !Number.isSafeInteger(maxEntries) || maxEntries < 1) {
    throw new TypeError('Invalid recording proof limits.');
  }
  const entries = new Map();

  function issue(analysis) {
    if (analysis?.source !== 'gemini-video' || !/^[a-f0-9]{64}$/.test(analysis.media_sha256 || '') ||
        !Array.isArray(analysis.observations) || typeof analysis.applicableToDemo !== 'boolean') {
      throw new Error('A completed video analysis is required.');
    }
    const created = now();
    for (const [key, entry] of entries) {
      if (entry.expiresAt > created) break;
      entries.delete(key);
    }
    if (entries.size >= maxEntries) entries.delete(entries.keys().next().value);
    const key = randomBytes(32).toString('base64url');
    entries.set(key, { expiresAt: created + ttlMs, analysis: structuredClone(analysis) });
    return key;
  }

  function lookup(key, claims = {}) {
    const entry = (typeof key === 'string' && key.length === 43) ? entries.get(key) : undefined;
    if (!entry || entry.expiresAt <= now()) {
      if (entry) entries.delete(key);
      throw invalidProof('This recording verification is missing or expired. Analyze the clip again.');
    }
    const { analysis } = entry;
    if (!analysis.applicableToDemo || !analysis.observations.length) {
      throw invalidProof('This recording has its own procedure. Its evidence does not match the sample invoice pilot.');
    }
    if ((Object.hasOwn(claims, 'observations') && !isDeepStrictEqual(claims.observations, analysis.observations)) ||
        (Object.hasOwn(claims, 'applicableToDemo') && claims.applicableToDemo !== analysis.applicableToDemo)) {
      throw invalidProof('The submitted evidence differs from this recording analysis. Analyze the clip again.');
    }
    return structuredClone(analysis);
  }

  return { issue, lookup };
}

const recordingProofs = createRecordingProofStore();
export const issueRecordingProof = recordingProofs.issue;
export const lookupRecordingProof = recordingProofs.lookup;
