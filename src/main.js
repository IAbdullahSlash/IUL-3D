import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/dm-sans/latin-600.css'
import '@fontsource/dm-sans/latin-700.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import { icon } from './icons.js'
import { buildingProfiles, universityUnits } from './campus-directory.js'
import { facadeViews } from './campus-signs.js'
import { places, getRoute } from './places.js'
import { createCampusScene } from './scene.js'
import { createCampusPlan } from './plan.js'

const $ = (selector) => document.querySelector(selector)
const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ],
  )
const byId = (id) => places.find((p) => p.id === id)
const navItems = [
  ['explore', 'compass', 'Explore'],
  ['route', 'route', 'Directions'],
  ['saved', 'bookmark', 'Saved'],
]
const defaultOrder = [
  'block-a',
  'block-b',
  'library',
  'block-d',
  'block-e',
  'block-f',
  'ground',
  'garden',
  'admin-block',
  'gate',
]
const ordered = [
  ...defaultOrder.map(byId).filter(Boolean),
  ...places.filter((p) => !defaultOrder.includes(p.id)),
]
const units = [
  ...Object.entries(buildingProfiles).flatMap(([placeId, profile]) =>
    profile.units.map((unit) => ({ ...unit, placeId })),
  ),
  ...universityUnits,
].sort((a, b) => a.name.localeCompare(b.name))
const inspectionNames = {
  facade: 'Façade',
  roof: 'Roof',
  courtyard: 'Courtyard',
  rear: 'Rear elevation',
  emergency: 'Emergency frontage',
  forecourt: 'West forecourt',
  atrium: 'Atrium section',
  interior: 'Interior',
}
const searchText = (value) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[’']/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
const cats = {
  Academic: { color: 'blue', icon: 'university' },
  Grounds: { color: 'green', icon: 'trees' },
  Amenities: { color: 'amber', icon: 'landmark' },
  Access: { color: 'slate', icon: 'door-open' },
  Residential: { color: 'rose', icon: 'bed-double' },
}
const poiIcons = {
  library: 'library',
  ground: 'goal',
  garden: 'trees',
  'admin-block': 'landmark',
  cafeteria: 'utensils',
  parking: 'car',
  hospital: 'hospital',
  medical: 'hospital',
  auditorium: 'landmark',
  gate: 'door-open',
  'gate-2': 'door-open',
  'gate-3': 'door-open',
  'barrel-hall': 'warehouse',
  laundry: 'warehouse',
}
const isBlock = (p) => /\bblock\b/i.test(p.name)
const meta = (p) => cats[p.category] || cats.Amenities
const poiIcon = (p) => poiIcons[p.id] || meta(p).icon
let saved
try {
  saved = new Set(
    JSON.parse(localStorage.getItem('campus-atlas:saved') || '[]').filter(byId),
  )
} catch {
  saved = new Set()
}
const state = {
  page: 'explore',
  filter: 'All',
  query: '',
  selected: null,
  unit: null,
  inspection: null,
  view: '3d',
  walking: false,
  from: byId('gate')?.id || places[0].id,
  to: byId('block-a')?.id || places[1].id,
  route: null,
  drawer: false,
}
let scene,
  fallback = false
const layers = { labels: true, trees: true, students: true, traffic: true }
const tool = (action, name, label) =>
  `<button type="button" class="tool" data-action="${action}" title="${label}" aria-label="${label}">${icon(name, 19)}</button>`
const brand = `<img src="/atlas.svg" width="36" height="36" alt=""><span>Campus<span class="brand-lite">Atlas</span></span>`
$('#app').innerHTML = `<header class="topbar">
  <button class="brand" data-action="home" aria-label="Campus Atlas home">${brand}</button>
  <nav aria-label="Campus tools">${navItems.map(([id, ic, title]) => `<button data-page="${id}" aria-label="${title}">${icon(ic, 16)}<span>${title}</span></button>`).join('')}</nav>
  <div class="top-right"><span class="location">${icon('map-pin', 15)} Lucknow, IN</span><button class="avatar" data-action="about" aria-label="About Integral University campus map" title="About this campus map">IU</button></div>
</header>
<main>
  <aside id="sidebar" aria-label="Campus directory"></aside>
  <section class="map-area" aria-label="Interactive campus model">
    <div id="viewport" tabindex="0" aria-label="Campus map. Use arrow keys to rotate or zoom."></div>
    <div id="labels"></div>
    <div class="map-top">
      <div class="map-title"><span class="live-dot"></span><b>Phase 1</b><i></i><span>Campus model</span></div>
      <div class="map-options"><div class="mode-switch" role="group" aria-label="Map view"><button data-view="3d">${icon('box', 15)}3D</button><button data-view="plan">${icon('map', 15)}2D</button><button data-action="walk" aria-keyshortcuts="2" title="Walk the campus (2)">${icon('footprints', 15)}Walk</button></div>
      <button class="layer-button" data-action="layers" aria-expanded="false">${icon('layers', 16)}<span>Layers</span>${icon('chevron-down', 13)}</button></div>
    </div>
    <div id="layer-panel" class="popover" hidden></div>
    <div id="inspection-bar" class="inspection-bar" hidden>
      <button data-action="fit">${icon('arrow-left', 15)} Campus overview</button>
      <span></span>
    </div>
    <div class="compass-wrap"><button data-action="north" class="compass" aria-label="Reset map orientation" title="Reset map orientation"><small>N</small><svg class="needle" width="23" height="26" viewBox="0 0 24 28"><path fill="#245c49" d="m12 1 6 21-6-4z"/><path fill="#9cae9d" d="m12 1-6 21 6-4z"/></svg></button></div>
    <div class="map-tools"><div class="tool-stack">${tool('zoom-in', 'plus', 'Zoom in')}${tool('zoom-out', 'minus', 'Zoom out')}</div>${tool('fit', 'maximize', 'Fit campus to view')}</div>
    <div class="map-bottom"><button class="credit" data-action="about">${icon('info', 13)} © OpenStreetMap · Overture</button><div class="gesture">${icon('hand', 14)}<span>Drag to orbit</span><i></i>Scroll to zoom</div></div>
    <button class="mobile-open" data-action="drawer">${icon('list', 18)} Campus directory</button>
    <div id="walk-hud" class="walk-hud" role="region" aria-label="Walking controls" hidden>
      <div class="walk-top">
        <div class="walk-location">
          <div class="walk-origin">${icon('footprints', 19)}<div><strong>Walk mode</strong><span id="walk-origin"></span></div></div>
          <div class="walk-buttons"><button data-action="choose-walk-route" aria-haspopup="dialog" aria-keyshortcuts="R" title="Choose a walking route (R)">${icon('route', 16)} Route</button></div>
        </div>
        <div class="walk-buttons"><button data-action="walk-view" aria-keyshortcuts="V" title="Switch camera (V)">${icon('box', 16)}<span>First person</span></button><button data-action="walk-exit" aria-keyshortcuts="Escape">${icon('x', 17)}<span>Exit</span></button></div>
      </div>
      <div class="walk-touch">
        <div id="walk-stick" class="walk-stick" aria-hidden="true"><div></div></div>
        <div class="walk-buttons"><button data-action="walk-run" aria-pressed="false">Run</button><button data-action="walk-hop">Hop</button></div>
      </div>
      <p class="walk-touch-hint">Joystick to move · Drag to look</p>
      <div class="walk-hint"><div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move</div><div><kbd>Shift</kbd> Run</div><div><kbd>Space</kbd> Hop</div><span id="walk-look"></span></div>
    </div>
    <div id="walk-message" role="status" hidden></div>
    <div id="announcer" role="status" class="sr"></div>
  </section>
</main>
<dialog id="walk-route-picker" aria-labelledby="walk-route-title">
  <div class="modal-body">
    <div class="modal-head"><h2 id="walk-route-title">Walk a route</h2><button class="icon-btn" data-action="close-walk-route" aria-label="Close route picker">${icon('x')}</button></div>
    <div class="route-field"><label for="walk-from">Starting point</label><select id="walk-from"><option value="">Choose a starting point</option>${selectOptions('')}</select></div>
    <div class="route-field"><label for="walk-to">Destination</label><select id="walk-to"><option value="">Choose a destination</option>${selectOptions('')}</select></div>
    <p id="walk-route-status" role="status"></p>
  </div>
</dialog>
<dialog id="about"><div class="modal-body"><div class="modal-head"><img src="/atlas.svg" width="36" height="36" alt=""><button class="icon-btn" data-action="close-about" aria-label="Close map information">${icon('x')}</button></div><p class="eyebrow">CAMPUS ATLAS</p><h2>About this map</h2><p>A 3D study of Integral University’s Phase 1 campus in Lucknow. Campus landmarks use public map positions. Building heights, façades, walking connections and activity are illustrative.</p><button class="secondary export-btn" data-action="export">${icon('box', 16)} Download 3D model (.glb)</button><p class="export-status" aria-live="polite"></p><div class="source-links"><a href="https://www.openstreetmap.org/search?query=Integral%20University%20Lucknow" target="_blank" rel="noreferrer">© OpenStreetMap contributors ${icon('arrow-up-right', 16)}</a><a href="https://overturemaps.org/" target="_blank" rel="noreferrer">Overture Maps Foundation ${icon('arrow-up-right', 16)}</a><a href="https://www.google.com/maps/search/?api=1&query=Integral+University+Lucknow" target="_blank" rel="noreferrer">View campus on Google Maps ${icon('arrow-up-right', 16)}</a><a href="/sources.html" target="_blank" rel="noreferrer">Model sources and credits ${icon('arrow-up-right', 16)}</a></div></div></dialog>`

const walkRoutePicker = $('#walk-route-picker')

function titleBar(kicker, title, subtitle) {
  return `<div class="sidebar-title"><div class="title-line"><span class="eyebrow"><i></i>${kicker}</span><button class="mobile-close icon-btn" data-action="drawer" aria-label="Close directory">${icon('x', 17)}</button></div><h1>${title}</h1><div class="subtitle">${icon('map-pin', 14)}${subtitle}</div></div>`
}
function row(p) {
  const text =
    p.category === 'Academic' && p.id.startsWith('block-')
      ? 'Academic block'
      : {
          Grounds: 'Outdoor space',
          Access: 'Campus access',
          Academic: 'Academic facility',
          Amenities: 'Campus facility',
          Residential: 'Student housing',
        }[p.category] || p.category
  return `<button class="place-row" data-place="${esc(p.id)}"><span class="place-icon ${meta(p).color}">${icon(poiIcon(p), 19)}</span><span class="row-copy"><strong>${esc(p.name)}</strong><small>${esc(text)}</small></span>${icon('chevron-right', 15)}</button>`
}
function filteredPlaces() {
  const q = searchText(state.query)
  return ordered.filter(
    (p) =>
      (state.page !== 'saved' || saved.has(p.id)) &&
      (state.filter === 'All' ||
        (state.filter === 'Blocks' ? isBlock(p) : !isBlock(p))) &&
      searchText(
        [
          p.name,
          p.shortName,
          p.category,
          ...(buildingProfiles[p.id]?.aliases || []),
          p.name.replace(/Block ([A-Z])\b/, '$1 Block'),
        ].join(' '),
      ).includes(q),
  )
}
function unitRow(unit) {
  const place = byId(unit.placeId)
  return `<button class="place-row" data-unit="${units.indexOf(unit)}"><span class="place-icon ${place ? 'blue' : 'amber'}">${icon('building-2', 19)}</span><span class="row-copy"><strong>${esc(unit.name)}</strong><small>${place ? esc(place.name) : 'University directory'}</small></span>${icon('chevron-right', 15)}</button>`
}
function results() {
  const q = searchText(state.query)
  const departmentPage = state.page === 'units'
  const matches = departmentPage ? [] : filteredPlaces()
  const showUnits =
    departmentPage || (q && state.page === 'explore' && state.filter === 'All')
  const matchingUnits = showUnits
    ? units.filter((unit) =>
        searchText(
          [
            unit.name,
            unit.detail,
            ...unit.aliases,
            byId(unit.placeId)?.name,
          ].join(' '),
        ).includes(q),
      )
    : []
  $('#list-title').textContent =
    state.page === 'saved'
      ? 'SAVED PLACES'
      : q
        ? 'SEARCH RESULTS'
        : departmentPage
          ? 'DIRECTORY ENTRIES'
          : 'PLACE DIRECTORY'
  $('#count').textContent = String(
    matches.length + matchingUnits.length,
  ).padStart(2, '0')
  const rows = matches.map(row).join('') + matchingUnits.map(unitRow).join('')
  $('#results').innerHTML =
    rows ||
    `<div class="empty">${icon(state.page === 'saved' ? 'bookmark' : 'search', 26)}<strong>${state.page === 'saved' && !saved.size ? 'No saved places yet' : 'No matches'}</strong><p>${state.page === 'saved' && !saved.size ? 'Open a place and use its bookmark to keep it here.' : 'Try a building, department or office name.'}</p></div>`
}
function footer() {
  return `<div class="side-foot">${state.page === 'explore' ? `<button class="directory-link" data-page="units">${icon('building-2', 16)} Departments &amp; offices ${icon('chevron-right', 15)}</button>` : ''}<button class="primary" data-page="route">${icon('route', 18)}<span>Plan a route</span>${icon('arrow-right', 17)}</button></div>`
}
function departmentDirectory() {
  return `${titleBar('UNIVERSITY DIRECTORY', 'Departments &amp; offices', 'Integral University, Lucknow')}<div class="directory-tools"><label class="search">${icon('search', 17)}<input id="search" placeholder="Search departments and offices" aria-label="Search departments and offices" value="${esc(state.query)}"></label><button class="directory-back" data-page="explore">${icon('arrow-left', 14)} Campus places</button></div>
    <div class="list-heading"><span id="list-title"></span><span id="count"></span></div><div id="results" class="scroll"></div>${footer()}`
}
function unitDetail(unit) {
  const place = byId(unit.placeId)
  return `<div class="back-row"><button data-action="back">${icon('arrow-left', 16)} Back to directory</button></div>
  <div class="detail scroll"><div class="big-icon place-icon blue">${icon('building-2', 30)}</div><p class="eyebrow">UNIVERSITY DIRECTORY</p>
  <h1>${esc(unit.name)}</h1><p class="desc">${esc(unit.detail)}</p>
  ${place ? `<button class="primary" data-place="${esc(place.id)}">${icon('map-pin', 16)} View ${esc(place.shortName)} ${icon('arrow-right', 16)}</button>` : '<p class="location-note">The available sources identify this unit at Integral University. Its office or room location is unconfirmed.</p>'}
  <a class="external" href="${esc(unit.source)}" target="_blank" rel="noreferrer">Directory source ${icon('arrow-up-right', 14)}</a></div>`
}
function buildingInformation(p) {
  const info = buildingProfiles[p.id]
  if (!info) return ''
  const section = (heading, content) =>
    content
      ? `<section class="building-info"><h2>${heading}</h2>${content}</section>`
      : ''
  const entries = info.units
    .map(
      (unit) =>
        `<div class="unit-entry"><a class="ref-link" href="${esc(unit.source)}" target="_blank" rel="noreferrer"><strong>${esc(unit.name)}</strong> ${icon('arrow-up-right', 13)}</a><p>${esc(unit.detail)}</p></div>`,
    )
    .join('')
  const refs = info.references
    .map(
      (ref) =>
        `<a class="ref-link" href="${esc(ref.url)}" target="_blank" rel="noreferrer">${esc(ref.title)} ${icon('arrow-up-right', 13)}</a>`,
    )
    .join('')
  return section('At this location', entries) + section('References', refs)
}
function inspectionControls(p) {
  if (!facadeViews[p.id] || fallback) return ''
  const modes = ['facade']
  if (facadeViews[p.id].courtyard) modes.push('courtyard')
  if (facadeViews[p.id].rear) modes.push('rear')
  if (facadeViews[p.id].emergency) modes.push('emergency')
  if (facadeViews[p.id].forecourt) modes.push('forecourt')
  if (p.kind !== 'gate' && p.kind !== 'spot') modes.push('roof')
  if (p.id === 'library' || facadeViews[p.id].atrium) modes.push('atrium')
  if (facadeViews[p.id].interior) modes.push('interior')
  return `<div class="inspection" role="group" aria-label="Building views">${modes.map((mode) => `<button aria-pressed="${state.inspection === mode}" data-inspect="${mode}">${inspectionNames[mode]}</button>`).join('')}</div>`
}
function directory() {
  return `${titleBar(state.page === 'saved' ? 'YOUR COLLECTION' : 'CAMPUS EXPLORER', state.page === 'saved' ? 'Saved places' : 'Integral University', 'Lucknow, Uttar Pradesh')}
   <div class="directory-tools"><label class="search">${icon('search', 17)}<input id="search" placeholder="Search buildings and offices" aria-label="Search campus places" value="${esc(state.query)}"><kbd>/</kbd></label>
   <div class="chips" aria-label="Filter places">${['All', 'Blocks', 'Spots'].map((f, i) => `<button data-filter="${f}" aria-pressed="${state.filter === f}" class="${state.filter === f ? 'selected' : ''}">${i ? icon(i === 1 ? 'building-2' : 'map-pin', 13) : ''}${f === 'All' ? 'All places' : f}</button>`).join('')}</div></div>
   <div class="list-heading"><span id="list-title"></span><span id="count"></span></div><div id="results" class="scroll"></div>${footer()}`
}
function detail(p) {
  return `<div class="back-row"><button data-action="back">${icon('arrow-left', 16)} Back to ${state.page === 'saved' ? 'saved places' : 'directory'}</button><button class="icon-btn" data-action="save" aria-label="${saved.has(p.id) ? 'Remove from' : 'Add to'} saved places" aria-pressed="${saved.has(p.id)}">${icon('bookmark', 18)}</button><button class="mobile-close icon-btn" data-action="drawer" aria-label="Close directory">${icon('x', 17)}</button></div>
  <div class="detail scroll"><div class="big-icon place-icon ${meta(p).color}">${icon(poiIcon(p), 31)}</div>
  <p class="eyebrow">${esc(p.category.toUpperCase())}</p><h1>${esc(p.name)}</h1><p class="subtitle">${icon('map-pin', 15)} Phase 1 · Integral University</p>
  <p class="desc">${esc(p.description)}</p>${inspectionControls(p)}<button class="primary" data-action="directions-here">${icon('route', 17)} Directions here ${icon('arrow-right', 16)}</button>
  ${fallback ? '' : `<button class="secondary" data-action="walk-here">${icon('footprints', 16)} Walk here</button>`}
  <button class="secondary" data-action="save">${icon('bookmark', 16)} ${saved.has(p.id) ? 'Saved to your places' : 'Save place'}</button>
  ${buildingInformation(p)}<a class="external" href="${p.lat && p.lon ? 'https://www.google.com/maps/search/?api=1&query=' + Number(p.lat) + ',' + Number(p.lon) : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.name + ' Integral University Lucknow')}" target="_blank" rel="noreferrer">Open in Google Maps ${icon('arrow-up-right', 14)}</a></div>`
}
function selectOptions(selected) {
  return ordered
    .map(
      (p) =>
        `<option value="${esc(p.id)}" ${p.id === selected ? 'selected' : ''}>${esc(p.name)}</option>`,
    )
    .join('')
}
function planner() {
  const r = state.route
  const disabled = state.from === state.to ? 'disabled' : ''
  return `${titleBar('CAMPUS WAYFINDING', 'Directions', 'Phase 1 · Walking routes')}<div class="planner scroll"><div class="route-field"><label for="from">Starting point</label><select id="from">${selectOptions(state.from)}</select></div><button class="swap" data-action="swap">${icon('arrow-up-down', 14)} Swap places</button><div class="route-field"><label for="to">Destination</label><select id="to">${selectOptions(state.to)}</select></div><button class="primary" data-action="show-route" ${disabled}>${icon('route', 18)} Show walking route ${icon('arrow-right', 16)}</button>
  ${fallback ? '' : `<button class="secondary" data-action="walk-route" ${disabled}>${icon('footprints', 16)} Walk this route</button>`}
  ${state.from === state.to ? '<p class="route-note">Choose two different places.</p>' : ''}
  ${r ? `<section class="itinerary"><h2>${Math.max(1, Math.ceil(r.distance / 75))} min walk <span>· ${Math.round(r.distance)} m</span></h2><p>Approximate route through campus</p><ol>${r.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><button class="secondary" data-action="clear-route">Clear route</button></section>` : ''}</div>`
}
function sidebar() {
  $('#sidebar').innerHTML =
    state.unit !== null
      ? unitDetail(units[state.unit])
      : state.selected
        ? detail(byId(state.selected))
        : state.page === 'route'
          ? planner()
          : state.page === 'units'
            ? departmentDirectory()
            : directory()
  if (state.unit === null && !state.selected && state.page !== 'route')
    results()
  document
    .querySelectorAll('nav [data-page]')
    .forEach((el) =>
      el.setAttribute(
        'aria-current',
        el.dataset.page === state.page ? 'page' : 'false',
      ),
    )
  $('#sidebar').classList.toggle('open', state.drawer)
}
function setPage(page) {
  stopWalking(false)
  state.unit = null
  state.inspection = null
  state.page = page
  state.selected = null
  state.filter = 'All'
  state.query = ''
  state.drawer = true
  if (page !== 'route') clearRoute()
  scene?.overview()
  sidebar()
  makeLabels()
}
function pick(id) {
  if (!byId(id)) return
  if (state.page === 'route' || state.page === 'units') state.page = 'explore'
  clearRoute()
  state.unit = null
  state.inspection = null
  state.selected = id
  state.drawer = true
  scene?.focus(id)
  sidebar()
  makeLabels()
}
function clearRoute() {
  state.route = null
  scene?.setRoute(null)
}
function setView(view) {
  const wasInspecting = !!state.inspection
  state.inspection = null
  state.view = view
  scene?.setView(view)
  document
    .querySelectorAll('[data-view]')
    .forEach((el) =>
      el.setAttribute('aria-pressed', String(view === el.dataset.view)),
    )
  $('.gesture span').textContent =
    view === 'plan' || fallback ? 'Drag to pan' : 'Drag to orbit'
  if (wasInspecting) {
    scene?.overview()
    sidebar()
    makeLabels()
  }
}
function layerPanel() {
  $('#layer-panel').innerHTML = `<b>Map layers</b>${Object.entries({
    labels: 'Place labels',
    trees: 'Trees',
    students: 'Walking students',
    traffic: 'Vehicles',
  })
    .map(
      ([key, title]) =>
        `<label><span>${title}</span><input type="checkbox" data-layer="${key}" ${layers[key] ? 'checked' : ''}></label>`,
    )
    .join('')}`
}
function toggleLayers(open = $('#layer-panel').hidden) {
  $('#layer-panel').hidden = !open
  $('.layer-button').setAttribute('aria-expanded', String(open))
  if (open) layerPanel()
}
let markers = []
function makeLabels() {
  const bar = $('#inspection-bar')
  bar.hidden = !state.inspection
  $('.layer-button').hidden = !!state.inspection
  if (state.inspection)
    bar.querySelector('span').textContent = inspectionNames[state.inspection]
  const ids = state.inspection
    ? []
    : state.selected
      ? [state.selected]
      : state.route
        ? [state.from, state.to]
        : [
            'block-a',
            'block-b',
            'library',
            'ground',
            'gate',
            'block-d',
            'block-e',
            'block-f',
            'block-n',
            'hospital',
            'admin-block',
            'auditorium',
          ]
  $('#labels').innerHTML = ids
    .filter(byId)
    .map((id) => {
      const p = byId(id)
      return `<button class="map-pin ${meta(p).color} ${id === state.selected ? 'current' : ''}" data-pin="${esc(id)}"><span>${icon(poiIcon(p), 13)}</span>${esc(p.shortName || p.name)}</button>`
    })
    .join('')
  markers = [...document.querySelectorAll('[data-pin]')]
  positionLabels()
}
function positionLabels() {
  if (state.walking) return
  const used = [],
    host = $('#viewport')
  for (const el of markers) {
    const pos = scene?.project(el.dataset.pin)
    let visible = layers.labels && pos?.visible
    if (visible) {
      const w = el.offsetWidth || 100,
        x = pos.x,
        y = pos.y,
        left = x - w / 2,
        top = y - 33
      const rect = { l: left - 5, r: left + w + 5, t: top - 5, b: y + 5 }
      visible =
        left > 4 &&
        left + w < host.clientWidth - 5 &&
        top > 55 &&
        y < host.clientHeight - 64 &&
        !used.some(
          (a) => a.l < rect.r && a.r > rect.l && a.t < rect.b && a.b > rect.t,
        )
      if (visible) {
        used.push(rect)
        el.style.left = x + 'px'
        el.style.top = y + 'px'
      }
    }
    el.style.visibility = visible ? 'visible' : 'hidden'
  }
}
function onCameraChange(info = {}) {
  if (Number.isFinite(info.heading))
    $('.needle').style.transform = `rotate(${-info.heading}deg)`
  positionLabels()
}
let returnFocus, walkMessageTimer, walkStartId
function showWalkMessage(text) {
  if (walkRoutePicker.open) {
    $('#walk-route-status').textContent = text
    return
  }
  const message = $('#walk-message')
  clearTimeout(walkMessageTimer)
  message.textContent = text
  message.hidden = false
  walkMessageTimer = setTimeout(() => { message.hidden = true }, 3600)
}
function startWalking(options, label = 'Gate 1') {
  if (!scene?.startWalk) return false
  if (!scene.startWalk(options)) {
    showWalkMessage(options?.point ? 'Choose a nearby path or open area to start walking.' : 'Could not start walking here. Choose another starting point.')
    return false
  }
  clearTimeout(walkMessageTimer)
  $('#walk-message').hidden = true
  if (!state.walking) returnFocus = document.activeElement
  state.walking = true
  walkStartId = options?.point ? '' : (options?.placeId ?? 'gate')
  if (walkRoutePicker.open) walkRoutePicker.close()
  $('#app').classList.add('walking')
  $('#walk-origin').textContent = label
  $('#walk-hud').hidden = false
  toggleLayers(false)
  $('#viewport').setAttribute('aria-label', 'Walk mode. Use W, A, S, D to move and arrow keys to move or turn.')
  $('#viewport').focus({ preventScroll: true })
  $('#announcer').textContent = `Walk mode. ${label}`
  return true
}
function startWalkFromMap() {
  if (state.route?.points.length > 1)
    startWalking({ placeId: state.from, points: state.route.points }, `To ${byId(state.to).shortName}`)
  else startWalking()
}
function chooseWalkRoute() {
  scene.walking.releaseInput()
  $('#walk-from').value = walkStartId
  $('#walk-to').value = ''
  $('#walk-route-status').textContent = ''
  walkRoutePicker.showModal()
  $(walkStartId ? '#walk-to' : '#walk-from').focus()
}
function startWalkingRoute(from, to) {
  const route = getRoute(from, to)
  if (!route) {
    showWalkMessage('No walking route connects those places.')
    return
  }
  if (route.points.length < 2) {
    showWalkMessage(from === to ? 'Choose two different places.' : 'These places share an entrance. Choose a different destination.')
    return
  }
  if (!startWalking({ placeId: from, points: route.points }, `To ${byId(to).shortName}`)) return
  state.from = from
  state.to = to
  state.route = route
  scene.setRoute(route.points)
  if (state.page === 'route') {
    const restoreRouteButton = returnFocus?.dataset.action === 'walk-route'
    sidebar()
    if (restoreRouteButton) returnFocus = $('[data-action="walk-route"]')
  }
  makeLabels()
}
function stopWalking(restoreFocus = true) {
  if (!state.walking) return
  state.walking = false
  $('#app').classList.remove('walking')
  $('.map-area').classList.remove('walk-locked')
  $('#walk-hud').hidden = true
  scene.stopWalk()
  const viewport = $('#viewport')
  viewport.setAttribute('aria-label', 'Campus map. Use arrow keys to rotate or zoom.')
  if (restoreFocus) {
    const target = returnFocus !== document.body && returnFocus?.getClientRects().length ? returnFocus : viewport
    target.focus({ preventScroll: true })
  }
  returnFocus = null
  $('#announcer').textContent = 'Campus map'
}
function onWalkChange({ firstPerson, running, locked }) {
  $('[data-action="walk-view"] span').textContent = firstPerson ? 'Third person' : 'First person'
  $('[data-action="walk-run"]').setAttribute('aria-pressed', String(running))
  $('#walk-look').textContent = locked ? 'Mouse to look · Esc to release' : 'Drag to look · Click to capture mouse'
  $('.map-area').classList.toggle('walk-locked', locked)
}
function saveSelection() {
  const id = state.selected
  if (!id) return
  if (saved.has(id)) saved.delete(id)
  else saved.add(id)
  try {
    localStorage.setItem('campus-atlas:saved', JSON.stringify([...saved]))
  } catch {}
  sidebar()
}
async function downloadModel(button) {
  if (!scene?.model) {
    const link = document.createElement('a')
    link.href = '/models/integral-university-phase-1.glb'
    link.download = 'integral-university-phase-1.glb'
    link.click()
    return
  }
  button.disabled = true
  const status = $('.export-status')
  status.textContent = 'Preparing the campus model…'
  try {
    const { exportCampusModel } = await import('./export-model.js')
    const blob = await exportCampusModel(scene.model)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'integral-university-phase-1.glb'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
    status.textContent =
      'Model exported with buildings, landscape and a snapshot of campus activity.'
  } catch (error) {
    console.error('Campus export failed', error)
    status.textContent = 'The model export failed. Try downloading again.'
  } finally {
    button.disabled = false
  }
}
function closeDrawer() {
  state.drawer = false
  $('#sidebar').classList.remove('open')
}
document.addEventListener('click', (ev) => {
  const target = ev.target.closest('button')
  if (!ev.target.closest('#layer-panel,.layer-button')) toggleLayers(false)
  if (!target) return
  const { action, page, place, pin, view, filter } = target.dataset
  if (target.dataset.unit !== undefined) {
    state.unit = Number(target.dataset.unit)
    state.selected = null
    state.inspection = null
    const placeId = units[state.unit].placeId
    if (placeId) scene?.focus(placeId)
    else scene?.overview()
    sidebar()
    makeLabels()
    return
  }
  if (target.dataset.inspect) {
    const mode = target.dataset.inspect
    if (state.view !== '3d') setView('3d')
    state.inspection = mode
    scene?.inspect(state.selected, mode)
    sidebar()
    makeLabels()
    if (window.matchMedia('(max-width:700px)').matches) closeDrawer()
    $('#viewport').focus({ preventScroll: true })
    return
  }
  if (page) {
    setPage(page)
    return
  }
  if (pin || place) {
    pick(pin || place)
    return
  }
  if (view) {
    setView(view)
    return
  }
  if (filter) {
    state.filter = filter
    sidebar()
    return
  }
  switch (action) {
    case 'home':
      setPage('explore')
      closeDrawer()
      scene?.overview()
      break
    case 'back':
      state.unit = null
      state.inspection = null
      state.selected = null
      scene?.overview()
      sidebar()
      makeLabels()
      break
    case 'drawer':
      state.drawer = !state.drawer
      $('#sidebar').classList.toggle('open', state.drawer)
      break
    case 'layers':
      toggleLayers()
      break
    case 'north':
      if (scene?.north) scene.north()
      else scene?.overview()
      break
    case 'fit':
      state.inspection = null
      sidebar()
      makeLabels()
      scene?.overview()
      break
    case 'zoom-in':
      scene?.zoom(1)
      break
    case 'zoom-out':
      scene?.zoom(-1)
      break
    case 'walk':
      startWalkFromMap()
      break
    case 'walk-route':
      startWalkingRoute(state.from, state.to)
      break
    case 'choose-walk-route':
      chooseWalkRoute()
      break
    case 'close-walk-route':
      walkRoutePicker.close()
      break
    case 'walk-here':
      startWalking({ placeId: state.selected }, byId(state.selected).shortName)
      break
    case 'walk-exit':
      stopWalking()
      break
    case 'walk-view':
      scene.walking.toggleView()
      $('#viewport').focus({ preventScroll: true })
      break
    case 'walk-run':
      scene.walking.toggleRun()
      $('#viewport').focus({ preventScroll: true })
      break
    case 'walk-hop':
      $('#viewport').focus({ preventScroll: true })
      scene.walking.hop()
      break
    case 'save':
      saveSelection()
      break
    case 'about':
      stopWalking(false)
      $('#about').showModal()
      break
    case 'export':
      downloadModel(target)
      break
    case 'close-about':
      $('#about').close()
      break
    case 'directions-here':
      state.to = state.selected
      if (state.from === state.to)
        state.from = ordered.find((p) => p.id !== state.to).id
      setPage('route')
      break
    case 'swap':
      ;[state.from, state.to] = [state.to, state.from]
      clearRoute()
      sidebar()
      makeLabels()
      break
    case 'clear-route':
      clearRoute()
      sidebar()
      makeLabels()
      break
    case 'show-route':
      state.route = getRoute(state.from, state.to)
      if (state.route && window.matchMedia('(max-width:700px)').matches)
        closeDrawer()
      if (state.route) {
        scene?.overview()
        scene?.setRoute(state.route.points)
        $('#announcer').textContent = 'Walking route displayed'
      }
      sidebar()
      makeLabels()
      break
  }
})
document.addEventListener('change', (ev) => {
  if (walkRoutePicker.open && walkRoutePicker.contains(ev.target)) {
    const from = $('#walk-from').value, to = $('#walk-to').value
    $('#walk-route-status').textContent = ''
    if (from && to) startWalkingRoute(from, to)
    return
  }
  if (['from', 'to'].includes(ev.target.id)) {
    state[ev.target.id] = ev.target.value
    clearRoute()
    sidebar()
    makeLabels()
  }
  const key = ev.target.dataset.layer
  if (key) {
    layers[key] = ev.target.checked
    if (key === 'labels') positionLabels()
    else scene?.setLayer(key, layers[key])
  }
})
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'search') {
    state.query = ev.target.value
    results()
  }
})
document.addEventListener('keydown', (ev) => {
  if (walkRoutePicker.open || $('#about').open) return
  if (ev.key === 'Escape') {
    if (state.walking) {
      if (!scene.walking.locked) stopWalking()
      return
    }
    toggleLayers(false)
    closeDrawer()
  }
  if (ev.target.matches?.('input,select,textarea')) return
  if (ev.key === '2' && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
    if (state.walking) stopWalking()
    else startWalkFromMap()
    return
  }
  if (state.walking) {
    if (ev.code === 'KeyR' && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      ev.preventDefault()
      chooseWalkRoute()
    }
    return
  }
  if (ev.key === '/') {
    ev.preventDefault()
    if (!$('#search')) setPage('explore')
    state.drawer = true
    $('#sidebar').classList.add('open')
    $('#search')?.focus()
  }
  if (
    ev.target.id === 'viewport' &&
    ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)
  ) {
    ev.preventDefault()
    if (['ArrowLeft', 'ArrowRight'].includes(ev.key))
      scene?.rotate(ev.key === 'ArrowLeft' ? -0.18 : 0.18)
    else scene?.zoom(ev.key === 'ArrowUp' ? 1 : -1)
  }
})
$('#about').addEventListener('click', (e) => {
  if (e.target === $('#about')) $('#about').close()
})
walkRoutePicker.addEventListener('close', () => {
  if (state.walking) $('#viewport').focus({ preventScroll: true })
})
sidebar()
const opts = {
  onSelect: pick, onCameraChange, onWalkChange, joystick: $('#walk-stick'),
  onWalkAt: (point, yaw) => startWalking({ point, yaw }, 'Selected point'),
}
try {
  scene = createCampusScene($('#viewport'), opts)
} catch (error) {
  console.warn('Using the canvas campus renderer', error)
  $('#viewport').replaceChildren()
  fallback = true
  scene = createCampusPlan($('#viewport'), opts)
  $('[data-action="walk"]').disabled = true
  $('[data-action="walk"]').title = 'Walk mode requires WebGL 2'
}
setView('3d')
makeLabels()
new ResizeObserver(positionLabels).observe($('#viewport'))
