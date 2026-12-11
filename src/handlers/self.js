import { APP_NAME, WORKER_VERSION } from '../config/constants.js';
import { lookupBgpViaCloudflareDoH, resolveReversePTR } from '../services/dns.js';
import { buildReport } from '../services/reportBuilder.js';
import { jsonResponse, textResponse } from '../utils/http.js';
import { isBogonIP, isValidIPv4, isValidIPv6 } from '../utils/validators.js';

function extractClientIPs(request) {
  const cfConnecting = request.headers.get('CF-Connecting-IP');
  const cfConnectingIPv4 = request.headers.get('CF-Connecting-IPv4');
  const cfConnectingIPv6 = request.headers.get('CF-Connecting-IPv6');
  const trueClient = request.headers.get('True-Client-IP');
  const realIp = request.headers.get('X-Real-IP');
  const forwardedFor = request.headers.get('X-Forwarded-For');

  const clientIP =
    cfConnecting ||
    trueClient ||
    realIp ||
    (forwardedFor ? forwardedFor.split(',')[0].trim() : '0.0.0.0');

  const allIPs = [];
  const addIfNew = (ip) => {
    if (ip && !allIPs.includes(ip)) allIPs.push(ip);
  };

  addIfNew(clientIP);
  if (forwardedFor) forwardedFor.split(',').forEach((ip) => addIfNew(ip.trim()));
  addIfNew(cfConnecting);
  addIfNew(trueClient);
  addIfNew(realIp);

  const detectedIPv4 = cfConnectingIPv4 || allIPs.find(isValidIPv4) || 'Not Detected';
  const detectedIPv6 = cfConnectingIPv6 || allIPs.find(isValidIPv6) || 'Not Detected';
  const primaryVersion = isValidIPv6(clientIP)
    ? 'IPv6'
    : isValidIPv4(clientIP)
      ? 'IPv4'
      : 'Unknown';

  return { clientIP, allIPs, detectedIPv4, detectedIPv6, primaryVersion };
}

export async function handleSelfAPI(request) {
  const { clientIP, allIPs, detectedIPv4, detectedIPv6, primaryVersion } = extractClientIPs(request);
  const cf = request.cf || {};

  const report = buildReport({
    clientIP,
    allIPs,
    detectedIPv4,
    detectedIPv6,
    primaryVersion,
    cf,
    request
  });

  if (!isBogonIP(clientIP)) {
    const [ptr, bgp] = await Promise.all([
      resolveReversePTR(clientIP),
      lookupBgpViaCloudflareDoH(clientIP)
    ]);
    if (ptr) report.ip.ptr = ptr;
    if (bgp?.bgpPrefix) report.ip.bgp_prefix = bgp.bgpPrefix;
    if (bgp?.rir) report.network.rir = bgp.rir;
    if (bgp?.allocated) report.network.allocated = bgp.allocated;
  }

  return jsonResponse({
    status: 'success',
    service: APP_NAME,
    version: WORKER_VERSION,
    timestamp: new Date().toISOString(),
    data: report
  });
}

export function handleRawIP(request) {
  const { clientIP } = extractClientIPs(request);
  return textResponse(`${clientIP}\n`);
}

export function handleHealthAPI() {
  return jsonResponse({
    status: 'ok',
    service: APP_NAME,
    version: WORKER_VERSION,
    timestamp: new Date().toISOString()
  });
}
