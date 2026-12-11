(() => {
  const { copyText, fetchNoStore, downloadJson, buildCountryNode, dedupeJoin } = window.CameliaamUI;
  let activeReport = null;

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value ?? 'Not Provided';
  }

  function setNode(id, node) {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = '';
    el.appendChild(node);
  }

  function setBadge(id, text, variant) {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = '';
    const span = document.createElement('span');
    span.className = `badge ${variant || ''}`.trim();
    span.textContent = text;
    el.appendChild(span);
  }

  function renderReport(payload) {
    activeReport = payload;
    const d = payload.data;

    // Strictly separate IPv4 vs IPv6 so IPv6 never appears inside the IPv4 box
    const ipv4Val = d.ip.ipv4 && d.ip.ipv4 !== 'Not Detected' ? d.ip.ipv4 : 'Not Detected';
    const ipv6Val = d.ip.ipv6 && d.ip.ipv6 !== 'Not Detected' ? d.ip.ipv6 : 'Not Detected';

    setText('heroIpv4', ipv4Val);
    setText('heroIpv6', ipv6Val);
    setText('heroVersion', d.ip.version === 'IPv4' ? 'Active · IPv4' : 'IPv4');

    const v6Badge = document.getElementById('heroV6Badge');
    if (v6Badge) {
      v6Badge.textContent = d.ip.version === 'IPv6' ? 'Active · IPv6' : 'IPv6';
      v6Badge.className = d.ip.version === 'IPv6' ? 'badge info' : 'badge';
    }

    const copyV4Btn = document.getElementById('copyIpBtn');
    if (copyV4Btn) copyV4Btn.disabled = !d.ip.address || d.ip.address === '0.0.0.0';

    const copyV6Btn = document.getElementById('copyIpv6Btn');
    if (copyV6Btn) copyV6Btn.disabled = ipv6Val === 'Not Detected';

    const cityRegion = dedupeJoin(d.location.city, d.location.region);

    setNode('statCountry', buildCountryNode(d.location.country_code, d.location.country_name, true));
    setText('statLocation', cityRegion || 'Not Provided');
    setText('statIsp', d.network.isp || 'Not Provided');

    const riskVariant =
      d.security.risk_level === 'LOW'
        ? 'success'
        : d.security.risk_level === 'MEDIUM'
          ? 'warning'
          : 'danger';
    setBadge('heroRiskBadge', `${d.security.risk_level} RISK`, riskVariant);

    // Unified IP Details Card — Left (Network & ISP)
    setText('netTypeBadge', d.network.network_type || 'Public');
    setText('netIsp', d.network.isp);
    setText('netOrg', d.network.asn_org);
    setText('netAsn', d.network.asn);
    setText('netPrefix', d.ip.bgp_prefix || 'Not Provided');
    setText('netPtr', d.ip.ptr);
    setText('netRir', d.network.rir || 'Not Provided');

    // Unified IP Details Card — Right (Location)
    setNode('geoCountry', buildCountryNode(d.location.country_code, d.location.country_name, false));
    setText('geoRegion', d.location.region);
    setText('geoCity', d.location.city);
    setText('geoPostal', d.location.postal_code);
    setText('geoTz', d.location.timezone);

    const coordsEl = document.getElementById('geoCoords');
    if (coordsEl) {
      if (d.location.latitude != null && d.location.longitude != null) {
        const lat = d.location.latitude;
        const lon = d.location.longitude;
        coordsEl.innerHTML = '';
        const a = document.createElement('a');
        a.href = `https://www.openstreetmap.org/?mlat=${encodeURIComponent(lat)}&mlon=${encodeURIComponent(lon)}#map=11/${encodeURIComponent(lat)}/${encodeURIComponent(lon)}`;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = `${lat}, ${lon}`;
        coordsEl.appendChild(a);
      } else {
        coordsEl.textContent = 'Not Provided';
      }
    }

    // Security & Privacy Card
    setBadge('secRisk', d.security.risk_level, riskVariant);
    setBadge('secProxy', d.security.is_proxy ? 'Detected' : 'Clear', d.security.is_proxy ? 'warning' : 'success');
    setBadge('secTor', d.security.is_tor ? 'Tor Exit' : 'Clean', d.security.is_tor ? 'danger' : 'success');
    setBadge(
      'secDc',
      d.security.is_datacenter ? 'Datacenter / Hosting' : 'Residential / ISP',
      d.security.is_datacenter ? 'info' : 'success'
    );
    setText('secThreat', `${d.security.threat_score} / 100`);

    // Browser & Connection Card
    if (d.browser) {
      setText(
        'sysOs',
        `${d.browser.operating_system}${d.browser.os_version !== 'Not Provided' ? ' ' + d.browser.os_version : ''}`
      );
      setText(
        'sysBrowser',
        `${d.browser.name}${d.browser.version !== 'Not Provided' ? ' ' + d.browser.version : ''}`
      );
      setText('sysUa', d.browser.user_agent);
    }
    if (d.request) {
      const rttSuffix = d.request.tcp_rtt_ms != null ? ` · ${d.request.tcp_rtt_ms}ms` : '';
      setText('sysProto', `${d.request.protocol} · ${d.request.tls_version}${rttSuffix}`);
    }

    document.getElementById('loadingState')?.classList.add('hidden');
    document.getElementById('dashboardContent')?.classList.remove('hidden');
  }

  async function loadTelemetry() {
    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) refreshBtn.disabled = true;

    try {
      const payload = await fetchNoStore('/api');
      renderReport(payload);
    } catch (err) {
      const loading = document.getElementById('loadingState');
      if (loading) {
        loading.innerHTML = '';
        const box = document.createElement('div');
        box.className = 'alert-banner danger';
        box.textContent = `Failed to load live IP information: ${err.message}`;
        loading.appendChild(box);
      }
    } finally {
      if (refreshBtn) refreshBtn.disabled = false;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('copyIpBtn')?.addEventListener('click', () => {
      if (activeReport?.data?.ip?.address) {
        copyText(activeReport.data.ip.address, 'IP address copied');
      }
    });

    document.getElementById('copyIpv6Btn')?.addEventListener('click', () => {
      const v6 = activeReport?.data?.ip?.ipv6;
      if (v6 && v6 !== 'Not Detected') {
        copyText(v6, 'IPv6 address copied');
      }
    });

    document.getElementById('refreshBtn')?.addEventListener('click', loadTelemetry);

    document.getElementById('exportJsonBtn')?.addEventListener('click', () => {
      if (!activeReport) return;
      const ip = activeReport.data.ip.address.replace(/[^a-zA-Z0-9._-]/g, '_');
      downloadJson(activeReport, `cameliaam-ip-${ip}.json`);
    });

    document.getElementById('quickLookupForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = document.getElementById('quickLookupInput')?.value?.trim();
      if (!q) return;
      window.location.href = `/lookup/?q=${encodeURIComponent(q)}`;
    });

    loadTelemetry();
  });
})();
