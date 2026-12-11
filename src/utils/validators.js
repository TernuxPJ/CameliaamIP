import { NOT_PROVIDED } from '../config/constants.js';

export function cleanInput(str) {
  if (typeof str !== 'string') return '';
  let s = str.trim();
  s = s.replace(/^https?:\/\//i, '');
  s = s.split('/')[0].split('?')[0].split('#')[0];
  // Strip bracketed IPv6 port: [2001:db8::1]:443 -> 2001:db8::1
  if (s.startsWith('[')) {
    const end = s.indexOf(']');
    if (end !== -1) return s.slice(1, end).trim();
  }
  // Strip host:port for IPv4 or domain (only if single colon)
  if ((s.match(/:/g) || []).length === 1) {
    s = s.split(':')[0];
  }
  return s.replace(/\.$/, '').trim();
}

export function isValidIPv4(ip) {
  if (typeof ip !== 'string') return false;
  const parts = ip.split('.');
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    if (part.length > 1 && part.startsWith('0')) return false;
    const n = Number(part);
    return n >= 0 && n <= 255;
  });
}

export function isValidIPv6(ip) {
  if (typeof ip !== 'string' || !ip.includes(':') || ip.length > 45) return false;
  if (!/^[0-9a-fA-F:]+$/.test(ip)) return false;
  const doubleColons = ip.split('::');
  if (doubleColons.length > 2) return false;

  if (doubleColons.length === 2) {
    const left = doubleColons[0] ? doubleColons[0].split(':') : [];
    const right = doubleColons[1] ? doubleColons[1].split(':') : [];
    if (left.length + right.length >= 8) return false;
    return [...left, ...right].every((g) => /^[0-9a-fA-F]{1,4}$/.test(g));
  }

  const groups = ip.split(':');
  return groups.length === 8 && groups.every((g) => /^[0-9a-fA-F]{1,4}$/.test(g));
}

export function isValidCIDRv4(str) {
  if (typeof str !== 'string' || !str.includes('/')) return false;
  const [ip, bitsStr] = str.split('/');
  if (!/^\d{1,2}$/.test(bitsStr)) return false;
  const bits = Number(bitsStr);
  return isValidIPv4(ip) && bits >= 0 && bits <= 32;
}

export function isValidDomain(str) {
  if (typeof str !== 'string') return false;
  const clean = cleanInput(str);
  if (clean.length === 0 || clean.length > 253) return false;
  if (isValidIPv4(clean) || isValidIPv6(clean)) return false;
  return /^(?!-)(?:[a-zA-Z0-9-]{1,63}(?<!-)\.)+[a-zA-Z]{2,63}$/.test(clean);
}

export function isPrivateIP(ip) {
  if (typeof ip !== 'string') return false;
  return (
    /^10\./.test(ip) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ||
    /^192\.168\./.test(ip) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip) || // RFC 6598 CGNAT
    /^169\.254\./.test(ip) || // Link-local IPv4
    /^f[cd][0-9a-f]{2}:/i.test(ip) || // Unique local IPv6
    /^fe[89ab][0-9a-f]:/i.test(ip) // Link-local IPv6
  );
}

export function isLoopbackIP(ip) {
  if (typeof ip !== 'string') return false;
  return /^127\./.test(ip) || ip === '::1' || ip === '0:0:0:0:0:0:0:1';
}

export function isMulticastIP(ip) {
  if (typeof ip !== 'string') return false;
  return /^22[4-9]\./.test(ip) || /^23\d\./.test(ip) || /^ff[0-9a-f]{2}:/i.test(ip);
}

export function isBogonIP(ip) {
  if (typeof ip !== 'string') return true;
  return (
    isPrivateIP(ip) ||
    isLoopbackIP(ip) ||
    isMulticastIP(ip) ||
    /^0\./.test(ip) ||
    /^24\d\.|^25[0-5]\./.test(ip) ||
    ip === '::'
  );
}

export function getCountryName(code) {
  if (!code || code === NOT_PROVIDED || code === 'XX' || code === 'Unknown') {
    return NOT_PROVIDED;
  }
  if (code === 'T1') return 'Tor Network';
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code.toUpperCase()) || code;
  } catch {
    return code;
  }
}
