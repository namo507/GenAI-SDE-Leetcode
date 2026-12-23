import assets from './generated-assets.mjs';
import faculty from '../data/faculty.json' with { type: 'json' };
import profile from '../data/profile.json' with { type: 'json' };
import programs from '../data/programs.json' with { type: 'json' };
import ranking from '../data/ranking.json' with { type: 'json' };
import { compileDraft, countWords, defaults, docTypes, matchesFor, starterState } from './model.mjs';
import { monitorStatus, readLimitedText, runSweep } from './watch.mjs';

const catalog = { faculty, profile, programs, ranking };
const encodedAssets = new Map(Object.entries(assets).map(([path, asset]) => [
  path,
  {
    contentType: asset.contentType,
    compressed: Uint8Array.fromBase64
      ? Uint8Array.fromBase64(asset.base64)
      : Uint8Array.from(atob(asset.base64), character => character.charCodeAt(0)),
  },
]));
const docs = new Set(docTypes.map(doc => doc.id));
const tones = new Set(['Direct', 'Scholarly', 'Reflective']);
const depths = new Set(['Concise', 'Balanced', 'Technical']);
const themes = new Set(['', ...profile.themes.map(theme => theme.id)]);
const evidenceIds = new Set(profile.evidence.map(item => item.id));
const publicTargetIds = new Set([...faculty, ...programs].map(item => item.id));
const polishFields = new Set(['targetId', 'type', 'tone', 'depth', 'priority', 'omit', 'limit']);
const model = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const securityHeaders = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex, nofollow',
};

function json(body, status = 200, extraHeaders = {}) {
  return Response.json(body, {
    status,
    headers: { ...securityHeaders, 'Cache-Control': 'no-store', ...extraHeaders },
  });
}

function problem(message, status, headers) {
  return json({ error: message }, status, headers);
}

function validatesPolish(input) {
  return input && typeof input === 'object' && !Array.isArray(input)
    && Object.keys(input).every(key => polishFields.has(key))
    && typeof input.targetId === 'string' && (input.targetId === '' || publicTargetIds.has(input.targetId))
    && docs.has(input.type) && tones.has(input.tone) && depths.has(input.depth)
    && themes.has(input.priority)
    && Array.isArray(input.omit) && input.omit.length <= evidenceIds.size && input.omit.every(id => evidenceIds.has(id))
    && Number.isInteger(input.limit) && input.limit >= 0 && input.limit <= 2500;
}

function resolveTarget(id) {
  if (!id) return null;
  const match = matchesFor(catalog, starterState).find(target => target.id === id);
  if (match) return match;
  // A program can have faculty rows and still be a program-only draft target.
  const program = programs.find(item => item.id === id);
  const school = ranking.universities.find(item => item.id === program?.universityId);
  return program && school ? { id, program, school, faculty: null, overlap: [], evidence: profile.evidence } : null;
}

function numericFacts(text) {
  return new Set(text.match(/\b\d[\d,.%+-]*\d|\b\d\b/g) ?? []);
}

async function polish(request, url, ai) {
  if (request.method !== 'POST') return problem('Use POST for draft polishing.', 405, { Allow: 'POST' });
  if (request.headers.get('origin') !== url.origin) return problem('Use the application workspace to request draft polishing.', 403);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') ?? '')) {
    return problem('Draft settings must use JSON.', 415);
  }
  if (Number(request.headers.get('content-length') ?? 0) > 4096) return problem('Draft settings are too large.', 413);
  let input;
  try {
    const body = await readLimitedText(request.body, 4096);
    if (body === null) return problem('Draft settings are too large.', 413);
    input = JSON.parse(body);
  } catch {
    return problem('Draft settings must be valid JSON.', 400);
  }
  if (!validatesPolish(input)) return problem('Check the public draft target and settings.', 400);
  if (!ai?.run) return problem('AI polishing is unavailable. The draft generator remains available.', 503);
  const target = resolveTarget(input.targetId);
  if (input.targetId && !target) return problem('The requested public draft target is unavailable.', 404);
  const baseline = compileDraft(profile, target, input.type, {
    ...defaults, tone: input.tone, depth: input.depth, priority: input.priority, omit: input.omit,
  }, input.limit);
  const docName = docTypes.find(doc => doc.id === input.type).label;
  const maxTokens = input.limit > 0 ? Math.min(2100, Math.max(180, Math.ceil(input.limit * 1.7))) : 2000;
  try {
    const output = await ai.run(model, {
      messages: [
        {
          role: 'system',
          content: 'Copy edit an academic application draft for clarity and specificity. Preserve its facts, names, dates, claims, links, first-person perspective, and all bracketed placeholders. Do not add research results, personal experiences, institutional claims, or faculty availability. Do not replace missing personal details with guesses. Maintain CV lines and headings where present. Return only the edited text with no code fences or commentary.',
        },
        {
          role: 'user',
          content: JSON.stringify({
            documentType: docName,
            tone: input.tone,
            depth: input.depth,
            wordLimit: input.limit || undefined,
            draft: baseline,
          }),
        },
      ],
      max_tokens: maxTokens,
      temperature: 0.2,
    });
    const text = typeof output?.response === 'string' ? output.response.trim() : '';
    if (!text || text.length > 15_000 || /^\x60{3}/.test(text)) {
      return problem('Polishing returned no usable draft. Your existing text is still available.', 502);
    }
    const originalFacts = numericFacts(baseline);
    if ([...numericFacts(text)].some(value => !originalFacts.has(value))) {
      return problem('Polishing introduced a number absent from the public evidence. Use the original draft.', 502);
    }
    if (input.limit > 0 && countWords(text) > input.limit) return problem('Polishing exceeded the selected word limit. Use the original draft or try again.', 502);
    return json({ text });
  } catch {
    return problem('AI polishing is temporarily unavailable. Your existing text is still available.', 502);
  }
}

function acceptsGzip(header = '') {
  const codings = new Map(header.toLowerCase().split(',').map(item => {
    const [name, ...parameters] = item.trim().split(';');
    const q = parameters.map(value => value.trim()).find(value => value.startsWith('q='));
    return [name, q ? Number(q.slice(2)) : 1];
  }));
  return (codings.get('gzip') ?? codings.get('*') ?? 0) > 0;
}

function assetResponse(request, path) {
  const asset = encodedAssets.get(path);
  if (!asset) return new Response('Not found', { status: 404, headers: { ...securityHeaders, 'Cache-Control': 'no-store' } });
  const gzip = acceptsGzip(request.cf?.clientAcceptEncoding ?? request.headers.get('accept-encoding') ?? '');
  const headers = {
    ...securityHeaders,
    'Cache-Control': 'private, no-cache',
    'Content-Type': asset.contentType,
    Vary: 'Accept-Encoding',
    ...(gzip ? { 'Content-Encoding': 'gzip' } : {}),
  };
  if (request.method === 'HEAD') return new Response(null, { headers, encodeBody: 'manual' });
  if (gzip) return new Response(asset.compressed, { headers, encodeBody: 'manual' });
  return new Response(new Blob([asset.compressed]).stream().pipeThrough(new DecompressionStream('gzip')), { headers });
}

async function handle(request, env = {}, ctx) {
  if (env.REQUIRE_ACCESS === 'true' && !ctx?.access) return problem('Cloudflare Access sign-in is required.', 403);
  const url = new URL(request.url);
  if (url.pathname === '/api/polish') return polish(request, url, env.AI);
  // Deep refreshes read hundreds of pages over several minutes, so they run in the local workspace (npm run dev).
  if (url.pathname === '/api/refresh') {
    if (request.method === 'GET' || request.method === 'HEAD') {
      return json({ available: false, reason: 'Deep refresh runs in the local workspace (npm run dev). This copy shows the last saved results.' });
    }
    return problem('Deep refresh runs only in the local workspace.', 501);
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') return problem('Use GET or HEAD for this resource.', 405, { Allow: 'GET, HEAD' });
  if (url.pathname === '/health') return json({ ok: true });
  if (url.pathname === '/api/updates') {
    try {
      return json(await monitorStatus(env.UPDATES, typeof env.AI?.run === 'function'));
    } catch {
      return problem('Source monitor data is temporarily unavailable.', 503);
    }
  }
  if (url.pathname === '/api/live') return assetResponse(request, '/live.json');
  if (url.pathname === '/api/private') return problem('Private lab evidence is available only in the local workspace.', 404);
  if (url.pathname === '/robots.txt') {
    return new Response(request.method === 'HEAD' ? null : 'User-agent: *\nDisallow: /\n', {
      headers: { ...securityHeaders, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  return assetResponse(request, url.pathname === '/' ? '/index.html' : url.pathname);
}

const worker = {
  fetch: handle,
  async scheduled(controller, env) {
    await runSweep(catalog, env.UPDATES, controller.scheduledTime);
  },
};

export default worker;
