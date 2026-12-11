import { APP_NAME, NOT_PROVIDED, WORKER_VERSION } from '../config/constants.js';
import { resolveDomainAtEdge } from '../services/dns.js';
import { buildReport } from '../services/reportBuilder.js';
import { resolveAutonomousIP } from '../services/resolver.js';
import { errorResponse, jsonResponse } from '../utils/http.js';
import {
  cleanInput,
  isBogonIP,
  isValidDomain,
  isValidIPv4,
  isValidIPv6
} from '../utils/validators.js';

export async function handleLookupAPI(request) {
  const url = new URL(request.url);
  const rawTarget = (url.searchParams.get('q') || url.searchParams.get('ip') || '').trim();

  if (!rawTarget) {
    return errorResponse('Provide an IP address or domain name via ?q=', 400);
  }

  let target = cleanInput(rawTarget);
  let domainMeta = null;

  if (isValidDomain(target)) {
    const dnsInfo = await resolveDomainAtEdge(target);
    if (!dnsInfo.primaryIP) {
      return errorResponse(
        `Could not resolve domain "${target}" to any public IPv4 or IPv6 records.`,
        404
      );
    }
    domainMeta = {
      query: target,
      resolved_ipv4: dnsInfo.ipv4,
      resolved_ipv6: dnsInfo.ipv6,
      primary_ip: dnsInfo.primaryIP
    };
    target = dnsInfo.primaryIP;
  }

  if (!isValidIPv4(target) && !isValidIPv6(target)) {
    return errorResponse('Enter a valid public IPv4, IPv6 address, or active domain name.', 400);
  }

  if (isBogonIP(target)) {
    return errorResponse(
      'Private, loopback, CGNAT, and bogon addresses cannot be routed across public networks.',
      400
    );
  }

  const resolved = await resolveAutonomousIP(target);
  const cfMock = {
    country: resolved.country,
    region: resolved.region,
    city: resolved.city,
    latitude: resolved.latitude || null,
    longitude: resolved.longitude || null,
    timezone: resolved.timezone || 'UTC',
    asn: resolved.asn || null,
    asOrganization: resolved.asOrganization,
    colo: NOT_PROVIDED
  };

  const allIPs = domainMeta
    ? [...new Set([...(domainMeta.resolved_ipv4 || []), ...(domainMeta.resolved_ipv6 || [])])]
    : [target];

  const report = buildReport({
    clientIP: target,
    allIPs,
    detectedIPv4: isValidIPv4(target) ? target : domainMeta?.resolved_ipv4?.[0] || 'Not Detected',
    detectedIPv6: isValidIPv6(target) ? target : domainMeta?.resolved_ipv6?.[0] || 'Not Detected',
    primaryVersion: isValidIPv6(target) ? 'IPv6' : 'IPv4',
    cf: cfMock,
    request,
    geoOverride: resolved,
    domainMeta
  });

  return jsonResponse({
    status: 'success',
    service: APP_NAME,
    version: WORKER_VERSION,
    timestamp: new Date().toISOString(),
    data: report
  });
}
