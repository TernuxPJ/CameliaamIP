import { EU_COUNTRIES, NOT_PROVIDED } from '../config/constants.js';
import { parseUserAgent } from '../utils/userAgent.js';
import {
  getCountryName,
  isBogonIP,
  isLoopbackIP,
  isMulticastIP,
  isPrivateIP
} from '../utils/validators.js';

const RESIDENTIAL_ISP_REGEX =
  /\b(telecom|telekom|vodafone|comcast|xfinity|verizon|at&t|t-mobile|orange|telefonica|movistar|bt\s|british telecom|virgin media|sky broadband|rogers|bell canada|telus|telstra|optus|ntt|kddi|softbank|deutsche telekom|swisscom|kpn|ziggo|proxi|free sas|sfr|bouygues|mci|irancell|mtn|shatel|mokhaberat|tci|rightel|hiweb|pishgaman|mobinnet|parsonline|fanava|sabanet|asiatech adsl)\b/i;

const DC_REGEX =
  /\b(bhs solutions|saba idea|aparat|arvan|abr arvan|afranet|hostiran|parsvds|tebyan|zscaler|ovh|hetzner|g-core|gcore|digitalocean|linode|vultr|choopa|contabo|netcup|ionos|strato|scaleway|leaseweb|m247|datacamp|cdn77|datapacket|clouvider|aeza|melbicom|pq hosting|bluevps|hostinger|kamatera|upcloud|fly\.io|render|vercel|netlify|frantech|buyvm|hosthatch|greencloud|racknerd|hyonix|zenlayer|equinix|cogent|hurricane electric|rackspace|aws|amazon|google cloud|google llc|microsoft|azure|cloudflare|oracle|fastly|akamai|alibaba|tencent|ibm cloud|xserver|sakura|kagoya|hosting|datacenter|data center|colocation|colo|vps|dedicated|cloud|server|servers|compute|solutions gmbh)\b/i;

const VPN_REGEX =
  /\b(vpn|proxy|tunnel|shield|mullvad|nordvpn|expressvpn|surfshark|proton|wireguard|warp|shadowsocks|vless|zscaler|private internet access|cyberghost|ipvanish|windscribe|ivpn|airvpn|hide\.me|astrill|perfect privacy)\b/i;

export function buildReport({
  clientIP,
  allIPs,
  detectedIPv4,
  detectedIPv6,
  primaryVersion,
  cf = {},
  request,
  geoOverride = null,
  domainMeta = null
}) {
  const userAgent = request.headers.get('User-Agent') || NOT_PROVIDED;
  const browserInfo = parseUserAgent(userAgent);

  const rawAsn = geoOverride?.asn ?? (cf.asn ? Number(cf.asn) : null);
  const asnOrg = geoOverride?.asOrganization || cf.asOrganization || NOT_PROVIDED;
  const isp = geoOverride?.isp || asnOrg;
  const countryCode =
    geoOverride?.country && geoOverride.country !== NOT_PROVIDED
      ? geoOverride.country
      : cf.country || request.headers.get('CF-IPCountry') || NOT_PROVIDED;

  const orgLower = `${asnOrg} ${isp}`.toLowerCase();
  const isKnownResidential = RESIDENTIAL_ISP_REGEX.test(orgLower);
  const isDatacenter =
    geoOverride?.isDatacenter ?? (!isKnownResidential && DC_REGEX.test(orgLower));
  const isVPNOrg = VPN_REGEX.test(orgLower);
  const isTor =
    countryCode === 'T1' ||
    cf.isTor === true ||
    rawAsn === 60792 ||
    orgLower.includes('tor network');

  // Accurate proxy flag: only true for actual VPN/Proxy/Tor gateways, not normal hosting datacenters
  const isProxy = isVPNOrg || isTor;

  let threatScore = isDatacenter ? 15 : 0;
  if (isTor) threatScore = 90;
  else if (isVPNOrg) threatScore += 30;
  threatScore = Math.min(100, threatScore);

  let riskLevel = 'LOW';
  if (threatScore >= 60 || isTor) riskLevel = 'HIGH';
  else if (threatScore >= 25 || isVPNOrg) riskLevel = 'MEDIUM';

  let networkType = 'Public';
  if (isTor) networkType = 'Tor Exit Node';
  else if (isVPNOrg) networkType = 'Proxy / VPN Gateway';
  else if (isDatacenter) networkType = 'Datacenter / Hosting';
  else if (clientIP.includes(':')) networkType = 'IPv6 Residential / ISP';
  else networkType = 'IPv4 Residential / ISP';

  const report = {
    ip: {
      address: clientIP,
      version: primaryVersion,
      ipv4: detectedIPv4,
      ipv6: detectedIPv6,
      chain: allIPs,
      ptr: geoOverride?.ptr || NOT_PROVIDED,
      bgp_prefix: geoOverride?.bgpPrefix || NOT_PROVIDED,
      is_private: isPrivateIP(clientIP),
      is_loopback: isLoopbackIP(clientIP),
      is_multicast: isMulticastIP(clientIP),
      is_bogon: isBogonIP(clientIP)
    },
    location: {
      country: countryCode,
      country_code: countryCode,
      country_name: getCountryName(countryCode),
      region: geoOverride?.region ?? (cf.region || NOT_PROVIDED),
      region_code: geoOverride?.regionCode ?? (cf.regionCode || NOT_PROVIDED),
      city: geoOverride?.city ?? (cf.city || NOT_PROVIDED),
      postal_code: cf.postalCode || NOT_PROVIDED,
      latitude: geoOverride?.latitude ?? (cf.latitude ? parseFloat(cf.latitude) : null),
      longitude: geoOverride?.longitude ?? (cf.longitude ? parseFloat(cf.longitude) : null),
      timezone: geoOverride?.timezone ?? (cf.timezone || NOT_PROVIDED),
      continent: geoOverride?.continent ?? (cf.continent || NOT_PROVIDED),
      is_eu:
        cf.isEUCountry === '1' ||
        (countryCode !== NOT_PROVIDED ? EU_COUNTRIES.has(countryCode) : false)
    },
    network: {
      asn: rawAsn ? `AS${rawAsn}` : NOT_PROVIDED,
      asn_org: asnOrg,
      isp,
      rir: geoOverride?.rir || NOT_PROVIDED,
      allocated: geoOverride?.allocated || NOT_PROVIDED,
      colocation: cf.colo || NOT_PROVIDED,
      network_type: networkType,
      source: geoOverride?.source || 'CameliaamIP Live Telemetry'
    },
    security: {
      threat_score: threatScore,
      is_proxy: isProxy,
      is_tor: isTor,
      is_datacenter: isDatacenter,
      is_vpn: isVPNOrg,
      risk_level: riskLevel
    }
  };

  if (domainMeta) {
    report.domain = domainMeta;
  }

  if (!geoOverride) {
    report.browser = {
      name: browserInfo.browser,
      version: browserInfo.version,
      engine: browserInfo.engine,
      operating_system: browserInfo.os,
      os_version: browserInfo.osVersion,
      device_type: browserInfo.deviceType,
      user_agent: userAgent
    };
    report.request = {
      protocol: cf.httpProtocol || 'HTTP/2',
      tls_version: cf.tlsVersion || NOT_PROVIDED,
      tls_cipher: cf.tlsCipher || NOT_PROVIDED,
      tcp_rtt_ms: typeof cf.clientTcpRtt === 'number' ? cf.clientTcpRtt : null,
      accept_language: request.headers.get('Accept-Language') || NOT_PROVIDED
    };
  }

  return report;
}
