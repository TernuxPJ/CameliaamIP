import { APP_NAME, SUPPORTED_DNS_TYPES, WORKER_VERSION } from '../config/constants.js';
import { queryDoH } from '../services/dns.js';
import { errorResponse, jsonResponse } from '../utils/http.js';
import { toReversePtrDomain } from '../utils/ipMath.js';
import { cleanInput, isValidDomain, isValidIPv4, isValidIPv6 } from '../utils/validators.js';

const ALL_TYPES = ['A', 'AAAA', 'MX', 'TXT', 'NS', 'CNAME', 'SOA', 'CAA'];

export async function handleDnsAPI(request) {
  const url = new URL(request.url);
  const rawName = (url.searchParams.get('name') || url.searchParams.get('q') || '').trim();
  const rawType = (url.searchParams.get('type') || 'ALL').trim().toUpperCase();

  if (!rawName) {
    return errorResponse('Provide a domain name or IP address via ?name=example.com', 400);
  }

  const target = cleanInput(rawName);

  // Support reverse PTR lookup when an IPv4 or IPv6 address is entered
  if (isValidIPv4(target) || isValidIPv6(target)) {
    const ptrHost = toReversePtrDomain(target);
    const ptrRecords = ptrHost ? await queryDoH(ptrHost, 'PTR') : [];
    return jsonResponse({
      status: 'success',
      service: APP_NAME,
      version: WORKER_VERSION,
      timestamp: new Date().toISOString(),
      data: {
        domain: ptrHost || target,
        query_type: 'PTR',
        total_records: ptrRecords.length,
        records: { PTR: ptrRecords }
      }
    });
  }

  if (!isValidDomain(target)) {
    return errorResponse(`"${rawName}" is not a valid domain name or IP address.`, 400);
  }

  if (rawType !== 'ALL' && !SUPPORTED_DNS_TYPES.includes(rawType)) {
    return errorResponse(
      `Unsupported DNS record type "${rawType}". Supported: ${SUPPORTED_DNS_TYPES.join(', ')}, ALL`,
      400
    );
  }

  const typesToQuery = rawType === 'ALL' ? ALL_TYPES : [rawType];
  const results = await Promise.all(typesToQuery.map((t) => queryDoH(target, t)));

  const records = {};
  let totalCount = 0;
  typesToQuery.forEach((t, idx) => {
    records[t] = results[idx];
    totalCount += results[idx].length;
  });

  return jsonResponse({
    status: 'success',
    service: APP_NAME,
    version: WORKER_VERSION,
    timestamp: new Date().toISOString(),
    data: {
      domain: target,
      query_type: rawType,
      total_records: totalCount,
      records
    }
  });
}
