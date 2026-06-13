'use strict';

// ── State ────────────────────────────────────────────────
const state = {
  origin: null,       // { node_id, display_name }
  destination: null,  // { node_id, display_name }
  debounceTimers: {},
  activeInput: null,
  allNodes: [],       // preloaded for offline autocomplete
};

// ── DOM refs ─────────────────────────────────────────────
const $ = id => document.getElementById(id);

const inputOrigin   = $('inputOrigin');
const inputDest     = $('inputDest');
const suggOrigin    = $('suggOrigin');
const suggDest      = $('suggDest');
const clearOriginBtn = $('clearOrigin');
const clearDestBtn  = $('clearDest');
const btnSwap       = $('btnSwap');
const btnFind       = $('btnFind');
const btnFindText   = $('btnFindText');
const btnFindSpinner= $('btnFindSpinner');
const resultsSection= $('resultsSection');
const resultsHeader = $('resultsHeader');
const routeCards    = $('routeCards');
const emptyState    = $('emptyState');
const emptyMsg      = $('emptyMsg');
const peakBanner    = $('peakBanner');
const drawer        = $('drawer');
const drawerOverlay = $('drawerOverlay');
const savedList     = $('savedRoutesList');
const helpOverlay   = $('helpOverlay');

// ── Modality icons ────────────────────────────────────────
const MOD_ICONS = {
  'MOD-DANFO':  '🚌',
  'MOD-BRT':    '🚎',
  'MOD-KOROPE': '🚐',
  'MOD-KEKE':   '🛺',
  'MOD-LMRT':   '🚆',
};

const BADGE_MAP = {
  'RECOMMENDED': 'badge-recommended',
  'ALTERNATIVE':  'badge-alternative',
  'BUDGET PATH':  'badge-budget',
};

// ── Formatting ────────────────────────────────────────────
const fmt = n => `₦${n.toLocaleString()}`;

function peakLabel(nowWAT) {
  const h = nowWAT.getHours(), m = nowWAT.getMinutes();
  const t = h * 60 + m;
  if (t >= 390 && t <= 570) return 'morning'; // 6:30–9:30
  if (t >= 990 && t <= 1230) return 'evening'; // 16:30–20:30
  return null;
}

function showPeakBanner() {
  const nowWAT = new Date(Date.now() + 3600000);
  const peak = peakLabel(nowWAT);
  if (peak === 'morning') {
    peakBanner.textContent = '⚡ Morning Peak — fares to Island may be up to 1.4× higher right now.';
    peakBanner.hidden = false;
  } else if (peak === 'evening') {
    peakBanner.textContent = '⚡ Evening Peak — fares to Mainland may be up to 1.5× higher right now.';
    peakBanner.hidden = false;
  } else {
    peakBanner.hidden = true;
  }
}

// ── Autocomplete ──────────────────────────────────────────
async function fetchSuggestions(query) {
  if (query.length < 2) return [];

  // Try offline first
  const offline = state.allNodes.filter(n =>
    n.display_name.toLowerCase().includes(query.toLowerCase()) ||
    (n.colloquial_aliases || []).some(a => a.toLowerCase().includes(query.toLowerCase()))
  ).slice(0, 8);
  if (offline.length) return offline;

  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    return data.results || [];
  } catch {
    return [];
  }
}

function renderSuggestions(listEl, items, onSelect) {
  listEl.innerHTML = '';
  items.forEach(item => {
    const li = document.createElement('li');
    li.className = 'suggestion-item';
    li.setAttribute('role', 'option');
    li.innerHTML = `
      <div class="sugg-name">${item.display_name}</div>
      <div class="sugg-alias">${(item.colloquial_aliases || []).slice(0, 2).join(' · ')}${item.lga ? ` · ${item.lga}` : ''}</div>
    `;
    li.addEventListener('mousedown', e => { e.preventDefault(); onSelect(item); });
    listEl.appendChild(li);
  });
}

function clearSuggestions(listEl) { listEl.innerHTML = ''; }

function bindInputAutocomplete(inputEl, suggEl, stateKey, labelKey, clearBtn) {
  inputEl.addEventListener('input', () => {
    const q = inputEl.value.trim();
    clearBtn.hidden = q.length === 0;

    // If user is typing freely, clear the saved node
    state[stateKey] = null;

    clearTimeout(state.debounceTimers[stateKey]);
    if (q.length < 2) { clearSuggestions(suggEl); return; }

    state.debounceTimers[stateKey] = setTimeout(async () => {
      const items = await fetchSuggestions(q);
      renderSuggestions(suggEl, items, item => {
        state[stateKey] = item;
        inputEl.value = item.display_name;
        clearSuggestions(suggEl);
        clearBtn.hidden = false;
      });
    }, 250);
  });

  inputEl.addEventListener('blur', () => {
    setTimeout(() => clearSuggestions(suggEl), 150);
  });

  inputEl.addEventListener('keydown', e => {
    const items = suggEl.querySelectorAll('.suggestion-item');
    const active = suggEl.querySelector('.suggestion-item.active');
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = active ? active.nextElementSibling : items[0];
      if (next) { active?.classList.remove('active'); next.classList.add('active'); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = active?.previousElementSibling;
      if (prev) { active.classList.remove('active'); prev.classList.add('active'); }
    } else if (e.key === 'Enter' && active) {
      active.dispatchEvent(new MouseEvent('mousedown'));
    } else if (e.key === 'Escape') {
      clearSuggestions(suggEl);
    }
  });
}

// ── Route Rendering ───────────────────────────────────────
function buildLegHTML(leg) {
  const icon = MOD_ICONS[leg.modality_id] || '🚍';
  const peakTag = leg.fare.peak_applied
    ? `<span class="peak-tag">PEAK ×${leg.fare.multiplier}</span>` : '';

  return `
    <div class="leg">
      <div class="leg-step-label">
        <div class="step-number">${leg.step_index}</div>
        <span class="leg-modality-tag">${icon} ${leg.modality_label}</span>
      </div>
      <div class="leg-route-row">
        <div class="leg-line-track">
          <div class="leg-dot origin"></div>
          <div class="leg-connector"></div>
          <div class="leg-dot dest"></div>
        </div>
        <div class="leg-stops">
          <div class="leg-from">${leg.from.display_name}</div>
          ${leg.from.landmark_context ? `<div class="leg-landmark">${leg.from.landmark_context}</div>` : ''}
          <div class="leg-to">${leg.to.display_name}</div>
        </div>
      </div>
      <div class="leg-fare-row">
        <span class="leg-fare">${fmt(leg.fare.min)} – ${fmt(leg.fare.max)}${peakTag}</span>
        <span class="leg-duration">~${leg.duration_minutes} min</span>
      </div>
      <div class="boarding-box">
        <div class="boarding-label">Boarding Guide</div>
        <div class="boarding-text">${leg.boarding_blueprint}</div>
      </div>
    </div>
  `;
}

function buildModalityStrip(legs) {
  return legs.map(l =>
    `<span class="mod-pill mod-${l.modality_id}">${MOD_ICONS[l.modality_id] || ''} ${l.modality_label}</span>`
  ).join('');
}

function buildRouteCard(route, index) {
  const badgeClass = BADGE_MAP[route.ranking_label] || 'badge-option';
  const legsHTML = route.legs.map(buildLegHTML).join('');
  const transferText = route.transfers === 0 ? 'Direct' : `${route.transfers} Switch${route.transfers > 1 ? 'es' : ''}`;
  const expanded = index === 0 ? 'expanded' : '';
  const rec = index === 0 ? 'recommended' : '';

  return `
    <div class="route-card ${rec} ${expanded}" data-card="${index}">
      <div class="route-card-header" role="button" tabindex="0" aria-expanded="${index === 0}">
        <div class="route-meta">
          <div class="route-fare">${fmt(route.aggregate_fare.min)} – ${fmt(route.aggregate_fare.max)}</div>
          <div class="route-stats">
            <span class="stat-chip">⏱ ~${route.total_duration_minutes} min</span>
            <span class="stat-chip">🔄 ${transferText}</span>
          </div>
        </div>
        <span class="route-badge ${badgeClass}">${route.ranking_label}</span>
        <span class="route-chevron">▼</span>
      </div>
      <div class="modality-strip">${buildModalityStrip(route.legs)}</div>
      <div class="legs-container">${legsHTML}</div>
    </div>
  `;
}

function attachCardToggle() {
  document.querySelectorAll('.route-card-header').forEach(header => {
    function toggle() {
      const card = header.closest('.route-card');
      const expanded = card.classList.toggle('expanded');
      header.setAttribute('aria-expanded', expanded);
    }
    header.addEventListener('click', toggle);
    header.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') toggle(); });
  });
}

// ── Saved Routes (LocalStorage) ───────────────────────────
const SAVED_KEY = 'danforoute_saved';

function getSaved() {
  try { return JSON.parse(localStorage.getItem(SAVED_KEY)) || []; } catch { return []; }
}

function saveRoute(originNode, destinationNode, routes) {
  const saved = getSaved();
  const entry = {
    id: Date.now(),
    origin: originNode,
    destination: destinationNode,
    routes,
    saved_at: new Date().toISOString(),
  };
  // Prepend, keep only 5
  const updated = [entry, ...saved.filter(s =>
    !(s.origin.node_id === originNode.node_id && s.destination.node_id === destinationNode.node_id)
  )].slice(0, 5);
  localStorage.setItem(SAVED_KEY, JSON.stringify(updated));
  renderDrawer();
}

function renderDrawer() {
  const saved = getSaved();
  if (saved.length === 0) {
    savedList.innerHTML = '<p class="saved-empty">No saved routes yet. Search a route to save it automatically.</p>';
    return;
  }
  savedList.innerHTML = saved.map(s => `
    <div class="saved-item" data-id="${s.id}">
      <div class="saved-item-label">${s.origin.display_name} → ${s.destination.display_name}</div>
      <div class="saved-item-route">${s.routes.length} option${s.routes.length > 1 ? 's' : ''} · ${new Date(s.saved_at).toLocaleDateString()}</div>
    </div>
  `).join('');

  savedList.querySelectorAll('.saved-item').forEach(el => {
    el.addEventListener('click', () => {
      const id = parseInt(el.dataset.id);
      const entry = getSaved().find(s => s.id === id);
      if (!entry) return;

      state.origin = entry.origin;
      state.destination = entry.destination;
      inputOrigin.value = entry.origin.display_name;
      inputDest.value   = entry.destination.display_name;
      clearOriginBtn.hidden = false;
      clearDestBtn.hidden   = false;

      closeDrawer();
      displayRoutes(entry.routes, entry.origin, entry.destination);
    });
  });
}

// ── Search & Display ──────────────────────────────────────
async function doSearch() {
  if (!state.origin || !state.destination) {
    if (!state.origin) inputOrigin.classList.add('error');
    if (!state.destination) inputDest.classList.add('error');
    setTimeout(() => {
      inputOrigin.classList.remove('error');
      inputDest.classList.remove('error');
    }, 800);
    return;
  }

  setLoading(true);
  emptyState.hidden = true;
  resultsSection.hidden = true;

  try {
    const res = await fetch('/api/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin_id: state.origin.node_id,
        destination_id: state.destination.node_id,
      }),
    });
    const data = await res.json();

    if (!data.routes || data.routes.length === 0) {
      emptyMsg.textContent = data.message || 'No routes found.';
      emptyState.hidden = false;
    } else {
      saveRoute(state.origin, state.destination, data.routes);
      displayRoutes(data.routes, state.origin, state.destination);
    }
  } catch (err) {
    // Try offline
    const saved = getSaved().find(s =>
      s.origin.node_id === state.origin?.node_id &&
      s.destination.node_id === state.destination?.node_id
    );
    if (saved) {
      displayRoutes(saved.routes, saved.origin, saved.destination);
    } else {
      emptyMsg.textContent = 'No network connection and no cached route found.';
      emptyState.hidden = false;
    }
  } finally {
    setLoading(false);
  }
}

function displayRoutes(routes, originNode, destNode) {
  resultsHeader.textContent = `${routes.length} Route${routes.length > 1 ? 's' : ''} Found — ${originNode.display_name} → ${destNode.display_name}`;
  routeCards.innerHTML = routes.map((r, i) => buildRouteCard(r, i)).join('');
  attachCardToggle();
  resultsSection.hidden = false;
  resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function setLoading(on) {
  btnFind.disabled = on;
  btnFindText.hidden = on;
  btnFindSpinner.hidden = !on;
}

// ── Preload nodes for offline autocomplete ─────────────────
async function preloadNodes() {
  try {
    const cache = localStorage.getItem('danforoute_nodes');
    if (cache) { state.allNodes = JSON.parse(cache); return; }
    const res = await fetch('/api/nodes');
    const data = await res.json();
    state.allNodes = data.nodes || [];
    localStorage.setItem('danforoute_nodes', JSON.stringify(state.allNodes));
  } catch { /* offline — nodes unavailable */ }
}

// ── Drawer helpers ────────────────────────────────────────
function openDrawer() {
  drawer.classList.add('open');
  drawerOverlay.classList.add('active');
  drawer.removeAttribute('aria-hidden');
}
function closeDrawer() {
  drawer.classList.remove('open');
  drawerOverlay.classList.remove('active');
  drawer.setAttribute('aria-hidden', 'true');
}

// ── Event wiring ──────────────────────────────────────────
bindInputAutocomplete(inputOrigin, suggOrigin, 'origin',      'display_name', clearOriginBtn);
bindInputAutocomplete(inputDest,   suggDest,   'destination', 'display_name', clearDestBtn);

clearOriginBtn.addEventListener('click', () => {
  inputOrigin.value = ''; state.origin = null;
  clearOriginBtn.hidden = true; clearSuggestions(suggOrigin); inputOrigin.focus();
});
clearDestBtn.addEventListener('click', () => {
  inputDest.value = ''; state.destination = null;
  clearDestBtn.hidden = true; clearSuggestions(suggDest); inputDest.focus();
});

btnSwap.addEventListener('click', () => {
  [state.origin, state.destination] = [state.destination, state.origin];
  inputOrigin.value = state.origin?.display_name || '';
  inputDest.value   = state.destination?.display_name || '';
  clearOriginBtn.hidden = !state.origin;
  clearDestBtn.hidden   = !state.destination;
});

btnFind.addEventListener('click', doSearch);

$('btnMenu').addEventListener('click', openDrawer);
$('btnCloseDrawer').addEventListener('click', closeDrawer);
drawerOverlay.addEventListener('click', closeDrawer);

$('btnHelp').addEventListener('click', () => {
  helpOverlay.classList.add('open');
  helpOverlay.removeAttribute('aria-hidden');
});
$('btnCloseHelp').addEventListener('click', () => {
  helpOverlay.classList.remove('open');
  helpOverlay.setAttribute('aria-hidden', 'true');
});
helpOverlay.addEventListener('click', e => {
  if (e.target === helpOverlay) {
    helpOverlay.classList.remove('open');
    helpOverlay.setAttribute('aria-hidden', 'true');
  }
});

// Submit on Enter from destination field
inputDest.addEventListener('keydown', e => {
  if (e.key === 'Enter' && suggDest.children.length === 0) doSearch();
});

// ── Init ──────────────────────────────────────────────────
showPeakBanner();
renderDrawer();
preloadNodes();

// Register service worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
