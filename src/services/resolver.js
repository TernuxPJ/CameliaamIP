import { NOT_PROVIDED } from '../config/constants.js';
import {
  COMPILED_IRAN_RANGES,
  COUNTRY_META,
  IPV6_CIDR_TABLE,
  KNOWN_OPERATORS
} from '../data/operators.js';
import { binarySearchRanges, cidrMatchV6, ipv4ToLong, ipv6ToBigInt } from '../utils/ipMath.js';
import { isValidIPv4, isValidIPv6 } from '../utils/validators.js';
import { lookupBgpViaCloudflareDoH, resolveReversePTR } from './dns.js';

const IRAN_DC_PREFIXES = [
  '185.147.', '185.143.', '185.88.', '194.225.', '185.208.', '193.151.', '185.105.236.'
];

const DC_ORG_REGEX =
  /\b(bhs solutions|saba idea|aparat|arvan|abr arvan|asiatech|afranet|hostiran|parsvds|tebyan|zscaler|ovh|hetzner|g-core|gcore|digitalocean|linode|vultr|akamai|amazon|aws|google|microsoft|azure|cloudflare|oracle|fastly|hosting|datacenter|data center|colocation|cloud|server|servers|compute|choopa|contabo|netcup|ionos|leaseweb|scaleway|m247|datacamp|cdn77|datapacket|clouvider|aeza|melbicom|hostinger|kamatera|upcloud|solutions gmbh)\b/i;

export async function resolveAutonomousIP(ip) {
  const [ptr, bgp] = await Promise.all([
    resolveReversePTR(ip),
    lookupBgpViaCloudflareDoH(ip)
  ]);

  // 1. Built-in IPv6 Registry
  if (isValidIPv6(ip)) {
    const targetBigInt = ipv6ToBigInt(ip);
    for (const entry of IPV6_CIDR_TABLE) {
      if (cidrMatchV6(targetBigInt, entry.cidr)) {
        return {
          country: entry.country,
          region: entry.region,
          regionCode: entry.regionCode,
          city: entry.city,
          continent: entry.continent,
          latitude: entry.lat,
          longitude: entry.lon,
          asn: bgp?.asn || entry.asn,
          asOrganization: entry.org,
          isp: entry.isp,
          bgpPrefix: bgp?.bgpPrefix || entry.cidr,
          rir: bgp?.rir || entry.rir,
          allocated: bgp?.allocated || NOT_PROVIDED,
          isDatacenter: entry.dc,
          timezone: entry.timezone,
          ptr: ptr || NOT_PROVIDED,
          source: 'CameliaamIP IPv6 Registry'
        };
      }
    }
  }

  // 2. Built-in IPv4 Known Operator & Datacenter Ranges
  if (isValidIPv4(ip)) {
    const targetLong = ipv4ToLong(ip);
    for (const entry of KNOWN_OPERATORS) {
      if (targetLong >= entry.start && targetLong <= entry.end) {
        return {
          ...entry.data,
          asn: bgp?.asn || entry.data.asn,
          bgpPrefix: bgp?.bgpPrefix || entry.data.bgpPrefix,
          rir: bgp?.rir || entry.data.rir,
          allocated: bgp?.allocated || NOT_PROVIDED,
          ptr: ptr || NOT_PROVIDED,
          source: 'CameliaamIP Registry'
        };
      }
    }

    // 3. Built-in Compiled Iran CIDR Binary Search
    if (binarySearchRanges(targetLong, COMPILED_IRAN_RANGES)) {
      const isDcIran =
        IRAN_DC_PREFIXES.some((prefix) => ip.startsWith(prefix)) ||
        DC_ORG_REGEX.test(bgp?.asOrganization || '');
      const irMeta = COUNTRY_META.IR;
      return {
        country: 'IR',
        region: 'Tehran',
        regionCode: '23',
        city: 'Tehran',
        continent: irMeta.continent,
        latitude: irMeta.lat,
        longitude: irMeta.lon,
        asn: bgp?.asn || (isDcIran ? 59711 : 58224),
        asOrganization:
          bgp?.asOrganization ||
          (isDcIran
            ? 'Iranian Cloud & Datacenter Infrastructure'
            : 'Telecommunication Company of Iran (National Network)'),
        isp:
          bgp?.asOrganization ||
          (isDcIran
            ? 'Iranian Datacenter & Cloud Services'
            : 'National Internet Infrastructure (Iran)'),
        bgpPrefix: bgp?.bgpPrefix || NOT_PROVIDED,
        rir: bgp?.rir || 'RIPE NCC',
        allocated: bgp?.allocated || NOT_PROVIDED,
        isDatacenter: isDcIran,
        timezone: irMeta.timezone,
        ptr: ptr || NOT_PROVIDED,
        source: 'CameliaamIP CIDR Engine'
      };
    }
  }

  // 4. Global BGP Intelligence
  if (bgp) {
    const country = bgp.country || NOT_PROVIDED;
    const meta = COUNTRY_META[country] || null;
    const org = bgp.asOrganization || NOT_PROVIDED;
    return {
      country,
      region: NOT_PROVIDED,
      regionCode: NOT_PROVIDED,
      city: NOT_PROVIDED,
      continent: meta?.continent || NOT_PROVIDED,
      latitude: meta?.lat ?? null,
      longitude: meta?.lon ?? null,
      asn: bgp.asn,
      asOrganization: org,
      isp: org,
      bgpPrefix: bgp.bgpPrefix || NOT_PROVIDED,
      rir: bgp.rir || NOT_PROVIDED,
      allocated: bgp.allocated || NOT_PROVIDED,
      isDatacenter: DC_ORG_REGEX.test(org),
      timezone: meta?.timezone || 'UTC',
      ptr: ptr || NOT_PROVIDED,
      source: 'CameliaamIP BGP Directory'
    };
  }

  // 5. Fallback
  return {
    country: NOT_PROVIDED,
    region: NOT_PROVIDED,
    regionCode: NOT_PROVIDED,
    city: NOT_PROVIDED,
    continent: NOT_PROVIDED,
    latitude: null,
    longitude: null,
    asn: null,
    asOrganization: NOT_PROVIDED,
    isp: NOT_PROVIDED,
    bgpPrefix: NOT_PROVIDED,
    rir: NOT_PROVIDED,
    allocated: NOT_PROVIDED,
    isDatacenter: false,
    timezone: 'UTC',
    ptr: ptr || NOT_PROVIDED,
    source: 'CameliaamIP Directory'
  };
}
