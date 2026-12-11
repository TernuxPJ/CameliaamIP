import { CF_DOH_URL } from '../config/constants.js';
import { expandIPv6, toReversePtrDomain } from '../utils/ipMath.js';
import { cleanInput, isValidIPv4, isValidIPv6 } from '../utils/validators.js';

const DNS_TYPE_MAP = Object.freeze({
  A: 1,
  NS: 2,
  CNAME: 5,
  SOA: 6,
  PTR: 12,
  MX: 15,
  TXT: 16,
  AAAA: 28,
  CAA: 257
});

const RIR_LABELS = Object.freeze({
  ripencc: 'RIPE NCC',
  arin: 'ARIN',
  apnic: 'APNIC',
  lacnic: 'LACNIC',
  afrinic: 'AFRINIC'
});

export async function queryDoH(name, type = 'A') {
  const upperType = String(type).toUpperCase();
  const expectedCode = DNS_TYPE_MAP[upperType];

  try {
    const resp = await fetch(
      `${CF_DOH_URL}?name=${encodeURIComponent(name)}&type=${encodeURIComponent(upperType)}`,
      {
        headers: { Accept: 'application/dns-json' },
        cf: { cacheTtl: 120 }
      }
    );
    if (!resp.ok) return [];
    const json = await resp.json();
    if (!Array.isArray(json.Answer)) return [];

    return json.Answer.filter((rec) => !expectedCode || rec.type === expectedCode).map((rec) => ({
      name: rec.name,
      type: upperType,
      ttl: rec.TTL ?? 0,
      data: typeof rec.data === 'string' ? rec.data.replace(/\.$/, '') : String(rec.data)
    }));
  } catch {
    return [];
  }
}

export async function resolveDomainAtEdge(domain) {
  const clean = cleanInput(domain);
  const [aRecords, aaaaRecords] = await Promise.all([
    queryDoH(clean, 'A'),
    queryDoH(clean, 'AAAA')
  ]);

  const ipv4 = aRecords.map((r) => r.data);
  const ipv6 = aaaaRecords.map((r) => r.data);

  return {
    domain: clean,
    ipv4,
    ipv6,
    primaryIP: ipv4[0] || ipv6[0] || null
  };
}

export async function resolveReversePTR(ip) {
  const ptrDomain = toReversePtrDomain(ip);
  if (!ptrDomain) return null;
  const records = await queryDoH(ptrDomain, 'PTR');
  return records.length > 0 ? records[0].data : null;
}

/**
 * Pure Cloudflare 1.1.1.1 DoH BGP/ASN/Prefix/RIR/Country lookup (zero external REST APIs).
 * Queries DNS TXT records through Cloudflare Edge DoH only.
 */
export async function lookupBgpViaCloudflareDoH(ip) {
  let queryHost = null;
  if (isValidIPv4(ip)) {
    queryHost = `${ip.split('.').reverse().join('.')}.origin.asn.cymru.com`;
  } else if (isValidIPv6(ip)) {
    const nibbles = expandIPv6(ip).replace(/:/g, '').split('').reverse().join('.');
    queryHost = `${nibbles}.origin6.asn.cymru.com`;
  }
  if (!queryHost) return null;

  const originTxt = await queryDoH(queryHost, 'TXT');
  if (!originTxt.length) return null;

  const raw = originTxt[0].data.replace(/^"|"$/g, '').trim();
  // Format: "13335 | 1.1.1.0/24 | AU | apnic | 2011-08-11"
  const parts = raw.split('|').map((s) => s.trim());
  if (parts.length < 4) return null;

  const asnNum = Number(parts[0].split(/\s+/)[0]);
  const bgpPrefix = parts[1] || null;
  const country = parts[2] ? parts[2].toUpperCase() : null;
  const rirKey = (parts[3] || '').toLowerCase();
  const rir = RIR_LABELS[rirKey] || (parts[3] ? parts[3].toUpperCase() : null);
  const allocated = parts[4] || null;

  let asOrg = null;
  if (asnNum && !Number.isNaN(asnNum)) {
    const asnTxt = await queryDoH(`AS${asnNum}.asn.cymru.com`, 'TXT');
    if (asnTxt.length) {
      const asnParts = asnTxt[0].data.replace(/^"|"$/g, '').split('|').map((s) => s.trim());
      if (asnParts.length >= 5 && asnParts[4]) {
        asOrg = asnParts[4].replace(/,\s*[A-Z]{2}$/, '').trim();
      }
    }
  }

  return {
    asn: !Number.isNaN(asnNum) && asnNum > 0 ? asnNum : null,
    bgpPrefix,
    country,
    rir,
    allocated,
    asOrganization: asOrg
  };
}
