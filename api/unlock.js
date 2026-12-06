import crypto from 'node:crypto';
import { metric } from '@vercel/functions';

const FB_GRAPH_BASE = 'https://graph.facebook.com/v20.0';
const DEFAULT_APP_ID = '1133687009486708';

const NO_STORE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  'Pragma': 'no-cache'
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: NO_STORE_HEADERS
  });
}

function timingSafeMatch(input, expected) {
  const a = crypto.createHash('sha256').update(String(input), 'utf8').digest();
  const b = crypto.createHash('sha256').update(String(expected), 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

// GET /api/unlock — Safe capability check (NEVER exposes secrets or tokens!)
export async function GET() {
  const hasPin = Boolean((process.env.STUDIO_UNLOCK_PIN || '').trim());
  const hasToken = Boolean((process.env.FB_LONG_LIVED_TOKEN || '').trim());
  const missing = [];
  if (!hasPin) missing.push('STUDIO_UNLOCK_PIN');
  if (!hasToken) missing.push('FB_LONG_LIVED_TOKEN');

  return jsonResponse({
    ok: true,
    configured: hasPin && hasToken,
    missing,
    appId: (process.env.FB_APP_ID || DEFAULT_APP_ID).trim()
  }, 200);
}

// POST /api/unlock — Verifies user PIN on server & returns Permanent Page Tokens without exposing User Token!
export async function POST(request) {
  const startedAt = performance.now();

  try {
    const expectedPin = (process.env.STUDIO_UNLOCK_PIN || '').trim();
    const fbLongLivedToken = (process.env.FB_LONG_LIVED_TOKEN || '').trim();
    const appId = (process.env.FB_APP_ID || DEFAULT_APP_ID).trim();

    if (!expectedPin || !fbLongLivedToken) {
      const missing = [];
      if (!expectedPin) missing.push('STUDIO_UNLOCK_PIN');
      if (!fbLongLivedToken) missing.push('FB_LONG_LIVED_TOKEN');
      metric('studio.unlock.attempt', 1, { outcome: 'not_configured' });
      return jsonResponse({
        ok: false,
        code: 'NOT_CONFIGURED',
        missing,
        error: `មិនទាន់បានកំណត់ Environment Variables លើ Vercel ទេ (${missing.join(', ')})។`
      }, 503);
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      metric('studio.unlock.attempt', 1, { outcome: 'bad_request' });
      return jsonResponse({
        ok: false,
        code: 'BAD_REQUEST',
        error: 'ទម្រង់សំណើមិនត្រឹមត្រូវ។'
      }, 400);
    }

    const providedPin = typeof body.pin === 'string' ? body.pin.trim() : '';
    if (!providedPin || !timingSafeMatch(providedPin, expectedPin)) {
      metric('studio.unlock.attempt', 1, { outcome: 'invalid_pin' });
      console.warn('[api/unlock] Invalid PIN attempt rejected.');
      return jsonResponse({
        ok: false,
        code: 'INVALID_PIN',
        error: 'លេខកូដសម្ងាត់ (PIN) មិនត្រឹមត្រូវទេ! សូមពិនិត្យហើយសាកល្បងម្តងទៀត។'
      }, 401);
    }

    // Fetch user identity & Never-Expiring Permanent Page Access Tokens server-side
    const [meRes, accountsRes] = await Promise.all([
      fetch(`${FB_GRAPH_BASE}/me?fields=id,name&access_token=${encodeURIComponent(fbLongLivedToken)}`),
      fetch(`${FB_GRAPH_BASE}/me/accounts?fields=id,name,access_token,tasks&limit=100&access_token=${encodeURIComponent(fbLongLivedToken)}`)
    ]);

    const [meData, accountsData] = await Promise.all([
      meRes.json().catch(() => null),
      accountsRes.json().catch(() => null)
    ]);

    if (!meData || meData.error || !meData.id) {
      const metaMsg = (meData && meData.error && meData.error.message) ? meData.error.message : 'Meta Graph API rejected token';
      console.error('[api/unlock] Meta /me failed:', metaMsg);
      metric('studio.unlock.attempt', 1, { outcome: 'meta_error' });
      return jsonResponse({
        ok: false,
        code: 'META_TOKEN_ERROR',
        error: `Facebook Token លើ Vercel មានបញ្ហា ឬផុតកំណត់: ${metaMsg}`
      }, 502);
    }

    const rawPages = (accountsData && Array.isArray(accountsData.data)) ? accountsData.data : [];
    const pages = rawPages
      .filter(p => p && p.id && p.access_token)
      .map(p => ({
        id: String(p.id),
        name: String(p.name || `Page ${p.id}`),
        access_token: String(p.access_token),
        tasks: Array.isArray(p.tasks) ? p.tasks : []
      }));

    if (pages.length === 0) {
      console.error('[api/unlock] No accessible Pages returned by Meta /me/accounts');
      metric('studio.unlock.attempt', 1, { outcome: 'no_pages' });
      return jsonResponse({
        ok: false,
        code: 'NO_PAGES',
        error: 'ភ្ជាប់បានគណនី Facebook ប៉ុន្តែរកមិនឃើញ Page ដែលមានសិទ្ធិផុសទេ។'
      }, 502);
    }

    metric('studio.unlock.attempt', 1, { outcome: 'success' });
    return jsonResponse({
      ok: true,
      appId,
      user: {
        id: String(meData.id),
        name: String(meData.name || 'Facebook Admin'),
        email: `Cloud PIN • ${pages.length} Page(s)`
      },
      pages
    }, 200);
  } catch (err) {
    console.error('[api/unlock] Unexpected error:', err && err.message ? err.message : err);
    metric('studio.unlock.attempt', 1, { outcome: 'error' });
    return jsonResponse({
      ok: false,
      code: 'SERVER_ERROR',
      error: 'មានបញ្ហាបច្ចេកទេសលើ Server — សូមសាកល្បងម្តងទៀត។'
    }, 500);
  } finally {
    metric('studio.unlock.duration_ms', Math.round(performance.now() - startedAt));
  }
}
