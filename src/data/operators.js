import { cidrToRange, ipv4ToLong } from '../utils/ipMath.js';
import { isValidCIDRv4 } from '../utils/validators.js';

export const COUNTRY_META = Object.freeze({
  IR: { continent: 'AS', timezone: 'Asia/Tehran', lat: 35.6892, lon: 51.389 },
  US: { continent: 'NA', timezone: 'America/New_York', lat: 37.7749, lon: -122.4194 },
  DE: { continent: 'EU', timezone: 'Europe/Berlin', lat: 50.1109, lon: 8.6821 },
  FR: { continent: 'EU', timezone: 'Europe/Paris', lat: 48.8566, lon: 2.3522 },
  GB: { continent: 'EU', timezone: 'Europe/London', lat: 51.5074, lon: -0.1278 },
  NL: { continent: 'EU', timezone: 'Europe/Amsterdam', lat: 52.3676, lon: 4.9041 },
  AU: { continent: 'OC', timezone: 'Australia/Sydney', lat: -33.8688, lon: 151.2093 },
  CA: { continent: 'NA', timezone: 'America/Toronto', lat: 43.6532, lon: -79.3832 },
  CH: { continent: 'EU', timezone: 'Europe/Zurich', lat: 47.3769, lon: 8.5417 },
  LU: { continent: 'EU', timezone: 'Europe/Luxembourg', lat: 49.6116, lon: 6.1319 },
  TR: { continent: 'AS', timezone: 'Europe/Istanbul', lat: 41.0082, lon: 28.9784 },
  SG: { continent: 'AS', timezone: 'Asia/Singapore', lat: 1.3521, lon: 103.8198 },
  JP: { continent: 'AS', timezone: 'Asia/Tokyo', lat: 35.6762, lon: 139.6503 },
  AE: { continent: 'AS', timezone: 'Asia/Dubai', lat: 25.2048, lon: 55.2708 },
  SE: { continent: 'EU', timezone: 'Europe/Stockholm', lat: 59.3293, lon: 18.0686 },
  FI: { continent: 'EU', timezone: 'Europe/Helsinki', lat: 60.1699, lon: 24.9384 },
  RU: { continent: 'EU', timezone: 'Europe/Moscow', lat: 55.7558, lon: 37.6173 }
});

const RAW_KNOWN_OPERATORS = [
  // Iranian Datacenters & Cloud Providers
  { start: '185.147.176.0', end: '185.147.179.255', prefix: '185.147.176.0/22', asn: 59711, isp: 'Saba Idea PJS (Aparat / Filimo)', org: 'Saba Idea Hosting Infrastructure', country: 'IR', city: 'Tehran', region: 'Tehran', regionCode: '23', lat: 35.6892, lon: 51.389, dc: true, rir: 'RIPE NCC' },
  { start: '185.143.232.0', end: '185.143.235.255', prefix: '185.143.232.0/22', asn: 59711, isp: 'Saba Idea PJS (Aparat / Filimo)', org: 'Saba Idea Hosting Infrastructure', country: 'IR', city: 'Tehran', region: 'Tehran', regionCode: '23', lat: 35.6892, lon: 51.389, dc: true, rir: 'RIPE NCC' },
  { start: '185.88.152.0', end: '185.88.155.255', prefix: '185.88.152.0/22', asn: 43754, isp: 'Asiatech Data Transmission', org: 'Asiatech Cloud & Hosting DC', country: 'IR', city: 'Tehran', region: 'Tehran', regionCode: '23', lat: 35.6892, lon: 51.389, dc: true, rir: 'RIPE NCC' },
  { start: '194.225.0.0', end: '194.225.255.255', prefix: '194.225.0.0/16', asn: 25184, isp: 'Afranet Co.', org: 'Afranet Datacenter Services', country: 'IR', city: 'Tehran', region: 'Tehran', regionCode: '23', lat: 35.6892, lon: 51.389, dc: true, rir: 'RIPE NCC' },
  { start: '85.185.0.0', end: '85.185.255.255', prefix: '85.185.0.0/16', asn: 16322, isp: 'Pars Online PJS', org: 'Pars Online Datacenter', country: 'IR', city: 'Tehran', region: 'Tehran', regionCode: '23', lat: 35.6892, lon: 51.389, dc: true, rir: 'RIPE NCC' },
  { start: '185.208.180.0', end: '185.208.183.255', prefix: '185.208.180.0/22', asn: 49100, isp: 'Hostiran Network', org: 'Hostiran Cloud DC', country: 'IR', city: 'Tehran', region: 'Tehran', regionCode: '23', lat: 35.6892, lon: 51.389, dc: true, rir: 'RIPE NCC' },
  { start: '193.151.128.0', end: '193.151.159.255', prefix: '193.151.128.0/19', asn: 48159, isp: 'Tebyan Datacenter', org: 'Tebyan Data Center', country: 'IR', city: 'Tehran', region: 'Tehran', regionCode: '23', lat: 35.6892, lon: 51.389, dc: true, rir: 'RIPE NCC' },
  { start: '185.105.236.0', end: '185.105.239.255', prefix: '185.105.236.0/22', asn: 58224, isp: 'TCI Core Datacenter', org: 'TCI Server Hosting', country: 'IR', city: 'Tehran', region: 'Tehran', regionCode: '23', lat: 35.6892, lon: 51.389, dc: true, rir: 'RIPE NCC' },

  // Iranian National Telecom Networks (Residential / Mobile / Telco)
  { start: '78.38.0.0', end: '78.39.255.255', prefix: '78.38.0.0/15', asn: 58224, isp: 'Telecommunication Company of Iran (TCI)', org: 'TCI / ITC Network', country: 'IR', city: 'Tehran', region: 'Tehran', regionCode: '23', lat: 35.6892, lon: 51.389, dc: false, rir: 'RIPE NCC' },
  { start: '151.238.0.0', end: '151.247.255.255', prefix: '151.238.0.0/15', asn: 58224, isp: 'Telecommunication Company of Iran (TCI)', org: 'TCI Broadband Network', country: 'IR', city: 'Tehran', region: 'Tehran', regionCode: '23', lat: 35.6892, lon: 51.389, dc: false, rir: 'RIPE NCC' },
  { start: '2.176.0.0', end: '2.191.255.255', prefix: '2.176.0.0/12', asn: 12880, isp: 'DCI Telecom', org: 'Data Communication Company of Iran', country: 'IR', city: 'Isfahan', region: 'Isfahan', regionCode: '10', lat: 32.6546, lon: 51.668, dc: false, rir: 'RIPE NCC' },
  { start: '89.196.0.0', end: '89.199.255.255', prefix: '89.196.0.0/14', asn: 197207, isp: 'Mobile Telecommunication Company of Iran (MCI)', org: 'Hamrah-e Avval', country: 'IR', city: 'Tehran', region: 'Tehran', regionCode: '23', lat: 35.6892, lon: 51.389, dc: false, rir: 'RIPE NCC' },
  { start: '5.200.0.0', end: '5.203.255.255', prefix: '5.200.0.0/14', asn: 44244, isp: 'MTN Irancell Telecom', org: 'Irancell Telecommunication', country: 'IR', city: 'Tehran', region: 'Tehran', regionCode: '23', lat: 35.6892, lon: 51.389, dc: false, rir: 'RIPE NCC' },
  { start: '5.112.0.0', end: '5.127.255.255', prefix: '5.112.0.0/12', asn: 44244, isp: 'MTN Irancell Telecom', org: 'Irancell Mobile Network', country: 'IR', city: 'Tehran', region: 'Tehran', regionCode: '23', lat: 35.6892, lon: 51.389, dc: false, rir: 'RIPE NCC' },
  { start: '94.182.0.0', end: '94.183.255.255', prefix: '94.182.0.0/15', asn: 31549, isp: 'Aria Shatel Communication', org: 'Shatel Network', country: 'IR', city: 'Tehran', region: 'Tehran', regionCode: '23', lat: 35.6892, lon: 51.389, dc: false, rir: 'RIPE NCC' },

  // Global Clouds, CDNs & Public DNS
  { start: '104.129.0.0', end: '104.129.255.255', prefix: '104.129.0.0/16', asn: 22616, isp: 'Zscaler Cloud Security', org: 'Zscaler, Inc.', country: 'US', city: 'San Jose', region: 'California', regionCode: 'CA', lat: 37.3382, lon: -121.8863, dc: true, rir: 'ARIN' },
  { start: '104.16.0.0', end: '104.31.255.255', prefix: '104.16.0.0/12', asn: 13335, isp: 'Cloudflare, Inc.', org: 'Cloudflare Anycast CDN', country: 'US', city: 'San Francisco', region: 'California', regionCode: 'CA', lat: 37.7749, lon: -122.4194, dc: true, rir: 'ARIN' },
  { start: '172.64.0.0', end: '172.71.255.255', prefix: '172.64.0.0/13', asn: 13335, isp: 'Cloudflare, Inc.', org: 'Cloudflare Anycast CDN', country: 'US', city: 'San Francisco', region: 'California', regionCode: 'CA', lat: 37.7749, lon: -122.4194, dc: true, rir: 'ARIN' },
  { start: '1.1.1.0', end: '1.1.1.255', prefix: '1.1.1.0/24', asn: 13335, isp: 'Cloudflare 1.1.1.1', org: 'Cloudflare, Inc.', country: 'AU', city: 'Sydney', region: 'New South Wales', regionCode: 'NSW', lat: -33.8688, lon: 151.2093, dc: true, rir: 'APNIC' },
  { start: '1.0.0.0', end: '1.0.0.255', prefix: '1.0.0.0/24', asn: 13335, isp: 'Cloudflare 1.0.0.1', org: 'Cloudflare, Inc.', country: 'AU', city: 'Sydney', region: 'New South Wales', regionCode: 'NSW', lat: -33.8688, lon: 151.2093, dc: true, rir: 'APNIC' },
  { start: '8.8.8.0', end: '8.8.8.255', prefix: '8.8.8.0/24', asn: 15169, isp: 'Google Public DNS', org: 'Google LLC', country: 'US', city: 'Mountain View', region: 'California', regionCode: 'CA', lat: 37.3861, lon: -122.0839, dc: true, rir: 'ARIN' },
  { start: '8.8.4.0', end: '8.8.4.255', prefix: '8.8.4.0/24', asn: 15169, isp: 'Google Public DNS', org: 'Google LLC', country: 'US', city: 'Mountain View', region: 'California', regionCode: 'CA', lat: 37.3861, lon: -122.0839, dc: true, rir: 'ARIN' },
  { start: '9.9.9.0', end: '9.9.9.255', prefix: '9.9.9.0/24', asn: 19281, isp: 'Quad9 DNS', org: 'Quad9 Foundation', country: 'CH', city: 'Zurich', region: 'Zurich', regionCode: 'ZH', lat: 47.3769, lon: 8.5417, dc: true, rir: 'RIPE NCC' },
  { start: '51.254.0.0', end: '51.255.255.255', prefix: '51.254.0.0/15', asn: 16276, isp: 'OVHcloud', org: 'OVH SAS', country: 'FR', city: 'Roubaix', region: 'Hauts-de-France', regionCode: 'HDF', lat: 50.6927, lon: 3.1778, dc: true, rir: 'RIPE NCC' },
  { start: '78.46.0.0', end: '78.47.255.255', prefix: '78.46.0.0/15', asn: 24940, isp: 'Hetzner Online GmbH', org: 'Hetzner Datacenter', country: 'DE', city: 'Falkenstein', region: 'Saxony', regionCode: 'SN', lat: 50.4779, lon: 12.3713, dc: true, rir: 'RIPE NCC' },
  { start: '92.223.0.0', end: '92.223.255.255', prefix: '92.223.0.0/16', asn: 199524, isp: 'G-Core Labs S.A.', org: 'G-Core Infrastructure', country: 'LU', city: 'Luxembourg', region: 'Luxembourg', regionCode: 'LU', lat: 49.6116, lon: 6.1319, dc: true, rir: 'RIPE NCC' }
];

export const KNOWN_OPERATORS = RAW_KNOWN_OPERATORS.map((e) => {
  const meta = COUNTRY_META[e.country] || { continent: 'Not Provided', timezone: 'UTC' };
  return {
    start: ipv4ToLong(e.start),
    end: ipv4ToLong(e.end),
    data: {
      country: e.country,
      region: e.region,
      regionCode: e.regionCode,
      city: e.city,
      continent: meta.continent,
      latitude: e.lat,
      longitude: e.lon,
      asn: e.asn,
      asOrganization: e.org,
      isp: e.isp,
      bgpPrefix: e.prefix,
      rir: e.rir,
      isDatacenter: e.dc,
      timezone: meta.timezone
    }
  };
});

export const IPV6_CIDR_TABLE = [
  { cidr: '2001:41d0::/32', asn: 16276, isp: 'OVHcloud', org: 'OVH SAS', country: 'FR', city: 'Roubaix', region: 'Hauts-de-France', regionCode: 'HDF', continent: 'EU', lat: 50.6927, lon: 3.1778, timezone: 'Europe/Paris', rir: 'RIPE NCC', dc: true },
  { cidr: '2607:5300::/32', asn: 16276, isp: 'OVHcloud BHS', org: 'OVH Hosting Inc', country: 'CA', city: 'Beauharnois', region: 'Quebec', regionCode: 'QC', continent: 'NA', lat: 45.3139, lon: -73.876, timezone: 'America/Toronto', rir: 'ARIN', dc: true },
  { cidr: '2a03:90c0::/32', asn: 199524, isp: 'G-Core Labs S.A.', org: 'G-Core Infrastructure', country: 'TR', city: 'Istanbul', region: 'Istanbul', regionCode: '34', continent: 'AS', lat: 41.0082, lon: 28.9784, timezone: 'Europe/Istanbul', rir: 'RIPE NCC', dc: true },
  { cidr: '2a01:4f8::/32', asn: 24940, isp: 'Hetzner Online GmbH', org: 'Hetzner Datacenter', country: 'DE', city: 'Falkenstein', region: 'Saxony', regionCode: 'SN', continent: 'EU', lat: 50.4779, lon: 12.3713, timezone: 'Europe/Berlin', rir: 'RIPE NCC', dc: true },
  { cidr: '2606:4700::/32', asn: 13335, isp: 'Cloudflare, Inc.', org: 'Cloudflare Edge Anycast', country: 'US', city: 'San Francisco', region: 'California', regionCode: 'CA', continent: 'NA', lat: 37.7749, lon: -122.4194, timezone: 'America/Los_Angeles', rir: 'ARIN', dc: true },
  { cidr: '2001:4860:4860::/48', asn: 15169, isp: 'Google Public DNS', org: 'Google LLC', country: 'US', city: 'Mountain View', region: 'California', regionCode: 'CA', continent: 'NA', lat: 37.3861, lon: -122.0839, timezone: 'America/Los_Angeles', rir: 'ARIN', dc: true }
];

// Built-in compiled Iranian IPv4 CIDR ranges (zero external network fetches)
const BUILTIN_IRAN_CIDRS = [
  '2.144.0.0/14', '2.176.0.0/12', '5.22.0.0/17', '5.52.0.0/16', '5.62.160.0/19',
  '5.72.0.0/14', '5.106.0.0/16', '5.112.0.0/12', '5.134.128.0/18', '5.160.0.0/15',
  '5.190.0.0/16', '5.200.64.0/18', '5.200.128.0/17', '5.201.128.0/17', '5.202.0.0/16',
  '5.208.0.0/12', '5.232.0.0/13', '31.2.128.0/17', '31.7.64.0/18', '31.47.32.0/19',
  '31.56.0.0/14', '31.184.128.0/18', '37.27.0.0/16', '37.32.0.0/19', '37.63.128.0/17',
  '37.98.0.0/17', '37.129.0.0/16', '37.137.0.0/16', '37.148.0.0/17', '37.152.160.0/19',
  '37.156.0.0/16', '37.202.128.0/17', '37.254.0.0/15', '46.32.0.0/19', '46.34.96.0/19',
  '46.34.160.0/19', '46.36.96.0/19', '46.38.128.0/19', '46.41.192.0/18', '46.51.0.0/17',
  '46.62.128.0/17', '46.100.0.0/16', '46.143.0.0/16', '46.164.64.0/18', '46.209.0.0/16',
  '46.224.0.0/15', '46.245.0.0/17', '62.60.128.0/17', '62.193.0.0/19', '77.36.128.0/17',
  '77.42.0.0/17', '77.77.64.0/18', '77.104.64.0/18', '78.38.0.0/15', '79.127.0.0/17',
  '79.175.128.0/18', '80.191.0.0/16', '80.210.0.0/17', '80.210.128.0/17', '81.12.0.0/17',
  '82.99.192.0/18', '83.120.0.0/14', '83.147.192.0/18', '84.47.192.0/18', '84.241.0.0/18',
  '85.9.64.0/18', '85.15.0.0/18', '85.133.128.0/17', '85.185.0.0/16', '85.198.0.0/18',
  '86.55.0.0/16', '86.57.0.0/17', '87.107.0.0/16', '89.144.128.0/18', '89.165.0.0/17',
  '89.196.0.0/16', '89.198.0.0/15', '89.219.64.0/18', '89.219.192.0/18', '89.235.64.0/18',
  '91.98.0.0/15', '91.107.128.0/17', '91.133.128.0/17', '91.251.0.0/16', '92.50.0.0/18',
  '93.110.0.0/16', '93.117.0.0/19', '93.118.96.0/19', '93.126.0.0/18', '94.74.128.0/18',
  '94.182.0.0/15', '94.184.0.0/16', '94.241.128.0/18', '95.38.0.0/16', '95.64.0.0/17',
  '95.80.128.0/18', '95.81.64.0/18', '95.82.0.0/17', '95.162.0.0/16', '109.122.192.0/18',
  '109.125.128.0/18', '109.162.128.0/17', '109.203.128.0/18', '109.225.128.0/18',
  '109.230.64.0/18', '128.140.0.0/17', '130.255.192.0/18', '151.232.0.0/14',
  '151.238.0.0/15', '151.240.0.0/13', '158.58.0.0/17', '164.138.128.0/18',
  '164.215.128.0/17', '176.65.192.0/18', '176.123.64.0/18', '178.131.0.0/16',
  '178.173.128.0/18', '178.215.0.0/18', '178.252.128.0/18', '178.253.0.0/18',
  '185.88.152.0/22', '185.105.236.0/22', '185.120.208.0/20', '185.120.224.0/20',
  '185.126.0.0/20', '185.143.232.0/22', '185.147.176.0/22', '185.208.180.0/22',
  '188.34.0.0/16', '188.75.64.0/18', '188.118.64.0/18', '188.136.128.0/17',
  '188.158.0.0/15', '188.210.128.0/18', '188.211.64.0/18', '188.229.0.0/17',
  '188.245.0.0/16', '193.151.128.0/19', '194.225.0.0/16', '195.181.0.0/17',
  '213.176.64.0/18', '213.195.0.0/18', '213.207.192.0/18', '217.60.0.0/16',
  '217.218.0.0/15'
];

export const COMPILED_IRAN_RANGES = BUILTIN_IRAN_CIDRS.filter(isValidCIDRv4)
  .map(cidrToRange)
  .sort((a, b) => a[0] - b[0]);
