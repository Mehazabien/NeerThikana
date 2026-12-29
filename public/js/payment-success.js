/**
 * NeerThikana - Demo Payment Receipt Script (moved out of inline script for strict CSP)
 */
document.addEventListener('DOMContentLoaded', () => {
  const p = new URLSearchParams(window.location.search);
  const trxEl = document.getElementById('receipt-trx');
  const amtEl = document.getElementById('receipt-amount');
  const methodEl = document.getElementById('receipt-method');
  const dateEl = document.getElementById('receipt-date');

  if (trxEl && p.get('trx_id')) trxEl.textContent = p.get('trx_id').slice(0, 40);
  if (amtEl && p.get('amount')) {
    const num = Number(p.get('amount'));
    amtEl.textContent = Number.isFinite(num) && num >= 0 ? `৳${num} BDT` : '—';
  }
  if (methodEl && p.get('method')) methodEl.textContent = p.get('method').slice(0, 20).toUpperCase();
  if (dateEl) dateEl.textContent = `${new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' })} BST`;
});
