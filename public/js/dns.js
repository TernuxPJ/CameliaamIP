(() => {
  const { escapeHtml, fetchNoStore, copyText } = window.CameliaamUI;

  async function runDnsLookup(overrideName, overrideType) {
    const domainInput = document.getElementById('dnsInput');
    const typeSelect = document.getElementById('dnsType');
    const btn = document.getElementById('dnsBtn');
    const output = document.getElementById('dnsOutput');

    const name = (overrideName ?? domainInput?.value ?? '').trim();
    const type = (overrideType ?? typeSelect?.value ?? 'ALL').trim().toUpperCase();
    if (!name) return;

    if (domainInput) domainInput.value = name;
    if (typeSelect) typeSelect.value = type;
    if (btn) btn.disabled = true;

    output.classList.remove('hidden');
    output.innerHTML = '<div class="card card-pad"><div class="skeleton" style="width:40%;height:24px;"></div><div class="skeleton mt-1" style="height:140px;"></div></div>';

    try {
      const payload = await fetchNoStore(
        `/api/dns?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`
      );
      const { domain, total_records, records } = payload.data;

      const rows = [];
      for (const [recType, list] of Object.entries(records)) {
        for (const rec of list) {
          rows.push(`
            <tr>
              <td><span class="badge info mono">${escapeHtml(recType)}</span></td>
              <td class="mono">${escapeHtml(rec.name)}</td>
              <td class="mono">${escapeHtml(rec.ttl)}s</td>
              <td class="mono" style="word-break:break-all;">${escapeHtml(rec.data)}</td>
            </tr>`);
        }
      }

      output.innerHTML = `
        <div class="card">
          <div class="card-header">
            <span class="card-title">DNS Records for ${escapeHtml(domain)} (${total_records} found)</span>
            <button type="button" class="btn" id="copyDnsJson">Copy JSON</button>
          </div>
          <div class="data-table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Name</th>
                  <th>TTL</th>
                  <th>Value</th>
                </tr>
              </thead>
              <tbody>
                ${rows.length ? rows.join('') : '<tr><td colspan="4" style="color:var(--muted);">No DNS records returned for this query.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.getElementById('copyDnsJson')?.addEventListener('click', () =>
        copyText(JSON.stringify(payload, null, 2), 'DNS JSON copied')
      );
    } catch (err) {
      output.innerHTML = `<div class="alert-banner danger"><div><div class="alert-title">DNS Query Failed</div><div class="alert-desc">${escapeHtml(err.message)}</div></div></div>`;
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('dnsForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      runDnsLookup();
    });

    document.querySelectorAll('[data-dns-sample]').forEach((btn) => {
      btn.addEventListener('click', () => runDnsLookup(btn.getAttribute('data-dns-sample'), 'ALL'));
    });
  });
})();
