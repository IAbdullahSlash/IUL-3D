import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/dm-sans/latin-600.css'
import '@fontsource/dm-sans/latin-700.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import { icon } from './icons.js'
import { buildingProfiles, universityUnits } from './campus-directory.js'
import { facadeViews } from './campus-signs.js'
import { places, getRoute, hasStairEntrance, distanceToPaths, router, routingGraph } from './places.js'
import { createCampusScene } from './scene.js'
import { createCampusPlan } from './plan.js'
import { buildNavigation, createNavigationSession, itinerary } from './navigation-session.js'
import { getBlockBPortals } from './block-b-interior-layout.js'
import { walkRooms } from './block-b-navigation.js'
import { indoorStops } from './indoor-stops.js'
import { drawBlockBInteriorMinimap, drawWalkMinimap } from './walk-minimap.js'
import { createLandmarkTracker } from './walk-landmarks.js'
import { interiorLabels, landmarkZones } from './campus-walk-data.js'
import { campusNpcs } from './campus-npcs.js'
import { walkOutfits } from './character-pack.js'
import { createWalkJournal, outings } from './walk-journal.js'
import { dialogues } from './campus-dialogue.js'
import { defaultWalkHour } from './walk-atmosphere.js'
import { campusTime, clockLabel, isNightHour } from './walk-clock.js'
import { createWalkRecording, decodeWalkView, encodeWalkView, getViewpoints, saveViewpoints, viewpointLimit } from './walk-viewpoints.js'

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
let viewpoints = []
try { viewpoints = getViewpoints(window.localStorage) } catch {}
const walkRecording = createWalkRecording()
let walkReplaying = false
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
  stairsFree: false,
  routeError: '',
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
    <div class="map-loading" role="status"><span class="map-loading-spinner" aria-hidden="true"></span>Loading 3D campus…</div>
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
          <div class="walk-origin">${icon('footprints', 19)}<div><span class="walk-campus">Integral University</span><strong id="walk-place">Campus</strong><span id="walk-origin" hidden></span></div></div>
          <div class="walk-buttons"><button data-action="choose-walk-route" aria-haspopup="dialog" aria-keyshortcuts="R" title="Choose a walking route (R)">${icon('route', 16)} Route</button><button data-action="open-walk-find" aria-haspopup="dialog" aria-keyshortcuts="F" title="Find on campus (F)">${icon('search', 16)} Find</button></div>
          <div id="walk-escort" class="walk-escort" hidden><span></span><button type="button" data-action="end-escort">End</button></div>
          <section class="walk-wayfinding" aria-label="Walk directions">
            <div id="walk-guidance-panel" class="walk-card" hidden>
              <strong id="walk-instruction"></strong><span id="walk-remaining"></span>
              <button id="walk-arrival-details" data-action="walk-arrival-details" aria-haspopup="dialog" hidden>Place details</button>
              <button id="walk-next-stop" data-action="next-walk-stop" hidden>Next stop</button>
              <button data-action="clear-walk-guidance">End directions</button>
              <button id="walk-solo" data-action="walk-solo" hidden>Go solo</button>
              <button id="walk-room-go" data-action="walk-room-go" hidden>Resume walk</button>
              <button id="walk-recover" data-action="walk-recover" title="Return to the last point on the route">Return to path</button>
            </div>
          </section>
        </div>
        <div class="walk-buttons"><span id="walk-clock" class="walk-clock" role="img"></span><button data-action="walk-view" aria-keyshortcuts="V" title="Switch camera (V)">${icon('box', 16)}<span>First person</span></button><button data-action="walk-pause" aria-keyshortcuts="Escape" aria-haspopup="dialog">${icon('list', 17)}<span>Pause</span></button></div>
      </div>
      <div class="walk-minimap">
        <canvas id="walk-minimap" width="384" height="384" role="img" aria-label="North-up minimap with your position and walking route"></canvas>
        <button class="walk-map-toggle" data-action="walk-minimap" aria-expanded="false" aria-controls="walk-minimap" aria-label="Expand minimap">${icon('maximize', 14)}</button>
      </div>
      <div id="walk-stick" class="walk-stick" aria-hidden="true" hidden><div></div></div>
      <div class="walk-touch">
        <div class="walk-buttons"><button data-action="walk-run" aria-pressed="false">Jog</button><button data-action="walk-hop">Hop</button></div>
      </div>
      <p class="walk-touch-hint">Hold to move · Double-tap to walk</p>
      <button id="walk-talk-prompt" class="walk-talk-prompt" type="button" data-action="walk-interact" aria-keyshortcuts="E" hidden><kbd>E</kbd><span aria-live="polite"></span></button>
      <div class="walk-hint"><div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move</div><div><kbd>Shift</kbd> Jog</div><div><kbd>Space</kbd> Hop</div><div><kbd>E</kbd> Interact</div><div><kbd>F</kbd> Find</div><div><kbd>M</kbd> Map</div><div><kbd>Esc</kbd> Pause</div><span id="walk-look"></span></div>
    </div>
    <div class="walk-replay-bar walk-preview-bar" id="walk-preview-bar" role="region" aria-label="Place preview" hidden><span id="walk-preview-name"></span><button class="primary" data-action="walk-preview-go">${icon('footprints', 15)} Walk there</button><button data-action="walk-preview-back">Back</button></div>
    <div class="walk-replay-bar" id="walk-replay-bar" hidden><span>Replaying your walk</span><button data-action="cancel-walk-replay">End replay</button></div>
    <span id="walk-recording-badge" class="walk-recording-badge" hidden>Recording walk</span>
    <div id="walk-message" role="status" hidden></div>
    <div id="walk-speech" class="walk-speech" role="status" aria-live="polite" hidden><strong></strong><span></span></div>
    <div id="announcer" role="status" class="sr"></div>
  </section>
</main>
<dialog id="walk-route-picker" aria-labelledby="walk-route-title">
  <div class="modal-body">
    <div class="modal-head"><h2 id="walk-route-title">Walk a route</h2><button class="icon-btn" data-action="close-walk-route" aria-label="Close route picker">${icon('x')}</button></div>
    <div class="route-field"><label for="walk-from">Starting point</label><select id="walk-from"><option value="here">Current position</option>${selectOptions('')}</select></div>
    <div class="route-field"><label for="walk-to">Destination</label><select id="walk-to"><option value="">Choose a destination</option>${selectOptions('')}</select></div>
    <label class="walk-option"><input id="walk-stairs-free" type="checkbox"> Stairs-free route<small>Checks modeled steps only. Confirm accessible entrances with the university.</small></label>
    <p id="walk-route-status" role="status"></p>
    <button class="primary" data-action="start-walk-route" disabled>${icon('route', 16)} Start directions</button>
    <button class="secondary" data-action="walk-tour">${icon('footprints', 16)} First day on campus tour</button>
    <p class="walk-modal-note">Central Library, Central Canteen, then Block D</p>
  </div>
</dialog>
<dialog id="walk-jump-dialog" aria-labelledby="walk-jump-title">
  <div class="modal-body">
    <div class="modal-head"><h2 id="walk-jump-title">Jump to a place</h2><button class="icon-btn" data-action="close-walk-jump" aria-label="Close jump picker">${icon('x')}</button></div>
    <div class="route-field"><label for="walk-jump-destination">Campus place</label><select id="walk-jump-destination"><option value="">Choose a place</option>${selectOptions('')}</select></div>
    <p id="walk-jump-status" role="status"></p>
    <button class="primary" data-action="jump-walk" disabled>${icon('map-pin', 16)} Jump</button>
  </div>
</dialog>
<dialog id="walk-journal-dialog" aria-labelledby="walk-journal-title">
  <div class="modal-body">
    <div class="modal-head"><h2 id="walk-journal-title">Campus journal</h2><button class="icon-btn" data-action="close-walk-journal" aria-label="Back to pause menu">${icon('x', 18)}</button></div>
    <p class="walk-modal-note">Try a two-stop walk from a campus character. Pause anytime and pick up at your next stop.</p>
    <div id="walk-outings"></div>
    <label class="walk-option"><input type="checkbox" id="walk-remember"> Remember on this device<small>Only activity progress and meeting Aisha are saved. Shared links leave these out.</small></label>
    <button class="secondary" data-action="reset-journal">Clear journal</button>
    <p class="walk-modal-note" role="status" id="walk-journal-status"></p>
  </div>
</dialog>
<dialog id="walk-pause-dialog" aria-labelledby="walk-pause-title">
  <div class="modal-body">
    <div class="modal-head"><h2 id="walk-pause-title">Walk paused</h2></div>
    <div class="walk-pause-actions">
      <button class="primary" data-action="resume-walk" autofocus>Resume</button>
      <button class="secondary" data-action="walk-view"><span>First person</span></button>
      <button class="secondary" data-action="walk-cycle" aria-pressed="false" aria-keyshortcuts="B">Cycle mode</button>
      <p id="walk-cycle-status" class="walk-modal-note" hidden>Cycle mode resumes outdoors.</p>
      <button class="secondary" data-action="walk-journal" aria-haspopup="dialog">${icon('bookmark', 16)} Campus journal</button>
      <button class="secondary" data-action="walk-spots">${icon('bookmark', 16)} Viewpoints &amp; replay</button>
      <button class="secondary" data-action="open-walk-jump" aria-haspopup="dialog">${icon('map-pin', 16)} Jump to a place</button>
      <button class="secondary" data-action="walk-settings" aria-haspopup="dialog">${icon('list', 16)} Settings</button>
      <button class="secondary" data-action="walk-recover-start">${icon('compass', 16)} Return to starting point</button>
      <button class="secondary" data-action="walk-exit">Exit Walk mode</button>
    </div>
  </div>
</dialog>
<dialog id="walk-settings-dialog" aria-labelledby="walk-settings-title">
  <div class="modal-body walk-settings-body">
    <div class="modal-head"><h2 id="walk-settings-title">Walk settings</h2><button class="icon-btn" data-action="close-walk-settings" aria-label="Close walk settings">${icon('x')}</button></div>
    <label>Outfit and bag <select id="walk-outfit" aria-describedby="walk-outfit-status">${walkOutfits.map(({id, label}) => `<option value="${id}">${label}</option>`).join('')}</select></label>
    <p id="walk-outfit-status" class="walk-modal-note" role="status" hidden></p>
    <label>Look sensitivity <input id="walk-sensitivity" type="range" min="0.5" max="2" step="0.1" value="1"></label>
    <label>Third-person camera distance <input id="walk-camera-distance" type="range" min="2.5" max="7.2" step="0.1" value="4.9"></label>
    <label class="walk-option"><input id="walk-invert-look" type="checkbox"> Invert vertical look</label>
    <label class="walk-option"><input id="walk-comfort" type="checkbox"> Comfort view <small>Narrower field of view and steady camera</small></label>
    <label>Precision walk <select id="walk-precision"><option value="KeyC">Hold C</option><option value="KeyZ">Hold Z</option></select></label>
    <label class="walk-option"><input id="walk-assist" type="checkbox" checked> Help line up with open doorways</label>
    <label class="walk-option"><input id="walk-touch-orbit" type="checkbox" checked> Look around with a second thumb <small>Keep walking straight while you look. Release to face forward.</small></label>
    <p class="walk-modal-note">Hold the right mouse button to look around while moving. Press Q to swap shoulders in third person.</p>
    <label>Movement speed <select id="walk-pace"><option value="0.75">Leisurely</option><option value="1" selected>Standard</option><option value="1.2">Brisk</option></select></label>
    <label>Graphics quality <select id="walk-quality" aria-describedby="walk-quality-status"><option value="auto" selected>Auto</option><option value="high">High</option><option value="standard">Standard</option><option value="low">Low</option><option value="battery">Battery saver</option></select></label>
    <p id="walk-quality-status" class="walk-modal-note" role="status"></p>
    <details class="walk-timing">
      <summary>Check performance</summary>
      <p>Measure 15 active minutes or stop early. Results show frame times in five-minute intervals and JavaScript memory use where available. They stay in this tab unless you download them.</p>
      <section id="walk-field" hidden>
        <strong>Phone test · Gate 1</strong>
        <p>Walk automatically to the canteen, Block B and the ground. Tap Next stop at each arrival. Try turning your phone and changing outfits. Keep moving for 15 active minutes, then download your results here.</p>
        <button type="button" class="primary" data-action="walk-field-start">Start guided test</button>
      </section>
      <output id="walk-timing-result" aria-live="polite"></output>
      <button type="button" class="secondary" data-action="walk-timing">Start measurement</button>
      <button type="button" class="secondary" data-action="download-walk-timing" hidden>Download results (.json)</button>
    </details>
    ${import.meta.env.DEV ? '<label class="walk-option"><input id="walk-debug-toggle" type="checkbox"> Show collision boxes</label>' : ''}
    <div class="walk-gyro-settings">
      <label class="walk-option"><input id="walk-gyro" type="checkbox" aria-describedby="walk-gyro-status"> Tilt to look</label>
      <p id="walk-gyro-status" role="status" class="walk-modal-note" hidden></p>
    </div>
    <fieldset class="walk-atmosphere-settings">
      <legend>Atmosphere</legend>
      <label class="walk-option"><input id="walk-live-time" type="checkbox" checked> Live campus time <small>Turn off to set a time in India Standard Time.</small></label>
      <label for="walk-hour">Time of day <output id="walk-hour-label" for="walk-hour">13:30</output></label>
      <input id="walk-hour" type="range" min="0" max="23.75" step=".25" value="${defaultWalkHour}" aria-valuetext="13:30">
      <label class="walk-option"><input id="walk-sound" type="checkbox"> Campus sounds <small>Ambience, crowds and footsteps</small></label>
      <p id="walk-sound-status" class="walk-modal-note" role="status" hidden></p>
    </fieldset>
  </div>
</dialog>
<dialog id="walk-spots-dialog" aria-labelledby="walk-spots-title">
  <div class="modal-body">
    <div class="modal-head"><h2 id="walk-spots-title">Viewpoints &amp; replay</h2><button class="icon-btn" data-action="close-walk-spots" aria-label="Close viewpoints">${icon('x')}</button></div>
    <button class="secondary" data-action="share-walk-spot">Share this spot</button>
    <input id="walk-share-link" class="walk-share-link" aria-label="Walk spot link" readonly hidden>
    <form id="walk-viewpoint-form" class="walk-viewpoint-form">
      <label for="walk-viewpoint-name">Viewpoint name</label>
      <div><input id="walk-viewpoint-name" placeholder="e.g. OPD entrance" maxlength="60" required><button class="primary" type="submit">Save</button></div>
    </form>
    <div id="walk-saved-viewpoints" class="walk-viewpoint-list" aria-label="Saved viewpoints"></div>
    <div class="walk-spot-actions">
      <button class="secondary" data-action="record-walk">Start recording</button>
      <button class="secondary" data-action="replay-walk" disabled>Replay last walk</button>
    </div>
    <p id="walk-spots-status" class="walk-modal-note" role="status"></p>
  </div>
</dialog>
<dialog id="walk-landmark-dialog" aria-labelledby="walk-landmark-title">
  <div class="modal-body">
    <div class="modal-head"><h2 id="walk-landmark-title"></h2><button class="icon-btn" data-action="close-walk-landmark" aria-label="Close landmark">${icon('x')}</button></div>
    <p id="walk-landmark-description"></p>
    <ul id="walk-landmark-units"></ul>
    <button class="primary" data-action="route-to-landmark">${icon('route', 16)} Route here</button>
  </div>
</dialog>
<dialog id="walk-find-dialog" aria-labelledby="walk-find-title">
  <div class="modal-body">
    <div class="modal-head"><h2 id="walk-find-title">Find on campus</h2><button class="icon-btn" data-action="close-walk-find" aria-label="Close finder">${icon('x')}</button></div>
    <label class="walk-find-search">${icon('search', 16)}<input id="walk-find-query" type="search" placeholder="Find a place or person" aria-label="Search buildings, rooms, offices and people" autocomplete="off"></label>
    <div id="walk-find-filter" role="group" aria-label="Filter search results">
      <button data-action="walk-find-filter" data-kind="all" aria-pressed="true">All</button>
      <button data-action="walk-find-filter" data-kind="room" aria-pressed="false">Rooms &amp; halls</button>
      <button data-action="walk-find-filter" data-kind="npc" aria-pressed="false">People</button>
    </div>
    <ul id="walk-find-results" class="walk-find-results" aria-label="Results"></ul>
    <p id="walk-find-status" class="walk-modal-note" role="status"></p>
  </div>
</dialog>
<dialog id="walk-talk-dialog" aria-labelledby="walk-talk-name" aria-describedby="walk-talk-line">
  <div class="modal-body">
    <div class="modal-head"><img id="walk-talk-portrait" width="68" height="68" alt=""><div><h2 id="walk-talk-name"></h2><p id="walk-talk-role" class="walk-modal-note"></p></div><button class="icon-btn" data-action="close-walk-talk" aria-label="End conversation">${icon('x')}</button></div>
    <p id="walk-talk-line" aria-live="polite"></p>
    <ul id="walk-talk-units" hidden></ul>
    <div id="walk-talk-options" class="walk-talk-options"></div>
  </div>
</dialog>
<dialog id="about"><div class="modal-body"><div class="modal-head"><img src="/atlas.svg" width="36" height="36" alt=""><button class="icon-btn" data-action="close-about" aria-label="Close map information">${icon('x')}</button></div><p class="eyebrow">CAMPUS ATLAS</p><h2>About this map</h2><p>A 3D study of Integral University’s Phase 1 campus in Lucknow. Campus landmarks use public map positions. Building heights, façades, walking connections and activity are illustrative.</p><button class="secondary export-btn" data-action="export">${icon('box', 16)} Download 3D model (.glb)</button><p class="export-status" aria-live="polite"></p><div class="source-links"><a href="https://www.openstreetmap.org/search?query=Integral%20University%20Lucknow" target="_blank" rel="noreferrer">© OpenStreetMap contributors ${icon('arrow-up-right', 16)}</a><a href="https://overturemaps.org/" target="_blank" rel="noreferrer">Overture Maps Foundation ${icon('arrow-up-right', 16)}</a><a href="https://www.google.com/maps/search/?api=1&query=Integral+University+Lucknow" target="_blank" rel="noreferrer">View campus on Google Maps ${icon('arrow-up-right', 16)}</a><a href="/sources.html" target="_blank" rel="noreferrer">Model sources and credits ${icon('arrow-up-right', 16)}</a></div></div></dialog>`

const walkRoutePicker = $('#walk-route-picker')
const walkSettingsDialog = $('#walk-settings-dialog')
const walkJournalDialog = $('#walk-journal-dialog')
const walkPauseDialog = $('#walk-pause-dialog')
const walkJumpDialog = $('#walk-jump-dialog')
const walkLandmarkDialog = $('#walk-landmark-dialog')
const walkSpotsDialog = $('#walk-spots-dialog')
const walkTalkDialog = $('#walk-talk-dialog')
const walkFindDialog = $('#walk-find-dialog')
const firstDayTour = ['library', 'cafeteria', 'block-d']
const fieldTour = ['cafeteria', 'block-b', 'ground', 'gate']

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
  const address = [place?.shortName, unit.location].filter(Boolean).join(' · ')
  return `<button class="place-row" data-unit="${units.indexOf(unit)}"><span class="place-icon ${place ? 'blue' : 'amber'}">${icon('building-2', 19)}</span><span class="row-copy"><strong>${esc(unit.name)}</strong><small>${esc(address || 'University directory')}</small></span>${icon('chevron-right', 15)}</button>`
}
function results() {
  const q = searchText(state.query)
  const departmentPage = state.page === 'units'
  const savedPage = state.page === 'saved'
  const matches = departmentPage ? [] : filteredPlaces()
  const showUnits =
    departmentPage || (q && state.page === 'explore' && state.filter === 'All')
  const matchingUnits = showUnits
    ? units.filter((unit) =>
        searchText(
          [
            unit.name,
            unit.detail,
            unit.location,
            ...unit.aliases,
            byId(unit.placeId)?.name,
          ].join(' '),
        ).includes(q),
      )
    : []
  $('#list-title').textContent =
    savedPage
      ? 'SAVED ITEMS'
      : q
        ? 'SEARCH RESULTS'
        : departmentPage
          ? 'DIRECTORY ENTRIES'
          : 'PLACE DIRECTORY'
  const spots = savedPage && !fallback ? viewpointRows(q) : null
  $('#count').textContent = String(matches.length + matchingUnits.length + (spots?.count ?? 0)).padStart(2, '0')
  const rows = (spots?.markup ?? '') + matches.map(row).join('') + matchingUnits.map(unitRow).join('')
  const nothingSaved = savedPage && !saved.size && (fallback || !viewpoints.length)
  const emptyHint = nothingSaved ? 'Bookmark a place to keep it here.' : savedPage ? 'Try another saved name.' : 'Try a building, department or office name.'
  $('#results').innerHTML = rows || `<div class="empty">${icon(savedPage ? 'bookmark' : 'search', 26)}<strong>${nothingSaved ? 'Nothing saved yet' : 'No matches'}</strong><p>${emptyHint}</p></div>`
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
  const address = [place?.name, unit.location].filter(Boolean).join(' · ')
  return `<div class="back-row"><button data-action="back">${icon('arrow-left', 16)} Back to directory</button></div>
  <div class="detail scroll"><div class="big-icon place-icon blue">${icon('building-2', 30)}</div><p class="eyebrow">UNIVERSITY DIRECTORY</p>
  <h1>${esc(unit.name)}</h1>${address ? `<p class="subtitle">${icon('map-pin', 15)} ${esc(address)}</p>` : ''}<p class="desc">${esc(unit.detail)}</p>
  ${place ? `<button class="primary" data-place="${esc(place.id)}">${icon('map-pin', 16)} View ${esc(place.shortName)} ${icon('arrow-right', 16)}</button>` : address ? '' : '<p class="location-note">The available sources identify this unit at Integral University. Its office or room location is unconfirmed.</p>'}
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
        `<div class="unit-entry"><a class="ref-link" href="${esc(unit.source)}" target="_blank" rel="noreferrer"><strong>${esc(unit.name)}</strong> ${icon('arrow-up-right', 13)}</a><p>${esc(unit.location ? `${unit.location}. ${unit.detail}` : unit.detail)}</p></div>`,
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
  const savedPage = state.page === 'saved'
  return `${titleBar(savedPage ? 'YOUR COLLECTION' : 'CAMPUS EXPLORER', savedPage ? 'Saved' : 'Integral University', 'Lucknow, Uttar Pradesh')}
   <div class="directory-tools"><label class="search">${icon('search', 17)}<input id="search" placeholder="${savedPage ? 'Search saved items' : 'Search buildings and offices'}" aria-label="${savedPage ? 'Search saved items' : 'Search campus places'}" value="${esc(state.query)}"><kbd>/</kbd></label>
   <div class="chips" aria-label="Filter places">${['All', 'Blocks', 'Spots'].map((f, i) => `<button data-filter="${f}" aria-pressed="${state.filter === f}" class="${state.filter === f ? 'selected' : ''}">${i ? icon(i === 1 ? 'building-2' : 'map-pin', 13) : ''}${f === 'All' ? 'All places' : f}</button>`).join('')}</div></div>
   <div class="list-heading"><span id="list-title"></span><span id="count"></span></div><div id="results" class="scroll"></div>${footer()}`
}
function placeDescription(place) {
  if (place.category === 'Residential') return place.description + ' The route ends outside. Ask hostel staff about visitor access before entering.'
  if (place.category === 'Access') return place.description + ' Check current entry rules with campus staff.'
  if (hasStairEntrance(place.id)) return place.description + ' The modeled main entrance has steps. Ask the university about accessible entrances.'
  return place.description
}
function detail(p) {
  return `<div class="back-row"><button data-action="back">${icon('arrow-left', 16)} Back to ${state.page === 'saved' ? 'saved places' : 'directory'}</button><button class="icon-btn" data-action="save" aria-label="${saved.has(p.id) ? 'Remove from' : 'Add to'} saved places" aria-pressed="${saved.has(p.id)}">${icon('bookmark', 18)}</button><button class="mobile-close icon-btn" data-action="drawer" aria-label="Close directory">${icon('x', 17)}</button></div>
  <div class="detail scroll"><div class="big-icon place-icon ${meta(p).color}">${icon(poiIcon(p), 31)}</div>
  <p class="eyebrow">${esc(p.category.toUpperCase())}</p><h1>${esc(p.name)}</h1><p class="subtitle">${icon('map-pin', 15)} Phase 1 · Integral University</p>
  <p class="desc">${esc(placeDescription(p))}</p>${inspectionControls(p)}<button class="primary" data-action="directions-here">${icon('route', 17)} Directions here ${icon('arrow-right', 16)}</button>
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
  return `${titleBar('CAMPUS WAYFINDING', 'Directions', 'Phase 1 · Walking routes')}<div class="planner scroll"><div class="route-field"><label for="from">Starting point</label><select id="from">${selectOptions(state.from)}</select></div><button class="swap" data-action="swap">${icon('arrow-up-down', 14)} Swap places</button><div class="route-field"><label for="to">Destination</label><select id="to">${selectOptions(state.to)}</select></div>${fallback ? '' : `<label class="walk-option"><input id="planner-stairs-free" type="checkbox" ${state.stairsFree ? 'checked' : ''}> Stairs-free route</label>`}<button class="primary" data-action="show-route" ${disabled}>${icon('route', 18)} Show walking route ${icon('arrow-right', 16)}</button>
  ${fallback ? '' : `<button class="secondary" data-action="walk-route" ${disabled}>${icon('footprints', 16)} Walk this route</button>`}
  ${state.from === state.to ? '<p class="route-note">Choose two different places.</p>' : ''}
  ${state.routeError ? `<p class="route-note" role="status">${esc(state.routeError)}</p>` : ''}
  ${r ? `<section class="itinerary"><h2>${Math.max(1, Math.ceil(r.distance / 75))} min walk <span>· ${Math.round(r.distance)} m</span></h2><p>${r.stairsFree ? 'No modeled steps. Confirm accessible entrances with the university.' : 'Approximate route through campus'}</p><ol>${r.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><div class="itinerary-actions"><button class="secondary" data-action="fit-route">${icon('maximize', 15)} Fit route</button><button class="secondary" data-action="clear-route">Clear route</button></div></section>` : ''}</div>`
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
  state.routeError = ''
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
let returnFocus, walkMessageTimer, walkNav, activeTour, walkLandmarkId
let roomTrip = null
let lastWalkUpdate = 0, minimapExpanded = false, walkJumping = false
let wasInterior = null, activeZoneLabel = null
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
// The place label follows landmark zones as you walk; the line beneath it shows
// only a route destination.
const landmarks = createLandmarkTracker(landmarkZones)
const placeLabels = new Map(landmarkZones.map((zone) => [zone.id, zone.label]))
function setWalkDestination(text) {
  const line = $('#walk-origin')
  line.textContent = text
  line.hidden = !text
}
function walkPlaceName(pose, time) {
  const interior = scene.walking.interior
  if (interior) return interiorLabels[interior] ?? placeLabels.get(interior) ?? 'Indoors'
  return landmarks.update(pose, time / 1000)?.label ?? 'Campus grounds'
}
function updateWalkPlace(pose, time) {
  const name = walkPlaceName(pose, time)
  const chip = $('#walk-place')
  if (chip.textContent === name) return
  chip.textContent = name
  $('#announcer').textContent = name
}
// Walk mode follows the campus clock (IST) by default. Moving the time slider
// switches to a chosen time until "Live campus time" is turned back on.
let walkLiveTime = true, walkClockTimer = 0, walkShownMinute = -1
function showWalkHour(hour, live) {
  const reading = clockLabel(hour)
  const slider = $('#walk-hour')
  slider.value = String(Math.round(hour * 4) / 4)
  slider.setAttribute('aria-valuetext', reading)
  $('#walk-hour-label').value = reading
  const clock = $('#walk-clock')
  clock.innerHTML = `${icon(isNightHour(hour) ? 'moon' : 'sun', 14)}<span>${reading}</span>${live ? '<small>IST</small>' : ''}`
  clock.classList.toggle('chosen', !live)
  clock.setAttribute('aria-label', `${live ? 'Campus time' : 'Chosen time'} ${reading}`)
}
function syncWalkClock(force = false) {
  if (!walkLiveTime) return
  const { hour, minutes } = campusTime()
  if (!force && minutes === walkShownMinute) return
  walkShownMinute = minutes
  scene.setWalkHour(hour)
  showWalkHour(hour, true)
}
function startWalkClock() {
  clearInterval(walkClockTimer)
  walkShownMinute = -1
  if (walkLiveTime) syncWalkClock(true)
  else showWalkHour(Number($('#walk-hour').value), false)
  walkClockTimer = setInterval(syncWalkClock, 15000)
}
function startWalking(options, label = 'Gate 1') {
  if (!scene?.startWalk) return false
  const lastPose = walkRecording.active ? scene.walking.snapshot : null
  if (!scene.startWalk(options)) {
    showWalkMessage(options?.view ? 'This viewpoint is blocked or outside the campus model.' : options?.point ? 'Choose a nearby path or open area to start walking.' : 'Could not start walking here. Choose another starting point.')
    return false
  }
  stopWalkRecording(lastPose)
  walkJumping = false
  startWalkClock()
  $('#walk-hud').inert = false
  clearTimeout(walkMessageTimer)
  $('#walk-message').hidden = true
  $('#walk-speech').hidden = true
  if (!state.walking) returnFocus = document.activeElement
  state.walking = true
  clearWalkGuidance(false)
  if (walkRoutePicker.open) walkRoutePicker.close()
  $('#app').classList.add('walking')
  landmarks.reset()
  setWalkDestination(label.startsWith('To ') ? label : '')
  refreshWalkHud(scene.walking.pose, performance.now(), true)
  $('#walk-hud').hidden = false
  toggleLayers(false)
  $('#viewport').setAttribute('aria-label', 'Walk mode. Use W, A, S, D to move and arrow keys to move or turn.')
  $('#viewport').focus({ preventScroll: true })
  $('#announcer').textContent = `Walk mode. ${label}`
  warmStepFreeEdges()
  return true
}
// Stairs-free routing checks each path edge against the campus once and caches
// the answer. Doing that for every edge in small idle batches after walking starts
// keeps the first stairs-free route from stalling a frame.
let stepFreeWarmed = false
function warmStepFreeEdges() {
  if (stepFreeWarmed || !scene?.walking) return
  stepFreeWarmed = true
  const edges = [...routingGraph.edges]
  const idle = window.requestIdleCallback ?? (fn => setTimeout(() => fn({ timeRemaining: () => 8 }), 50))
  const batch = deadline => {
    while (edges.length && deadline.timeRemaining() > 2) { const edge = edges.pop(); scene.walking.stepFreeEdge(edge.a, edge.b) }
    if (edges.length) idle(batch)
  }
  idle(batch)
}
function startWalkFromMap() {
  if (state.route?.points.length > 1)
    startWalkingRoute(state.from, state.to)
  else startWalking()
}
function chooseWalkRoute() {
  // The picker needs the 3D campus; before it has loaded there is nothing to walk.
  if (!scene?.walking) return
  scene.walking.releaseInput()
  $('#walk-from').value = 'here'
  $('#walk-to').value = ''
  $('#walk-stairs-free').checked = state.stairsFree
  $('#walk-route-status').textContent = ''
  $('[data-action="start-walk-route"]').disabled = true
  walkRoutePicker.showModal()
  $('#walk-to').focus()
}
function stairsFreeOptions(stairsFree = state.stairsFree) {
  return stairsFree ? { stairsFree: true, stepFreeEdge: scene.walking.stepFreeEdge } : undefined
}
function routeFailure(stairsFree, to) {
  if (!stairsFree) return 'No walking route connects those places.'
  if (hasStairEntrance(to)) return 'This modeled entrance has stairs. Check with the university for an accessible entrance.'
  return 'No stairs-free route found in the campus model.'
}
function startWalkingRoute(from, to) {
  if (from === 'here') return routeFromHere(to)
  const route = getRoute(from, to, stairsFreeOptions())
  if (!route) {
    const message = routeFailure(state.stairsFree, to)
    if (state.page === 'route' && !walkRoutePicker.open) { state.routeError = message; sidebar() }
    else showWalkMessage(message)
    return
  }
  if (route.points.length < 2) {
    showWalkMessage(from === to ? 'Choose two different places.' : 'These places share an entrance. Choose a different destination.')
    return
  }
  if (!startWalking({ placeId: from, points: route.points }, `To ${byId(to).shortName}`)) return
  state.from = from
  state.to = to
  state.route = { ...route, steps: routeSteps(route, to), stairsFree: state.stairsFree }
  state.routeError = ''
  installWalkGuidance(route, to)
  if (state.page === 'route') {
    const restoreRouteButton = returnFocus?.dataset.action === 'walk-route'
    sidebar()
    if (restoreRouteButton) returnFocus = $('[data-action="walk-route"]')
  }
  makeLabels()
}
function stopRoomWalk() {
  if (!roomTrip) return
  scene.walking.stopAutoWalk()
  roomTrip = null
  $('#walk-room-go').hidden = true
  $('#walk-recover').hidden = false
  scene.setRoute(null)
}
function clearWalkGuidance(restoreMap) {
  stopRoomWalk()
  if (walkNav?.guideId && scene.escort?.id === walkNav.guideId) scene.sendHome(walkNav.guideId)
  walkNav = null
  activeTour = null
  $('#walk-guidance-panel').hidden = true
  setWalkDestination('')
  scene.setWalkTurn(null)
  scene.setWalkDestination(null)
  scene.setRoute(restoreMap && state.route ? state.route.points : null)
}
// Block B's front doors lead back out to the campus: a route asked for from inside
// starts at their campus side. They are also the only way in: the side door is shut.
router.setPortals({
  'block-b': getBlockBPortals().map(p => ({ id: p.id, label: p.label, exit: p.exterior.exitSpawn, worldName: 'Block B' })),
})
// A vertex where three or more path edges meet: smaller turns there still get a cue.
const isJunction = point => {
  const id = routingGraph.nodeAt(point)
  return !!id && routingGraph.adjacency.get(id).length >= 3
}
// Written directions for a planned route, turn by turn.
function routeSteps(route, to) {
  const place = byId(to), entrance = place?.entrances?.find(e => e.id === route.entranceId)
  return itinerary(buildNavigation(route, { isJunction }), place.name, entrance?.id === 'main' ? null : entrance?.label)
}
function installWalkGuidance(route, to, safe = scene.walking.pose, stairsFree = state.stairsFree, guideId = null) {
  stopRoomWalk()
  const session = createNavigationSession(route, { placeId: to, name: byId(to).shortName }, {
    isJunction,
    canArrive: (point, finish) => stairsFree ? scene.walking.isStepFree(point, finish, true) : scene.walking.canReach(finish),
  })
  walkNav = { to, route, stairsFree, session, safe, guideId, arrived: false }
  $('#walk-arrival-details').hidden = $('#walk-next-stop').hidden = true
  updateGuideButtons(guideId)
  setWalkDestination(`To ${byId(to).shortName}`)
  $('#walk-guidance-panel').hidden = false
  scene.setWalkTurn(null)
  scene.setWalkDestination(to)
  scene.setRoute(!guideId && route.points.length > 1 ? route.points : null)
  refreshWalkHud(scene.walking.pose, performance.now(), true)
}
// Messages for the router's failure codes, for a route from the walker's position.
function positionRouteMessage(code, to, pose) {
  switch (code) {
    case 'unsupported-world': return 'Campus directions are not available from here. Go outside, then choose a destination.'
    case 'stair-entrance': return routeFailure(true, to)
    case 'outside-service-area': return `You are ${Math.round(distanceToPaths([pose.x, pose.z]))} m from the nearest campus path. Head toward a path or road, then try again.`
    case 'no-step-free-exit': return 'Both modeled Block B exits have steps. Try a room on this floor.'
    case 'no-step-free-path': return 'No stairs-free way from here. Step onto a level path or turn off stairs-free routing.'
    case 'no-reachable-connector': return 'Something blocks the way from here to the nearest path. Step into the open and try again.'
    case 'no-position': return 'Start walking to get directions from here.'
    default: return 'No walking route from here. Try another destination.'
  }
}
/** The router's answer for a route from `pose` to place `to`: a route or { ok: false, code }. */
function positionRoute(to, pose, stairsFree = state.stairsFree) {
  if (!pose) return { ok: false, code: 'no-position' }
  // The campus graph begins at the outdoor apron. Check the short descent
  // from the interior portal too, even for directions without auto-walk.
  if (stairsFree && scene.activeWorld === 'block-b' && !getBlockBPortals().some(({ exterior }) =>
    scene.walking.campusSpace.isStepFree(exterior.triggerCenter, exterior.exitSpawn))) {
    return { ok: false, code: 'no-step-free-exit' }
  }
  const point = [pose.x, pose.z]
  const canReach = (target, from) => stairsFree
    ? scene.walking.isStepFree(from ?? point, target, !from)
    : scene.walking.canReach(target, from)
  return router.route({
    from: { point, worldId: scene.activeWorld ?? 'campus' },
    to: { placeId: to },
    options: { canReach, ...stairsFreeOptions(stairsFree) },
  })
}
function currentPositionRoute(to, pose, stairsFree = state.stairsFree) {
  const result = positionRoute(to, pose, stairsFree)
  return result.ok ? result : null
}
function routeFromHere(to, tour = null, stairsFree = state.stairsFree, guide = null) {
  const pose = scene.walking.pose, route = positionRoute(to, pose, stairsFree)
  if (!route.ok) {
    showWalkMessage(positionRouteMessage(route.code, to, pose))
    return false
  }
  const escort = scene.escort
  if (guide && !scene.startGuide(guide.id, route.points, to, stairsFree)) {
    // No way for the guide to join from here: give the directions instead of a dead end.
    showNpcSpeech({ name: guide.name, line: `I can’t walk this way with you. Here are directions to ${byId(to).shortName}.` })
    guide = null
  }
  if (!guide && escort?.kind === 'guide') scene.sendHome(escort.id)
  activeTour = tour
  if (walkRoutePicker.open) walkRoutePicker.close()
  // A route from here replaces the planner's route: leaving walk mode must not
  // bring back an older plan for somewhere else.
  if (state.route || state.routeError) {
    state.route = null
    state.routeError = ''
    if (state.page === 'route') sidebar()
  }
  installWalkGuidance(route, to, undefined, stairsFree, guide?.id)
  $('#viewport').focus({ preventScroll: true })
  return true
}
function updateGuideButtons(id) {
  $('#walk-room-go').hidden = true
  $('#walk-solo').hidden = !id
  $('#walk-recover').hidden = !!id
  $('[data-action="clear-walk-guidance"]').textContent = id ? 'End guidance' : 'End directions'
}
// A guide shares the directions card. Companions get a separate control.
let escortShown = null
function syncEscortBar() {
  const escort = state.walking && !walkNav?.guideId ? scene?.escort : null
  const key = escort ? `${escort.id}:${escort.kind}:${escort.placeId}` : null
  if (key === escortShown) return
  escortShown = key
  const bar = $('#walk-escort')
  bar.hidden = !escort
  if (!escort) return
  const npc = npcScripts.get(escort.id)
  bar.querySelector('span').textContent = escort.kind === 'guide'
    ? `${npc.name} is taking you to ${byId(escort.placeId)?.shortName ?? 'a place'}`
    : `${npc.name} is walking with you`
  bar.querySelector('button').setAttribute('aria-label', escort.kind === 'guide' ? `Stop following ${npc.name}` : `Send ${npc.name} back`)
}
function refreshWalkHud(pose, time, force = false, zoneLabel = activeZoneLabel) {
  const guide = walkNav?.guideId ? scene?.escort : null
  if (walkNav?.guideId && (guide?.id !== walkNav.guideId || guide?.kind !== 'guide')) {
    // A guide timed out, left for home or was replaced by a companion.
    // Keep the destination and the original access preference.
    walkNav.guideId = null
    walkNav.needsReplan = true
    updateGuideButtons(null)
  }
  syncEscortBar()
  const inBlockB = scene?.activeWorld === 'block-b'
  const zoneChanged = zoneLabel !== undefined && zoneLabel !== activeZoneLabel
  if (zoneLabel !== undefined) activeZoneLabel = zoneLabel
  if (state.walking && pose && !walkJumping && !inBlockB && walkRecording.active) {
    walkRecording.append(pose)
    if (!walkRecording.active) $('#walk-recording-badge').hidden = true
  }
  if (!state.walking || !pose || (!force && !zoneChanged && time - lastWalkUpdate < 125)) return
  lastWalkUpdate = time
  updateWalkPlace(pose, time)
  // Keep the destination when Find is interrupted. Reuse the room control
  // in place of Return to path so the narrow phone HUD doesn't grow.
  if (walkNav?.autoWalk && !roomTrip) {
    const resume = !walkNav.arrived && !scene.walking.autoWalking
    $('#walk-room-go').hidden = !resume
    $('#walk-recover').hidden = resume
  }
  if (inBlockB) {
    drawBlockBInteriorMinimap($('#walk-minimap'), pose, minimapExpanded, scene.walking.autoPath)
    const originText = activeZoneLabel ? `Block B · ${activeZoneLabel}` : 'Academic Block B'
    if ($('#walk-origin').textContent !== originText) $('#walk-origin').textContent = originText
    $('#walk-origin').hidden = false
    if (roomTrip) return showRoomProgress(pose, true)
    // Campus directions pause indoors and pick up again outside.
    $('#walk-guidance-panel').hidden = !walkNav
    if (walkNav && !walkNav.arrived) {
      walkNav.session.update(pose, time, { indoors: true })
      walkNav.wasIndoors = true
      if (walkNav.arrow) { walkNav.arrow = null; scene.setWalkTurn(null) }
      // A route planned from in here names the door to leave by.
      const door = walkNav.exit ?? walkNav.route.portal
      $('#walk-instruction').textContent = door ? `Leave Block B by the ${door.label.toLowerCase()}` : 'Directions paused indoors'
      $('#walk-remaining').textContent = `${door ? 'Directions continue' : 'They resume'} outside · To ${byId(walkNav.to).shortName}`
    }
    return
  }
  if (roomTrip) {
    drawWalkMinimap($('#walk-minimap'), pose, scene.walking.autoPath, minimapExpanded)
    return showRoomProgress(pose, false)
  }
  drawWalkMinimap($('#walk-minimap'), pose, walkNav?.route.points, minimapExpanded, walkNav?.session.progress ?? 0)
  if (!walkNav) return
  $('#walk-guidance-panel').hidden = false
  const nav = walkNav
  const name = byId(nav.to).shortName
  let complete = nav.arrived && activeTour?.index === tourStops().length - 1
  const reached = `You’ve reached ${nav.to === 'library' ? 'the ' : ''}${name}`
  if (nav.arrived) {
    // Arrived: keep showing it (also after walking back out of a building).
    $('#walk-instruction').textContent = complete ? 'Tour complete' : reached
    $('#walk-remaining').textContent = complete ? reached : activeTour ? `Stop ${activeTour.index + 1} of ${tourStops().length}` : ''
    return
  }
  // Resume from the actual exit or the spot where we left our guide.
  if (nav.wasIndoors || nav.needsReplan) {
    nav.wasIndoors = nav.needsReplan = false
    nav.exit = null
    const fresh = currentPositionRoute(nav.to, pose, nav.stairsFree)
    if (fresh) {
      nav.session.replace(fresh)
      nav.route = fresh
      nav.renderedProgress = 0
    }
    scene.setRoute(nav.route.points.length > 1 ? nav.route.points : null)
  }
  const plan = nav.guideId ? undefined : () => currentPositionRoute(nav.to, pose, nav.stairsFree)
  const view = nav.session.update(pose, time, { plan })
  if (view.onRoute && pose.grounded && (view.gap ?? 0) <= 2.3) nav.safe = pose
  if (view.rerouted) {
    // The session kept the old route until this one succeeded; show the new one.
    nav.route = view.route
    nav.renderedProgress = 0
    scene.setRoute(view.route.points.length > 1 ? view.route.points : null)
    showWalkMessage('Route updated from your position.')
  }
  if (nav.guideId && view.state !== 'arrived') {
    const who = npcScripts.get(nav.guideId).name
    const waiting = guide.waiting
    $('#walk-instruction').textContent = waiting ? `${who} is waiting` : `Follow ${who}`
    $('#walk-remaining').textContent = waiting ? `Rejoin or continue solo to ${name}` : `${Math.round(view.remaining)} m to ${name}`
    $('#walk-solo').textContent = waiting ? 'Resume from here' : 'Go solo'
    return
  }
  if (view.state === 'arrived' && !nav.arrived) {
    if (nav.guideId) {
      scene.sendHome(nav.guideId)
      nav.guideId = null
      updateGuideButtons(null)
    }
    nav.arrived = true
    const outing = activeTour?.outing
    if (outing && journal.arrive(outing, nav.to)) {
      showNpcSpeech({ name: npcScripts.get(outing.host).name, line: outing.notes[activeTour.index] })
      scene.playCheckIn()
    }
    // An automatic walk along this route ends where guidance announces arrival.
    if (nav.autoWalk) {
      if (scene.walking.autoWalking) scene.walking.stopAutoWalk()
      $('#walk-room-go').hidden = true
      $('#walk-recover').hidden = false
    }
    complete = activeTour?.index === tourStops().length - 1
  }
  if (nav.arrived || Math.abs(view.progress - (nav.renderedProgress ?? 0)) >= .15) {
    nav.renderedProgress = view.progress
    scene.setWalkRouteProgress(view.progress, nav.arrived)
  }
  const cue = nav.arrived ? (complete ? 'Tour complete' : reached) : view.instruction
  if (view.announce && !view.rerouted) $('#announcer').textContent = nav.arrived ? cue : view.announce
  $('#walk-instruction').textContent = cue
  $('#walk-remaining').textContent = nav.arrived
    ? (complete ? reached : activeTour ? `Stop ${activeTour.index + 1} of ${tourStops().length}` : '')
    : `${Math.max(1, Math.round(view.remaining))} m remaining${nav.stairsFree ? ' · Stairs-free' : ''}${activeTour ? ` · Stop ${activeTour.index + 1} of ${tourStops().length}` : ''}`
  $('#walk-arrival-details').hidden = !nav.arrived
  $('#walk-next-stop').hidden = !nav.arrived || !activeTour || complete
  const arrow = nav.arrived ? null : view.maneuver
  if (arrow !== nav.arrow) {
    nav.arrow = arrow
    scene.setWalkTurn(arrow)
  }
}
function showWalkLandmark(id, point) {
  const place = byId(id)
  if (!state.walking || !place || document.querySelector('dialog[open]')) return
  scene.walking.releaseInput()
  // The view turns to the sign while its card is open; closing the card releases it.
  if (point) scene.walking.faceToward(point)
  walkLandmarkId = id
  $('#walk-landmark-title').textContent = place.name
  $('#walk-landmark-description').textContent = placeDescription(place)
  const landmarkUnits = buildingProfiles[id]?.units ?? []
  const list = $('#walk-landmark-units')
  list.replaceChildren(...landmarkUnits.map(unit => {
    const item = document.createElement('li')
    item.textContent = unit.location ? `${unit.name} · ${unit.location}` : unit.name
    return item
  }))
  list.hidden = !landmarkUnits.length
  $('[data-action="route-to-landmark"]').hidden = walkNav?.arrived && walkNav.to === id
  walkLandmarkDialog.showModal()
}
// Conversations with campus NPCs (see campus-npcs.js). Answers come from the
// place descriptions and directory listings already shown elsewhere in the app.
const npcScripts = new Map(campusNpcs.map((npc) => [npc.id, npc]))
let walkTalkId = null
function showWalkInteractable(target) {
  const prompt = $('#walk-talk-prompt')
  prompt.hidden = !target || !state.walking
  if (!target) return
  const touch = matchMedia('(any-pointer: coarse)').matches
  prompt.querySelector('kbd').hidden = touch
  const text = {
    npc: () => `Talk to ${target.name}`,
    seat: () => `${touch ? 'Tap to sit' : 'Sit'} on the bench`,
    stand: () => `${touch ? 'Tap to stand up' : 'Stand up'} · or move`,
  }[target.kind]
  prompt.querySelector('span').textContent = text()
  prompt.title = target.role ?? ''
}

// Find on campus (F): buildings, their directory offices and the campus NPCs.
// Choosing one previews it from the air; "Walk there" walks the route.
let walkPreview = null
function roomLevel(room) {
  return room.floor ? 'Level 1' : 'Ground floor'
}
function showRoomProgress(pose, indoors) {
  const { room, plan, arrived } = roomTrip
  const active = scene.walking.autoWalking
  let instruction = 'Walk paused'
  const name = room.name ?? room.code
  if (arrived) instruction = `You’ve reached ${name}`
  else if (active && indoors && plan.exit) instruction = `Leave Block B · ${plan.exit.label}`
  else if (active && !indoors && plan.door) instruction = `Enter Block B · ${plan.door.label}`
  else if (active && indoors && Math.abs(pose.y - plan.endHeight) > .35) {
    instruction = 'Take the courtyard stairs ' + (pose.y < plan.endHeight ? 'up' : 'down')
  } else if (active) instruction = `Walk to ${name}`
  $('#walk-guidance-panel').hidden = false
  $('#walk-instruction').textContent = instruction
  if (room.placeId) {
    const progress = scene.walking.autoProgress
    const remaining = active && !indoors ? Math.max(1, Math.round(plan.distance - progress)) + ' m · ' : ''
    $('#walk-remaining').textContent = remaining + (active || arrived ? room.building : name)
    if (active && !indoors && roomTrip.progress !== progress) {
      scene.setWalkRouteProgress(progress)
      roomTrip.progress = progress
    }
  } else $('#walk-remaining').textContent = `${room.code} · ${roomLevel(room)} · ${room.detail ?? room.category}`
  $('#walk-room-go').hidden = active || arrived
}
// A room trip has one live leg. Replan on the other side of the actual door,
// or from the walker's new position after they take over.
function walkToRoom(code, stairsFree = state.stairsFree) {
  const room = walkRooms.find(r => r.code === code) ?? indoorStops.find(r => r.code === code)
  if (!room) return
  const plan = scene.planRoom(code, stairsFree)
  if (!plan) {
    const message = stairsFree
      ? room.placeId && scene.activeWorld !== 'block-b' ? routeFailure(true, room.placeId)
        : scene.activeWorld === 'block-b' ? 'No stairs-free route here. Try a room on this floor.' : 'Both modeled Block B entrances have steps.'
      : 'No clear route to this room. Move into the open and try again.'
    if (walkFindDialog.open) $('#walk-find-status').textContent = message
    else showWalkMessage(message)
    return
  }
  walkFindDialog.close()
  clearWalkGuidance(false)
  const trip = roomTrip = { room, plan, stairsFree, arrived: false }
  updateGuideButtons(null)
  $('#walk-arrival-details').hidden = $('#walk-next-stop').hidden = $('#walk-recover').hidden = true
  const name = room.name ?? code
  if (scene.activeWorld === 'campus') {
    setWalkDestination(`To ${name}`)
    scene.setRoute(plan.points)
  }
  function continueTrip() {
    if (roomTrip === trip) walkToRoom(code, stairsFree)
  }
  scene.walking.followPath(plan.points, {
    endHeight: plan.endHeight,
    // Building arrival radii would allow stopping on the wrong side of a door.
    arrivalRadius: .6,
    onEnter: plan.door ? continueTrip : undefined,
    onExit: plan.exit ? continueTrip : undefined,
    onArrive: () => {
      if (roomTrip !== trip || plan.door || plan.exit) return
      trip.arrived = true
      scene.setRoute(null)
      $('#walk-arrival-details').hidden = !room.placeId
      $('#announcer').textContent = `You’ve reached ${name}`
    },
  })
  $('#viewport').focus({ preventScroll: true })
  refreshWalkHud(scene.walking.pose, performance.now(), true)
}
function findEntries() {
  const entries = places.map((place) => ({
    kind: 'place', id: place.id, title: place.name, detail: place.category,
    terms: [place.name, place.shortName, ...(buildingProfiles[place.id]?.aliases ?? [])],
  }))
  for (const room of walkRooms) entries.push({
    kind: 'room', id: room.code, title: `Walk to ${room.code}`,
    detail: `Block B · ${roomLevel(room)} · ${room.detail ?? room.category}`,
    terms: [room.code, 'Block B ' + room.code, room.category, room.detail ?? ''],
  })
  for (const stop of indoorStops) entries.push({
    kind: 'room', id: stop.code, title: `Walk to ${stop.name}`, detail: stop.building,
    terms: [stop.name, stop.building, byId(stop.placeId).name, ...stop.aliases],
  })
  for (const place of places) for (const unit of buildingProfiles[place.id]?.units ?? []) entries.push({
    kind: 'place', id: place.id, title: unit.name, detail: place.shortName, terms: [unit.name, ...(unit.aliases ?? [])],
  })
  for (const npc of scene.npcs) entries.push({ kind: 'npc', id: npc.id, title: npc.name, detail: npc.role, terms: [npc.name, npc.role] })
  return entries
}
function renderWalkFind(kind) {
  const filter = $('#walk-find-filter')
  if (kind) for (const button of filter.children) button.setAttribute('aria-pressed', String(button.dataset.kind === kind))
  const selected = filter.querySelector('[aria-pressed="true"]').dataset.kind
  const query = $('#walk-find-query').value.trim().toLowerCase().split(/\s+/)
  const matches = findEntries().filter(entry => {
    if (selected !== 'all' && entry.kind !== selected) return false
    const text = entry.terms.join(' ').toLowerCase()
    return query.every(word => text.includes(word))
  })
  $('#walk-find-results').scrollTop = 0
  $('#walk-find-results').replaceChildren(...matches.map((entry) => {
    const item = document.createElement('li')
    const button = document.createElement('button')
    button.className = 'secondary'
    button.dataset.action = 'walk-find-pick'
    button.dataset.kind = entry.kind
    button.dataset.id = entry.id
    button.innerHTML = `${icon(entry.kind === 'npc' ? 'footprints' : 'map-pin', 15)}<span><strong></strong><small></small></span>`
    button.querySelector('strong').textContent = entry.title
    button.querySelector('small').textContent = entry.kind === 'npc' ? `Fictional character · ${entry.detail}` : entry.detail
    item.append(button)
    return item
  }))
  $('#walk-find-status').textContent = matches.length ? '' : 'No matching places or people.'
}
function openWalkFind() {
  if (!state.walking || walkPreview || document.querySelector('dialog[open]')) return
  scene.walking.releaseInput()
  $('#walk-find-query').value = ''
  renderWalkFind('all')
  walkFindDialog.showModal()
  $('#walk-find-query').focus()
}
function previewWalkTarget(kind, id) {
  if (kind === 'room') return walkToRoom(id)
  const npc = kind === 'npc' ? scene.npc(id) : null
  const place = kind === 'place' ? byId(id) : null
  const point = npc ? [npc.x, npc.z] : place?.entrance
  if (!point) return
  walkPreview = { kind, id, name: npc ? npc.name : place.name }
  walkFindDialog.close()
  if (!scene.previewPoint(point, npc?.y ?? 0)) { walkPreview = null; return }
  $('#walk-hud').inert = true
  $('#walk-preview-name').textContent = walkPreview.name
  $('#walk-preview-bar').hidden = false
  $('[data-action="walk-preview-go"]').focus()
}
function endWalkPreview(go) {
  const target = walkPreview
  if (!target) return
  walkPreview = null
  $('#walk-preview-bar').hidden = true
  scene.endPreview(() => {
    $('#walk-hud').inert = false
    $('#viewport').focus({ preventScroll: true })
    if (go) walkToFindResult(target)
  })
}
function walkToFindResult(target, stairsFree = state.stairsFree, tour = null) {
  if (target.kind === 'npc' && roomTrip) clearWalkGuidance(false)
  if (target.kind === 'place' && !routeFromHere(target.id, tour, stairsFree)) return
  const nav = walkNav
  // After the door transition the route is replanned from the actual exit.
  // Never feed campus coordinates to the indoor path follower.
  function startOutside() {
    if (target.kind === 'npc') {
      // Read the walker's position at each check: chasing an NPC replans as both move.
      // The stairs-free choice is fixed for this chase, as its route options are.
      const canReach = (point, from) => {
        if (!stairsFree) return scene.walking.canReach(point, from)
        const pose = scene.walking.pose
        return !!pose && scene.walking.isStepFree(from ?? [pose.x, pose.z], point, !from)
      }
      if (!scene.walkToNpc(target.id, canReach, () => openWalkTalk(target.id), stairsFreeOptions(stairsFree))) showWalkMessage(`No ${stairsFree ? 'stairs-free ' : ''}walking route to ${target.name} from here.`)
      else showWalkMessage(`Walking to ${target.name}. Move to take over.`)
    } else if (nav === walkNav && !nav.arrived && !nav.route.portal && scene.walking.followPath(nav.route.points)) {
      nav.autoWalk = true
      showWalkMessage(`Walking to ${byId(target.id).shortName.replace(/\.$/, '')}. Move to take over.`)
    }
  }
  if (scene.activeWorld !== 'block-b') return startOutside()
  const door = scene.walkToExit(startOutside, { stairsFree, placeId: target.kind === 'place' ? target.id : undefined })
  if (door) {
    if (target.kind === 'place') {
      nav.exit = door
      nav.autoWalk = true
      refreshWalkHud(scene.walking.pose, performance.now(), true)
    }
    showWalkMessage(`Leaving by the ${door.label.toLowerCase()}. Move to take over.`)
  } else if (stairsFree) {
    if (target.kind === 'place') clearWalkGuidance(false)
    showWalkMessage('Both modeled Block B exits have steps.')
  } else if (target.kind === 'npc') {
    showWalkMessage(`Leave Block B to walk to ${target.name}.`)
  }
}
function farewell(walking) {
  const button = document.createElement('button')
  button.className = 'secondary'
  button.dataset.action = 'close-walk-talk'
  button.textContent = walking ? 'Let’s keep going' : 'Thanks, bye'
  return button
}
// What a guide or companion says out loud while walking with you: a caption
// above the controls, long enough to read.
let speechTimer
function showNpcSpeech({ name, line }) {
  const speech = $('#walk-speech')
  if (!state.walking || !line) return
  clearTimeout(speechTimer)
  speech.querySelector('strong').textContent = name
  speech.querySelector('span').textContent = line
  speech.hidden = false
  speechTimer = setTimeout(() => { speech.hidden = true }, Math.min(9000, 2600 + line.split(' ').length * 300))
}
// The talk panel shows one node of the NPC's dialogue (campus-dialogue.js) and
// the choices it offers, plus the right goodbye while someone walks with you.
let walkTalkChoices = []
const journal = createWalkJournal()
const outingFor = id => outings.find(outing => outing.host === id)
function tourStops() {
  return activeTour?.field ? fieldTour : activeTour?.outing?.stops ?? firstDayTour
}
function renderJournal() {
  $('#walk-remember').checked = journal.saved
  $('#walk-journal-status').textContent = ''
  $('#walk-outings').replaceChildren(...outings.map(outing => {
    const index = journal.progress(outing)
    const active = activeTour?.outing === outing && !walkNav?.arrived
    const done = index === outing.stops.length
    const row = document.createElement('section')
    const heading = document.createElement('h3')
    heading.textContent = outing.title + ' · ' + npcScripts.get(outing.host).name
    const detail = document.createElement('p')
    detail.textContent = outing.stops.map((stop, i) => (i < index ? '✓ ' : '') + byId(stop).shortName).join(' → ')
    row.append(heading, detail)
    const button = document.createElement('button')
    button.className = 'secondary'
    button.dataset.host = outing.host
    button.dataset.action = active ? 'pause-outing' : 'start-outing'
    const replacing = (walkNav && !walkNav.arrived || roomTrip && !roomTrip.arrived) && !active
    button.textContent = done ? 'Completed' : active ? 'Pause activity'
      : replacing ? 'Replace route with activity' : journal.started(outing) ? 'Resume activity' : 'Start activity'
    button.disabled = done
    row.append(button)
    return row
  }))
}
function startOuting(outing) {
  if (!outing) return
  const index = journal.progress(outing)
  if (!outing.stops[index]) return
  if (walkTalkDialog.open) walkTalkDialog.close()
  if (walkJournalDialog.open) walkJournalDialog.close()
  if (walkPauseDialog.open) walkPauseDialog.close()
  if (routeFromHere(outing.stops[index], { outing, index })) {
    journal.start(outing)
    showWalkMessage(outing.title + ' · Follow the route at your own pace.')
  }
}
function talkChoices(npc, options) {
  const escort = scene.escort
  const withYou = escort?.id === npc.id
  const choices = options.filter((option) => !(option.join && (withYou || !npc.companion)))
  const outing = outingFor(npc.id)
  if (outing && options === dialogues[npc.id].start.options && journal.progress(outing) < outing.stops.length) {
    choices.push({ label: 'Tell me about ' + outing.title, outing })
  }
  if (withYou) choices.unshift({ label: escort.kind === 'guide' ? 'Let’s stop here, thanks' : 'You can head back now', leave: true })
  return choices
}
function renderNode(npc, nodeId) {
  const node = dialogues[npc.id]?.[nodeId] ?? dialogues[npc.id]?.start
  renderTalk(npc, node.line, null, talkChoices(npc, node.options))
}
function renderTalk(npc, line, placeId, choices = walkTalkChoices) {
  walkTalkChoices = choices
  $('#walk-talk-line').textContent = line
  const units = placeId ? buildingProfiles[placeId]?.units ?? [] : []
  const list = $('#walk-talk-units')
  // Every unit, so a building with six departments lists all six.
  list.replaceChildren(...units.map((unit) => {
    const item = document.createElement('li')
    item.textContent = unit.location ? `${unit.name} · ${unit.location}` : unit.name
    return item
  }))
  list.hidden = !units.length
  const options = $('#walk-talk-options')
  options.replaceChildren(...choices.map((option, index) => {
    const button = document.createElement('button')
    button.className = 'secondary'
    button.dataset.action = 'walk-talk-option'
    button.dataset.index = String(index)
    button.textContent = option.label
    return button
  }), farewell(scene.escort?.id === npc.id))
  // Moving through the dialogue replaces the buttons: keep keyboard focus on the first new choice.
  if (walkTalkDialog.open) options.querySelector('button')?.focus()
}
// A guide's check-in matches the distance still to walk: "nearly there" only when it is.
function guideCheckIn() {
  const session = walkNav?.guideId ? walkNav.session : null
  // Without a live match (no session, or off the route) the progress can be stale.
  if (!session || session.state !== 'navigating') return 'Still with me? Let’s keep going.'
  const left = session.navigation.total - session.progress
  if (left <= 60) return 'Still with me? We are nearly there.'
  return `Still with me? About ${Math.round(left / 10) * 10} m to go to ${byId(walkNav.to).shortName.replace(/\.$/, '')}.`
}
function openWalkTalk(id) {
  const npc = npcScripts.get(id)
  if (!state.walking || !npc || document.querySelector('dialog[open]')) return
  scene.walking.releaseInput()
  const conversation = scene.beginConversation(id)
  if (!conversation) return
  walkTalkDialog.classList.toggle('speaker-right', conversation.speakerX > 0)
  walkTalkId = id
  clearTimeout(speechTimer)
  $('#walk-speech').hidden = true
  $('#walk-talk-portrait').src = new URL(`./portraits/${npc.id}.png`, import.meta.url).href
  $('#walk-talk-name').textContent = npc.name
  $('#walk-talk-role').textContent = `${npc.role} · fictional character`
  const escort = scene.escort
  if (escort?.id === id) renderTalk(npc, escort.kind === 'guide' ? guideCheckIn() : 'What is it?', null, talkChoices(npc, dialogues[id].start.options))
  else if (id === 'aisha' && journal.metAisha) {
    renderTalk(npc, 'Welcome back! Where are you headed this time?', null, talkChoices(npc, dialogues[id].start.options))
  } else renderNode(npc, 'start')
  if (id === 'aisha') journal.meetAisha()
  walkTalkDialog.showModal()
  walkTalkDialog.querySelector('[data-action="walk-talk-option"]')?.focus()
}
function chooseWalkTalkOption(index) {
  const npc = npcScripts.get(walkTalkId)
  const option = walkTalkChoices[index]
  if (!npc || !option) return
  if (option.outing) {
    const outing = option.outing
    const label = walkNav && !walkNav.arrived || roomTrip && !roomTrip.arrived ? 'Replace route with activity'
      : journal.started(outing) ? 'Resume activity' : 'Start activity'
    renderTalk(npc, outing.invite, null, [{ label, startOuting: outing }, { label: 'Maybe later', next: 'start' }])
    return
  }
  if (option.startOuting) return startOuting(option.startOuting)
  if (option.next) return renderNode(npc, option.next)
  if (option.about) {
    const place = byId(option.about)
    renderTalk(npc, place?.description ?? 'I am not sure, sorry.', option.about, talkChoices(npc, [{ label: 'Something else…', next: 'start' }]))
    return
  }
  // A guide offers both: walking you there, or pointing the way.
  if (option.go && npc.guide) {
    const place = byId(option.go)
    const { x, z } = scene.walking.pose
    const [gx, gz] = byId('gate').entrance
    const line = npc.id === 'aisha' && option.go === 'block-d' && Math.hypot(x - gx, z - gz) < 10
      ? 'Block D? Take Main avenue and turn right at the Block D approach. I can mark the route or walk with you.'
      : `${place.shortName}? Sure. Shall I walk you there, or just point the way?`
    renderTalk(npc, line, null, [
      { label: 'Walk me there', guide: option.go },
      { label: 'Show the way', route: option.go },
    ])
    $('#walk-talk-options [data-action="close-walk-talk"]').textContent = 'Maybe later'
    return
  }
  walkTalkDialog.close()
  const route = option.route ?? option.go
  if (option.tour) routeFromHere(firstDayTour[0], { index: 0 })
  else if (option.guide && routeFromHere(option.guide, null, state.stairsFree, npc)) {
    if (scene.escort?.id === npc.id && scene.escort.kind === 'guide') showNpcSpeech({ name: npc.name, line: `Follow me to ${byId(option.guide).shortName}. I’ll wait if you stop.` })
  } else if (option.join) {
    if (scene.startCompanion(npc.id)) showNpcSpeech({ name: npc.name, line: 'Sure, let’s go! You lead the way.' })
  } else if (option.leave) {
    scene.sendHome(npc.id)
    showNpcSpeech({ name: npc.name, line: 'Okay, see you around!' })
  } else if (route && routeFromHere(route)) {
    showWalkMessage(`${npc.name} pointed the way to ${byId(route).shortName}.`)
  }
}
function onGyroStatus(status) {
  const message = {
    denied: 'Motion sensor permission was denied.',
    unavailable: 'Motion sensors are unavailable in this browser.',
    waiting: 'Waiting for motion data…',
    ready: 'Tilt your phone to look around.',
    'no-data': 'No motion data received. Drag to look.',
  }[status]
  const field = $('#walk-gyro-status')
  field.textContent = message || ''
  field.hidden = !message
}
const qualityNames = { high: 'High', standard: 'Standard', low: 'Low', battery: 'Battery saver' }
function startWalkMeasurement() {
  scene.timing.start(() => showWalkMessage('15 minutes complete. Download your results in Pause → Settings → Check performance.'))
}
function showGraphicsQuality() {
  const { mode, tier, scale } = scene.graphicsQuality
  const resolution = scale < 1 ? ` at ${Math.round(scale * 100)}% 3D resolution` : ''
  $('#walk-quality-status').textContent = mode === 'auto'
    ? `Auto is using ${qualityNames[tier]}${resolution}. It lowers detail if frames slow down.`
    : `${qualityNames[tier]} is fixed.`

  const { running, count, seconds, fps, median, p95 } = scene.timing.summary()
  const duration = `${Math.floor(seconds / 60)}m ${seconds % 60}s`
  const ms = value => value === 5000 ? '5000+ ms' : `${value} ms`
  const result = count ? `${duration} · ${fps || '<1'} fps · Median frame ${ms(median)} · 95th percentile ${ms(p95)}.` : ''
  const output = $('#walk-timing-result')
  output.hidden = !running && !count
  output.textContent = running ? `${result} Resume walking to collect frames.`.trim() : result
  $('[data-action="download-walk-timing"]').hidden = running || !count
  $('[data-action="walk-timing"]').textContent = running ? 'Stop measurement' : count ? 'Measure again' : 'Start measurement'
}
function updateWalkSettings() {
  scene.walking.configure({
    lookSpeed: Number($('#walk-sensitivity').value),
    distance: Number($('#walk-camera-distance').value),
    walkPace: Number($('#walk-pace').value),
    precision: $('#walk-precision').value,
    doorwayAssist: $('#walk-assist').checked,
    freeLookTouch: $('#walk-touch-orbit').checked,
    invertLook: $('#walk-invert-look').checked,
    comfortView: $('#walk-comfort').checked,
  })
}
function pauseWalk() {
  if (!state.walking || walkJumping || document.querySelector('dialog[open]')) return
  scene.walking.setPaused(true)
  walkPauseDialog.showModal()
}
function openWalkJump() {
  scene.walking.releaseInput()
  $('#walk-jump-destination').value = ''
  $('#walk-jump-status').textContent = ''
  $('[data-action="jump-walk"]').disabled = true
  walkJumpDialog.showModal()
  $('#walk-jump-destination').focus()
}
function viewpointRows(query = '') {
  const rows = []
  for (const [index, { name }] of viewpoints.entries()) {
    if (query && !searchText(name).includes(query)) continue
    rows.push(`<div class="walk-viewpoint-row"><button class="secondary" data-action="open-viewpoint" data-viewpoint="${index}">${esc(name)}</button><button class="icon-btn" data-action="remove-viewpoint" data-viewpoint="${index}" aria-label="${esc('Remove ' + name)}">${icon('x', 16)}</button></div>`)
  }
  const markup = rows.length ? `<section class="walk-viewpoint-list" aria-label="Saved viewpoints"><h3>Saved viewpoints</h3>${rows.join('')}</section>` : ''
  return { markup, count: rows.length }
}
function refreshWalkSpots() {
  $('#walk-saved-viewpoints').innerHTML = viewpointRows().markup
  $('[data-action="record-walk"]').textContent = walkRecording.active ? 'Stop recording' : 'Start recording'
  $('[data-action="replay-walk"]').disabled = !walkRecording.latest || walkRecording.active
  $('#walk-recording-badge').hidden = !state.walking || !walkRecording.active
}
function stopWalkRecording(pose) {
  const saved = walkRecording.stop(pose)
  refreshWalkSpots()
  return saved
}
function openWalkSpots() {
  walkPauseDialog.close()
  scene.walking.setPaused(true)
  $('#walk-share-link').hidden = true
  $('#walk-spots-status').textContent = ''
  $('#walk-viewpoint-name').value = ''
  refreshWalkSpots()
  walkSpotsDialog.showModal()
}
function changeViewpoints(next) {
  let persisted = false
  try { persisted = saveViewpoints(window.localStorage, next) } catch {}
  if (!persisted) {
    if (walkSpotsDialog.open) $('#walk-spots-status').textContent = 'Could not update saved viewpoints in this browser.'
    else showWalkMessage('Could not update saved viewpoints in this browser.')
    return false
  }
  viewpoints = next
  refreshWalkSpots()
  if (state.page === 'saved' && $('#results')) results()
  return true
}
async function shareWalkSpot() {
  const encoded = encodeWalkView(scene.walkView)
  if (!encoded) return
  const url = new URL(location.href)
  url.hash = new URLSearchParams({ walk: encoded }).toString()
  const field = $('#walk-share-link')
  field.value = url.href
  field.hidden = false
  const status = $('#walk-spots-status')
  try {
    await navigator.clipboard.writeText(url.href)
    status.textContent = url.protocol === 'file:' ? 'Copied an offline link for this file.' : 'Walk spot link copied.'
  } catch {
    field.focus()
    field.select()
    status.textContent = 'Select and copy the walk spot link.'
  }
}
function startWalkReplay() {
  const hud = $('#walk-hud')
  const finished = () => {
    walkReplaying = false
    $('#walk-replay-bar').hidden = true
    hud.hidden = !state.walking
    hud.inert = false
    if (state.walking) $('#viewport').focus({ preventScroll: true })
  }
  if (!scene.startWalkReplay(walkRecording.latest, finished)) return
  walkReplaying = true
  hud.inert = true
  hud.hidden = true
  walkSpotsDialog.close()
  $('#walk-replay-bar').hidden = false
  $('[data-action="cancel-walk-replay"]').focus()
}
function openSharedWalk() {
  const hash = new URLSearchParams(location.hash.slice(1))
  if (!hash.has('walk')) return
  const view = decodeWalkView(hash.get('walk'))
  if (!view) {
    showWalkMessage('This walk spot link is invalid.')
    return
  }
  if (!scene?.startWalk) {
    showWalkMessage('Opening a walk spot requires WebGL 2.')
    return
  }
  if (walkReplaying) scene.stopWalkReplay()
  if (startWalking({ view }, 'Shared viewpoint')) {
    document.querySelector('dialog[open]')?.close()
    closeDrawer()
    // The link has done its job. Drop it from the address (without a history
    // entry), so a reload returns to the map and the same link opens again.
    history.replaceState(history.state, '', location.pathname + location.search)
  }
}
function jumpWalking() {
  const id = $('#walk-jump-destination').value
  if (!id || walkJumping) return
  const name = byId(id).shortName
  const destination = walkNav?.to
  const tour = activeTour, stairsFree = walkNav?.stairsFree
  stopWalkRecording(scene.walking.snapshot)
  walkJumping = true
  $('#walk-hud').inert = true
  $('#walk-message').textContent = `Traveling to ${name}…`
  $('#walk-message').hidden = false
  clearTimeout(walkMessageTimer)
  if (!scene.jumpWalk(id, () => {
    walkJumping = false
    $('#walk-hud').inert = false
    clearTimeout(walkMessageTimer)
    $('#walk-message').hidden = true
    if (walkJumpDialog.open) walkJumpDialog.close()
    clearWalkGuidance(false)
    landmarks.reset()
    $('#viewport').focus({ preventScroll: true })
    if (destination) routeFromHere(destination, tour, stairsFree)
    refreshWalkHud(scene.walking.pose, performance.now(), true)
    $('#announcer').textContent = `Now at ${name}.`
  })) {
    walkJumping = false
    $('#walk-hud').inert = false
    $('#walk-message').hidden = true
    $('#walk-jump-status').textContent = 'No clear landing near this place.'
  } else if (walkJumpDialog.open) walkJumpDialog.close()
}
function stopWalking(restoreFocus = true) {
  if (!state.walking) return
  state.walking = false
  walkPreview = null
  $('#walk-preview-bar').hidden = true
  clearInterval(walkClockTimer)
  stopWalkRecording(scene.walking.snapshot)
  walkJumping = false
  wasInterior = null
  $('#walk-hud').inert = false
  if (walkPauseDialog.open) walkPauseDialog.close()
  if (walkSpotsDialog.open) walkSpotsDialog.close()
  $('#app').classList.remove('walking')
  $('.map-area').classList.remove('walk-locked')
  $('#walk-hud').hidden = true
  scene.stopWalk()
  clearTimeout(speechTimer)
  $('#walk-speech').hidden = true
  escortShown = null
  $('#walk-escort').hidden = true
  clearWalkGuidance(true)
  const viewport = $('#viewport')
  viewport.setAttribute('aria-label', 'Campus map. Use arrow keys to rotate or zoom.')
  if (restoreFocus) {
    const target = returnFocus !== document.body && returnFocus?.getClientRects().length ? returnFocus : viewport
    target.focus({ preventScroll: true })
  }
  returnFocus = null
  $('#announcer').textContent = 'Campus map'
}
function onWalkChange({ firstPerson, running, locked, cycling, interior }) {
  for (const text of document.querySelectorAll('[data-action="walk-view"] span'))
    text.textContent = firstPerson ? 'Third person' : 'First person'
  $('[data-action="walk-cycle"]').setAttribute('aria-pressed', String(cycling))
  $('#walk-cycle-status').hidden = !cycling || !interior
  $('[data-action="walk-hop"]').disabled = cycling && !interior
  if (state.walking && !walkJumping && interior && interior !== wasInterior && cycling)
    showWalkMessage('Walking indoors. Cycle mode resumes outdoors.')
  wasInterior = interior
  $('[data-action="walk-run"]').setAttribute('aria-pressed', String(running))
  $('#walk-look').textContent = locked ? 'Right mouse to look around' : 'Drag to turn · Right-drag to look around'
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
    case 'walk-arrival-details':
      if (roomTrip?.arrived && roomTrip.room.placeId) showWalkLandmark(roomTrip.room.placeId)
      else if (walkNav?.arrived) showWalkLandmark(walkNav.to)
      break
    case 'open-walk-find':
      openWalkFind()
      break
    case 'walk-find-filter':
      renderWalkFind(target.dataset.kind)
      break
    case 'walk-find-pick':
      previewWalkTarget(target.dataset.kind, target.dataset.id)
      break
    case 'close-walk-find':
      walkFindDialog.close()
      break
    case 'walk-preview-go':
      endWalkPreview(true)
      break
    case 'walk-preview-back':
      endWalkPreview(false)
      break
    case 'walk-interact':
      scene.interact()
      break
    case 'walk-solo':
      if (walkNav?.guideId && routeFromHere(walkNav.to, null, walkNav.stairsFree)) showWalkMessage('Directions continue from here.')
      break
    case 'walk-talk-option':
      chooseWalkTalkOption(Number(target.dataset.index))
      break
    case 'close-walk-talk':
      walkTalkDialog.close()
      break
    case 'end-escort': {
      const escort = scene.escort
      if (!escort) break
      scene.sendHome(escort.id)
      showNpcSpeech({ name: npcScripts.get(escort.id).name, line: 'Okay, see you around!' })
      syncEscortBar()
      break
    }
    case 'walk-journal':
      renderJournal()
      walkJournalDialog.showModal()
      break
    case 'close-walk-journal':
      walkJournalDialog.close()
      break
    case 'pause-outing':
      if (activeTour?.outing?.host === target.dataset.host) {
        clearWalkGuidance(false)
        renderJournal()
        $('#walk-journal-status').textContent = 'Paused. Resume here when you’re ready.'
      }
      break
    case 'start-outing':
      startOuting(outingFor(target.dataset.host))
      break
    case 'reset-journal': {
      const removed = journal.reset()
      if (activeTour?.outing) clearWalkGuidance(false)
      renderJournal()
      $('#walk-journal-status').textContent = removed ? 'Journal cleared.' : 'Session cleared. Device storage is unavailable.'
      break
    }
    case 'walk-tour':
      routeFromHere(firstDayTour[0], { index: 0 })
      break
    case 'next-walk-stop': {
      const index = (activeTour?.index ?? -1) + 1
      const stops = tourStops()
      if (walkNav?.arrived && activeTour && index < stops.length) {
        const tour = { ...activeTour, index }
        if (tour.field) walkToFindResult({ kind: 'place', id: stops[index] }, walkNav.stairsFree, tour)
        else routeFromHere(stops[index], tour, walkNav.stairsFree)
      }
      break
    }
    case 'start-walk-route': {
      const from = $('#walk-from').value, to = $('#walk-to').value
      if (!to) break
      state.stairsFree = $('#walk-stairs-free').checked
      startWalkingRoute(from, to)
      break
    }
    case 'walk-room-go':
      if (roomTrip) walkToRoom(roomTrip.room.code, roomTrip.stairsFree)
      else if (walkNav?.autoWalk && !walkNav.arrived) walkToFindResult({ kind: 'place', id: walkNav.to }, walkNav.stairsFree, activeTour)
      break
    case 'clear-walk-guidance': {
      // Ending directions keeps a route planned on the Directions page; say so.
      const planned = !!state.route
      if (walkNav?.autoWalk) scene.walking.stopAutoWalk()
      clearWalkGuidance(false)
      showWalkMessage(planned ? 'Directions ended. Your planned route stays on the Directions page.' : 'Directions ended.')
      $('#viewport').focus({ preventScroll: true })
      refreshWalkHud(scene.walking.pose, performance.now(), true)
      break
    }
    case 'walk-recover-start':
    case 'walk-recover': {
      if (walkPauseDialog.open) walkPauseDialog.close()
      const lastPose = scene.walking.snapshot
      const insideBlockB = scene.activeWorld === 'block-b'
      if (scene.walking.recover(!insideBlockB && action === 'walk-recover' ? walkNav?.safe : undefined)) {
        landmarks.reset()
        stopWalkRecording(lastPose)
        showWalkMessage(insideBlockB ? 'Returned to interior entrance.'
          : action === 'walk-recover' && walkNav ? 'Returned to the path.' : 'Returned to your walk starting point.')
        $('#viewport').focus({ preventScroll: true })
        refreshWalkHud(scene.walking.pose, performance.now(), true)
      } else showWalkMessage('No clear return point is available.')
      break
    }
    case 'walk-settings':
      scene.walking.releaseInput()
      showGraphicsQuality()
      walkSettingsDialog.showModal()
      break
    case 'walk-field-start':
      if ($('#walk-field').hidden) break
      $('#walk-field').hidden = true
      walkSettingsDialog.close()
      walkPauseDialog.close()
      scene.walking.setPaused(false)
      startWalkMeasurement()
      walkToFindResult({ kind: 'place', id: fieldTour[0] }, state.stairsFree, { field: true, index: 0 })
      break
    case 'walk-timing':
      $('#walk-field').hidden = true
      if (scene.timing.summary().running) scene.timing.stop()
      else startWalkMeasurement()
      showGraphicsQuality()
      break
    case 'download-walk-timing': {
      const report = scene.timing.report(import.meta.env.VITE_CAMPUS_REVISION)
      if (!report) break
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = 'iul-walk-performance.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      break
    }
    case 'close-walk-settings':
      walkSettingsDialog.close()
      break
    case 'close-walk-landmark':
      walkLandmarkDialog.close()
      break
    case 'route-to-landmark':
      walkLandmarkDialog.close()
      routeFromHere(walkLandmarkId)
      break
    case 'walk-minimap':
      minimapExpanded = !minimapExpanded
      target.setAttribute('aria-expanded', String(minimapExpanded))
      target.setAttribute('aria-label', minimapExpanded ? 'Collapse minimap' : 'Expand minimap')
      target.closest('.walk-minimap').classList.toggle('expanded', minimapExpanded)
      refreshWalkHud(scene.walking.pose, performance.now(), true)
      $('#viewport').focus({ preventScroll: true })
      break
    case 'close-walk-route':
      walkRoutePicker.close()
      break
    case 'walk-here':
      // The chosen place's entrance ring turns gold, as a route's destination does.
      if (startWalking({ placeId: state.selected }, byId(state.selected).shortName)) scene.setWalkDestination(state.selected)
      break
    case 'open-walk-jump':
      if (walkPauseDialog.open) walkPauseDialog.close()
      openWalkJump()
      break
    case 'close-walk-jump':
      walkJumpDialog.close()
      break
    case 'jump-walk':
      jumpWalking()
      break
    case 'walk-pause':
      pauseWalk()
      break
    case 'resume-walk':
      walkPauseDialog.close()
      break
    case 'walk-cycle':
      scene.walking.toggleCycle()
      break
    case 'walk-spots':
      openWalkSpots()
      break
    case 'close-walk-spots':
      walkSpotsDialog.close()
      break
    case 'share-walk-spot':
      shareWalkSpot()
      break
    case 'open-viewpoint': {
      const spot = viewpoints[Number(target.dataset.viewpoint)]
      if (spot && startWalking({ view: spot.view }, spot.name)) {
        if (walkSpotsDialog.open) walkSpotsDialog.close()
        closeDrawer()
      } else if (spot && walkSpotsDialog.open) $('#walk-spots-status').textContent = 'This viewpoint is blocked.'
      break
    }
    case 'remove-viewpoint':
      changeViewpoints(viewpoints.filter((record, index) => index !== Number(target.dataset.viewpoint)))
      break
    case 'record-walk':
      if (walkRecording.active) {
        $('#walk-spots-status').textContent = stopWalkRecording(scene.walking.snapshot) ? 'Walk ready to replay.' : 'Walk at least 2 m to record a replay.'
      } else if (scene.walking.snapshot) {
        walkRecording.start(scene.walking.snapshot)
        refreshWalkSpots()
        walkSpotsDialog.close()
      }
      break
    case 'replay-walk':
      startWalkReplay()
      break
    case 'cancel-walk-replay':
      scene.stopWalkReplay()
      break
    case 'walk-exit':
      stopWalking()
      break
    case 'walk-view':
      scene.walking.toggleView()
      if (walkPauseDialog.open) break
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
    case 'fit-route':
      if (state.route?.points.length) scene?.frameRoute?.(state.route.points)
      break
    case 'clear-route':
      clearRoute()
      sidebar()
      makeLabels()
      break
    case 'show-route':
      const route = getRoute(state.from, state.to, stairsFreeOptions())
      state.route = route && { ...route, steps: route.points.length > 1 ? routeSteps(route, state.to) : route.steps, stairsFree: state.stairsFree }
      state.routeError = route ? '' : routeFailure(state.stairsFree, state.to)
      if (!route) scene?.setRoute(null)
      if (state.route && window.matchMedia('(max-width:700px)').matches)
        closeDrawer()
      if (state.route) {
        scene?.setRoute(state.route.points)
        scene?.frameRoute(state.route.points)
        $('#announcer').textContent = 'Walking route displayed'
      }
      sidebar()
      makeLabels()
      break
  }
})
$('#walk-viewpoint-form').addEventListener('submit', ev => {
  ev.preventDefault()
  const name = $('#walk-viewpoint-name').value.trim()
  // The view keeps its world, so a spot inside Block B reopens there.
  const view = scene.walkView
  if (!name || !encodeWalkView(view)) return
  if (viewpoints.length >= viewpointLimit) {
    $('#walk-spots-status').textContent = 'Remove a saved viewpoint to make room for another.'
    return
  }
  if (changeViewpoints([{ name, view }, ...viewpoints])) {
    $('#walk-viewpoint-name').value = ''
    $('#walk-spots-status').textContent = 'Viewpoint saved.'
  }
})
document.addEventListener('change', (ev) => {
  // The walk picker's box is a draft until Start directions; the planner's applies now.
  if (ev.target.id === 'planner-stairs-free') state.stairsFree = ev.target.checked
  if (ev.target.id === 'planner-stairs-free') {
    clearRoute()
    sidebar()
    $('#planner-stairs-free')?.focus({ preventScroll: true })
    makeLabels()
    return
  }
  if (ev.target.id === 'walk-jump-destination') $('[data-action="jump-walk"]').disabled = !ev.target.value
  if (walkRoutePicker.open && walkRoutePicker.contains(ev.target)) {
    // Choosing fields only prepares the route; Start directions begins it.
    const from = $('#walk-from').value, to = $('#walk-to').value
    $('#walk-route-status').textContent = ''
    $('[data-action="start-walk-route"]').disabled = !to || from === to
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
document.addEventListener('input', async (ev) => {
  if (ev.target.id === 'walk-debug-toggle') scene.setWalkDebug(ev.target.checked)
  else if (ev.target.id === 'walk-gyro') {
    const enabled = ev.target.checked
    const accepted = await scene.walking.setGyro(enabled)
    if (enabled && !accepted) ev.target.checked = false
  } else if (ev.target.id === 'walk-hour') {
    const time = Number(ev.target.value)
    walkLiveTime = false
    $('#walk-live-time').checked = false
    showWalkHour(time, false)
    scene?.setWalkHour(time)
  } else if (ev.target.id === 'walk-find-query') {
    renderWalkFind()
  } else if (ev.target.id === 'walk-live-time') {
    walkLiveTime = ev.target.checked
    if (walkLiveTime) syncWalkClock(true)
    else showWalkHour(Number($('#walk-hour').value), false)
  } else if (ev.target.id === 'walk-remember') {
    const ok = journal.remember(ev.target.checked)
    ev.target.checked = journal.saved
    $('#walk-journal-status').textContent = ok
      ? journal.saved ? 'Saved on this device.' : 'Only remembered until this page closes.'
      : 'Device storage is unavailable. Your progress still works for this session.'
  } else if (ev.target.id === 'walk-sound') {
    const status = $('#walk-sound-status')
    status.hidden = true
    if (!await scene.setWalkSound(ev.target.checked) && ev.target.checked) {
      ev.target.checked = false
      status.textContent = 'Sound could not start in this browser.'
      status.hidden = false
    }
  } else if (ev.target.id === 'walk-outfit') {
    const status = $('#walk-outfit-status')
    status.hidden = scene.setWalkOutfit(ev.target.value)
    if (!status.hidden) {
      status.textContent = 'This outfit hasn’t loaded yet. Your current look stays on.'
      ev.target.value = scene.walkOutfit
    }
  } else if (ev.target.id === 'walk-quality') {
    scene.setGraphicsQuality(ev.target.value)
    showGraphicsQuality()
  } else if (walkSettingsDialog.contains(ev.target)) updateWalkSettings()
  if (ev.target.id === 'search') {
    state.query = ev.target.value
    results()
  }
})
document.addEventListener('keydown', (ev) => {
  if (walkReplaying) {
    if (ev.key === 'Escape') { ev.preventDefault(); scene.stopWalkReplay() }
    return
  }
  if (document.querySelector('dialog[open]') || walkJumping) return
  if (walkPreview) {
    if (ev.key === 'Escape') { ev.preventDefault(); endWalkPreview(false) }
    return
  }
  if (ev.key === 'Escape') {
    if (state.walking) {
      ev.preventDefault()
      pauseWalk()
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
    if (ev.code === 'KeyF' && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      ev.preventDefault()
      openWalkFind()
    }
    // M expands or collapses the minimap.
    if (ev.code === 'KeyM' && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      ev.preventDefault()
      $('[data-action="walk-minimap"]').click()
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
walkLandmarkDialog.addEventListener('close', () => scene?.walking.faceToward(null))
walkTalkDialog.addEventListener('close', () => {
  if (walkTalkId) scene.endConversation(walkTalkId)
  walkTalkId = null
})
for (const dialog of [walkRoutePicker, walkSettingsDialog, walkLandmarkDialog, walkPauseDialog, walkJournalDialog, walkJumpDialog, walkSpotsDialog, walkTalkDialog, walkFindDialog]) {
  dialog.addEventListener('close', () => {
    if (!state.walking || walkJumping || walkReplaying || walkPreview || document.querySelector('dialog[open]')) return
    // The last walk dialog to close resumes walking, whichever one paused it.
    if (scene.walking.paused) scene.walking.setPaused(false)
    $('#viewport').focus({ preventScroll: true })
  })
}
sidebar()
const mapLoaded = () => $('.map-loading')?.remove()
const opts = {
  onNpcSpeech: showNpcSpeech,
  onBikeNotice(line) {
    if (!state.walking || document.querySelector('dialog[open]') || !$('#walk-speech').hidden || !$('#walk-message').hidden) return false
    showWalkMessage(line)
    return true
  },
  onSelect: pick, onCameraChange, onWalkChange, onFirstFrame: mapLoaded, onWalkPosition: refreshWalkHud, onWalkInspect: showWalkLandmark, onWalkInteract: showWalkInteractable, onWalkTalk: openWalkTalk, onWalkUnlock: pauseWalk, onAutoStatus: showWalkMessage, onGyroStatus, joystick: $('#walk-stick'),
  onWalkAt: (point, yaw) => startWalking({ point, yaw }, 'Selected point'),
  onWorldChange({ world, zone }) {
    activeZoneLabel = zone ?? null
    if (!state.walking) return
    if (world === 'block-b') {
      stopWalkRecording(null)
      scene.setWalkTurn(null)
      $('#announcer').textContent = 'Entered Academic Block B'
    } else {
      landmarks.reset()
      if (roomTrip?.arrived) clearWalkGuidance(false)
      setWalkDestination(walkNav ? `To ${byId(walkNav.to).shortName}` : '')
      $('#walk-guidance-panel').hidden = !walkNav
      $('#announcer').textContent = 'Exited Academic Block B to campus'
    }
    refreshWalkHud(scene.walking.pose, performance.now(), true, zone)
  },
}
function startCampus() {
  try {
    scene = createCampusScene($('#viewport'), opts)
  } catch (error) {
    console.warn('Using the canvas campus renderer', error)
    $('#viewport').replaceChildren()
    fallback = true
    scene = createCampusPlan($('#viewport'), opts)
    mapLoaded()
    $('[data-action="walk"]').disabled = true
    $('[data-action="walk"]').title = 'Walk mode requires WebGL 2'
    sidebar()
  }
  setView('3d')
  makeLabels()
  new ResizeObserver(positionLabels).observe($('#viewport'))
  if (import.meta.env.DEV) $('#walk-debug-toggle').checked = new URLSearchParams(location.search).get('walkDebug') === '1'
  window.addEventListener('hashchange', openSharedWalk)
  // Field-test links open the controls only. Shared viewpoints keep their
  // original behavior, and a visitor must explicitly start measurement.
  if (!fallback && !location.hash && new URLSearchParams(location.search).get('walkCheck') === '1'
      && startWalking({ placeId: 'gate' })) {
    pauseWalk()
    showGraphicsQuality()
    $('#walk-field').hidden = false
    $('.walk-timing').open = true
    walkSettingsDialog.addEventListener('close', () => { $('#walk-field').hidden = true }, { once: true })
    walkSettingsDialog.showModal()
    $('[data-action="walk-field-start"]').focus()
  } else openSharedWalk()
}
// Paint the header and directory before the campus model is built.
requestAnimationFrame(() => setTimeout(startCampus, 0))
