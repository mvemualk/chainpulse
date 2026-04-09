/* ========================================================
   ChainPulse — app.js
   Live crypto tracker powered by CoinGecko public API
   ======================================================== */

'use strict';

/* ── State ── */
let allCoins = [];
let currentTab = 'all';
let sortKey = 'market_cap_rank';
let sortDir = 1;
let refreshTimer = null;

/* ── DOM refs ── */
const tableWrap = document.getElementById('table-wrap');
const searchEl  = document.getElementById('search');
const tabsEl    = document.getElementById('tabs');

/* ── Formatters ── */
function fmtLarge(n) {
  if (n == null) return '—';
  if (Math.abs(n) >= 1e12) return '$' + (n / 1e12).toFixed(2) + 'T';
  if (Math.abs(n) >= 1e9)  return '$' + (n / 1e9).toFixed(2)  + 'B';
  if (Math.abs(n) >= 1e6)  return '$' + (n / 1e6).toFixed(2)  + 'M';
  return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

function fmtPrice(n) {
  if (!n && n !== 0) return '—';
  if (n >= 1000)  return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (n >= 1)     return '$' + n.toFixed(2);
  if (n >= 0.01)  return '$' + n.toFixed(4);
  return '$' + n.toFixed(6);
}

function fmtPct(n, decimals = 2) {
  if (n == null) return '—';
  const sign = n >= 0 ? '+' : '';
  return sign + n.toFixed(decimals) + '%';
}

function timestamp() {
  return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/* ── Sparkline ── */
function buildSparkPath(prices, w = 80, h = 32) {
  if (!prices || prices.length < 2) return '';
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min || 1;
  return prices.map((p, i) => {
    const x = (i / (prices.length - 1)) * w;
    const y = h - ((p - min) / range) * (h - 6) - 3;
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

/* ── Global stats ── */
async function fetchGlobal() {
  try {
    const r = await fetch('https://api.coingecko.com/api/v3/global');
    if (!r.ok) return;
    const { data } = await r.json();

    const mc     = data.total_market_cap?.usd;
    const vol    = data.total_volume?.usd;
    const dom    = data.market_cap_percentage?.btc;
    const mcChg  = data.market_cap_change_percentage_24h_usd;
    const active = data.active_cryptocurrencies;

    setText('total-mcap', mc ? fmtLarge(mc) : '—');
    setText('total-vol',  vol ? fmtLarge(vol) : '—');
    setText('btc-dom',    dom ? dom.toFixed(1) + '%' : '—');
    setText('active-coins', active ? active.toLocaleString() : '—');

    const chgEl = document.getElementById('mcap-change');
    if (chgEl && mcChg != null) {
      chgEl.textContent = (mcChg >= 0 ? '▲ +' : '▼ ') + Math.abs(mcChg).toFixed(2) + '% (24h)';
      chgEl.className = 'stat-sub ' + (mcChg >= 0 ? 'pos' : 'neg');
    }
  } catch (_) {}
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

/* ── Coin data ── */
async function fetchCoins() {
  const url = 'https://api.coingecko.com/api/v3/coins/markets' +
    '?vs_currency=usd&order=market_cap_desc&per_page=50&page=1' +
    '&sparkline=true&price_change_percentage=24h,7d';

  tableWrap.innerHTML = `
    <div class="loading">
      <div class="spinner"></div>
      <p>Fetching live market data…</p>
    </div>`;

  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    allCoins = await r.json();
    await fetchGlobal();
    setText('last-updated', 'Updated ' + timestamp());
    renderTable();
  } catch (err) {
    tableWrap.innerHTML = `
      <div class="error-state">
        <p>⚠ Could not load data — CoinGecko may be rate-limiting (1 req/min on free tier).</p>
        <button class="retry-btn" id="retry-btn">↻ Try again</button>
      </div>`;
    document.getElementById('retry-btn')?.addEventListener('click', fetchCoins);
  }
}

/* ── Filter & sort ── */
function getFiltered() {
  const q = searchEl.value.trim().toLowerCase();
  let coins = [...allCoins];

  if (currentTab === 'gainers') {
    coins = coins
      .filter(c => c.price_change_percentage_24h > 0)
      .sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h)
      .slice(0, 20);
  } else if (currentTab === 'losers') {
    coins = coins
      .filter(c => c.price_change_percentage_24h < 0)
      .sort((a, b) => a.price_change_percentage_24h - b.price_change_percentage_24h)
      .slice(0, 20);
  } else if (currentTab === 'large') {
    coins = coins.filter(c => (c.market_cap || 0) >= 10e9);
  }

  if (q) {
    coins = coins.filter(c =>
      c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q)
    );
  }

  coins.sort((a, b) => {
    const av = a[sortKey] ?? (sortDir === 1 ? Infinity : -Infinity);
    const bv = b[sortKey] ?? (sortDir === 1 ? Infinity : -Infinity);
    if (typeof av === 'string') return av.localeCompare(bv) * sortDir;
    return (av - bv) * sortDir;
  });

  return coins;
}

/* ── Render ── */
function renderTable() {
  const coins = getFiltered();

  if (!coins.length) {
    tableWrap.innerHTML = `<div class="empty">No coins match your search.</div>`;
    return;
  }

  const rows = coins.map(c => {
    const chg24 = c.price_change_percentage_24h;
    const chg7  = c.price_change_percentage_7d_in_currency;
    const sp    = c.sparkline_in_7d?.price ?? [];
    const spColor = sp.length > 1
      ? (sp[sp.length - 1] >= sp[0] ? '#00e676' : '#ff1744')
      : '#5a6475';
    const path  = buildSparkPath(sp);
    const nearATH = c.ath && c.current_price >= c.ath * 0.95;

    const imgId  = `img-${c.id}`;
    const fallId = `fall-${c.id}`;

    return `
    <tr>
      <td class="rank">${c.market_cap_rank ?? '—'}</td>
      <td>
        <div class="coin-info">
          <img id="${imgId}" class="coin-img"
               src="${c.image}" alt="${c.symbol}"
               onerror="document.getElementById('${imgId}').style.display='none';document.getElementById('${fallId}').style.display='flex';" />
          <div id="${fallId}" class="coin-fallback" style="display:none;">
            ${c.symbol.toUpperCase().slice(0, 2)}
          </div>
          <div>
            <div class="coin-sym">
              ${c.symbol.toUpperCase()}
              ${nearATH ? '<span class="ath-badge">ATH</span>' : ''}
            </div>
            <div class="coin-name">${c.name}</div>
          </div>
        </div>
      </td>
      <td class="right">
        <span class="price">${fmtPrice(c.current_price)}</span>
      </td>
      <td class="right">
        <span class="change-pill ${chg24 >= 0 ? 'pos' : 'neg'}">
          ${chg24 >= 0 ? '▲' : '▼'} ${Math.abs(chg24 ?? 0).toFixed(2)}%
        </span>
      </td>
      <td class="right hide-sm">
        <span class="chg7" style="color:${chg7 >= 0 ? 'var(--green)' : 'var(--red)'}">
          ${chg7 != null ? fmtPct(chg7) : '—'}
        </span>
      </td>
      <td class="right">
        <span class="mcap">${c.market_cap ? fmtLarge(c.market_cap) : '—'}</span>
      </td>
      <td class="right hide-sm">
        <span class="vol">${c.total_volume ? fmtLarge(c.total_volume) : '—'}</span>
      </td>
      <td class="right hide-sm">
        ${path
          ? `<svg class="sparkline" viewBox="0 0 80 32" aria-hidden="true">
               <path d="${path}" fill="none" stroke="${spColor}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
             </svg>`
          : '<span class="muted">—</span>'
        }
      </td>
      <td>
        <button class="watchlist-btn" onclick="saveToWatchlist('${c.id}')">Save to Watchlist</button>
      </td>
    </tr>`;
  }).join('');

  tableWrap.innerHTML = `
    <table>
      <thead>
        <tr>
          <th data-key="market_cap_rank">#</th>
          <th data-key="name">Coin</th>
          <th class="right" data-key="current_price">Price</th>
          <th class="right" data-key="price_change_percentage_24h">24h %</th>
          <th class="right hide-sm" data-key="price_change_percentage_7d_in_currency">7d %</th>
          <th class="right" data-key="market_cap">Market Cap</th>
          <th class="right hide-sm" data-key="total_volume">Volume</th>
          <th class="right hide-sm">7d Chart</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;

  /* Re-attach sort listeners */
  tableWrap.querySelectorAll('thead th[data-key]').forEach(th => {
    const key = th.dataset.key;
    if (key === sortKey) th.classList.add(sortDir === 1 ? 'sort-asc' : 'sort-desc');
    th.addEventListener('click', () => {
      if (sortKey === key) sortDir *= -1;
      else { sortKey = key; sortDir = 1; }
      renderTable();
    });
  });
}

/* ── Auto-refresh ── */
function startRefresh() {
  clearInterval(refreshTimer);
  refreshTimer = setInterval(fetchCoins, 60_000);
}

/* ── Events ── */
document.getElementById('refresh-btn').addEventListener('click', () => {
  startRefresh();
  fetchCoins();
});

searchEl.addEventListener('input', renderTable);

tabsEl.addEventListener('click', e => {
  const tab = e.target.closest('.tab');
  if (!tab) return;
  tabsEl.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  tab.classList.add('active');
  currentTab = tab.dataset.tab;
  renderTable();
});

/* ── Boot ── */
fetchCoins();
startRefresh();

/* ── Supabase Setup ── */
const SUPABASE_URL = 'https://your-supabase-url.supabase.co';
const SUPABASE_KEY = 'your-anon-key';
const supabase = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

async function signIn() {
  const { user, error } = await supabase.auth.signInWithOAuth({ provider: 'google' });
  if (error) console.error('Sign-in error:', error);
  else console.log('Signed in as:', user.email);
}

async function saveToWatchlist(coinId) {
  const user = supabase.auth.user();
  if (!user) {
    alert('Please sign in to save to your watchlist.');
    return;
  }

  const { data, error } = await supabase
    .from('watchlist')
    .insert([{ user_id: user.id, coin_id: coinId }]);

  if (error) {
    console.error('Error saving to watchlist:', error);
    alert('Could not save to watchlist.');
  } else {
    alert('Coin saved to watchlist!');
  }
}
