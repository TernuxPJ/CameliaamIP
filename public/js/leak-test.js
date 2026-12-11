(() => {
  const { escapeHtml, fetchNoStore, renderCountryHtml } = window.CameliaamUI;

  const PRIVATE_REGEX =
    /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|169\.254\.|127\.|::1$|f[cd][0-9a-f]{2}:|fe[89ab][0-9a-f]:)/i;

  function classifyCandidate(ip) {
    if (ip.endsWith('.local')) return { scope: 'mDNS Obfuscated', badge: 'info', isWan: false };
    if (PRIVATE_REGEX.test(ip)) return { scope: 'Private LAN / RFC1918', badge: 'warning', isWan: false };
    return { scope: 'Public WAN', badge: 'danger', isWan: true };
  }

  async function runAudit() {
    const startBtn = document.getElementById('runLeakBtn');
    const verdictEl = document.getElementById('leakVerdict');
    const tableBody = document.getElementById('candidateTableBody');
    const gatewayIpEl = document.getElementById('publicGatewayIp');
    const tlsEl = document.getElementById('transportSummary');
    const uaEl = document.getElementById('fingerprintSummary');

    if (startBtn) startBtn.disabled = true;
    verdictEl.className = 'alert-banner info';
    verdictEl.innerHTML = '<div><div class="alert-title">Running WebRTC Leak Test...</div><div class="alert-desc">Gathering ICE candidates via STUN and comparing against your detected public IP.</div></div>';
    tableBody.innerHTML = '<tr><td colspan="4" class="mono" style="color:var(--muted);">Gathering ICE candidates...</td></tr>';

    let serverIP = 'Unknown';
    try {
      const selfData = await fetchNoStore('/api');
      serverIP = selfData.data.ip.address;
      const countryHtml = renderCountryHtml(
        selfData.data.location.country_code,
        selfData.data.location.country_name,
        false
      );
      gatewayIpEl.innerHTML = `<div class="mono">${escapeHtml(serverIP)}</div><div style="margin-top:4px;font-size:12px;color:var(--text-soft);">${countryHtml}</div>`;
      const rtt = selfData.data.request?.tcp_rtt_ms != null ? ` · ${selfData.data.request.tcp_rtt_ms}ms` : '';
      tlsEl.textContent = `${selfData.data.request?.protocol || 'HTTP/2'} · ${selfData.data.request?.tls_version || 'TLS'}${rtt}`;
      uaEl.textContent = `${selfData.data.browser?.name || 'Browser'} on ${selfData.data.browser?.operating_system || 'OS'}`;
    } catch (err) {
      gatewayIpEl.textContent = `Error: ${err.message}`;
    }

    const PeerConn =
      window.RTCPeerConnection || window.webkitRTCPeerConnection || window.mozRTCPeerConnection;

    if (!PeerConn) {
      verdictEl.className = 'alert-banner success';
      verdictEl.innerHTML =
        '<div><div class="alert-title">WebRTC Disabled in Browser</div><div class="alert-desc">RTCPeerConnection is unavailable or blocked. No WebRTC IP leak is possible.</div></div>';
      tableBody.innerHTML = '<tr><td colspan="4" style="color:var(--muted);">RTCPeerConnection blocked by browser policy.</td></tr>';
      if (startBtn) startBtn.disabled = false;
      return;
    }

    const candidates = new Map();
    let finalized = false;

    const pc = new PeerConn({
      iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }]
    });

    function renderCandidates() {
      if (candidates.size === 0) {
        tableBody.innerHTML =
          '<tr><td colspan="4" style="color:var(--muted);">No ICE IP candidates exposed (fully masked or blocked).</td></tr>';
        return;
      }

      tableBody.innerHTML = Array.from(candidates.values())
        .map((c) => {
          const matchesPublic = c.ip === serverIP;
          const statusBadge = matchesPublic
            ? '<span class="badge success">Matches Public IP</span>'
            : c.isWan
              ? '<span class="badge danger">WAN Leak</span>'
              : `<span class="badge ${c.badge}">${escapeHtml(c.scope)}</span>`;

          return `
            <tr>
              <td class="mono">${escapeHtml(c.ip)}</td>
              <td class="mono">${escapeHtml(c.type)}</td>
              <td class="mono">${escapeHtml(c.protocol)}</td>
              <td>${statusBadge}</td>
            </tr>`;
        })
        .join('');
    }

    function finalize() {
      if (finalized) return;
      finalized = true;
      try {
        pc.close();
      } catch {
        // Ignore close errors
      }
      renderCandidates();

      const leakedWan = Array.from(candidates.values()).filter(
        (c) => c.isWan && c.ip !== serverIP
      );
      const exposedLan = Array.from(candidates.values()).filter(
        (c) => !c.isWan && !c.ip.endsWith('.local')
      );

      if (leakedWan.length > 0) {
        verdictEl.className = 'alert-banner danger';
        verdictEl.innerHTML = `<div><div class="alert-title">WebRTC Public WAN Leak Detected</div><div class="alert-desc">Your browser exposed public IP(s) different from your gateway (${escapeHtml(serverIP)}): <span class="mono">${escapeHtml(leakedWan.map((x) => x.ip).join(', '))}</span>.</div></div>`;
      } else if (exposedLan.length > 0) {
        verdictEl.className = 'alert-banner warning';
        verdictEl.innerHTML = `<div><div class="alert-title">No Public WAN Leak — Local LAN IP Visible</div><div class="alert-desc">Your public IP is protected, though local network interface(s) (${escapeHtml(exposedLan.map((x) => x.ip).join(', '))}) were reported via ICE.</div></div>`;
      } else {
        verdictEl.className = 'alert-banner success';
        verdictEl.innerHTML =
          '<div><div class="alert-title">Protected — Zero WebRTC Leak Detected</div><div class="alert-desc">No mismatched public WAN or unmasked local interfaces were exposed during STUN gathering.</div></div>';
      }

      if (startBtn) startBtn.disabled = false;
    }

    pc.onicecandidate = (event) => {
      if (!event.candidate) {
        finalize();
        return;
      }
      const line = event.candidate.candidate || '';
      const parts = line.split(' ');
      const protocol = (parts[2] || 'udp').toUpperCase();
      const ip = parts[4];
      const typeIdx = parts.indexOf('typ');
      const candType = typeIdx !== -1 && parts[typeIdx + 1] ? parts[typeIdx + 1] : 'unknown';

      if (ip && (/^[0-9a-fA-F.:]+$/.test(ip) || ip.endsWith('.local'))) {
        const cls = classifyCandidate(ip);
        if (!candidates.has(ip)) {
          candidates.set(ip, { ip, protocol, type: candType, ...cls });
          renderCandidates();
        }
      }
    };

    try {
      pc.createDataChannel('cameliaam-audit');
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
    } catch {
      finalize();
    }

    setTimeout(finalize, 3200);
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('runLeakBtn')?.addEventListener('click', runAudit);
    runAudit();
  });
})();
