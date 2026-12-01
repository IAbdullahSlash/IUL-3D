# Sources and geographic accuracy

[Map sources and credits](public/sources.html) is included in the published app. The model combines public geographic features, community pins, campus photographs and modeled architecture. An official Phase 1 boundary and complete block inventory remain unverified.

## Site geometry

`data/site-geometry.json` is a derived geographic database available under the **Open Database License 1.0**. Building footprints and roads are credited to Overture Maps Foundation, © OpenStreetMap contributors, Google Open Buildings and Microsoft ML Building Footprints. Google Open Buildings and Google Research’s Open Buildings 2.5D Temporal height estimates are credited under CC BY 4.0. [Upstream attribution](https://github.com/taqi-ai/Lucknow-LENS/blob/093755ab9fb13ad7dde968636ff3814b1432f12b/docs/3d-revamp/DATA_SOURCES.md) · [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

The source is the public Lucknow Lens tile export at revision `093755ab9fb13ad7dde968636ff3814b1432f12b`. Four 500 m tiles intersect the area of interest: `tile_9_-25`, `tile_9_-24`, `tile_10_-25` and `tile_10_-24`. Upstream documents the October 2026 building and July 2026 transportation releases. We converted local metres back to WGS84 using the source projection and retained features with a vertex in the region from 80.9965° to 81.0029° E and 26.9556° to 26.9602° N. These limits include surrounding streets. [Source tiles](https://github.com/taqi-ai/Lucknow-LENS/tree/093755ab9fb13ad7dde968636ff3814b1432f12b/public/overture_tiles_full) · [Projection](https://github.com/taqi-ai/Lucknow-LENS/blob/093755ab9fb13ad7dde968636ff3814b1432f12b/scripts/generate_overture_tiles.ts)

The extract contains 233 building exteriors and 80 road segments. Coordinates use `[longitude, latitude]`. Each feature retains its upstream ID for matching and review. Tile-clipped road segments can share an ID. The tile export combines footprint providers and omits feature-specific provider names. Each building retains its upstream `heightSource` value. `gob25d` identifies 150 remotely estimated heights, and `model` identifies 83 procedural estimates. Many teaching blocks and landmarks have individually modeled elevations and façades.

## Landmark positions and architectural references

The 18 factual point locations in `data/destinations.geojson` are from the public student project Integral Campus Navigator. Its author describes tracing roads from OpenStreetMap. Those points identify destinations rather than surveyed entrances. The local route network, stairs, paths, play markings, stop locations and activity are modeled. [Pin inventory](https://github.com/MohdZaid2005/integralnavigations/blob/0c5bff4a7d1246a3bb811719a41e58949342b794/script.js#L104-L124)

The photographic references come from TEDxIUL. Its annotated aerial image labels academic blocks B, D, E and F, Central Library (Block C), Block N, Hospital (Block H), hostels, Central Canteen, Guest House and Play Ground. Visual cues include rooftop solar panels, light masonry with blue trim, central palms and lawn, a long blue canteen roof and a taller white library with red-brown roof details. These photos were viewed during development. Their pixels are not distributed with the model. [Drone photograph](https://github.com/GPA95/TEDxIUL/blob/96ad3bea66e9dc98f7d424876bf0baf58e7f1780/src/assets/IUL-Drone.png) · [Façade](https://github.com/GPA95/TEDxIUL/blob/96ad3bea66e9dc98f7d424876bf0baf58e7f1780/src/assets/IUL-Image.png) · [Lawn](https://github.com/GPA95/TEDxIUL/blob/96ad3bea66e9dc98f7d424876bf0baf58e7f1780/src/assets/IULawn.jpg)

The TEDx venue listing identifies Dasauli, Kursi Road and embeds the Google Maps campus listing. Direct Google Maps, OSM API, Overpass, university website and live Vercel demo requests returned HTTP 403 from this build environment. Google Maps was available as a venue reference through TEDxIUL. The original reconstruction did not digitize from satellite imagery. The later campus-detailing pass used Esri World Imagery as a measured layout reference. See [Residential quarter, sports courts and street furniture](#residential-quarter-sports-courts-and-street-furniture). [Venue source](https://github.com/GPA95/TEDxIUL/blob/96ad3bea66e9dc98f7d424876bf0baf58e7f1780/src/components/Venue.jsx#L35-L43) · [Google Maps campus link](https://maps.app.goo.gl/z1CwZ4JQ4aJxVazMA) · [OSM map](https://www.openstreetmap.org/#map=18/26.9579/81.0001)

## Building details from campus film and photographs

| View inspected | Visible details | Source |
| --- | --- | --- |
| University-branded campus film, approximately 0:01–0:03 | The entrance beam carries green INTEGRAL UNIVERSITY lettering on a light background, with blue bands at the supports. | [Campus film in the abhi200216 student archive](https://github.com/abhi200216/IntegralUniversity/blob/78cc8a23c66c6a7f19ba2f9d20f10f6b6f36c339/picvdo/iul.mp4) |
| Same film, approximately 0:08–0:28 | Oblique views across the academic and medical clusters show roof terraces, open courts, rows of trees and the broad playing field. | [Campus film](https://github.com/abhi200216/IntegralUniversity/blob/78cc8a23c66c6a7f19ba2f9d20f10f6b6f36c339/picvdo/iul.mp4) |
| Same film, approximately 0:31–0:38, and a separate entrance photograph | Central Auditorium has a projecting red-framed canopy, an angular red surround, a named entrance and broad steps with rows of planters. Interior footage shows stepped rows of red seats. | [Entrance photograph](https://github.com/SHAAZyusuf/INTEGRAL-UNIVERSITY/blob/1beb3a93b82fee21a7f2ec0f7a2cf601de0a3d7e/IntegralSite-main/images/auditorium.jpg) · [Campus film](https://github.com/abhi200216/IntegralUniversity/blob/78cc8a23c66c6a7f19ba2f9d20f10f6b6f36c339/picvdo/iul.mp4) |
| Same film, approximately 0:39–0:50 | Central Library has a light, multistorey atrium with gallery railings, shelving and reading tables. The film identifies the facility in the captions. | [Campus film](https://github.com/abhi200216/IntegralUniversity/blob/78cc8a23c66c6a7f19ba2f9d20f10f6b6f36c339/picvdo/iul.mp4) |
| Ground-level panorama across the field | An open expanse of grass faces a line of trees and a drive. Behind it stand teaching wings with recessed openings and deep galleries. The medical building has horizontal slab bands and a blue rooftop sign. | [Field panorama in a student archive](https://github.com/Sambhavpratapsingh/Integral_Clone/blob/5f4eedeabf89f6fae1979013ed722b1a6b19e1b8/integral/img/bottom-slide.jpg) |
| Frontal academic façade photograph | The low teaching block has blue-and-cream horizontal bands, repetitive pointed window heads, a central balcony, a planted frontage and a striped curb. | [Façade photograph](https://github.com/devk109/Integral-University/blob/cd81aeb82a702ce53dcfea8e7aafc77e31f5548a/cadep.jpg) |
| University admissions film labeled 2016, approximately 0:03 and 0:12 | The field is edged with colored flags. Another shot shows a tall academic façade with a large arched opening. The film documents a historical appearance. | [Admissions film in the Kashaanofficial student archive](https://github.com/Kashaanofficial/Integral-University/blob/498d59b281c1735047ebb08126f1b6e491efd3bb/video.mp4) |

The photographic and filmed views were consulted during modeling. The library’s section reconstructs the visible atrium and furnishings with approximate dimensions. The field panorama records the medical institute and hospital lettering. The exact roof bay for the letters is interpreted. The displayed perimeter defines the extent of the model, including the adjacent gate frontage on Kursi Road.

The Block B frontage appears with an **Academic Block I** board in older photographs and with an **Academic Block B** board in the labelled aerial. The 2024 prospectus lists Computer Application on the first floor of Block B. The department contact page gives the same floor under the Block I name, which the directory accepts as a search alias. [Prospectus, PDF page 70](https://www.iul.ac.in/PDF/Prospectus.pdf#page=70) · [Department contact](https://www.iul.ac.in/CA/Contact.aspx) · [Block B aerial](https://github.com/GPA95/TEDxIUL/blob/96ad3bea66e9dc98f7d424876bf0baf58e7f1780/src/assets/IUL-Drone.png)

### Academic Block A

The narrow western wing follows Overture footprint `69dca083-9bfe-4604-8b47-b1cae7d5e8a4` beside the Administration Block. Its long edge is about 54 m, with a different bearing from the central academic buildings. The mapped height estimate is 7.6 m. The two-storey elevations and plaster are interpreted. The owner’s walkthrough correction places the avenue entrance on the adjacent Administration Block, and the Block A route uses that entrance. The pin comes from the student navigation map. [Campus pins](https://github.com/MohdZaid2005/integralnavigations/blob/0c5bff4a7d1246a3bb811719a41e58949342b794/script.js#L104-L124) · [Overture tile export](https://github.com/taqi-ai/Lucknow-LENS/tree/093755ab9fb13ad7dde968636ff3814b1432f12b/public/overture_tiles_full)

### Academic Block B

The labeled TEDxIUL photograph shows two storeys on the lawn side. Pale piers divide the upper glazing. Dark central doors face a projecting balcony with two nameboards at different heights. At ground level, separate short stairs lead to the entrances. A glazed screen closes one end and two cars stand under the open porch at the other. Palms rise through the front courtyard. The roof carries framed solar rows and small white pavilions with triangular vents. [Full-resolution entrance and courtyard photograph](https://raw.githubusercontent.com/GPA95/TEDxIUL/96ad3bea66e9dc98f7d424876bf0baf58e7f1780/src/assets/IUL-Drone.png)

Two more aerial views show the curved rear wall and concentric concrete steps around an opening in the roof. Radial aisles interrupt the tiers. The solar rows occupy the adjacent straight wings. The university-branded campus film shows the arrangement at approximately 0:14. [Oblique campus photograph](https://github.com/abhi200216/IntegralUniversity/blob/78cc8a23c66c6a7f19ba2f9d20f10f6b6f36c339/picvdo/iul.jpeg) · [Reverse angle](https://github.com/SHAAZyusuf/INTEGRAL-UNIVERSITY/blob/1beb3a93b82fee21a7f2ec0f7a2cf601de0a3d7e/IntegralSite-main/images/img3.jpg) · [Campus film](https://github.com/abhi200216/IntegralUniversity/blob/78cc8a23c66c6a7f19ba2f9d20f10f6b6f36c339/picvdo/iul.mp4)

The mapped exterior is Overture footprint `806c2ed5-6846-45e8-b806-b8bc32b90954`, with a 10.1 m remotely estimated height. The front wing spans about 50 m on that outline. The model estimates floor heights, terrace radii, tier count, bay spacing and panel layout from the photographs. The walking route reaches the apron at the eastern stair, and both stairways connect through reconstructed ground-floor passages to the photographed palm courtyard.

### Central Library and Central Auditorium · Block C

The labeled aerial shows five long rows of narrow window openings and claret-colored fins, four matching curved stair roofs, solar panels and a central barrel roof. Green slit windows and taller burgundy frames face the avenue. A 2026 drone reel (Instagram, @integralunilko_official, reel `DaNLIz_Izhn`) confirms the white walls, maroon stair hoods and finned entrance recess, and shows the window rows filled with maroon-brown louvres, which the model now follows. The campus film at 0:39–0:50 shows the atrium, horizontal railings, reading furniture and stacks. The model includes a partially transparent roof and a cutaway of the galleries. The stairs, plants and room dimensions are reconstructed. [Labeled library aerial](https://raw.githubusercontent.com/GPA95/TEDxIUL/96ad3bea66e9dc98f7d424876bf0baf58e7f1780/src/assets/IUL-Drone.png) · [Library walkthrough](https://github.com/abhi200216/IntegralUniversity/blob/78cc8a23c66c6a7f19ba2f9d20f10f6b6f36c339/picvdo/iul.mp4)

The auditorium portal follows the student navigation pin and the filmed red canopy and star-shaped surround. The atlas models separate approaches to the auditorium stairs and the library entrance on the avenue side. The library door location is interpreted from the building frontage. The ground-floor passage to the reading court is a modeled connection. Its exact on-site layout is unverified. [Auditorium photograph](https://github.com/SHAAZyusuf/INTEGRAL-UNIVERSITY/blob/1beb3a93b82fee21a7f2ec0f7a2cf601de0a3d7e/IntegralSite-main/images/auditorium.jpg)

### Academic Block D

The labeled aerial shows paired white stair towers, each with a pointed upper opening over lower rectangular openings. Blue trim follows the balcony edges. Round columns support the entrance loggia above the broad gray stairs, and the teaching windows have blue frames. The side elevation has recessed galleries. The rose-colored forecourt has planted beds, a blue-and-white curb and parked motorcycles. [Labeled façade and forecourt](https://raw.githubusercontent.com/GPA95/TEDxIUL/96ad3bea66e9dc98f7d424876bf0baf58e7f1780/src/assets/IUL-Drone.png)

The roof includes a rectangular open court with glazed galleries, freestanding solar racks and dark water tanks above the right flank. The university-branded film, around 0:14–0:18, shows the surrounding wings from a higher angle. The model uses the mapped shape with a remotely estimated 17.7 m height from footprint `1edf92fe-8cea-41e7-a33c-82a0519f0c2f`. The stair flights, bay spacing, service enclosures and parked motorcycles are visual reconstructions. Walk mode continues from the forecourt through the portico and into the courtyard along an interpreted ground-floor passage. [Campus film](https://github.com/abhi200216/IntegralUniversity/blob/78cc8a23c66c6a7f19ba2f9d20f10f6b6f36c339/picvdo/iul.mp4)

### Academic Blocks E, F and N

| Block | Features shown in the available images |
| --- | --- |
| E | The field-side façade has two pointed stair towers and sheltered balconies. Campus reels (@integralitesx `DgH8a7atp_A`) add a curved canopy with a blue edge on four round columns over the entrance steps, a steel grille door under a navy E board at the foot of the right-hand tower, and a red-paved forecourt with potted palms behind a blue-and-white striped kerb; canopy depth and forecourt size are estimated. The rear view from Block D shows diamond panels along the rails, dark openings at the gallery ends, a central open court and raised solar racks. [Field panorama](https://github.com/Sambhavpratapsingh/Integral_Clone/blob/5f4eedeabf89f6fae1979013ed722b1a6b19e1b8/integral/img/bottom-slide.jpg) · [TEDx aerial](https://github.com/GPA95/TEDxIUL/blob/96ad3bea66e9dc98f7d424876bf0baf58e7f1780/src/assets/IUL-Drone.png) |
| F | Repeated rectangular railing panels and pale-blue windows wrap the wing. An open rooftop courtyard sits between low pitched service roofs, tilted racks and dark water tanks. [TEDx aerial](https://github.com/GPA95/TEDxIUL/blob/96ad3bea66e9dc98f7d424876bf0baf58e7f1780/src/assets/IUL-Drone.png) · [Campus film](https://github.com/abhi200216/IntegralUniversity/blob/78cc8a23c66c6a7f19ba2f9d20f10f6b6f36c339/picvdo/iul.mp4) |
| N | The university labels the lavender building behind the library **Medical Academic Block N**. Arched window heads, tall end towers and a slotted parapet establish its visible profile. The model aligns it to Overture ring `0cdfb3ae-6234-4c3c-9318-61b14800b840`. That ring, the model height and the North Drive entrance lobby are provisional reconstructions. [2024 prospectus aerial, PDF page 2](https://www.iul.ac.in/PDF/Prospectus.pdf#page=2) · [TEDx aerial](https://github.com/GPA95/TEDxIUL/blob/96ad3bea66e9dc98f7d424876bf0baf58e7f1780/src/assets/IUL-Drone.png) |

The public university Instagram profile returned HTTP 403 during this refinement. [Integral University on Instagram](https://www.instagram.com/integralunilko_official/)

### Integral Hospital · Block H, Medical Block and OPD Building

The annotated aerial identifies Block H. The field panorama shows its stepped ward bands, blue roof lettering, glazed tower, external stairs with red railings, and the Emergency and Blood Bank frontage. The reconstruction uses the mapped stepped hospital footprint. The sign supports, stairs and distinct roof heights follow visible forms. Exact bay widths, entrances and the ambulance placements are interpreted. [Labeled aerial](https://github.com/GPA95/TEDxIUL/blob/96ad3bea66e9dc98f7d424876bf0baf58e7f1780/src/assets/IUL-Drone.png) · [Field panorama](https://github.com/Sambhavpratapsingh/Integral_Clone/blob/5f4eedeabf89f6fae1979013ed722b1a6b19e1b8/integral/img/bottom-slide.jpg)

The student navigation map identifies the Medical Block and OPD Building as separate destinations. Their mapped footprints have remotely estimated heights of 32.2 m and 22.4 m respectively. Their façade materials, floor divisions, canopies and door positions are interpretations. In the model, the hospital route reaches the west entrance apron, the Medical Block route reaches the drive-side porch, and the OPD route reaches the canopy on North Drive. [Destination pins](https://github.com/MohdZaid2005/integralnavigations/blob/0c5bff4a7d1246a3bb811719a41e58949342b794/script.js#L104-L124) · [Footprint tiles](https://github.com/taqi-ai/Lucknow-LENS/tree/093755ab9fb13ad7dde968636ff3814b1432f12b/public/overture_tiles_full)

### Medical Block façade (Block J)

Campus reels (Instagram, @integralunilko_official `Db0DmV6ywNq` and `Dbsj4UUzryN`, @integralitesx `DgH8a7atp_A` and `DgP-JDAu-VK`) show a white Phase 1 block of about ten storeys with a J board beside its door:

- Sage-green piers and floor bands frame a grid of round-headed windows.
- A full-height pointed arch with maroon glazing is recessed into the long front and into one end.
- Small merlons line the parapet.

The Medical Block footprint (`11258567`, 32.2 m) is the only mapped Phase 1 building of that height and length, so the model applies this design to it. That match is inferred: no source names the Medical Block as Block J, so the label keeps the navigation map's name. Later reels (`Cz4Qks2SYj1`, `DcYA3Q-TP5_`, `DdZL1rduyJJ`) add a sunburst fanlight in the arch head, a column of diamond tiles beside each arch and a flat canopy on posts over the doors, which the model includes. The arch positions, window count and the wing's treatment are estimated.

## Departments, offices and official links

The university's public destinations include the [Central Library](https://library.iul.ac.in/), [IIMSR Hospital](https://www.iul.ac.in/iimsr/Hospital.aspx), [International Office](https://internationaloffice.iul.ac.in/) and [Admissions contact](https://www.iul.ac.in/admissioninfo/Contact.aspx). Published link records and program listings supply institutional names. Confirmed building names and filmed interiors are distinct from university-wide services whose block or room remains unverified. [Link record](https://github.com/TouchedByFire/Integral-AI-Initiative/blob/2c7002c71bd33a6752082e17fb1f8c07e3555eea/src/components/Footer.js) · [Published program listing](https://github.com/TouchedByFire/Integral-AI-Initiative/blob/2c7002c71bd33a6752082e17fb1f8c07e3555eea/src/data/programs.js) · [Admissions contact record](https://github.com/Arman11206/Campus-Saathi/blob/edc38dcbd33202cc1b2dd7c964178fad5d7c3ac7/documents/integral_university_info.txt#L384-L401)

The directory links published block and floor addresses for departments in B, D, E, F, H and N, along with the ISF-CIED office in the Administration Block. The international admissions contact page gives Block D for the Directorate of International Affairs. The prospectus places the Faculty of Architecture in Phase 3 and lists Physiotherapy and Nursing at Block G. These addresses are visible in the directory without a Phase 1 route to an unverified pin. The prospectus supplies floors and buildings. Exact room locations remain unverified. [2024 university prospectus](https://www.iul.ac.in/PDF/Prospectus.pdf) · [International admissions contact](https://www.iul.ac.in/Admissioninfointernational/Contact.aspx)

The official campus tour, gallery and brochure requests returned HTTP 403 in this environment. The inspectable frames above came from the university-branded films hosted in student archives. Readers can consult the official resources directly. [University virtual tour](https://www.iul.ac.in/AdmissionInfo/Virtual_Tour.aspx) · [University gallery](https://iul.ac.in/gallery.aspx) · [University brochure](https://www.iul.ac.in/PDF/IU-NATIONAl-BROCHURE-FINAL-2024.pdf)

## Material and interaction references

`data/media/weathered-concrete.webp` is a resized, lightened grayscale derivative of **Concrete Floor 02** by Rob Tuytel, Poly Haven, CC0. It supplies the surface grain on flat roofs and Block B’s concrete tiers. The solar-cell and metal-frame pattern is drawn locally. [Material](https://polyhaven.com/a/concrete_floor_02) · [Source download](https://github.com/zuujis-cc0/polyhaven-textures-concrete/blob/aec5170acc4bcfe672a09f5103e2bb5f016db73d/concrete_floor_02/1k/concrete_floor_02_diff_1k.jpg) · [CC0](https://polyhaven.com/license)

`data/media/brick-wall.webp` is a resized and converted diffuse texture from **Brick Wall 08**, Amal Kumar, Poly Haven, CC0. It represents generic brickwork. [Asset](https://polyhaven.com/a/brick_wall_08) · [CC0](https://polyhaven.com/license) · [Source download](https://github.com/zuujis-cc0/polyhaven-textures-brick-and-block/tree/071f628caa54b5012c4295617c25529fa49db21e/brick_wall_08/1k)

The Hussainabad reference was inspected through the author's public repository and the Indiranagar reference through its documented screenshot. They informed the use of an oblique camera, rooftop detail and street activity. [Hussainabad, Live](https://github.com/IAbdullahSlash/Lucknow-3D) · [Indiranagar reference image](https://github.com/ummydev/awesome-claude-fable-games/blob/main/assets/covers/1-km-of-indiranagar.jpg)

## Residential quarter, sports courts and street furniture

This pass extended the model beyond the academic core using four additional sources.

**Wikimedia Commons photographs.** Twenty-nine campus photographs uploaded by **Iumanager** (2007–2013) are licensed **CC BY 3.0**. They show the Admin Block, Civil Block, Pharmacy Block, Central Library, IIMS&R, hospital, hostels, gym, transport yard and general views. The model takes these details from them: blue-and-white striped curbs along drives and walks, banded red and grey pavers, twin-arm street lights, painted tree bases and lawn palms, beige and grey granite cladding with maroon bands and coping on the clinical buildings, the tall pointed hospital portal flanked by brick lozenge panels, the round granite drum, and the hostels' white walls, blue floor bands, diamond tiles, round towers with small blue domes and scalloped central domes. The photographs were viewed during development and are not distributed with the model. [Commons search](https://commons.wikimedia.org/w/index.php?search=Integral+University+Lucknow&title=Special:MediaSearch&type=image) · [Boys hostel](https://commons.wikimedia.org/wiki/File:Boys_Hostel_Integral_University.jpg) · [Hostel](https://commons.wikimedia.org/wiki/File:Hostel_Integral_University.jpg) · [IIMS&R](https://commons.wikimedia.org/wiki/File:IIMS%26R_Integral_University.jpg) · [Medical College & Hospital](https://commons.wikimedia.org/wiki/File:Medical_College_%26_Hospital_Integral_University.JPG) · [Playing field](https://commons.wikimedia.org/wiki/File:Gen_View_Integral_University.JPG) · [Walkway curbs](https://commons.wikimedia.org/wiki/File:Gen_View-3_Integral_University.JPG) · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)

**Overture Maps places**, release 2026-11-18, name the buildings outside the academic core: *Integral University Girls Hostel*, *Integral Girls Old Hostel*, *Integral University Boys Hostel Hall 4*, *MM Hostel*, *Integral University Mosque*, *Blood Bank*, *HDFC Bank* and *Punjab National Bank*. Places data is CDLA-Permissive-2.0, and each record lists its upstream sources. The domed hostel complexes carry no specific listing, so the model labels them by position. [Overture places](https://docs.overturemaps.org/guides/places/) · [CDLA-Permissive-2.0](https://cdla.dev/permissive-2-0/)

**OpenStreetMap**, queried through Overpass on 28 November 2026, supplies the gate node `7062592810` on the service road east of the ground and the residential road north past the hostels (way `1267313822`). It also tags the library, hospitals, garden, café, juice stall, pitch, parking, fitness centre, laundry and an oil-fired generating plant. Overture centerlines `683a4a8f` and `44c2db13` join the Main avenue to the hostel road and the Girls Hostel. The northern section of `44c2db13` crosses the Girls Hostel in current imagery and is omitted. © OpenStreetMap contributors, ODbL. [Gate node](https://www.openstreetmap.org/node/7062592810) · [Hostel road](https://www.openstreetmap.org/way/1267313822)

**Esri World Imagery** was used as a visual layout reference at zoom levels 18 and 19. Measurements taken from it include the basketball court and twin tennis courts in the south-east corner of the ground, the worn cricket strip across the ground's short axis, the practice patches, the outlines of the Girls Hostel and both domed Boys Hostel complexes, the dome over the OPD hall and the drum at the west end of the hospital. No imagery pixels are distributed. Imagery © Esri, Maxar, Earthstar Geographics and the GIS User Community. [World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)

| Place | Basis | Remaining uncertainty |
| --- | --- | --- |
| Girls Hostel | Overture place name, imagery outline about 89 × 102 m, university hostel photographs, a graduation reel (@integralitesx `DgCDhlfTD6P`) | Nine storeys are counted from the photographed frontage. The reel walks a 12 m street between two long wings, with red pavers and parked cars on one side, grey pavers and a kerb of potted plants on the other, and an open end toward trees. The model places it in the east gap, the only gap of that width open at one end, and sets that gap's two stair towers half into the east wing so the street stays clear. Which gap it is, the car count and the other stair-tower positions (placed from roof shadows) are interpreted. |
| Girls Old Hostel | Overture place name, footprint `a0e2ad9d`, 11.8 m height | The listing point falls on a neighbouring wing. Courtyard proportions are interpreted. |
| Boys Hostel · South and North complexes | Imagery outlines, Commons and university photographs, reel aerials, 2026 reels of the lawn and a HALL 1 porch (`CKTUe75lgQO`, `CP6J1hOlqF2`, `CMr6ny8FzDx`) | The reel aerials show both complexes built to one design, facing each other across a palm lawn with their domed towers. The north complex is partly beyond the imagery crop, and its closed courtyard follows the aerials. The entrance porch follows the HALL 1 reel: a square white porch with blue-striped pilasters, a pointed archway, blue diamond tiles and a slotted parapet; which complex is Hall 1 is not stated. The panel-row layout is interpreted. |
| Boys Hostel Hall 4 | Overture place name | The plan is simplified to an L-shape. |
| Barrel-roof Hall | Overture footprint `c484a915`, imagery | Its use is unconfirmed. The university's hostel page shows an open-sided dining hall under a steel-truss roof, which may be this building. The roof is widened slightly beyond the footprint to match the imagery. |
| Gate 3 · East Gate | OSM gate node, 2026 campus reels on Instagram (`DcCmqQUTys5`, `DcEMVCoCdZ-`, `Dcn3HlOCh3V`; tours `C0B31CIpagf`, `CwsJvPChwkI`) | A reel gives a nearby restaurant's address as "Near Integral Girls Hostel, Gate no 3", which places this gate at the mapped node. The reels show peach pillars and gatehouse, a pale beam with raised green letters and a round emblem, slatted steel leaves in a brown frame with a gold lattice band and monogram, a salmon arched hood over the pedestrian door, a flag on the gatehouse and a low wing wall with potted plants. Which side faces the road, the opening width and the gatehouse depth are interpreted. The model shows the slatted leaves open for pedestrian routes. |
| Courts and cricket strip | Imagery, reel close-up and night aerial | Court markings follow standard dimensions. The reels add the basketball court's blue-violet key panels and black chain-link fence, the tennis courts' green chain-link fence on a red kerb, and floodlight masts with square lamp banks around the ground. The football goal positions, the tennis surround colour and the mast positions are interpreted. |

**Hostel photographs and reels.** The university's [hostel facility page](https://www.iul.ac.in/Admissions/Hostel_Facility) photographs the Boys Hostel frontage and the Girls' Hostel. The Boys Hostel photograph shows the raised entrance tower with stacked arched loggias, balcony railings, a blue *BOYS HOSTEL* nameboard and the scalloped blue dome above it. The Girls' Hostel photographs show a nine-storey cream block with maroon recessed bays, green-glazed arched windows, and a curved cream canopy on raking fins before a green pointed arch and red steps. Aerial frames in the reel [DaNLIz_Izhn](https://www.instagram.com/reel/DaNLIz_Izhn/) (@integralunilko_official) show the two domed complexes facing each other across a palm lawn, solar tables on their roofs and the closed courtyard of the northern complex. The reel grades the domes turquoise, so the model follows the blue of the university photograph. None of these images are distributed with the model.

The building earlier modeled as a free-standing mosque is the Administration Block. See [Identifications by a campus member](#identifications-by-a-campus-member).

### Main campus refinements

| Feature | Basis | Interpreted |
| --- | --- | --- |
| Campus Laundry | OSM way `1095686055` (`shop=laundry`) matches Overture footprint `d007c6b3`. The imagery shows a multi-ridge corrugated roof. | Clerestory louvres, roller shutters and roof ventilators. |
| North service strip and other unnamed campus buildings | Overture footprints and heights beside the academic drives, and in the compound around the Overture listing *MBBS Integral University*. | The campus palette of cream plaster, blue floor bands, black water tanks and stair rooms follows the Commons photographs. Individual uses are unknown. |
| Kursi Road boundary | White square piers on a low plinth with dark iron railings, as in the official aerial of the Gate 1 frontage. See [Gate 1](#gate-1). Within about 75 m of Gate 2, a 2023 YouTube tour (`dRlxa5ThldA`, 0:06-0:44) shows taller cream piers with stepped caps on a cream plinth and white hospital and university banner boards hung on the railing's road face, which the model follows; the banners carry no lettering and their spacing is estimated. | Tree cover hides the frontage in satellite imagery, so the railing line is offset from the mapped road edge and opened at gates, drives and buildings. |
| Faculty of Architecture | The university lists Academic Block B in Phase 3. | The directory shows the published Phase 3 address. [Prospectus, PDF page 82](https://www.iul.ac.in/PDF/Prospectus.pdf#page=82) |
| Hospital-side parking | The Commons view west from IIMS&R (*Gen View-5*) shows angled bays on banded pavers beside the drive along the ground. | Bay count and spacing. |
| OPD interior | 2024 YouTube campus tour (`Gr7n__xX_Xs`, 9:03-10:03) | The tour walks in through the OPD entrance (a green बाह्य रोगी विभाग O.P.D. board) along corridors of glass-fronted consultation rooms with frosted bands, brown granite pillars with a yellow band, steel waiting benches and yellow GENERAL SURGERY OPD, SUPER SPECIALITY OPD and AYUSHMAN BHARAT DESK signs, on cream tile with a tan runner, into a round atrium ringed by white columns, with grey ornamental railings on every gallery floor up to the skylight. The model hollows the ground floor and the main block around an atrium under the roof dome, so walk mode can enter and the OPD has an Atrium section view. The dome is centred over the atrium, about 6.5 m behind the position read from the aerial; the room layout away from the atrium is filled in as solid. |
| University Gymnasium | Overture footprint `a2652029` and the university's geotagged 2022 exterior and interior photos | The model follows the photographed drive-side glazing and centrally placed sports academy signs. The training floor includes treadmills, stationary bikes, mirrors, trophy cubbies and blue-grey tiles. Exact spacing, roof pitch and equipment counts are interpreted. [University photos](https://www.iul.ac.in/DSW/PhysicalFitness.aspx) |
| North drive by the OPD | 2024 YouTube campus tour (`Gr7n__xX_Xs`, 10:06-10:36) | Between the OPD's bilingual O.P.D. entrance and Block J, the drive is a broad avenue of pale concrete with a grey and beige checkerboard strip of large tiles on the OPD side and red paver bands at both edges, between striped kerbs and hedges, with a ground floodlight at its end. The model widens this stretch to 9 m; the strip width and tile size are estimated. |
| Sports Academy games board | 2023 YouTube campus tour (`YsqCSXS7Y-s`, 3:02-3:16) | A blue board on two posts at the edge of University Ground lists CRICKET, FOOTBALL, ATHLETICS, VOLLEYBALL, BASKETBALL and LAWN TENNIS under the Sports Academy name. The tour reaches it from the Block E lawn, so the model stands it at the ground's west end; the exact spot is interpreted. |
| Entrance boards and finger post | 2026 campus reels on Instagram (`DdoaNS2KgSw`, `DgNXSNxTgLo`, `C0RE3ZGRB2d`, `Ct7AiKTp6hl`) | Block D carries a navy INTEGRAL UNIVERSITY / ACADEMIC BLOCK D board over its portico door. The Administration Block's curved entrance carries INTEGRAL UNIVERSITY and ADMINISTRATIVE BLOCK in maroon on cream bands. A lamp post carries navy CANTEEN and WORKSHOP finger signs above yellow and red anniversary banners; the model stands it at the drive junction north of the canteen, which is interpreted. The Faculty of Pharmacy board, the Food Le Cafe and Yuba Coffee kiosks and the University Sports Academy gantry are documented in the reels but not placed, because no source ties them to a mapped position. |
| Truss hall on University Ground | 2026 campus reels on Instagram (`DfPQJu4OA14`, `DgPmt3TKyIw`, `DgDHwX-zvGB`, `DdocGCggb1F`) and the user's placement in the strip outside the ground's south-west edge, between the field and the residential road | The reels show an open-sided hall with black lattice trusses on slender steel columns, a low gabled pale roof, pink pavers and white bands with blue INTEGRAL UNIVERSITY letters on the gables and along the field-side eave. It is absent from the satellite imagery and the 2025 aerials, so it is recent. The mapped perimeter walk and service road pass beneath it, so the model drops their railing, lanterns and trees inside the footprint. Its length, span, height, bay spacing and exact extent along the strip are estimated. |
| Central Canteen | Overture footprint `23abece5` (6.1 m) and TEDx label, 2026 campus reels on Instagram (`C37Ar8_JsOA`, `C1ekFuRt8wQ`) | The reels show a single-storey pavilion with a white dado, green-tinted glazing in aluminium frames, a blue ribbed fascia and a curved blue metal roof, and a navy INTEGRAL UNIVERSITY CENTRAL CANTEEN board over open glass doors, red-tiled steps and red pots with conifers. The reel doorway is placed on the Block D side, north of the 9 m annex on footprint `63a72316`. The owner’s walkthrough screenshot locates the additional north gate at the end of the striped-curb footpath. Bay widths and roof rise are interpreted. |
| Block E lawn gazebos | A campus reel walks a paver path past a long white wing with blue bands, with canopy gazebos on the lawn, then reaches Block E's towered entrance. | Which wing it is, and the gazebos' count and spacing. A thatched Natural Farming Unit of the agriculture institute appears in another reel, but no source places it, so it is not modelled. |

The Central Auditorium interior follows the university campus film (0:33-0:38): tiered rows of red upholstered seats in three blocks with red-carpeted aisles, slate grey walls, wooden double doors at the top of the seating and a white ceiling with recessed lights. The hall is placed in the two lower floors of the library's front block, between the library atrium and the portal, so the portal's central doors open onto the top cross aisle; the model opens a doorway through the stone wall and glazing behind the portal and makes the portal's stair treads walkable. The hall's position inside the building, its size, the number of rows and the stage are interpreted. The 2024 tour's red-seated hall (`Gr7n__xX_Xs`, 16:33) is the Department of Computer Science & Engineering seminar hall, not the auditorium. The auditorium's page has an Interior view, and walk mode can enter the hall.

### Identifications by a campus member

A member of the campus community supplied these identifications in November 2026. No published source confirms them.

- **Administration Block.** The building on Overture footprint `1fcf6b71` beside the Campus Lawn is the Administration Block, and the campus masjid is inside it. This agrees with OpenStreetMap's office tag for the footprint and with the Overture listing *Integral University Mosque* at its south end. The earlier free-standing domed mosque and minarets are removed. The elevations follow the Commons photograph *Admin Block Integral University* (Iumanager, 2011, CC BY 3.0): four storeys, white walls with green floor trim, green-framed pointed arched windows, stepped end bays, and a curved two-storey glazed entrance under a canopy facing the lawn, with a pavilion on the roof. The building keeps the mapped 18.7 m height estimate. The prospectus places the ISF-CIED office on its 3rd floor. [Admin Block photograph](https://commons.wikimedia.org/wiki/File:Admin_Block_Integral_University.jpg) · [Prospectus](https://www.iul.ac.in/PDF/Prospectus.pdf)
- **Academic Block A** remains the narrow wing along Kursi Road.
- **Civil Block** is Block F. The 2007 Commons photograph *Civil Block Integral University* is recorded with Block F's references. Block F keeps its mapped 23.7 m height, so the four storeys in that photograph may predate later floors. [Civil Block photograph](https://commons.wikimedia.org/wiki/File:Civil_Block_Integral_University.JPG)
- **Pharmacy Block.** The Commons photograph of the Faculty of Pharmacy shows a building that is not on this campus, so it is not modeled.

### Gate 1

Three visual sources show the main entrance from Kursi Road.

- The university-branded campus film (00:01–00:03) shows the beam close up. Large raised dark-green block letters spell INTEGRAL UNIVERSITY across its road face, and a small camera housing sits on top. The pillar is white, with a blue band below the beam and another near its foot. A low white wing wall steps down outward beside it, with a sloping blue coping. [Campus film](https://github.com/abhi200216/IntegralUniversity/blob/78cc8a23c66c6a7f19ba2f9d20f10f6b6f36c339/picvdo/iul.mp4)
- The 2016 admissions film (00:02–00:04) shows the gate from the road. The beam runs from the pillar to a white guard house with a blue band and a blue arched hood over its window. Pale steel grille leaves, a twin-arm lamp just inside, and mobile barricades are also visible. [Admissions film](https://github.com/Kashaanofficial/Integral-University/blob/498d59b281c1735047ebb08126f1b6e491efd3bb/video.mp4)
- The official aerial (thumbnail of *Aerial View of University* on the university's YouTube channel) shows the gate between Block B and the Administration Block. White square piers with iron railings line the road, a row of columnar conifers and a red-tiled open shelter stand behind the railing, and motorbikes, cars and autos park along the frontage. [Aerial View of University](https://www.youtube.com/watch?v=SwhkoV-ptgg)

The model moves the gate into line with the railing and the road's bearing. The guard house sits on the south side, toward the Administration Block, and the lettering uses three.js's Helvetiker Bold as a stand-in for the actual typeface. The shelter uses Overture footprint `b044cbb7` at an interpreted 4.5 m instead of its procedural 8.9 m height. Gate dimensions, the grille pattern and the vehicle mix are estimated. The current gate-leaf colour reads teal in the aerial. Gate 2 is described below.

### Gate 2

A campus member supplied two street-level photographs of Gate 2, the hospital entrance on Kursi Road. They show these features:

- Square pillars of cream rusticated block with stepped cornice caps, on tan plinths, each with a white quatrefoil medallion.
- A dark-grey gantry carried on short steel posts above the pillars, with red raised letters. The visible part reads "…OF MEDICAL SCIE…", completed in the model as INTEGRAL INSTITUTE OF MEDICAL SCIENCES & RESEARCH to match the hospital's rooftop sign.
- A central island between two pillars: a low tan wall, a black iron railing with gilt spear tips, and a dark-grey panel carrying three round emblems and red INTEGRAL HOSPITAL lettering.
- Openings on both sides of the island, with black iron grille leaves, and red brick paving in front.

The model places the main opening on the Medical drive where it crosses the railing line, aligns the gate with Kursi Road, opens the main leaves and closes the side opening. The pillar count beyond the island, the opening widths and the emblem artwork are estimated. The photographs are not distributed with the model.

### Integral Hospital west frontage

The official reel aerials of IIMS&R (Instagram, @integralunilko_official, reel `Dauw1HoIjbW`) show the hospital's west frontage at sunset and by day. Esri World Imagery shows the same layout from above.

- The rooftop sign now has red letters on a grey frame. The 2012 Commons photographs show blue letters, so the model follows the newer reel.
- A two-storey annex with a rounded north end stands in front of the stepped west wards. An octagonal glazed pavilion with a wide grey pyramidal roof sits on its roof. In the imagery this is a D-shaped outline with a round roof inside it. The annex replaces the granite drum modeled earlier.
- The annex's forecourt face carries a 2 × 2 grid of brick pointed panels beside a white gabled entrance canopy on posts.
- A red-brick forecourt with marked bays, lamp posts and parking signs lies west of the annex. A circular garden of trees, ringed by a blue-and-white striped curb, is cut into its western edge. Most bays are occupied in the reel.

Bay count, canopy span, pavilion size and the annex's exact outline are estimated from the oblique aerials and imagery. The reel frames are kept in a local, git-excluded reference folder and are not distributed. The hospital's **West forecourt** inspection view frames this frontage.


### Teaching-block courtyards

A 2026 reel of a courtyard badminton tournament (Instagram, @integralitesx, reel `DgLFDZVyB5q`) and the 2007 Commons photograph *Classrooms Integral University* (Iumanager, CC BY 3.0) show the same courtyard design:

- Open galleries run along the courtyard on every floor. They have square white piers, parapets with a blue top line and pairs of blue diamond tiles in each bay, and blue bands at the slab edges.
- A semicircular stair projects into the court.
- The floor is worn grass with painted badminton lines and a net, edged by hedges and potted plants.

Which block hosted the tournament is not stated, so the model applies the design to both Block E and Block F courtyards. Gallery depth, bay spacing and stair position are estimated. Block E gains a **Courtyard** inspection view. [Classrooms photograph](https://commons.wikimedia.org/wiki/File:Classrooms_Integral_University.JPG)

### Walkable entrance interiors

The model connects the documented entrances and court geometry of Blocks B, D, E and F with reconstructed passages. The avenue entrance serves the Administration Block and the approach from Block A. The covered public vestibules at the Administration Block, Block N, Medical Block, Integral Hospital and Girls Hostel are limited to the areas immediately inside their modeled doors. Their depth, finish and risers are interpreted. The Examination Cell’s floor address comes from the tower sign. Individual offices, teaching rooms, wards and residential rooms require more detailed sources. [Campus film](https://github.com/abhi200216/IntegralUniversity/blob/78cc8a23c66c6a7f19ba2f9d20f10f6b6f36c339/picvdo/iul.mp4) · [2024 prospectus](https://www.iul.ac.in/PDF/Prospectus.pdf) · [University hostel photographs](https://www.iul.ac.in/Admissions/Hostel_Facility)

### Central Auditorium entrance

The university campus film (00:31) and a 2026 reel frame (Instagram, @integralunilko_official, reel `Db0DmV6ywNq`) show the entrance in detail:

- A white star-shaped surround with a maroon edge frames the central doors, with a maroon CENTRAL AUDITORIUM board inside it.
- Above it, a deep arched canopy has a maroon diamond lattice over pale panels.
- The side bays have silver collapsible grilles under a white ledge.
- A broad granite stair is divided into lanes by stainless-steel rails, with planter strips, potted plants on the landing and red-brick paving below.

The model enlarges the star and canopy to the film's proportions and raises the doors onto a landing above a nine-riser stair. Canopy span and depth, step count and lane widths are estimated. The 2024 campus tour shows an Examination Cell doorway with red steps at the west stair tower and a SIXTH FLOOR board. The atlas routes to that doorway and models the ground-level vestibule. [Campus tour at 21:09](https://www.youtube.com/watch?v=Gr7n__xX_Xs&t=1269s)

### Academic Block B frontage

A frontal photograph on the university's Justdial listing (2024) and reel frames (Instagram, @integralunilko_official and @integralitesx) show the lawn-side elevation after repainting:

- Every window on both floors sits under a pointed arch whose head is filled in royal blue, with white piers between the bays.
- The trim bands and lower-floor dado panels are royal blue.
- The INTEGRAL UNIVERSITY and ACADEMIC BLOCK B boards are dark teal with white lettering.
- An IUL letter sculpture stands in a flowering hedge bed in front of the central bays: a dark I with a gold sphere, a blue U and a dark L.

An older reel frame shows the same elevation in teal with an ACADEMIC BLOCK I board, which supports the earlier note that Block I and Block B refer to the same building at different times. The model follows the current blue scheme. Arch proportions, hedge extent and sculpture size are estimated. [Justdial listing](https://www.justdial.com/Lucknow/Integral-University-Academic-Near-Dashauli-Block-1-Basha/0522PX522-X522-240210041203-P4Z5_BZDET)

### Avenues and paths

The 2026 reels (Instagram, @integralitesx and @integralunilko_official) show the campus walks and drives at eye level:

- Drives have grey surfaces with blue-and-white striped curbs. Clipped box hedges run behind the curbs in long runs with gaps.
- Footpaths through the lawns are grey interlocking pavers laid in a fan (scallop) pattern. The Main avenue is paved in small mauve-grey bricks laid across it, with a darker edge course against tall blue-and-white striped kerbs, as in the 2026 avenue reels; the brick joints are drawn as fine lines rather than individual bricks.
- The park-side walk along University Ground has black ornamental lanterns on posts and a low black iron railing.

The model adds hedges along the academic-core drives, the fan-pattern pavers on walks, and the lanterns and railing on the Ground perimeter walk. Hedge run lengths, lantern spacing and the paver pattern scale are estimated.

### Administration Block, current appearance

Reel aerials and eye-level frames from 2026 (Instagram, @integralunilko_official and @integralitesx), the 2016 admissions film and the 2011 Commons photograph show the lawn front:

- The building is all white and symmetrical, with round-headed windows. The green trim of 2011 is no longer prominent, so the model mutes it to a pale grey-green.
- A central bay projects slightly and rises to an attic storey with arched openings, flanked by slender round-topped turrets.
- A wide, shallow curved canopy spans a two-storey white screen above a raised stage. It serves as the convocation backdrop in the 2026 graduation reels.
- A red-brick apron with potted plants runs along the front, and the lawn before it is open apart from palms.

These replace the earlier round glazed portico and rooftop pavilion. Canopy span, attic size and stage depth are estimated.
