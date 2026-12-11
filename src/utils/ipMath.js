export function ipv4ToLong(ip) {
  const parts = ip.split('.').map(Number);
  return (
    (((parts[0] << 24) >>> 0) +
      ((parts[1] << 16) >>> 0) +
      ((parts[2] << 8) >>> 0) +
      parts[3]) >>>
    0
  );
}

export function cidrToRange(cidr) {
  const [ip, bitsStr] = cidr.split('/');
  const bits = parseInt(bitsStr, 10);
  const base = ipv4ToLong(ip);
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  const start = (base & mask) >>> 0;
  const end = (start | (~mask >>> 0)) >>> 0;
  return [start, end];
}

export function expandIPv6(ip) {
  const normalized = ip.trim().toLowerCase();
  if (!normalized.includes('::')) {
    return normalized
      .split(':')
      .map((part) => part.padStart(4, '0'))
      .join(':');
  }

  const [leftRaw, rightRaw] = normalized.split('::');
  const leftParts = leftRaw ? leftRaw.split(':').filter(Boolean) : [];
  const rightParts = rightRaw ? rightRaw.split(':').filter(Boolean) : [];
  const missingCount = Math.max(0, 8 - (leftParts.length + rightParts.length));
  const middle = Array(missingCount).fill('0000');

  return [...leftParts, ...middle, ...rightParts]
    .slice(0, 8)
    .map((part) => (part || '0').padStart(4, '0'))
    .join(':');
}

export function ipv6ToBigInt(ip) {
  try {
    const full = expandIPv6(ip);
    const parts = full.split(':');
    if (parts.length !== 8) return 0n;
    let res = 0n;
    for (const part of parts) {
      res = (res << 16n) | BigInt(parseInt(part || '0', 16));
    }
    return res;
  } catch {
    return 0n;
  }
}

export function cidrMatchV6(targetBigInt, prefixStr) {
  const [baseIp, maskBitsStr] = prefixStr.split('/');
  const maskBits = BigInt(parseInt(maskBitsStr, 10));
  if (maskBits === 0n) return true;
  if (maskBits < 0n || maskBits > 128n) return false;
  const baseBigInt = ipv6ToBigInt(baseIp);
  const shift = 128n - maskBits;
  return (targetBigInt >> shift) === (baseBigInt >> shift);
}

export function binarySearchRanges(targetLong, ranges) {
  let low = 0;
  let high = ranges.length - 1;
  while (low <= high) {
    const mid = (low + high) >>> 1;
    const [start, end] = ranges[mid];
    if (targetLong >= start && targetLong <= end) {
      return true;
    }
    if (targetLong < start) {
      high = mid - 1;
    } else {
      low = mid + 1;
    }
  }
  return false;
}

export function toReversePtrDomain(ip) {
  if (ip.includes('.')) {
    return ip.split('.').reverse().join('.') + '.in-addr.arpa';
  }
  if (ip.includes(':')) {
    const nibbles = expandIPv6(ip).replace(/:/g, '').split('').reverse().join('.');
    return `${nibbles}.ip6.arpa`;
  }
  return null;
}
