<p align="center">
  <img src="./assets/banner.png" alt="CameliaamIP — Instant IP, Domain & Network Lookup" width="100%" />
</p>

<p align="center">
  <img src="./assets/icon.png" alt="CameliaamIP Icon" width="76" />
</p>

<h1 align="center">CameliaamIP</h1>

<p align="center">
  <strong>Instant IP Address, Domain, DNS &amp; WebRTC Leak Lookup</strong><br />
  Minimalist Black &amp; Royal Blue multi-page web platform with zero external API keys, live BGP/ASN routing intelligence, and 258 bundled country flags.
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#api-endpoints">API Endpoints</a> •
  <a href="#development">Development</a>
</p>

---

## Features

- **Pure Flat Black & Royal Blue Minimalism (Zero Glass, Zero Gradients):**
  - **`/` — My IP:** Dual-stack IPv4 & IPv6 showcase, one-click Copy & JSON export, inline quick IP/domain lookup, unified 2-column Network & Location details card with 258 local PNG country flags, plus Privacy & Browser summaries.
  - **`/lookup` — IP Lookup:** Query any public IPv4, IPv6, or domain for ISP, ASN, BGP prefix, RIR, reverse PTR hostname, location, and accurate datacenter vs. VPN/proxy classification.
  - **`/leak-test` — WebRTC Leak Test:** Real-time RFC 5245 STUN ICE candidate audit separating mDNS/LAN interfaces from public WAN leaks.
  - **`/dns` — DNS Lookup:** Live `A`, `AAAA`, `MX`, `TXT`, `NS`, `CNAME`, `SOA`, `CAA`, and reverse IP `PTR` lookups with TTLs.
  - **`/api-docs` — Developer API:** Interactive endpoint playground and ready-to-copy `curl` commands.
- **Zero External REST APIs & Zero Tracking:** All `/api/*` endpoints return `Cache-Control: no-store`, with strict XSS-safe DOM escaping across all pages.

## Architecture

```text
CameliaamIP/
├── .github/workflows/deploy.yml   # Automated test & deploy pipeline
├── assets/                        # Minimalist brand icon & README banner
├── wrangler.toml                  # Runtime & static assets config
├── src/
│   ├── index.js                   # Router, CORS & static asset delegation
│   ├── config/constants.js        # Version, headers & region constants
│   ├── data/operators.js          # Built-in operator, IPv6 & compiled CIDR tables
│   ├── utils/                     # Validators, IPv4/IPv6 math, UA parser, HTTP helpers
│   ├── services/                  # DoH DNS/PTR/BGP, resolver & report builder
│   └── handlers/                  # /api, /api/lookup, /api/dns, /api/raw, /api/health
├── public/
│   ├── index.html                 # Page 1: My IP
│   ├── lookup/index.html          # Page 2: IP Lookup
│   ├── leak-test/index.html       # Page 3: WebRTC Leak Test
│   ├── dns/index.html             # Page 4: DNS & Reverse PTR Lookup
│   ├── api-docs/index.html        # Page 5: Interactive API Reference
│   ├── 404.html                   # Custom 404 page
│   ├── assets/flags/              # 258 bundled local country flag PNGs
│   ├── css/                       # Flat Black & Blue Minimalism tokens, base & components
│   └── js/                        # Modular per-page scripts + shared utilities
└── tests/worker.test.mjs          # Node.js unit test suite
```

## API Endpoints

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api` or `/api/self` | `GET` | Full JSON report for the caller's connection |
| `/api/raw` | `GET` | Plain-text public IP address (ideal for `curl` & shell scripts) |
| `/api/lookup?q=<ip\|domain>` | `GET` | IPv4, IPv6, or domain lookup with BGP prefix, ASN, RIR & PTR |
| `/api/dns?name=<domain\|ip>&type=<TYPE>` | `GET` | Live DNS lookup (`A`, `AAAA`, `MX`, `TXT`, `NS`, `CNAME`, `SOA`, `CAA`, `PTR`, or `ALL`) |
| `/api/health` | `GET` | Service health and version probe |

## Development

```bash
npm install
npm test
npm run dev
```

Every push to `main` automatically runs syntax checks, executes the unit test suite, and deploys via `.github/workflows/deploy.yml`.

## License

MIT © 2026 CameliaamIP
