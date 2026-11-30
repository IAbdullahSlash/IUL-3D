import { libraryLayout } from './library-layout.js'

export const auditoriumHall = { x0: -12.4, x1: 12.4, z0: 6.85, z1: 18.24, top: 10.32, landing: 1.5, door: [-3.5, 2.6] }

// Ground-floor corridor, connecting the library's own door to its reading court.
export const libraryPassage = { x: libraryLayout.entrance[0], width: 3.4, z0: 1.1, z1: 4.9, height: 3.4 }
