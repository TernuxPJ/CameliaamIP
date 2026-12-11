(() => {
  const { escapeHtml, copyText, fetchNoStore, downloadJson, renderCountryHtml, dedupeJoin } =
    window.CameliaamUI;
  const HISTORY_KEY = 'cameliaam_lookup_history';
  let lastResult = null;

  function getHistory() {
    try {
      return JSON.parse(sessionStorage.getItem(HISTORY_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function pushHistory(query) {
    const items = [query, ...getHistory().filter((q) => q !== query)].slice(0, 6);
    try {
      sessionStorage.setItem(HISTORY_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
    renderHistory();
  }

  function renderHistory() {
    const container = document.getElementById('recentHistory');
    if (!container) return;
    const items = getHistory();
    if (!items.length) {
      container.innerHTML = '';
      return;
    }
    container.innerHTML =
      '<span class="kv-k" style="font-size:12px;">Recent:</span>' +
      items
        .map((item) => `<button type="button" class="chip" data-query="${escapeHtml(item)}">${escapeHtml(item)}</button>`)
        .join('');

    container.querySelectorAll('.chip').forEach((btn) => {
      btn.addEventListener('click', () => runLookup(btn.getAttribute('data-query')));
    });
  }

  function renderError(message) {
    const out = document.getElementById('lookupOutput');
    if (!out) return;
    out.classList.remove('hidden');
    out.innerHTML = `<div class="alert-banner danger"><div><div class="alert-title">Lookup Failed</div><div class="alert-desc">${escapeHtml(message)}</div></div></div>`;
  }

  function renderResult(payload) {
    lastResult = payload;
    const d = payload.data;
    const regionText = dedupeJoin(d.location.city, d.location.region, d.location.country_name);
    const coordsText =
      d.location.latitude != null && d.location.longitude != null
        ? `${d.location.latitude}, ${d.location.longitude}`
        : 'Not Provided';

    const riskVariant =
      d.security.risk_level === 'LOW'
        ? 'success'
        : d.security.risk_level === 'MEDIUM'
          ? 'warning'
          : 'danger';

    let domainHtml = '';
    if (d.domain) {
      const v4 = d.domain.resolved_ipv4?.length ? d.domain.resolved_ipv4.join(', ') : 'None';
      const v6 = d.domain.resolved_ipv6?.length ? d.domain.resolved_ipv6.join(', ') : 'None';
      domainHtml = `
        <div class="alert-banner info mt-1">
          <div>
            <div class="alert-title">Domain Resolved: <span class="mono">${escapeHtml(d.domain.query)}</span></div>
            <div class="alert-desc mono">A: ${escapeHtml(v4)} &nbsp;|&nbsp; AAAA: ${escapeHtml(v6)}</div>
          </div>
        </div>`;
    }

    const out = document.getElementById('lookupOutput');
    out.classList.remove('hidden');
    out.innerHTML = `
      ${domainHtml}
      <div class="hero-panel mt-2">
        <div class="hero-top">
          <div>
            <div class="page-eyebrow">Resolved Target · ${escapeHtml(d.network.source)}</div>
            <div class="hero-ip" style="font-size:clamp(1.4rem,3.6vw,2.25rem);">${escapeHtml(d.ip.address)}</div>
          </div>
          <div class="hero-actions">
            <span class="badge info">${escapeHtml(d.ip.version)}</span>
            <span class="badge ${riskVariant}">${escapeHtml(d.security.risk_level)} RISK (${d.security.threat_score}/100)</span>
            <button type="button" class="btn btn-primary" id="copyLookupIp">Copy IP</button>
            <button type="button" class="btn" id="downloadLookupJson">Export JSON</button>
          </div>
        </div>
      </div>

      <section class="card">
        <div class="card-header">
          <span class="card-title">IP Address Details</span>
          <span class="badge">${escapeHtml(d.network.network_type)}</span>
        </div>
        <div class="details-split">
          <div class="details-col">
            <div class="details-subhead">Network &amp; BGP</div>
            <div class="kv-row"><span class="kv-k">ISP / Provider</span><span class="kv-v">${escapeHtml(d.network.isp)}</span></div>
            <div class="kv-row"><span class="kv-k">Organization</span><span class="kv-v">${escapeHtml(d.network.asn_org)}</span></div>
            <div class="kv-row"><span class="kv-k">ASN</span><span class="kv-v mono">${escapeHtml(d.network.asn)}</span></div>
            <div class="kv-row"><span class="kv-k">BGP Prefix (CIDR)</span><span class="kv-v mono">${escapeHtml(d.ip.bgp_prefix)}</span></div>
            <div class="kv-row"><span class="kv-k">Registry (RIR)</span><span class="kv-v mono">${escapeHtml(d.network.rir)}</span></div>
            <div class="kv-row"><span class="kv-k">Hostname (PTR)</span><span class="kv-v mono">${escapeHtml(d.ip.ptr)}</span></div>
          </div>
          <div class="details-col">
            <div class="details-subhead">Location &amp; Classification</div>
            <div class="kv-row"><span class="kv-k">Country</span><span class="kv-v">${renderCountryHtml(d.location.country_code, d.location.country_name, false)}</span></div>
            <div class="kv-row"><span class="kv-k">Region / City</span><span class="kv-v">${escapeHtml(regionText)}</span></div>
            <div class="kv-row"><span class="kv-k">Coordinates</span><span class="kv-v mono">${escapeHtml(coordsText)}</span></div>
            <div class="kv-row"><span class="kv-k">Timezone</span><span class="kv-v mono">${escapeHtml(d.location.timezone)}</span></div>
            <div class="kv-row"><span class="kv-k">Assignment</span><span class="kv-v"><span class="badge ${d.security.is_datacenter ? 'info' : 'success'}">${d.security.is_datacenter ? 'Datacenter / Hosting' : 'Residential / ISP'}</span></span></div>
            <div class="kv-row"><span class="kv-k">Proxy / VPN</span><span class="kv-v"><span class="badge ${d.security.is_proxy ? 'warning' : 'success'}">${d.security.is_proxy ? 'Detected' : 'Clear'}</span></span></div>
            <div class="kv-row"><span class="kv-k">Tor Exit Node</span><span class="kv-v"><span class="badge ${d.security.is_tor ? 'danger' : 'success'}">${d.security.is_tor ? 'Yes' : 'No'}</span></span></div>
          </div>
        </div>
      </section>

      <div class="card mt-2">
        <div class="card-header">
          <span class="card-title">Raw JSON Response</span>
          <button type="button" class="btn btn-sm" id="copyRawLookupJson">Copy JSON</button>
        </div>
        <div class="card-pad">
          <pre class="code-block">${escapeHtml(JSON.stringify(payload, null, 2))}</pre>
        </div>
      </div>
    `;

    document.getElementById('copyLookupIp')?.addEventListener('click', () => copyText(d.ip.address, 'IP copied'));
    document.getElementById('copyRawLookupJson')?.addEventListener('click', () =>
      copyText(JSON.stringify(payload, null, 2), 'JSON copied')
    );
    document.getElementById('downloadLookupJson')?.addEventListener('click', () => {
      if (!lastResult) return;
      downloadJson(lastResult, `cameliaam-lookup-${d.ip.address.replace(/[^a-zA-Z0-9._-]/g, '_')}.json`);
    });
  }

  async function runLookup(rawQuery) {
    const input = document.getElementById('lookupInput');
    const btn = document.getElementById('lookupBtn');
    const query = (rawQuery ?? input?.value ?? '').trim();
    if (!query) return;

    if (input) input.value = query;
    if (btn) btn.disabled = true;

    const out = document.getElementById('lookupOutput');
    if (out) {
      out.classList.remove('hidden');
      out.innerHTML = '<div class="card card-pad"><div class="skeleton" style="width:45%;height:26px;"></div><div class="skeleton mt-1" style="height:120px;"></div></div>';
    }

    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('q', query);
    window.history.replaceState({}, '', nextUrl);

    try {
      const payload = await fetchNoStore(`/api/lookup?q=${encodeURIComponent(query)}`);
      pushHistory(query);
      renderResult(payload);
    } catch (err) {
      renderError(err.message);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderHistory();

    document.getElementById('lookupForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      runLookup();
    });

    document.querySelectorAll('[data-sample]').forEach((chip) => {
      chip.addEventListener('click', () => runLookup(chip.getAttribute('data-sample')));
    });

    const urlQuery = new URLSearchParams(window.location.search).get('q');
    if (urlQuery) {
      runLookup(urlQuery);
    }
  });
})();
