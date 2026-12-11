import { NOT_PROVIDED } from '../config/constants.js';

export function parseUserAgent(userAgent) {
  const result = {
    browser: NOT_PROVIDED,
    version: NOT_PROVIDED,
    engine: NOT_PROVIDED,
    os: NOT_PROVIDED,
    osVersion: NOT_PROVIDED,
    deviceType: 'Desktop'
  };

  if (!userAgent || userAgent === NOT_PROVIDED) return result;

  if (/iPad|Tablet|PlayBook|Silk/i.test(userAgent)) {
    result.deviceType = 'Tablet';
  } else if (/Mobile|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(userAgent)) {
    result.deviceType = 'Mobile';
  } else if (/curl|wget|HTTPie|python-requests|Go-http-client|Postman/i.test(userAgent)) {
    result.deviceType = 'CLI / API Client';
  }

  const browserPatterns = [
    { re: /Edg(?:A|iOS)?\/([\d.]+)/, name: 'Edge' },
    { re: /OPR\/([\d.]+)/, name: 'Opera' },
    { re: /Brave\/([\d.]+)/, name: 'Brave' },
    { re: /Vivaldi\/([\d.]+)/, name: 'Vivaldi' },
    { re: /CriOS\/([\d.]+)/, name: 'Chrome (iOS)' },
    { re: /FxiOS\/([\d.]+)/, name: 'Firefox (iOS)' },
    { re: /Chrome\/([\d.]+)/, name: 'Chrome' },
    { re: /Firefox\/([\d.]+)/, name: 'Firefox' },
    { re: /Version\/([\d.]+).*Safari/, name: 'Safari' },
    { re: /curl\/([\d.]+)/i, name: 'cURL' }
  ];

  for (const { re, name } of browserPatterns) {
    const m = userAgent.match(re);
    if (m) {
      result.browser = name;
      result.version = m[1];
      break;
    }
  }

  if (result.browser === NOT_PROVIDED) {
    const m = userAgent.match(/Safari\/([\d.]+)/);
    if (m) {
      result.browser = 'Safari';
      result.version = m[1];
    }
  }

  if (/Edg\/|Chrome\/|OPR\/|Vivaldi\//.test(userAgent)) {
    result.engine = 'Blink';
  } else if (/Gecko\//.test(userAgent) && /Firefox\//.test(userAgent)) {
    result.engine = 'Gecko';
  } else if (/AppleWebKit/.test(userAgent)) {
    result.engine = 'WebKit';
  }

  const osPatterns = [
    { re: /Windows NT 11\.0/, name: 'Windows', version: '11' },
    { re: /Windows NT 10\.0/, name: 'Windows', version: '10/11' },
    { re: /Windows NT 6\.3/, name: 'Windows', version: '8.1' },
    { re: /Android ([\d.]+)/, name: 'Android', version: (m) => m },
    { re: /(?:iPhone|CPU) OS ([\d_]+)/, name: 'iOS', version: (m) => m.replace(/_/g, '.') },
    { re: /Mac OS X ([\d_]+)/, name: 'macOS', version: (m) => m.replace(/_/g, '.') },
    { re: /CrOS/, name: 'ChromeOS', version: NOT_PROVIDED },
    { re: /Linux/, name: 'Linux', version: NOT_PROVIDED }
  ];

  for (const os of osPatterns) {
    const m = userAgent.match(os.re);
    if (m) {
      result.os = os.name;
      result.osVersion = typeof os.version === 'function' ? os.version(m[1]) : os.version;
      break;
    }
  }

  return result;
}
