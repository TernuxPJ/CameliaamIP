(() => {
  const { copyText, fetchNoStore } = window.CameliaamUI;

  document.addEventListener('DOMContentLoaded', () => {
    const origin = window.location.origin;

    document.querySelectorAll('[data-origin]').forEach((el) => {
      el.textContent = el.textContent.replaceAll('https://cameliaamip.com', origin);
    });

    document.querySelectorAll('[data-copy-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.getAttribute('data-copy-target'));
        if (target) copyText(target.textContent, 'Snippet copied');
      });
    });

    const testBtn = document.getElementById('runPlaygroundBtn');
    const endpointSelect = document.getElementById('playgroundEndpoint');
    const outputEl = document.getElementById('playgroundOutput');

    testBtn?.addEventListener('click', async () => {
      const endpoint = endpointSelect.value;
      testBtn.disabled = true;
      outputEl.textContent = `GET ${endpoint} ...`;

      try {
        if (endpoint === '/api/raw') {
          const resp = await fetch(endpoint, { cache: 'no-store' });
          outputEl.textContent = await resp.text();
        } else {
          const json = await fetchNoStore(endpoint);
          outputEl.textContent = JSON.stringify(json, null, 2);
        }
      } catch (err) {
        outputEl.textContent = `Error: ${err.message}`;
      } finally {
        testBtn.disabled = false;
      }
    });
  });
})();
