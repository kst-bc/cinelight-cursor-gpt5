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
const API_KEY = '507fedbe';

// Simple SPA router using location.hash
type Route = { name: 'start' } | { name: 'results'; q: string } | { name: 'details'; title: string; fromQ?: string };

function parseHash(): Route {
  const hash = location.hash.replace(/^#/, '');
  const params = new URLSearchParams(hash);
  const page = params.get('page') || 'start';
  if (page === 'results') {
    const q = params.get('q') || '';
    return { name: 'results', q };
  }
  if (page === 'details') {
    const title = params.get('title') || '';
    const fromQ = params.get('fromQ') || undefined;
    return { name: 'details', title, fromQ };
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
  } else if (route.name === 'details') {
    params.set('page', 'details');
    params.set('title', route.title);
    if (route.fromQ) params.set('fromQ', route.fromQ);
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

const resultsForm = $('#results-search-form') as HTMLFormElement;
const resultsInput = $('#results-search-input') as HTMLInputElement;
const resultsGrid = $('#results-grid');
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

// API
async function apiSearchByTitle(q: string): Promise<SearchItem[]> {
  const url = `${API_BASE}?apikey=${API_KEY}&s=${encodeURIComponent(q)}`;
  const res = await fetch(url);
  const data = (await res.json()) as SearchResponse;
  if (data.Response === 'True' && data.Search) return data.Search;
  if (data.Error) throw new Error(data.Error);
  return [];
}

async function apiGetDetailsByTitle(title: string): Promise<DetailResponse> {
  const url = `${API_BASE}?apikey=${API_KEY}&t=${encodeURIComponent(title)}`;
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
    return;
  }
  resultsEmpty.setAttribute('hidden', '');
  for (const item of items) {
    const tile = document.createElement('div');
    tile.className = 'tile';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tile-btn';
    btn.addEventListener('click', () => setHash({ name: 'details', title: item.Title, fromQ: q }));

    const posterBox = document.createElement('div');
    posterBox.className = 'poster-box';
    if (item.Poster && item.Poster !== 'N/A') {
      const img = document.createElement('img');
      img.alt = `${item.Title} poster`;
      img.loading = 'lazy';
      img.src = item.Poster;
      posterBox.appendChild(img);
    } else {
      const fallback = document.createElement('div');
      fallback.className = 'poster-fallback';
      fallback.textContent = 'No poster';
      posterBox.appendChild(fallback);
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
    posterWrap.appendChild(img);
  } else {
    const fallback = document.createElement('div');
    fallback.className = 'poster-fallback';
    fallback.textContent = 'No poster';
    posterWrap.appendChild(fallback);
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
  add('IMDB ID', data.imdbID);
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
}

async function gotoResults(q: string) {
  showOnly(pageResults);
  resultsInput.value = q;
  resultsGrid.innerHTML = '';
  resultsError.setAttribute('hidden', '');
  resultsEmpty.setAttribute('hidden', '');
  resultsLoading.removeAttribute('hidden');
  try {
    const items = await apiSearchByTitle(q);
    resultsLoading.setAttribute('hidden', '');
    renderResults(items, q);
  } catch (e) {
    resultsLoading.setAttribute('hidden', '');
    resultsError.textContent = e instanceof Error ? e.message : 'Failed to load';
    resultsError.removeAttribute('hidden');
  }
}

async function gotoDetails(title: string, fromQ?: string) {
  showOnly(pageDetails);
  detailsError.setAttribute('hidden', '');
  detailsContent.setAttribute('hidden', '');
  detailsLoading.removeAttribute('hidden');
  try {
    const data = await apiGetDetailsByTitle(title);
    renderDetails(data);
    detailsLoading.setAttribute('hidden', '');
    detailsContent.removeAttribute('hidden');
    backToResultsBtn.onclick = () => {
      if (fromQ) setHash({ name: 'results', q: fromQ });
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
  setHash({ name: 'results', q });
});

brandBtn.addEventListener('click', () => setHash({ name: 'start' }));

window.addEventListener('hashchange', () => routeTo(parseHash()));

function routeTo(route: Route) {
  if (route.name === 'start') return void gotoStart();
  if (route.name === 'results') return void gotoResults(route.q);
  if (route.name === 'details') return void gotoDetails(route.title, route.fromQ);
}

// Initial load
document.addEventListener('DOMContentLoaded', () => {
  const route = parseHash();
  if (!location.hash) setHash({ name: 'start' }, true);
  routeTo(route);
});


