import { CORS_HEADERS, NO_STORE_HEADERS, WORKER_VERSION } from '../config/constants.js';

export function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: {
      ...CORS_HEADERS,
      ...NO_STORE_HEADERS,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Powered-By': `cameliaam-ip/${WORKER_VERSION}`,
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders
    }
  });
}

export function textResponse(text, status = 200, extraHeaders = {}) {
  return new Response(text, {
    status,
    headers: {
      ...CORS_HEADERS,
      ...NO_STORE_HEADERS,
      'Content-Type': 'text/plain; charset=UTF-8',
      'X-Powered-By': `cameliaam-ip/${WORKER_VERSION}`,
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders
    }
  });
}

export function errorResponse(message, status = 400) {
  return jsonResponse(
    {
      status: 'error',
      version: WORKER_VERSION,
      timestamp: new Date().toISOString(),
      message
    },
    status
  );
}

export function preflightResponse() {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS
  });
}
