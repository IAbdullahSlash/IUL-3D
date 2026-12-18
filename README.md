# Integral University Campus Atlas

An interactive 3D model of the Phase 1 campus in Lucknow. Walk the campus, search 30 mapped destinations and the departments and offices directory, or plan a route between campus entrances. The atlas runs from local assets and requires no map API key.

**[Remaining Walk work and field tests](docs/remaining-work/README.md)** · [36 actions](docs/remaining-work/actions.md) · [Editable tracker](docs/remaining-work/registers/actions.csv)

![Campus overview](docs/campus-overview.png)

## Open the model

[Download the campus model (.glb)](public/models/integral-university-phase-1.glb) for Blender or a glTF 2.0 viewer with GPU instancing support. The file uses metres, groups named landmarks separately, and captures the students and vehicles in one pose. The web app animates their movement. Open the **IU** button in the atlas to export a fresh snapshot.

## Run the atlas

Use Node.js 22.12 or later and npm. From the repository root, run:

```sh
npm ci
npm run dev
```

Drag to orbit the 3D view, right-drag to pan, and scroll or pinch to zoom. Switch to **2D** for a plan view. Select a landmark to open its façade or roof view. The library also has an atrium section. On small screens, **Campus directory** opens the place list. The app provides an illustrated canvas view for devices without WebGL 2.

Select **Academic Block B** to see the two lawn-side entrances, open the **Courtyard** view among the palms, or inspect the curved concrete terrace in **Roof** view. [Façade preview](docs/block-b-detail.png) · [Roof preview](docs/block-b-roof.png)

Select **Academic Block D** to inspect the open stair towers, covered entrance and rooftop courtyard. [Façade preview](docs/block-d-detail.png) · [Roof preview](docs/block-d-roof.png)

The mapped academic and medical blocks each have **Façade** and **Roof** views. Block E adds **Rear elevation**, Block F adds **Courtyard**, and Integral Hospital has **Emergency frontage** and **West forecourt** views. [Block previews](docs/refined-blocks.webp) · [Library atrium section](docs/library-atrium.png)

```sh
npm test          # Check routes, model details and walking collisions
npm run check:walk # Test shared links, exits, Find and walking controls in Chromium
npm run check:routes # Walk every ordered pair of places and each available stairs-free route
npm run check:access -- access.csv # Compare gate approaches, indoor stops and Block B rooms
npm run check:guides # Walk all 17 guided trips past queues and moving traffic
npm run check:characters # Test the guide, journal, outfits and phone layouts
npm run export:preview # Package a standalone copy
npm run check:offline # Verify offline conversation, recording, replay and GLB download
npm run measure:walk -- low --compare # Verify 24 campus views with and without visibility checks
npm run measure:stride # Measure planted-foot drift on both animated rigs
npm run build     # Generate dist/ for a static web host
npm run check:phone # Test touch, both share links and timing downloads against the production build
npm run check:field # Test the offline field sheet with sample results
npm run check:deployment # Try the guided phone test and stairs-free search against dist/
npm run check:hosted # Desktop hosted flows and keyboard-only navigation, against dist/ or an HTTPS URL
npm run check:detours # Days left before the hostel detour review that npm test enforces
npm run preview   # Serve the production build locally
```

The browser checks and model exporter use a locally installed Edge or Chrome without opening a window. Set `CAMPUS_EXPORT_BROWSER` to another Chromium executable if neither is installed.

After changing buildings, signs, students or vehicles, run `npm run export:model` to rebuild `public/models/integral-university-phase-1.glb`, then commit it. The export takes a minute or two. `npm test` reports when the file is out of date.

To make a standalone preview, run `npm run export:preview`. It writes one file, `dist/campus-atlas-preview.html` (about 22 MB), with the campus model, the Walk mode characters and every other asset inside it, so it needs no server and no network. Copy that file anywhere and open it in Chrome, Edge or Firefox by double-clicking it or dragging it into a window. You can pass a different output path after `--`.

## Walk the campus

Select **Walk** or press **2** to start at Gate 1. Select **Walk here** on a place to start near it, or double-click open ground on the map. In Walk mode, select **Route** and choose a destination to start from your current position. The ground line shows the route ahead. Turn cues use nearby building names when available, and the minimap shows your heading and nearby landmarks. Select **Place details** when you arrive to open the destination card. If you take a different path, directions recalculate from where you are. Choose a named starting point in the picker to start there, or select **Walk this route** from **Directions**. The **Stairs-free route** option checks paths against the modeled ground and skips known stair entrances. On-campus accessibility should be verified with the university.

Use **Return to path** to recover your last position on the route. **Settings** lets you adjust movement speed, look sensitivity, and third-person camera distance. Invert vertical look if you prefer. **Comfort view** narrows the field of view and turns off camera bob. Students and bikes can block your path and will make room when there is clearance. The **First day on campus tour** leads to the Central Library, Central Canteen, and Block D.

**Jump to…** takes you to another campus entrance with a short fly-over. With reduced motion enabled, the jump is immediate. Inside the library, auditorium, and OPD, the camera moves closer and overhead covers are hidden where they would obscure the interior.

Walk through the entrance passages to the courtyards of Blocks B, D, E and F, or enter the University Gymnasium, Medical Academic Block N, the hospital and Medical Block lobbies, and the Girls Hostel entrance. Block A has its own door on the paved court beside the Administration Block; walks and directions end outside it, since its interior is not modeled. The model also includes the Examination Cell’s separate entrance at the west library tower. **Departments & offices** shows published building and floor addresses. Routes to those addresses end at the modeled entrance.

The **Atmosphere** controls in **Walk settings** let you choose the time of day. Street lamps, floodlights, and building lights come on at dusk. **Campus sounds** are off by default. Turn them on for quiet ambience, the canteen crowd, and footsteps that change with the surface.

| Control | Desktop | Touch |
| --- | --- | --- |
| Move | **WASD** or the up and down arrows | Hold anywhere on the 3D view, then drag the floating joystick |
| Look | Drag the view, click to capture the mouse, or use the left and right arrows | Drag right away, or turn on **Tilt to look** |
| Precision walk | Hold **C** while moving. Walk settings can change it to **Z** | Use a short joystick drag |
| Look around while walking straight | Hold the right mouse button and move the mouse. **Q** swaps shoulders | Drag with a second thumb while using the joystick. Release to face forward |
| Jog or hop | Hold **Shift** while moving to build up to a jog, or press **Space** | **Jog** or **Hop** |
| Cycle outdoors | **B**, or **Cycle mode** in the pause menu | **Cycle mode** in the pause menu |
| Switch camera | **V**, scroll in or out, or select the camera button | Camera button |
| Choose a route | **R** or **Route** | **Route** |
| Find a student, building or room | **F** or **Find** | **Find** |
| Talk to someone nearby | **E** or click the character | Tap the character or the talk prompt |
| Inspect a sign | Click a building sign or entrance label, or look at it and press **E** | Tap a sign |
| Pause | **Esc** or **Pause** | **Pause** |
| Return to the map | **Exit Walk mode** in the pause menu, or **2** | **Exit Walk mode** in the pause menu |

Start a route from **Gate 1** to **Block D** and look for Aisha beside the lane. Press **E**, tap the prompt or select a nearby character to talk. **Show the way** gives directions, **Walk me there** follows a student guide, and **Maybe later** keeps your current plan. If you explore the canteen, rejoin the guide or choose **Resume from here** to get directions on your own. The conversation portraits are renders of the project's Quaternius character models.

Use **Find → Rooms & halls** for 24 destinations. Try **library reading**, **OPD atrium** or **Block D courtyard** to walk to the specific spot. Open **Place details** on arrival for information about the building. The 18 stops outside Block B use existing doors and modeled spaces. **Find → People** lists the 11 fictional campus characters. Select **All** to include buildings and offices. If you interrupt an automatic walk to a building or a room, choose **Resume walk** to plan again from where you are. The trip keeps your stairs preference.

For Block B, search for **B008**, **B009** or **B017** on the ground floor, or **B115**, **B117** or **B139** on Level 1. Select **Walk to** beside the room number. The walker compares both front entrances, takes the courtyard stairs when needed and follows the line on the mini-map. Move to take control, then choose **Resume walk** to replan from where you are. Both modeled entrances have steps. Stairs-free routing can connect rooms on the same level inside. The side door by Yuba Coffee stays closed.

Ask Kabir, Sana or Meera about a two-stop walk, or open **Pause → Campus journal**. You can pause an activity and resume from your next stop. Progress stays in the current tab until you opt into **Remember on this device**. The journal saves only check-in IDs and whether you’ve met Aisha. **Clear journal** erases them. A shared viewpoint never includes your journal or starts an activity.

**Pause → Settings → Outfit and bag** switches between five looks. Companions walk alongside when there’s space and follow behind through narrow stretches. Outside Block D, Zoya and Imran take turns gesturing and pause when you talk to either of them. In the afternoon, look for Rohan reading beside the library approach. On West walk and Library walk, pairs of students share a pace. Look for trios around the ground. They move into single file to pass you and regroup once everyone is clear. Bikes slow down for a crossing and stay in their lanes. When a nearby rider brakes for you, a caption tells you which way to look. Turn on **Campus sounds** to hear a short bell as well. Road and canteen sounds soften while you talk.

Walking straight toward an open doorway can help you line up with the gap by up to 18 cm. Steer sideways or hold the precision key to take full control. Walk settings can disable doorway assistance and independent touch look.

On a phone, double-tap a nearby open surface to walk to the marker. Steering manually cancels the move. Auto-walk waits briefly for passing students and bikes. When a queue blocks the path, the walker and guide check for a clear, level way around it and try again as gaps open. **Tilt to look** in Walk settings uses the phone’s motion sensors when available. In **Auto**, the renderer reduces detail and crowd density if frames slow down. If Low is still too slow, the 3D view can drop to 85% or 72% resolution. The menus and labels stay at their original size. Sustained smooth walking restores resolution. Choose a fixed tier to keep the same settings throughout a walk.

To measure performance, open **Pause → Settings → Check performance**. Start a measurement, resume walking, then reopen Settings to see average frames per second, median frame time and the 95th percentile. A lower frame time means smoother movement. Measurement stops after 15 active minutes or when you leave Walk. Select **Download results (.json)** before reloading to keep the latest result. The file separates graphics tiers and resolution changes and includes approximate JavaScript memory use when available. It contains no locations or controls.

For a repeatable phone check, add `?walkCheck=1` to the atlas URL. Choose **Start guided test** and use **Next stop** after each arrival. The walk goes from Gate 1 to the canteen, Block B, the ground and back to Gate 1. Use **Resume walk** if you take over. The measurement ends after 15 active minutes, independently of tour progress. Download the JSON from **Pause → Settings → Check performance** before closing the tab. The file includes five-minute summaries to help spot changes over time. Heat and total device memory require separate observations.

To test a hosted branch from a machine with access, run `npm run check:deployment -- https://your-preview.vercel.app COMMIT` with the deployment URL and expected Git SHA. Vercel builds record the public commit hash if the platform supplies it. Use `VITE_CAMPUS_REVISION` to stamp a build explicitly.

Download the [Walk field sheet](docs/walk-field-checks.html) and open the HTML file in a browser. It works offline. Import timing files, record anonymous visitor feedback and note which entrances campus staff have confirmed. Use **Save notes** to keep an editable copy or **Print or save PDF** to share the results.

Open **Pause → Viewpoints & replay** to copy a link to your exact position and view, save a named viewpoint to this browser, or record a walk and replay it as a short fly-through. Saved viewpoints also appear under **Saved**. The latest recording is kept in the current tab.

Run `npm run measure:stride` to check both shipped rigs over 20 strides at three speeds. In development, `window.__atlasDebug.motion()` reports the last movement sample in metres, contact type, travel bearing, action, world and floor. No movement history is stored.

In development, enable **Show collision boxes** in Walk settings or open the atlas with `?walkDebug=1`. Blue outlines show nearby geometry and red highlights the last collision, including overhead obstructions. The tests walk from Gate 1 to every destination and back, and traverse the modeled walk-in interiors and hostel porches in both directions using the scene's collision geometry.

Walk uses WebGL 2 and covers the modeled grounds, approaches, and accessible steps and courtyards. [Walk mode reference](https://lucknow-3d.vercel.app/) · [Character and navigation checks](docs/character-checks.md)

## Coverage and sources

The model includes Blocks A–F, Medical Academic Block N, the Medical Block, the OPD Building and Integral Hospital (Block H). The Central Library and Auditorium share Block C. The residential quarter adds the Girls Hostel, the Girls Old Hostel, two domed Boys Hostel complexes, Boys Hostel Hall 4 and a barrel-roofed hall, reached by the hostel roads and Gate 3 (the East Gate). The Administration Block, which houses the campus masjid, faces the lawn with its curved canopy. The university ground, lawn, gymnasium, canteen, parking, three gates and other campus spots are also mapped. The playing ground includes a cricket strip, football goals, a volleyball net, a basketball court, twin tennis courts and a row of flags. Drives and walks carry the campus's striped blue-and-white curbs, banded pavers and twin-arm street lights. White piers and iron railings line Kursi Road, with parked motorbikes, cars and autos along the frontage. The north service strip includes the corrugated-roof campus laundry, and the unnamed campus buildings around it use the campus palette. Simulated students follow walking paths. Bikes travel on campus, and other vehicle traffic is on Kursi Road.

The reconstruction uses an Overture/OSM-derived map extract, Overture place names, campus destination coordinates, a labeled aerial, Esri World Imagery as a layout reference, Wikimedia Commons campus photographs, ground-level photos and two university-branded films. The displayed campus extent retains the gate frontage on Kursi Road. Building heights, room positions, site boundary and walking distances remain approximate. Directory entries link to the published source for the name or location. [Sources, photographs and licensing](SOURCES.md)

The directory and walking graph live in [places.js](src/places.js). The [geographic extract](data/site-geometry.json) contains the surrounding outlines and road segments in WGS84 longitude and latitude. Local model axes point east (+X), up (+Y) and south (+Z).

## Contributing

Contributions are welcome. Open an issue to report a bug or suggest an improvement, or submit a pull request to update the code, campus model, or documentation. For changes to campus details, share the references you used. [Issues](https://github.com/IAbdullahSlash/IUL-3D/issues) · [Pull requests](https://github.com/IAbdullahSlash/IUL-3D/pulls)

## License

The project's original source code is available under the MIT License. [Full license text](LICENSE)

Map data and third-party assets retain their respective licenses. [Sources and licensing](SOURCES.md)
