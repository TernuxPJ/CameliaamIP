import { handleDnsAPI } from './handlers/dns.js';
import { handleLookupAPI } from './handlers/lookup.js';
import { handleHealthAPI, handleRawIP, handleSelfAPI } from './handlers/self.js';
import { errorResponse, preflightResponse } from './utils/http.js';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Always redirect HTTP -> HTTPS (301) for public hosts
    if (url.protocol === 'http:' && !LOCAL_HOSTS.has(url.hostname)) {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (request.method === 'OPTIONS' && path.startsWith('/api')) {
      return preflightResponse();
    }

    try {
      // Legacy /dashboard redirect to home
      if (path === '/dashboard') {
        return Response.redirect(new URL('/', url.origin).toString(), 301);
      }

      // Dynamic API Routes
      if (path === '/api' || path === '/api/self') {
        return await handleSelfAPI(request, env, ctx);
      }

      if (path === '/api/raw') {
        return handleRawIP(request);
      }

      if (path === '/api/lookup') {
        return await handleLookupAPI(request, env, ctx);
      }

      if (path === '/api/dns') {
        return await handleDnsAPI(request, env, ctx);
      }

      if (path === '/api/health') {
        return handleHealthAPI();
      }

      if (path.startsWith('/api/')) {
        return errorResponse('API endpoint not found.', 404);
      }

      // Multi-page Static Assets (public/)
      if (env && env.ASSETS) {
        return await env.ASSETS.fetch(request);
      }

      return errorResponse('Static asset binding unavailable.', 503);
    } catch (err) {
      return errorResponse(err?.message || 'Internal Server Error', 500);
    }
  }
};
