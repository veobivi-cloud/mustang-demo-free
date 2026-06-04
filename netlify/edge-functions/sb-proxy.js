export default async (request, context) => {
  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      }
    });
  }

  const url = new URL(request.url);
  const parts = url.pathname.replace('/sb-proxy/', '').split('/');
  const action = parts[0];
  const key = parts.slice(1).join('/') || 'data';

  // Use Netlify's built-in context.env for storage
  // Simple approach: use a KV-style store via fetch to Netlify's internal API
  
  try {
    const siteId = context.site?.id || Deno.env.get('SITE_ID') || '';
    const token = Deno.env.get('NETLIFY_TOKEN') || context.deploy?.id || '';
    
    // Use Netlify Blobs via the context directly
    const { getStore } = await import('https://esm.sh/@netlify/blobs@8');
    
    const store = getStore({
      name: 'mustang-data',
      siteID: context.site?.id,
      token: context.server?.token,
      edgeURL: context.server?.url,
    });

    if (action === 'set' && request.method === 'POST') {
      const body = await request.text();
      await store.set(key, body);
      return new Response(JSON.stringify({ ok: true }), {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    if (action === 'get') {
      const value = await store.get(key);
      return new Response(value || 'null', {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    if (action === 'getall') {
      const { blobs } = await store.list();
      const result = {};
      await Promise.all(blobs.map(async (blob) => {
        result[blob.key] = await store.get(blob.key);
      }));
      return new Response(JSON.stringify(result), {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    if (action === 'ping') {
      return new Response(JSON.stringify({ ok: true, ts: Date.now() }), {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    return new Response(JSON.stringify({ error: 'Unknown action: ' + action }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    });

  } catch (e) {
    return new Response(JSON.stringify({ error: e.message, stack: e.stack?.substring(0,300) }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    });
  }
};

export const config = { path: '/sb-proxy/*' };
