(() => {
  const THEME_KEY = 'cameliaam_theme';

  function getSavedTheme() {
    try {
      return localStorage.getItem(THEME_KEY) || 'dark';
    } catch {
      return 'dark';
    }
  }

  function applyTheme(theme) {
    const resolved = theme === 'light' ? 'light' : 'dark';
    if (resolved === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    try {
      localStorage.setItem(THEME_KEY, resolved);
    } catch {
      // Ignore storage errors
    }

    const iconEl = document.getElementById('themeIcon');
    if (iconEl) {
      iconEl.innerHTML =
        resolved === 'light'
          ? '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'
          : '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>';
    }
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function dedupeJoin(...parts) {
    const seen = new Set();
    const out = [];
    for (const raw of parts) {
      if (raw == null) continue;
      const val = String(raw).trim();
      if (!val || val === 'Not Provided' || val === 'Unknown') continue;
      const key = val.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(val);
    }
    return out.join(', ');
  }

  function flagUrl(code) {
    if (!code || !/^[a-zA-Z]{2}$/.test(code)) return '';
    return `/assets/flags/${code.toLowerCase()}.png`;
  }

  function buildCountryNode(code, countryName, large = false) {
    const wrap = document.createElement('span');
    wrap.className = 'country-inline';

    const url = flagUrl(code);
    if (url) {
      const img = document.createElement('img');
      img.src = url;
      img.alt = '';
      img.setAttribute('aria-hidden', 'true');
      img.className = large ? 'flag-img flag-img-lg' : 'flag-img';
      img.loading = 'lazy';
      img.onerror = () => img.remove();
      wrap.appendChild(img);
    }

    const label = document.createElement('span');
    const cleanName = countryName && countryName !== 'Not Provided' ? countryName : 'Not Provided';
    label.textContent =
      cleanName !== 'Not Provided' && code && code !== 'Not Provided'
        ? `${cleanName} (${code.toUpperCase()})`
        : cleanName;
    wrap.appendChild(label);
    return wrap;
  }

  function renderCountryHtml(code, countryName, large = false) {
    const url = flagUrl(code);
    const cleanName = countryName && countryName !== 'Not Provided' ? countryName : 'Not Provided';
    const text =
      cleanName !== 'Not Provided' && code && code !== 'Not Provided'
        ? `${cleanName} (${code.toUpperCase()})`
        : cleanName;
    const imgHtml = url
      ? `<img src="${escapeHtml(url)}" alt="" aria-hidden="true" class="flag-img${large ? ' flag-img-lg' : ''}" loading="lazy" onerror="this.remove()" />`
      : '';
    return `<span class="country-inline">${imgHtml}<span>${escapeHtml(text)}</span></span>`;
  }

  let toastTimer = null;
  function showToast(message) {
    let el = document.getElementById('globalToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'globalToast';
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
  }

  async function copyText(text, label = 'Copied to clipboard') {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast(label);
    } catch {
      showToast('Clipboard permission denied');
    }
  }

  async function fetchNoStore(url) {
    const sep = url.includes('?') ? '&' : '?';
    const busted = `${url}${sep}_t=${Date.now()}`;
    const resp = await fetch(busted, {
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        'Cache-Control': 'no-cache'
      }
    });
    const json = await resp.json();
    if (!resp.ok) {
      throw new Error(json?.message || `HTTP ${resp.status}`);
    }
    return json;
  }

  function downloadJson(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function initNavigation() {
    applyTheme(getSavedTheme());

    const themeBtn = document.getElementById('themeToggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        applyTheme(next);
      });
    }

    const menuBtn = document.getElementById('mobileMenuBtn');
    const mobileShell = document.getElementById('mobileNavShell');

    function closeMobileMenu() {
      if (!mobileShell) return;
      mobileShell.classList.remove('open');
      if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    }

    if (menuBtn && mobileShell) {
      menuBtn.addEventListener('click', () => {
        const isOpen = mobileShell.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', String(isOpen));
      });

      window.addEventListener('resize', () => {
        if (window.innerWidth > 900) closeMobileMenu();
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeMobileMenu();
      });
    }

    const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
    document.querySelectorAll('.nav-link').forEach((link) => {
      const target = (link.getAttribute('href') || '').replace(/\/+$/, '') || '/';
      if (target === currentPath) {
        link.classList.add('active');
      }
    });
  }

  window.CameliaamUI = {
    escapeHtml,
    dedupeJoin,
    flagUrl,
    buildCountryNode,
    renderCountryHtml,
    showToast,
    copyText,
    fetchNoStore,
    downloadJson
  };

  document.addEventListener('DOMContentLoaded', initNavigation);
})();
