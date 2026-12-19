const CONSENT_KEY = 'dritz-consent';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    /** Defined by the inline tag in Analytics.astro; grants consent and loads gtm.js once. */
    dritzLoadGtm?: () => void;
  }
}

function read(): string | null {
  try {
    return localStorage.getItem(CONSENT_KEY);
  } catch {
    return null;
  }
}

function store(value: string): void {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    /* storage unavailable — the choice applies to this page only */
  }
}

/** Removes the Google Analytics cookies (_ga, _ga_<ID>) from this host and its parent domain. */
function clearAnalyticsCookies(): void {
  const host = location.hostname;
  const domains = ['', host, `.${host}`, `.${host.split('.').slice(-2).join('.')}`];
  document.cookie
    .split(';')
    .map((c) => c.split('=')[0]?.trim() ?? '')
    .filter((name) => name.startsWith('_ga'))
    .forEach((name) =>
      domains.forEach((domain) => {
        document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ''}`;
      }),
    );
}

/**
 * Shows the analytics consent banner until the visitor chooses, and lets them change
 * their mind from the footer. Fires `dritz:consent` on the document once they decide.
 */
export function initConsent(): void {
  const banner = document.querySelector<HTMLElement>('[data-consent]');
  if (!banner) return;

  const stored = read();
  if (stored !== 'granted' && stored !== 'denied') banner.hidden = false;

  banner.querySelectorAll<HTMLButtonElement>('[data-consent-choice]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const choice = btn.dataset.consentChoice === 'granted' ? 'granted' : 'denied';
      store(choice);
      banner.hidden = true;
      document.dispatchEvent(new CustomEvent('dritz:consent', { detail: choice }));
      if (choice === 'granted') {
        window.dritzLoadGtm?.();
      } else {
        window.gtag?.('consent', 'update', { analytics_storage: 'denied' });
        clearAnalyticsCookies();
        // gtm.js cannot be unloaded; a fresh page view guarantees it is gone.
        if (document.getElementById('gtm-js')) location.reload();
      }
    }),
  );

  document.querySelectorAll<HTMLButtonElement>('[data-consent-open]').forEach((btn) => {
    btn.hidden = false;
    btn.addEventListener('click', () => {
      banner.hidden = false;
      banner.querySelector<HTMLButtonElement>('[data-consent-choice]')?.focus();
    });
  });
}
