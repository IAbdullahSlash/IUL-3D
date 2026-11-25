# Integral University Campus Atlas

An interactive 3D model of the Phase 1 campus in Lucknow. Search 20 destinations, select a building directly on the map, or plan a walk between campus entrances. The atlas runs from local assets and requires no map API key.

![Campus overview](docs/campus-overview.png)

## Open the model

[Download the campus model (.glb)](public/models/integral-university-phase-1.glb) for Blender or a glTF 2.0 viewer with GPU instancing support. The file uses metres, groups named landmarks separately, and captures the students and vehicles in one pose. The web app animates their movement. Open the **IU** button in the atlas to export a fresh snapshot.

## Run the atlas

Use Node.js 22.12 or later and npm. From the repository root, run:

```sh
npm ci
npm run dev
```

Drag to orbit the 3D view, right-drag to pan, and scroll or pinch to zoom. Switch to **2D** for a plan view. On small screens, **Campus directory** opens the place list. The app provides an illustrated canvas view for devices without WebGL 2.

```sh
npm test          # Check all 400 origin–destination combinations
npm run build    # Generate dist/ for a static web host
npm run preview  # Serve the production build locally
```

## Coverage and sources

The model includes academic Blocks A–F and N, Central Library (Block C), the medical block, Integral Hospital (Block H), the university ground, lawn, mosque, canteen, parking, two gates and other mapped spots. The ground has a cricket pitch and outfield, modeled markings and spectator seating. Simulated students follow walking paths. Vehicles move along campus drives and Kursi Road, with additional vehicles parked in marked bays and at roadside stops.

The reconstruction uses an Overture/OSM-derived map extract, campus destination coordinates and labeled aerial photography. The official Phase 1 boundary and full block schedule remain unverified. Elevations, individual façades, entrances, play markings and walking times are estimates. See [sources, photographs and licensing](SOURCES.md).

The directory and walking graph live in [places.js](src/places.js). The [geographic extract](data/site-geometry.json) contains the surrounding outlines and road segments in WGS84 longitude and latitude. Local model axes point east (+X), up (+Y) and south (+Z).
