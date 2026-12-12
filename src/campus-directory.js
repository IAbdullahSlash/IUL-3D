// The map pins and visual references identify buildings. University-wide listings
// deliberately carry no placeId where a published block assignment is unavailable.
const university = 'https://www.iul.ac.in'
const prospectus = university + '/PDF/Prospectus.pdf'
const tedx =
  'https://github.com/GPA95/TEDxIUL/blob/96ad3bea66e9dc98f7d424876bf0baf58e7f1780'
const aerial = tedx + '/src/assets/IUL-Drone.png'
const campusFilm =
  'https://github.com/abhi200216/IntegralUniversity/blob/78cc8a23c66c6a7f19ba2f9d20f10f6b6f36c339/picvdo/iul.mp4'
const fieldPanorama =
  'https://github.com/Sambhavpratapsingh/Integral_Clone/blob/5f4eedeabf89f6fae1979013ed722b1a6b19e1b8/integral/img/bottom-slide.jpg'
const auditoriumListing =
  'https://github.com/CHACHA0044/prowar/blob/c197e8f12bbc159af6ef0db5ee08541c349488c3/PROBlemSTATEMENT.md#L69-L73'
const campusPins =
  'https://github.com/MohdZaid2005/integralnavigations/blob/0c5bff4a7d1246a3bb811719a41e58949342b794/script.js#L104-L124'
const campusTour = 'https://www.youtube.com/watch?v=Gr7n__xX_Xs'
const reference = (title, url) => ({ title, url })
const team =
  'https://github.com/TouchedByFire/Integral-AI-Initiative/blob/2c7002c71bd33a6752082e17fb1f8c07e3555eea/src/pages/Team.js#L35-L42'
const unit = (name, detail, source, aliases = []) => ({
  name,
  detail,
  source,
  aliases,
})
const published = (name, location, page, aliases = [], detail = 'Location published in the 2024 university prospectus.') => ({
  ...unit(name, detail, `${prospectus}#page=${page}`, aliases), location,
})
const profile = (aliases, units, references) => ({ aliases, units, references })
const photograph = reference('Annotated campus aerial', aerial)
const commons = file => 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file.replaceAll(' ', '_'))
const satellite = reference('Esri World Imagery · layout reference', 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9')
const overturePlaces = reference('Overture Maps places · 2026-11-18', 'https://docs.overturemaps.org/guides/places/')

export const buildingProfiles = {
  'block-a': profile(
    ['A Block', 'Academic Block A', 'Scholarship Cell'],
    [],
    [
      reference('Block A map pin', campusPins),
      reference('Mapped outline and roof height', 'https://github.com/taqi-ai/Lucknow-LENS/blob/093755ab9fb13ad7dde968636ff3814b1432f12b/public/overture_tiles_full/tile_9_-25.json'),
    ],
  ),
  'block-b': profile(
    ['B Block', 'Academic Block B', 'Academic Block I', 'Block I'],
    [
      published('Department of Mechanical Engineering', 'Ground floor', 67, ['ME']),
      published('Department of Electrical Engineering', 'Ground floor', 68, ['EE']),
      published('Department of Computer Science & Engineering', 'First floor', 64, ['CSE', 'Computer Science and Engineering']),
      published('Department of Computer Application', 'First floor', 70, ['MCA', 'BCA', 'Academic Block I'],
        'The 2024 prospectus lists the department in Block B. The department contact page uses the Block I name for its first-floor address.'),
      published('Department of Bioengineering', 'Second floor', 60),
      published('Department of Biosciences', 'Second floor', 77),
    ],
    [
      reference('Lawn-side entrance and nameboards · TEDxIUL aerial', aerial),
      reference('Stepped roof and courtyards · second aerial',
        'https://github.com/abhi200216/IntegralUniversity/blob/78cc8a23c66c6a7f19ba2f9d20f10f6b6f36c339/picvdo/iul.jpeg'),
      reference('Department contact using the Block I name', university + '/CA/Contact.aspx'),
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
    [
      unit('Directorate of International Affairs', 'The university’s international admissions contact page places this office in Block D.',
        university + '/Admissioninfointernational/Contact.aspx', ['International Office', 'International Admissions']),
      published('Department of Chemistry', 'First floor', 76),
      published('Department of Physics', 'Second floor', 80),
      published('Department of Mathematics & Statistics', 'Second floor', 81, ['Mathematics and Statistics']),
      published('Department of Languages', 'Third floor', 123),
    ],
    [
      reference('Stair towers and roof courtyard · TEDxIUL aerial', aerial),
      reference('Campus flyover · university film', campusFilm),
    ],
  ),
  'block-e': profile(
    ['E Block', 'Academic Block E'],
    [
      published('Department of Environmental Science', 'Second floor', 79),
      published('Department of Commerce', 'Third floor', 93),
      published('Department of Electronics & Communication Engineering', 'Fourth floor', 66, ['ECE', 'Electronics and Communication Engineering']),
      published('Department of Journalism & Mass Communication', '', 124, ['Journalism and Mass Communication']),
    ],
    [reference('Ground-facing stair towers · field panorama', fieldPanorama),
      reference('Rear gallery and roof court · TEDxIUL aerial', aerial)],
  ),
  'block-f': profile(
    ['F Block', 'Academic Block F', 'Civil Block', 'Civil Engineering'],
    [published('Department of Civil Engineering', 'Ground floor', 62, ['Civil Block', 'Civil'])],
    [reference('Panelled galleries and roof equipment · TEDxIUL aerial', aerial),
      reference('Roof courtyard · campus flyover', campusFilm),
      reference('Civil Block · Commons', commons('Civil_Block_Integral_University.JPG'))],
  ),
  'admin-block': profile(
    ['Administration Block', 'Administrative Block', 'Admin Block', 'Masjid', 'Mosque', 'Campus mosque'],
    [published('ISF-CIED office', 'Third floor', 37, ['ISF CIED', 'Incubation']),
    unit('Campus masjid', 'A campus member places the masjid inside the Administration Block. Overture Maps lists Integral University Mosque at this building.',
      'https://docs.overturemaps.org/guides/places/', ['Mosque', 'Masjid', 'Prayer hall'])],
    [reference('Admin Block · Commons', commons('Admin_Block_Integral_University.jpg')), overturePlaces,
      reference('Mapped outline and roof height', 'https://github.com/taqi-ai/Lucknow-LENS/tree/093755ab9fb13ad7dde968636ff3814b1432f12b/public/overture_tiles_full')],
  ),
  'block-n': profile(
    ['N Block', 'Academic Block N', 'Medical Block N', 'Medical Academic Block N'],
    [published('Integral Institute of Medical Sciences & Research', '', 97, ['IIMS&R', 'Medical Academic Block N']),
      published('Department of Anatomy', 'First floor', 98, ['Anatomy', 'IIMS&R Anatomy'])],
    [reference('Medical Academic Block N · labelled university aerial', prospectus + '#page=2'),
      reference('Lavender window bays and end towers · TEDxIUL aerial', aerial),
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
      published('Department of Radiology', 'Basement', 102),
      published('Department of Medicine & Allied Sciences', 'First and second floors', 103),
      published('Department of Surgery & Allied Sciences', '', 105),
    ],
    [
      reference('University hospital', university + '/iimsr/Hospital.aspx'),
      reference('Rooftop lettering and Emergency frontage · field panorama', fieldPanorama),
      photograph,
    ],
  ),
  medical: profile(
    ['Medical Block', 'Medical Teaching Block', 'Block J', 'Academic Block J'],
    [],
    [reference('Medical Block map pin', campusPins),
      reference('Mapped building footprint and height', 'https://github.com/taqi-ai/Lucknow-LENS/tree/093755ab9fb13ad7dde968636ff3814b1432f12b/public/overture_tiles_full')],
  ),
  'examination-cell': profile(
    ['Examination Cell', 'Examinations Office', 'Exam Office', 'Controller of Examinations'],
    [{ ...unit('Examinations Office', 'The campus tour shows the Examination Cell entrance at the foot of the library’s west front tower.',
      campusTour + '&t=1269s', ['Examination Cell', 'Exam Office', 'Controller of Examinations']), location: 'Sixth floor' }],
    [reference('Examination Cell door and floor board · campus tour at 21:09', campusTour + '&t=1269s')],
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
    ['Central Canteen', 'Campus Canteen', 'Cafeteria', 'The Lucknow Canteen', 'TLC'],
    [],
    [photograph],
  ),
  'yuba-coffee': profile(
    ['Yuba Coffee', 'Yuba Cafe', 'Yuba Café', 'YNCC', 'Coffee Day', 'Café Coffee Day', 'Cafe Coffee Day', 'Coffee'],
    [],
    [],
  ),
  'food-le-cafe': profile(
    ['Food Le Cafe', 'Food Le Café', 'Food le cafe', 'Juice bar', 'Juice', 'Cafe'],
    [],
    [
      reference('Fast-food building · OpenStreetMap way 1095686048', 'https://www.openstreetmap.org/way/1095686048'),
      reference('Food Le Cafe · campus photographs on Instagram', 'https://www.instagram.com/p/COaHkv_F6Nx/'),
    ],
  ),
  gym: profile(
    ['Campus Gym', 'University Gymnasium', 'IUSA', 'Integral University Sports Academy'],
    [],
    [reference('Gymnasium exterior and training floor · university photographs', university + '/DSW/PhysicalFitness.aspx')],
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
  published('Faculty of Architecture, Planning and Design', 'Academic Block B · Phase 3', 82,
    ['Department of Architecture', 'Architecture faculty']),
  published('Department of Physiotherapy', 'Block G · Fifth floor', 107),
  published('Integral College of Nursing', 'Block G · Third and fourth floors', 111),
  unit(
    'Department of Basic Medical Sciences',
    'Basic medical sciences programmes.',
    university + '/MScMedical/',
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
