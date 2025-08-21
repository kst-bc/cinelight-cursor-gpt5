/* CineLight SPA - TypeScript */

type SearchItem = {
  Title: string;
  Year: string;
  imdbID: string;
  Type: string;
  Poster: string;
};

type SearchResponse = {
  Search?: SearchItem[];
  totalResults?: string;
  Response: 'True' | 'False';
  Error?: string;
};

type DetailResponse = {
  Title: string;
  Year: string;
  Released: string;
  Runtime: string;
  Genre: string;
  Director: string;
  Writer: string;
  Actors: string;
  Plot: string;
  Language: string;
  Country: string;
  Ratings: { Source: string; Value: string }[];
  imdbID: string;
  Poster: string;
  Response: 'True' | 'False';
  Error?: string;
};

const API_BASE = 'https://www.omdbapi.com/';
const API_KEY_B64 = 'NTA3ZmVkYmU=';
function getApiKey(): string { return atob(API_KEY_B64); }

// Simple SPA router using location.hash
type Route = { name: 'start' } | { name: 'results'; q: string; p: number } | { name: 'details'; title: string; fromQ?: string; fromP?: number };

function parseHash(): Route {
  const hash = location.hash.replace(/^#/, '');
  const params = new URLSearchParams(hash);
  const page = params.get('page') || 'start';
  if (page === 'results') {
    const q = params.get('q') || '';
    const p = Math.max(1, Number(params.get('p') || '1'));
    return { name: 'results', q, p };
  }
  if (page === 'details') {
    const title = params.get('title') || '';
    const fromQ = params.get('fromQ') || undefined;
    const fromP = params.get('fromP');
    return { name: 'details', title, fromQ, fromP: fromP ? Number(fromP) : undefined };
  }
  return { name: 'start' };
}

function setHash(route: Route, replace = false) {
  const params = new URLSearchParams();
  if (route.name === 'start') {
    params.set('page', 'start');
  } else if (route.name === 'results') {
    params.set('page', 'results');
    params.set('q', route.q);
    params.set('p', String(route.p));
  } else if (route.name === 'details') {
    params.set('page', 'details');
    params.set('title', route.title);
    if (route.fromQ) params.set('fromQ', route.fromQ);
    if (route.fromP) params.set('fromP', String(route.fromP));
  }
  const newHash = `#${params.toString()}`;
  if (replace) {
    history.replaceState(null, '', newHash);
  } else {
    location.hash = newHash;
  }
}

// DOM helpers
function $(selector: string, root: Document | HTMLElement = document): HTMLElement {
  const el = root.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
}

const pageStart = $('#page-start');
const pageResults = $('#page-results');
const pageDetails = $('#page-details');

const startForm = $('#start-search-form') as HTMLFormElement;
const startInput = $('#start-search-input') as HTMLInputElement;

// header search removed (reverting)
const resultsGrid = $('#results-grid');
const resultsPagination = $('#results-pagination');
const resultsEmpty = $('#results-empty');
const resultsError = $('#results-error');
const resultsLoading = $('#results-loading');

const detailsLoading = $('#details-loading');
const detailsError = $('#details-error');
const detailsContent = $('#details-content');
const detailsPoster = $('#details-poster');
const detailsInfo = $('#details-info');
const detailsExtras = $('#details-extras');
const backToResultsBtn = $('#back-to-results') as HTMLButtonElement;

const brandBtn = $('#brand-btn') as HTMLButtonElement;

function showOnly(page: HTMLElement) {
  for (const el of [pageStart, pageResults, pageDetails]) {
    if (el === page) el.removeAttribute('hidden');
    else el.setAttribute('hidden', '');
  }
}

function createPosterFallback(): HTMLDivElement {
  const fallback = document.createElement('div');
  fallback.className = 'poster-fallback';
  fallback.textContent = 'No poster';
  return fallback;
}

// API
async function apiSearchByTitle(q: string, p: number): Promise<{ items: SearchItem[]; total: number }> {
  const url = `${API_BASE}?apikey=${getApiKey()}&s=${encodeURIComponent(q)}&page=${p}`;
  const res = await fetch(url);
  const data = (await res.json()) as SearchResponse;
  if (data.Response === 'True' && data.Search) {
    const total = Number(data.totalResults || '0') || 0;
    return { items: data.Search, total };
  }
  if (data.Error) throw new Error(data.Error);
  return { items: [], total: 0 };
}

async function apiGetDetailsByTitle(title: string): Promise<DetailResponse> {
  const url = `${API_BASE}?apikey=${getApiKey()}&t=${encodeURIComponent(title)}`;
  const res = await fetch(url);
  const data = (await res.json()) as DetailResponse;
  if (data.Response === 'True') return data;
  throw new Error(data.Error || 'Failed to load');
}

// Rendering
function renderResults(items: SearchItem[], q: string) {
  resultsGrid.innerHTML = '';
  if (!items.length) {
    resultsEmpty.removeAttribute('hidden');
    resultsPagination.innerHTML = '';
    return;
  }
  resultsEmpty.setAttribute('hidden', '');
  resultsPagination.innerHTML = '';
  for (const item of items) {
    const tile = document.createElement('div');
    tile.className = 'tile';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tile-btn';
    btn.addEventListener('click', () => setHash({ name: 'details', title: item.Title, fromQ: q, fromP: currentPage }));

    const posterBox = document.createElement('div');
    posterBox.className = 'poster-box';
    if (item.Poster && item.Poster !== 'N/A') {
      const img = document.createElement('img');
      img.alt = `${item.Title} poster`;
      img.loading = 'lazy';
      img.src = item.Poster;
      img.onerror = () => {
        img.replaceWith(createPosterFallback());
      };
      posterBox.appendChild(img);
    } else {
      posterBox.appendChild(createPosterFallback());
    }

    const title = document.createElement('div');
    title.className = 'tile-title';
    title.innerHTML = `${item.Title} <small>(${item.Year})</small>`;

    btn.appendChild(posterBox);
    btn.appendChild(title);
    tile.appendChild(btn);
    resultsGrid.appendChild(tile);
  }
}

function renderDetails(data: DetailResponse) {
  // Poster
  detailsPoster.innerHTML = '';
  const posterWrap = document.createElement('div');
  if (data.Poster && data.Poster !== 'N/A') {
    const img = document.createElement('img');
    img.alt = `${data.Title} poster`;
    img.src = data.Poster;
    img.onerror = () => {
      img.replaceWith(createPosterFallback());
    };
    posterWrap.appendChild(img);
  } else {
    posterWrap.appendChild(createPosterFallback());
  }
  detailsPoster.appendChild(posterWrap);

  // Info list
  detailsInfo.innerHTML = '';
  const dl = document.createElement('dl');
  const add = (term: string, val: string | undefined) => {
    const dt = document.createElement('dt');
    dt.textContent = term;
    const dd = document.createElement('dd');
    dd.textContent = val || '—';
    dl.appendChild(dt);
    dl.appendChild(dd);
  };
  add('Title', data.Title);
  add('Year', data.Year);
  add('Country', data.Country);
  add('Genres', data.Genre);
  add('Language', data.Language);
  add('Release date', data.Released);
  add('Runtime', data.Runtime);
  add('Director', data.Director);
  add('Writer', data.Writer);
  add('Actors', data.Actors);
  // IMDb link
  {
    const dt = document.createElement('dt');
    dt.textContent = 'IMDb';
    const dd = document.createElement('dd');
    if (data.imdbID) {
      const a = document.createElement('a');
      a.href = `https://www.imdb.com/title/${data.imdbID}`;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.setAttribute('aria-label', 'View on IMDb');
      a.title = 'View on IMDb';
      a.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
          <path d="M18 13v6a2 2 0 01-2 2H6a2 2 0 01-2-2V8a2 2 0 012-2h6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M15 3h6v6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M10 14L21 3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
      dd.appendChild(a);
    } else {
      dd.textContent = '—';
    }
    dl.appendChild(dt);
    dl.appendChild(dd);
  }
  detailsInfo.appendChild(dl);

  // Extras: ratings and plot
  detailsExtras.innerHTML = '';
  const ratingsRow = document.createElement('div');
  ratingsRow.className = 'ratings-row';
  if (Array.isArray(data.Ratings) && data.Ratings.length) {
    for (const r of data.Ratings) {
      const pill = document.createElement('span');
      pill.className = 'rating-pill';
      pill.textContent = `${r.Source}: ${r.Value}`;
      ratingsRow.appendChild(pill);
    }
  } else {
    const pill = document.createElement('span');
    pill.className = 'rating-pill';
    pill.textContent = 'No ratings';
    ratingsRow.appendChild(pill);
  }
  const plot = document.createElement('div');
  plot.className = 'plot';
  plot.textContent = data.Plot || 'No plot available.';
  detailsExtras.appendChild(ratingsRow);
  detailsExtras.appendChild(plot);
}

// Page controllers
async function gotoStart() {
  showOnly(pageStart);
  startInput.focus();
  document.body.removeAttribute('data-page');
}

let currentPage = 1;
let totalResults = 0;

function buildPagination(total: number, page: number, q: string) {
  resultsPagination.innerHTML = '';
  const totalPages = Math.ceil(total / 10);
  if (totalPages <= 1) return;

  const addArrow = (targetPage: number, type: 'prev' | 'next') => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'page-btn';
    btn.setAttribute('aria-label', type === 'prev' ? 'Previous page' : 'Next page');
    btn.innerHTML = type === 'prev'
      ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M15 18l-6-6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M9 6l6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    btn.addEventListener('click', () => setHash({ name: 'results', q, p: targetPage }));
    resultsPagination.appendChild(btn);
  };

  const addBtn = (label: string | number, targetPage: number | null, current = false) => {
    if (targetPage === null || current) {
      const span = document.createElement('span');
      span.className = 'page-btn';
      if (current) span.setAttribute('aria-current', 'page');
      span.textContent = String(label);
      resultsPagination.appendChild(span);
      return;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'page-btn';
    btn.textContent = String(label);
    btn.addEventListener('click', () => setHash({ name: 'results', q, p: targetPage }));
    resultsPagination.appendChild(btn);
  };

  const addEllipsis = () => {
    const el = document.createElement('span');
    el.className = 'ellipsis';
    el.textContent = '…';
    resultsPagination.appendChild(el);
  };

  // Prev arrow
  if (page > 1) addArrow(page - 1, 'prev');

  if (totalPages <= 5) {
    for (let i = 1; i <= totalPages; i++) addBtn(i, i === page ? null : i, i === page);
  } else if (page <= 3) {
    // Near start: page 1/2 behave as 1 2 3 ... N; page 3 shows 1 2 3 4 ... N
    addBtn(1, page === 1 ? null : 1, page === 1);
    if (totalPages >= 2) addBtn(2, page === 2 ? null : 2, page === 2);
    if (totalPages >= 3) addBtn(3, page === 3 ? null : 3, page === 3);
    if (page === 3 && totalPages >= 4) addBtn(4, 4);
    addEllipsis();
    addBtn(totalPages, totalPages);
  } else if (page >= totalPages - 2) {
    // Near end: 1 ... N-3 N-2 N-1 N when at page N-2; otherwise 1 ... N-2 N-1 N
    addBtn(1, 1);
    addEllipsis();
    if (page === totalPages - 2 && totalPages >= 4) addBtn(totalPages - 3, totalPages - 3);
    addBtn(totalPages - 2, page === totalPages - 2 ? null : totalPages - 2, page === totalPages - 2);
    addBtn(totalPages - 1, page === totalPages - 1 ? null : totalPages - 1, page === totalPages - 1);
    addBtn(totalPages, page === totalPages ? null : totalPages, page === totalPages);
  } else {
    // Middle: 1 ... p-1 p p+1 ... N
    addBtn(1, 1);
    addEllipsis();
    addBtn(page - 1, page - 1);
    addBtn(page, null, true);
    addBtn(page + 1, page + 1);
    addEllipsis();
    addBtn(totalPages, totalPages);
  }

  // Next arrow
  if (page < totalPages) addArrow(page + 1, 'next');
}

async function gotoResults(q: string, p = 1) {
  showOnly(pageResults);
  currentPage = p;
  document.body.removeAttribute('data-page');
  resultsGrid.innerHTML = '';
  resultsError.setAttribute('hidden', '');
  resultsEmpty.setAttribute('hidden', '');
  resultsLoading.removeAttribute('hidden');
  try {
    const { items, total } = await apiSearchByTitle(q, p);
    totalResults = total;
    resultsLoading.setAttribute('hidden', '');
    renderResults(items, q);
    if (total > 10) buildPagination(total, p, q);
  } catch (e) {
    resultsLoading.setAttribute('hidden', '');
    resultsError.textContent = e instanceof Error ? e.message : 'Failed to load';
    resultsError.removeAttribute('hidden');
  }
}

async function gotoDetails(title: string, fromQ?: string, fromP?: number) {
  showOnly(pageDetails);
  document.body.removeAttribute('data-page');
  detailsError.setAttribute('hidden', '');
  detailsContent.setAttribute('hidden', '');
  detailsLoading.removeAttribute('hidden');
  try {
    const data = await apiGetDetailsByTitle(title);
    renderDetails(data);
    detailsLoading.setAttribute('hidden', '');
    detailsContent.removeAttribute('hidden');
    backToResultsBtn.onclick = () => {
      if (fromQ) setHash({ name: 'results', q: fromQ, p: fromP || 1 });
      else setHash({ name: 'start' });
    };
  } catch (e) {
    detailsLoading.setAttribute('hidden', '');
    detailsError.textContent = e instanceof Error ? e.message : 'Failed to load';
    detailsError.removeAttribute('hidden');
  }
}

// Events
startForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const q = startInput.value.trim();
  if (!q) return;
  setHash({ name: 'results', q });
});

resultsForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const q = resultsInput.value.trim();
  if (!q) return;
  setHash({ name: 'results', q, p: 1 });
});

brandBtn.addEventListener('click', () => setHash({ name: 'start' }));

window.addEventListener('hashchange', () => routeTo(parseHash()));

function routeTo(route: Route) {
  if (route.name === 'start') return void gotoStart();
  if (route.name === 'results') return void gotoResults(route.q, route.p);
  if (route.name === 'details') return void gotoDetails(route.title, route.fromQ, route.fromP);
}

// Initial load
document.addEventListener('DOMContentLoaded', () => {
  const route = parseHash();
  if (!location.hash) setHash({ name: 'start' }, true);
  routeTo(route);
});


