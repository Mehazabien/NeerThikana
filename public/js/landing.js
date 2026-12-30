/**
 * NeerThikana - Public Landing Page Dynamic Stats Loader
 * Populates homepage counts and average Reality Score strictly from /api/properties/meta/stats.
 */
document.addEventListener('DOMContentLoaded', async () => {
  const homesEl = document.getElementById('hero-stat-homes');
  const districtsEl = document.getElementById('hero-stat-districts');
  const realityEl = document.getElementById('hero-stat-reality');
  const realitySubEl = document.getElementById('hero-stat-reality-sub');
  const ctaSummaryEl = document.getElementById('landing-cta-stats');

  try {
    const res = await fetch('/api/properties/meta/stats', { cache: 'no-store' });
    const json = await res.json();
    if (!json.success || !json.data) return;

    const d = json.data;
    if (homesEl) homesEl.textContent = String(d.available_properties);
    if (districtsEl) districtsEl.textContent = String(d.total_districts);
    if (realityEl) {
      realityEl.textContent = d.average_reality_score !== null
        ? `${Number(d.average_reality_score).toFixed(1)}/5`
        : '—';
    }
    if (realitySubEl) {
      realitySubEl.textContent = d.total_reviews > 0
        ? `Avg Reality (${d.total_reviews} sample reviews)`
        : 'Avg Reality Score';
    }
    if (ctaSummaryEl) {
      ctaSummaryEl.textContent = `🇧🇩 ${d.total_districts} Districts • ${d.available_properties} Sample Homes`;
    }
  } catch {
    // Keep neutral placeholder dashes if stats cannot be loaded
  }
});
