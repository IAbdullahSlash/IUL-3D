// The map pins and visual references identify buildings. University-wide listings
// deliberately carry no placeId where a published block assignment is unavailable.
const university = 'https://www.iul.ac.in'
const tedx =
  'https://github.com/GPA95/TEDxIUL/blob/96ad3bea66e9dc98f7d424876bf0baf58e7f1780'
const aerial = tedx + '/src/assets/IUL-Drone.png'
const campusFilm =
  'https://github.com/abhi200216/IntegralUniversity/blob/78cc8a23c66c6a7f19ba2f9d20f10f6b6f36c339/picvdo/iul.mp4'
const fieldPanorama =
  'https://github.com/Sambhavpratapsingh/Integral_Clone/blob/5f4eedeabf89f6fae1979013ed722b1a6b19e1b8/integral/img/bottom-slide.jpg'
const auditoriumListing =
  'https://github.com/CHACHA0044/prowar/blob/c197e8f12bbc159af6ef0db5ee08541c349488c3/PROBlemSTATEMENT.md#L69-L73'
const computerApplication =
  'https://github.com/SHAAZyusuf/INTEGRAL-UNIVERSITY/blob/1beb3a93b82fee21a7f2ec0f7a2cf601de0a3d7e/IntegralSite-main/index.html#L91-L102'
const campusPins =
  'https://github.com/MohdZaid2005/integralnavigations/blob/0c5bff4a7d1246a3bb811719a41e58949342b794/script.js#L104-L124'
const architecturePin =
  'https://github.com/taqi-ai/Lucknow-LENS/blob/093755ab9fb13ad7dde968636ff3814b1432f12b/public/overture_tiles_full/tile_10_-24.json'
const reference = (title, url) => ({ title, url })
const team =
  'https://github.com/TouchedByFire/Integral-AI-Initiative/blob/2c7002c71bd33a6752082e17fb1f8c07e3555eea/src/pages/Team.js#L35-L42'
const unit = (name, detail, source, aliases = []) => ({
  name,
  detail,
  source,
  aliases,
})
const profile = (aliases, units, references) => ({ aliases, units, references })
const photograph = reference('Annotated campus aerial', aerial)
const commons = file => 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file.replaceAll(' ', '_'))
const satellite = reference('Esri World Imagery · layout reference', 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9')
const overturePlaces = reference('Overture Maps places · 2026-11-18', 'https://docs.overturemaps.org/guides/places/')

export const buildingProfiles = {
  'block-a': profile(
    ['A Block', 'Academic Block A'],
    [],
    [
      reference('Block A map pin', campusPins),
      reference('Mapped outline and roof height', 'https://github.com/taqi-ai/Lucknow-LENS/blob/093755ab9fb13ad7dde968636ff3814b1432f12b/public/overture_tiles_full/tile_9_-25.json'),
    ],
  ),
  'block-b': profile(
    ['B Block', 'Academic Block B'],
    [],
    [
      reference('Lawn-side entrance and nameboards · TEDxIUL aerial', aerial),
      reference('Stepped roof and courtyards · second aerial',
        'https://github.com/abhi200216/IntegralUniversity/blob/78cc8a23c66c6a7f19ba2f9d20f10f6b6f36c339/picvdo/iul.jpeg'),
    ],
  ),
  library: profile(
    ['C Block', 'Block C', 'Central Library'],
    [
      unit(
        'Central Library',
        'The annotated campus aerial identifies the library as Block C.',
        aerial,
      ),
      unit(
        'Reading area and stacks',
        'The campus film shows book stacks, reading tables and a multi-storey interior courtyard at 00:39–00:50.',
        campusFilm,
      ),
    ],
    [
      reference('University library portal', 'https://library.iul.ac.in/'),
      reference('Library interior · campus film', campusFilm),
      reference('Window bands and claret roof vaults · TEDxIUL aerial', aerial),
    ],
  ),
  'block-d': profile(
    ['D Block', 'Academic Block D'],
    [],
    [
      reference('Stair towers and roof courtyard · TEDxIUL aerial', aerial),
      reference('Campus flyover · university film', campusFilm),
    ],
  ),
  'block-e': profile(
    ['E Block', 'Academic Block E'],
    [],
    [reference('Ground-facing stair towers · field panorama', fieldPanorama),
      reference('Rear gallery and roof court · TEDxIUL aerial', aerial)],
  ),
  'block-f': profile(
    ['F Block', 'Academic Block F', 'Civil Block', 'Civil Engineering'],
    [unit('Department of Civil Engineering',
      'A campus member places the Civil Block in Block F. A 2007 Commons photograph labelled Civil Block shows a long white teaching block with blue bands.',
      commons('Civil_Block_Integral_University.JPG'), ['Civil Block', 'Civil'])],
    [reference('Panelled galleries and roof equipment · TEDxIUL aerial', aerial),
      reference('Roof courtyard · campus flyover', campusFilm),
      reference('Civil Block · Commons', commons('Civil_Block_Integral_University.JPG'))],
  ),
  'admin-block': profile(
    ['Administration Block', 'Administrative Block', 'Admin Block', 'Masjid', 'Mosque', 'Campus mosque'],
    [unit('ISF-CIED office', 'The university prospectus lists this office on the 3rd floor of the Administrative Block.',
      university + '/PDF/Prospectus.pdf', ['ISF CIED']),
    unit('Campus masjid', 'A campus member places the masjid inside the Administration Block. Overture Maps lists Integral University Mosque at this building.',
      'https://docs.overturemaps.org/guides/places/', ['Mosque', 'Masjid', 'Prayer hall'])],
    [reference('Admin Block · Commons', commons('Admin_Block_Integral_University.jpg')), overturePlaces,
      reference('Mapped outline and roof height', 'https://github.com/taqi-ai/Lucknow-LENS/tree/093755ab9fb13ad7dde968636ff3814b1432f12b/public/overture_tiles_full')],
  ),
  'block-n': profile(
    ['N Block', 'Academic Block N'],
    [],
    [reference('Lavender window bays and end towers · TEDxIUL aerial', aerial),
      reference('As seen across the playing ground', fieldPanorama)],
  ),
  hospital: profile(
    [
      'H Block',
      'Block H',
      'Integral Hospital',
      'IIMSR Hospital',
      'Integral Institute of Medical Sciences and Research',
    ],
    [
      unit(
        'Integral Hospital',
        'Block H is the hospital building labeled in the campus aerial.',
        aerial,
      ),
      unit(
        'Emergency and Blood Bank',
        'The field panorama shows both signs on the eastern frontage. The hospital’s Emergency frontage view shows their modeled positions.',
        fieldPanorama,
      ),
    ],
    [
      reference('University hospital', university + '/iimsr/Hospital.aspx'),
      reference('Rooftop lettering and Emergency frontage · field panorama', fieldPanorama),
      photograph,
    ],
  ),
  medical: profile(
    ['Medical Block', 'Medical Teaching Block'],
    [],
    [reference('Medical Block map pin', campusPins),
      reference('Mapped building footprint and height', 'https://github.com/taqi-ai/Lucknow-LENS/tree/093755ab9fb13ad7dde968636ff3814b1432f12b/public/overture_tiles_full')],
  ),
  architecture: profile(
    ['Faculty of Architecture, Planning and Design', 'Architecture faculty'],
    [
      unit(
        'Faculty of Architecture, Planning and Design',
        'A published map pin places the faculty beside Block E. The atlas routes to the modeled block entrance.',
        architecturePin,
      ),
    ],
    [reference('Mapped faculty location', architecturePin), overturePlaces],
  ),
  auditorium: profile(
    ['Central Auditorium', 'TEDx venue'],
    [
      unit(
        'Halls 1 and 2',
        'The published PromptWars event brief lists both halls at the Central Auditorium.',
        auditoriumListing,
      ),
    ],
    [
      reference(
        'TEDx event schedule',
        tedx + '/src/views/SchedulePage.jsx#L13',
      ),
      reference('Auditorium seating · campus film, 00:31–00:37', campusFilm),
    ],
  ),
  opd: profile(
    ['OPD', 'Outpatient Department', 'Outpatient Building'],
    [
      unit(
        'Outpatient Department',
        'The campus navigation map identifies a separate OPD Building in the medical area.',
        campusPins,
      ),
    ],
    [reference('Campus navigation map', campusPins)],
  ),
  cafeteria: profile(
    ['Central Canteen', 'Campus Canteen', 'Cafeteria'],
    [],
    [photograph],
  ),
  gate: profile(
    ['Gate 1', 'Main gate', 'University entrance'],
    [],
    [reference('Main entrance · campus film, 00:01–00:03', campusFilm)],
  ),
  'gate-2': profile(
    ['Gate 2', 'Northern entrance'],
    [],
    [reference('Mapped campus entrances', campusPins)],
  ),
  ground: profile(
    ['Play Ground', 'University Ground', 'Playing ground', 'Basketball court', 'Tennis court', 'Cricket'],
    [],
    [photograph, satellite, reference('Campus playing field · Commons', commons('Gen_View_Integral_University.JPG'))],
  ),
  'girls-hostel': profile(
    ['Girls Hostel', 'Girls hostel', 'Ladies hostel', 'Women hostel'],
    [unit('Girls hostel office', 'University information on girls’ hostel accommodation.', university + '/hostel/Grilshostelaspx.aspx')],
    [overturePlaces, satellite, reference('Girls hostel information · iul.ac.in', university + '/hostel/Grilshostelaspx.aspx')],
  ),
  'girls-old-hostel': profile(
    ['Girls Old Hostel', 'Old girls hostel'],
    [],
    [overturePlaces, reference('Mapped outline and roof height', 'https://github.com/taqi-ai/Lucknow-LENS/tree/093755ab9fb13ad7dde968636ff3814b1432f12b/public/overture_tiles_full')],
  ),
  'barrel-hall': profile(
    ['Barrel-roof Hall', 'Covered hall', 'Shed'],
    [],
    [satellite, reference('Mapped outline', 'https://github.com/taqi-ai/Lucknow-LENS/tree/093755ab9fb13ad7dde968636ff3814b1432f12b/public/overture_tiles_full')],
  ),
  'boys-hostel-south': profile(
    ['Boys Hostel', 'Boys hostel', 'Hostel dome'],
    [unit('Boys hostel office', 'University information on boys’ hostel accommodation.', university + '/hostel/Boyshostel.aspx')],
    [satellite, reference('Boys hostel · Commons', commons('Boys_Hostel_Integral_University.jpg')), reference('Hostel · Commons', commons('Hostel_Integral_University.jpg'))],
  ),
  'boys-hostel-north': profile(
    ['Boys Hostel', 'Boys hostel north'],
    [],
    [satellite, reference('Hostel courtyard · Commons', commons('Hostel-2_Integral_University.jpg'))],
  ),
  'boys-hall-4': profile(
    ['Hall 4', 'Boys Hostel Hall 4'],
    [],
    [overturePlaces, satellite],
  ),
  laundry: profile(
    ['Laundry', 'Campus laundry', 'Dhobi'],
    [],
    [reference('Laundry tag · OpenStreetMap way 1095686055', 'https://www.openstreetmap.org/way/1095686055'), satellite],
  ),
  'gate-3': profile(
    ['Gate 3', 'East Gate', 'Hostel gate'],
    [],
    [reference('Mapped gate · OpenStreetMap node 7062592810', 'https://www.openstreetmap.org/node/7062592810')],
  ),
}

export const universityUnits = [
  unit(
    'Directorate of Admissions and Academics',
    'Undergraduate and postgraduate admission enquiries and application support.',
    university + '/admissioninfo/Contact.aspx',
    ['Admissions office', 'Admission office'],
  ),
  unit(
    'International Office',
    'University office for international applicants and students.',
    'https://internationaloffice.iul.ac.in/',
  ),
  unit(
    'Examinations Office',
    'University examination procedures and assessment rules.',
    university +
      '/DWC/EXAMINATION/PDF/20260520111009986Examination%20Manual-revised.pdf',
    ['Exam office', 'Controller of Examinations'],
  ),
  unit(
    'Registrar’s Office',
    'Registrar of Integral University, listed in the university initiative’s team record.',
    team,
    ['Registrar Office'],
  ),
  unit(
    'Internal Quality Assurance Cell (IQAC)',
    'University quality assurance office.',
    team,
  ),
  unit(
    'Department of Computer Application',
    'A student archive shows a frontage marked Academic Block I alongside the department description. Its current campus location is unconfirmed.',
    computerApplication,
    ['MCA', 'BCA', 'Academic Block I'],
  ),
  unit(
    'Department of Computer Science & Engineering',
    'Computer science and engineering teaching and laboratory coursework.',
    'https://github.com/Ammar1Ahmad/integral-university-btech-cse-subject-list/blob/93d998ac9c3e0038a8a4881e82e34889b2f45601/README.md#L224',
  ),
  unit(
    'Department of Bioengineering',
    'Biomedical engineering, biotechnology and food technology.',
    university + '/BE/',
  ),
  unit(
    'Department of Civil Engineering',
    'Civil and geotechnical engineering.',
    university + '/CE/',
  ),
  unit(
    'Department of Electrical Engineering',
    'Electrical engineering programmes.',
    university + '/EE/',
  ),
  unit(
    'Department of Basic Medical Sciences',
    'Basic medical sciences programmes.',
    university + '/MScMedical/',
  ),
  unit(
    'Department of Chemistry',
    'Chemical sciences programmes.',
    university + '/CH/',
  ),
  unit(
    'Faculty of Law',
    'Law programmes.',
    university + '/Department/Law.aspx',
  ),
  unit(
    'Pharmacy',
    'Pharmaceutical sciences programmes.',
    university + '/Department/Pharmacy.aspx',
  ),
  unit(
    'IUCARE',
    'Integral University Centre for AI Research & Education. Its facilities include the Advanced AI & GPU Computing Lab and an AI Innovation & Emerging Technologies Studio.',
    'https://github.com/TouchedByFire/Integral-AI-Initiative/blob/2c7002c71bd33a6752082e17fb1f8c07e3555eea/src/pages/Iucare.js#L6-L12',
  ),
]
