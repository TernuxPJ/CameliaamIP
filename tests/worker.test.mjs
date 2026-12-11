import test from 'node:test';
import assert from 'node:assert/strict';

import worker from '../src/index.js';
import {
  cleanInput,
  isValidIPv4,
  isValidIPv6,
  isValidCIDRv4,
  isValidDomain,
  isPrivateIP,
  isBogonIP,
  getCountryName
} from '../src/utils/validators.js';
import {
  ipv4ToLong,
  cidrToRange,
  expandIPv6,
  ipv6ToBigInt,
  cidrMatchV6,
  binarySearchRanges,
  toReversePtrDomain
} from '../src/utils/ipMath.js';
import { parseUserAgent } from '../src/utils/userAgent.js';
import { COMPILED_IRAN_RANGES, KNOWN_OPERATORS } from '../src/data/operators.js';
import { buildReport } from '../src/services/reportBuilder.js';

test('validators handle IPv4, IPv6, CIDR, Domain, and Bogon ranges accurately', () => {
  assert.equal(isValidIPv4('1.1.1.1'), true);
  assert.equal(isValidIPv4('185.147.179.11'), true);
  assert.equal(isValidIPv4('256.1.1.1'), false);
  assert.equal(isValidIPv4('01.1.1.1'), false);

  assert.equal(isValidIPv6('2606:4700::1'), true);
  assert.equal(isValidIPv6('::1'), true);
  assert.equal(isValidIPv6('2001:41d0:0001:1234::1'), true);
  assert.equal(isValidIPv6('2001::1::2'), false);
  assert.equal(isValidIPv6('not-an-ip'), false);

  assert.equal(isValidCIDRv4('185.147.176.0/22'), true);
  assert.equal(isValidCIDRv4('185.147.176.0/33'), false);

  assert.equal(isValidDomain('https://aparat.com/watch'), true);
  assert.equal(isValidDomain('1.1.1.1'), false);
  assert.equal(cleanInput('https://Cloudflare.com:443/path?a=1'), 'Cloudflare.com');
  assert.equal(cleanInput('[2606:4700::1]:443'), '2606:4700::1');

  assert.equal(isPrivateIP('10.0.0.1'), true);
  assert.equal(isPrivateIP('100.64.0.1'), true);
  assert.equal(isBogonIP('127.0.0.1'), true);
  assert.equal(isBogonIP('1.1.1.1'), false);
  assert.equal(getCountryName('US'), 'United States');
  assert.equal(getCountryName('T1'), 'Tor Network');
});

test('ipMath and built-in compiled Iran CIDRs resolve accurately without external APIs', () => {
  const [start, end] = cidrToRange('185.147.176.0/22');
  const target = ipv4ToLong('185.147.179.11');
  assert.equal(binarySearchRanges(target, [[start, end]]), true);
  assert.equal(binarySearchRanges(target, COMPILED_IRAN_RANGES), true);
  assert.equal(binarySearchRanges(ipv4ToLong('8.8.8.8'), COMPILED_IRAN_RANGES), false);

  const aparatEntry = KNOWN_OPERATORS.find((e) => target >= e.start && target <= e.end);
  assert.ok(aparatEntry);
  assert.equal(aparatEntry.data.asn, 59711);
  assert.equal(aparatEntry.data.latitude, 35.6892);
  assert.equal(aparatEntry.data.continent, 'AS');

  assert.equal(expandIPv6('::1'), '0000:0000:0000:0000:0000:0000:0000:0001');
  assert.equal(expandIPv6('2606:4700::1'), '2606:4700:0000:0000:0000:0000:0000:0001');
  assert.equal(cidrMatchV6(ipv6ToBigInt('2606:4700:4700::1111'), '2606:4700::/32'), true);
  assert.equal(cidrMatchV6(ipv6ToBigInt('2001:4860:4860::8888'), '2606:4700::/32'), false);

  assert.equal(toReversePtrDomain('1.1.1.1'), '1.1.1.1.in-addr.arpa');
  assert.ok(toReversePtrDomain('::1').endsWith('.ip6.arpa'));
});

test('parseUserAgent identifies modern desktop, mobile, and CLI clients', () => {
  const chrome = parseUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
  );
  assert.equal(chrome.browser, 'Chrome');
  assert.equal(chrome.engine, 'Blink');
  assert.equal(chrome.os, 'Windows');
  assert.equal(chrome.deviceType, 'Desktop');

  const cli = parseUserAgent('curl/8.7.1');
  assert.equal(cli.browser, 'cURL');
  assert.equal(cli.deviceType, 'CLI / API Client');
});

test('buildReport does not falsely flag normal hosting datacenters as proxy/VPN', () => {
  const req = new Request('https://cameliaam-ip.workers.dev/api', {
    headers: { 'User-Agent': 'Mozilla/5.0 Chrome/130.0.0.0' }
  });

  const dcReport = buildReport({
    clientIP: '185.147.179.11',
    allIPs: ['185.147.179.11'],
    detectedIPv4: '185.147.179.11',
    detectedIPv6: 'Not Detected',
    primaryVersion: 'IPv4',
    cf: { country: 'IR', asn: 59711, asOrganization: 'Saba Idea Hosting Infrastructure' },
    request: req
  });
  assert.equal(dcReport.security.is_datacenter, true);
  assert.equal(dcReport.security.is_proxy, false);
  assert.equal(dcReport.security.risk_level, 'LOW');

  const torReport = buildReport({
    clientIP: '185.220.101.1',
    allIPs: ['185.220.101.1'],
    detectedIPv4: '185.220.101.1',
    detectedIPv6: 'Not Detected',
    primaryVersion: 'IPv4',
    cf: { country: 'T1', isTor: true, asn: 60792, asOrganization: 'Tor Network' },
    request: req
  });
  assert.equal(torReport.security.is_tor, true);
  assert.equal(torReport.security.is_proxy, true);
  assert.equal(torReport.security.risk_level, 'HIGH');
  assert.equal(torReport.security.threat_score, 90);
});

test('Worker router handles /api/health, /api/raw, OPTIONS, and bogon rejection', async () => {
  const healthRes = await worker.fetch(new Request('https://cameliaam-ip.workers.dev/api/health'), {});
  assert.equal(healthRes.status, 200);
  const healthJson = await healthRes.json();
  assert.equal(healthJson.status, 'ok');
  assert.equal(healthJson.service, 'CameliaamIP');
  assert.match(healthRes.headers.get('Cache-Control'), /no-store/);

  const rawRes = await worker.fetch(
    new Request('https://cameliaam-ip.workers.dev/api/raw', {
      headers: { 'CF-Connecting-IP': '1.1.1.1' }
    }),
    {}
  );
  assert.equal(rawRes.status, 200);
  assert.equal((await rawRes.text()).trim(), '1.1.1.1');

  const bogonRes = await worker.fetch(
    new Request('https://cameliaam-ip.workers.dev/api/lookup?q=192.168.1.1'),
    {}
  );
  assert.equal(bogonRes.status, 400);

  const preflight = await worker.fetch(
    new Request('https://cameliaam-ip.workers.dev/api', { method: 'OPTIONS' }),
    {}
  );
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), '*');
});
