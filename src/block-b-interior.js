import * as THREE from 'three'
import {
  BLOCK_B_ROOM_DIRECTORY,
  CORRIDORS,
  COUNSELLING_HALL,
  COUNSELLING_PASSAGE,
  COURTYARD_BOUNDS,
  COURTYARD_STAIR,
  ELEVATED_GALLERY,
  INTERIOR_DIMS,
  INTERIOR_WALK_OUTLINE,
  RECEPTION_AREA,
  SECONDARY_ROOMS,
  TIERED_CLASSROOM,
  getBlockBPortals,
} from './block-b-interior-layout.js'
import { createWalkSpace } from './walk-space.js'

const COLORS = {
  wallWhite: '#f1efe8',
  wallCream: '#e7e2d4',
  wallBlueGrey: '#cfd8df',
  blueBand: '#366ec0',
  marbleDark: '#3f2a22',
  marbleCap: '#6e574a',
  floorCream: '#e6dfd0',
  floorBorder: '#7c3c2e',
  courtyardPave: '#ded6c5',
  courtBlue: '#235b9e',
  stairSide: '#d7d1c3',
  stairTread: '#2e65ad',
  darkMetal: '#262a30',
  grille: '#333840',
  redGallery: '#b82e2a',
  woodDesk: '#8b5a34',
  woodLectern: '#734728',
  concreteDark: '#545a60',
  plasticChair: '#eef1f4',
  doorWhite: '#e9ebed',
  doorFrame: '#4a525a',
  glassTint: '#7ca2b8',
  glassDark: '#2f4552',
  acBody: '#d9ddd8',
  acFan: '#6a7275',
  potTerracotta: '#9d664d',
  foliageDark: '#3f6a43',
  foliageMid: '#557d4b',
  trunkBrown: '#8b7b66',
  fluorescent: '#f8fcff',
  ceilingWhite: '#f3f4f2',
  sofaGreen: '#286646',
  sofaGreenTrim: '#1c4a32',
  sofaYellow: '#e0ae26',
  sofaYellowTrim: '#b38616',
  deskCream: '#e4ddd0',
  // Reception (photos 07–16)
  lobbyGreen: '#a2c3ad',
  skirting: '#f4f3ee',
  sofaNavy: '#1c3768',
  sofaNavyTrim: '#142a50',
  sofaOrange: '#c26f3d',
  sofaOrangeTrim: '#a65a30',
  deskHoney: '#b8844c',
  deskSlat: '#9a6a38',
  goldLeg: '#c9a046',
  slatWood: '#d9c7a2',
  slatWoodDark: '#bfa77c',
  walnut: '#7a4a2c',
  portalWood: '#5c3524',
  brass: '#c08a4e',
  navyPanel: '#1d2f6b',
  ledWarm: '#ffd98a',
  coolerBlack: '#24272b',
}

/**
 * Pure geometry and collision builder shared by both runtime Three.js rendering
 * and headless Node.js collision/walkability tests.
 */
export function buildBlockBInteriorData() {
  const boxes = []
  const visuals = [] // { shape, mat, x, y, z, w, h, d, color, yaw, pitch, roll }
  const signs = [] // { x, y, z, w, h, yaw, title, subtitle, style }
  const fans = [] // { x, y, z, radius }
  const lights = [] // { x, y, z, color, intensity, distance }

  const addVisual = (shape, mat, x, y, z, w, h, d, color, yaw = 0, pitch = 0, roll = 0) => {
    if (w <= 0 || h <= 0 || d <= 0) return
    visuals.push({ shape, mat, x, y, z, w, h, d, color, yaw, pitch, roll })
  }

  const addCollider = (x, y, z, w, h, d, yaw = 0, { surface = false, circular = false } = {}) => {
    if (w <= 0 || h <= 0 || d <= 0) return
    boxes.push({
      x,
      z,
      c: Math.cos(yaw),
      s: Math.sin(yaw),
      hw: w / 2,
      hd: d / 2,
      base: y - h / 2,
      top: y + h / 2,
      surface,
      circular,
    })
  }

  const addSolidBox = (mat, x, y, z, w, h, d, color, options = {}) => {
    const { yaw = 0, surface = false, collide = true } = options
    addVisual('box', mat, x, y, z, w, h, d, color, yaw)
    if (collide) addCollider(x, y, z, w, h, d, yaw, { surface })
  }

  const addSolidCylinder = (mat, x, y, z, diameter, h, color, options = {}) => {
    const { collide = true, surface = false } = options
    addVisual('cylinder', mat, x, y, z, diameter, h, diameter, color)
    if (collide) addCollider(x, y, z, diameter, h, diameter, 0, { surface, circular: true })
  }

  const addSlab = (mat, x0, x1, z0, z1, bottom, top, color = COLORS.floorCream, { surface = true, collide = true } = {}) => {
    addSolidBox(mat, (x0 + x1) / 2, (bottom + top) / 2, (z0 + z1) / 2, x1 - x0, top - bottom, z1 - z0, color, {
      surface,
      collide,
    })
  }

  const addWallRun = ({
    axis, // 'x' (wall runs along X at fixed z) or 'z' (wall runs along Z at fixed x)
    fixed,
    from,
    to,
    yBase,
    yTop,
    thickness = INTERIOR_DIMS.wallThickness,
    upperColor = COLORS.wallWhite,
    dado = false,
    openings = [], // [{ start, end, headY, sillY }]
    blueBandY = null,
  }) => {
    const sorted = [...openings].sort((a, b) => a.start - b.start)
    let cursor = from
    const emitSegment = (s0, s1, segBase, segTop, allowDado) => {
      if (s1 - s0 <= 0.02 || segTop - segBase <= 0.02) return
      const center = (s0 + s1) / 2
      const len = s1 - s0
      const wx = axis === 'x' ? center : fixed
      const wz = axis === 'x' ? fixed : center
      const ww = axis === 'x' ? len : thickness
      const wd = axis === 'x' ? thickness : len

      if (allowDado && segBase < yBase + INTERIOR_DIMS.dadoHeight && segTop > yBase) {
        const dadoTop = Math.min(segTop, yBase + INTERIOR_DIMS.dadoHeight)
        addSolidBox('marble', wx, (segBase + dadoTop) / 2, wz, ww, dadoTop - segBase, wd, '#ffffff')
        // Stone dado cap strip
        if (dadoTop === yBase + INTERIOR_DIMS.dadoHeight) {
          addVisual('box', 'matte', wx, dadoTop + 0.025, wz, ww + 0.02, 0.05, wd + 0.04, COLORS.marbleCap)
        }
        if (segTop > dadoTop) {
          addSolidBox('matte', wx, (dadoTop + segTop) / 2, wz, ww, segTop - dadoTop, wd, upperColor)
        }
      } else {
        addSolidBox('matte', wx, (segBase + segTop) / 2, wz, ww, segTop - segBase, wd, upperColor)
      }
    }

    for (const gap of sorted) {
      if (gap.start > cursor) emitSegment(cursor, gap.start, yBase, yTop, dado)
      if (gap.sillY && gap.sillY > yBase) emitSegment(gap.start, gap.end, yBase, gap.sillY, dado)
      if (gap.headY < yTop) emitSegment(gap.start, gap.end, gap.headY, yTop, false)
      cursor = Math.max(cursor, gap.end)
    }
    if (cursor < to) emitSegment(cursor, to, yBase, yTop, dado)

    if (blueBandY !== null) {
      const len = to - from
      const cx = axis === 'x' ? (from + to) / 2 : fixed
      const cz = axis === 'x' ? fixed : (from + to) / 2
      addVisual(
        'box',
        'matte',
        cx,
        blueBandY,
        cz,
        axis === 'x' ? len : thickness + 0.05,
        0.16,
        axis === 'x' ? thickness + 0.05 : len,
        COLORS.blueBand,
      )
    }
  }

  const addWindow = ({ axis, fixed, center, width, sillY, topY, grille = true, glassColor = COLORS.glassTint, frameColor = COLORS.doorFrame }) => {
    const h = topY - sillY
    const ym = (sillY + topY) / 2
    const wx = axis === 'x' ? center : fixed
    const wz = axis === 'x' ? fixed : center
    // Frame
    for (const side of [-1, 1]) {
      const off = side * (width / 2 - 0.03)
      addVisual(
        'box',
        'matte',
        axis === 'x' ? wx + off : wx,
        ym,
        axis === 'x' ? wz : wz + off,
        axis === 'x' ? 0.06 : 0.14,
        h,
        axis === 'x' ? 0.14 : 0.06,
        frameColor,
      )
    }
    for (const py of [sillY + 0.03, topY - 0.03]) {
      addVisual('box', 'matte', wx, py, wz, axis === 'x' ? width : 0.14, 0.06, axis === 'x' ? 0.14 : width, frameColor)
    }
    // Glazing
    addVisual('box', 'glass', wx, ym, wz, axis === 'x' ? width - 0.08 : 0.04, h - 0.08, axis === 'x' ? 0.04 : width - 0.08, glassColor)
    if (grille === 'horizontal') {
      // Horizontal bars every 12 cm and a centre mullion, all in the frame colour.
      for (let y = sillY + 0.12; y < topY - 0.06; y += 0.12) {
        addVisual('box', 'matte', wx, y, wz, axis === 'x' ? width - 0.08 : 0.06, 0.018, axis === 'x' ? 0.06 : width - 0.08, frameColor)
      }
      addVisual('box', 'matte', wx, ym, wz, axis === 'x' ? 0.05 : 0.1, h - 0.06, axis === 'x' ? 0.1 : 0.05, frameColor)
    } else if (grille) {
      const bars = Math.max(2, Math.round(width / 0.34))
      for (let i = 1; i < bars; i++) {
        const offset = (i / bars - 0.5) * (width - 0.1)
        addVisual(
          'box',
          'matte',
          axis === 'x' ? wx + offset : wx,
          ym,
          axis === 'x' ? wz : wz + offset,
          axis === 'x' ? 0.022 : 0.08,
          h - 0.06,
          axis === 'x' ? 0.08 : 0.022,
          COLORS.grille,
        )
      }
      for (const frac of [-0.25, 0.25]) {
        addVisual(
          'box',
          'matte',
          wx,
          ym + h * frac,
          wz,
          axis === 'x' ? width - 0.06 : 0.08,
          0.022,
          axis === 'x' ? 0.08 : width - 0.06,
          COLORS.grille,
        )
      }
    }
  }

  const addDoorFrame = ({ axis, fixed, s0, s1, yBase, height = INTERIOR_DIMS.doorHeight, openLeaf = true, plaque = null }) => {
    const center = (s0 + s1) / 2
    const w = s1 - s0
    const wx = axis === 'x' ? center : fixed
    const wz = axis === 'x' ? fixed : center
    // Jambs & header
    for (const s of [s0 + 0.04, s1 - 0.04]) {
      addVisual(
        'box',
        'matte',
        axis === 'x' ? s : fixed,
        yBase + height / 2,
        axis === 'x' ? fixed : s,
        axis === 'x' ? 0.08 : 0.32,
        height,
        axis === 'x' ? 0.32 : 0.08,
        COLORS.doorFrame,
      )
    }
    addVisual(
      'box',
      'matte',
      wx,
      yBase + height - 0.04,
      wz,
      axis === 'x' ? w : 0.32,
      0.08,
      axis === 'x' ? 0.32 : w,
      COLORS.doorFrame,
    )
    if (openLeaf) {
      // Single open door leaf swung cleanly against the jamb inside the room/corridor
      const leafW = Math.min(1.02, w * 0.48)
      const leafH = height - 0.1
      const leafPos = s0 + 0.11
      addVisual(
        'box',
        'matte',
        axis === 'x' ? leafPos : fixed + (fixed < 0 ? -leafW / 2 : leafW / 2),
        yBase + leafH / 2,
        axis === 'x' ? fixed + (fixed < 0 ? -leafW / 2 : leafW / 2) : leafPos,
        axis === 'x' ? 0.05 : leafW,
        leafH,
        axis === 'x' ? leafW : 0.05,
        COLORS.doorWhite,
      )
    }
    if (plaque) {
      signs.push(plaque)
    }
  }

  const addPlantPot = (x, y, z, scale = 1) => {
    addSolidCylinder('matte', x, y + 0.24 * scale, z, 0.46 * scale, 0.48 * scale, COLORS.potTerracotta, { collide: true })
    addVisual('bush', 'matte', x, y + 0.66 * scale, z, 0.58 * scale, 0.58 * scale, 0.58 * scale, COLORS.foliageMid)
    addVisual('bush', 'matte', x + 0.1 * scale, y + 0.82 * scale, z - 0.06 * scale, 0.42 * scale, 0.44 * scale, 0.42 * scale, COLORS.foliageDark)
  }

  const addCeilingFan = (x, y, z, rod = COLORS.doorFrame) => {
    addVisual('cylinder', 'matte', x, y + 0.22, z, 0.06, 0.44, 0.06, rod)
    addVisual('cylinder', 'matte', x, y, z, 0.24, 0.1, 0.24, '#e6e8ea')
    fans.push({ x, y: y - 0.02, z, radius: 0.68 })
  }

  const addTubeLight = (x, y, z, yaw = 0) => {
    addVisual('box', 'matte', x, y + 0.03, z, 1.32, 0.04, 0.12, '#dde2e6', yaw)
    addVisual('emissive', 'emissive', x, y, z, 1.24, 0.035, 0.06, COLORS.fluorescent, yaw)
  }

  const addWallPlaque = (x, y, z, yaw, title, subtitle, w = 1.35, h = 0.72) => {
    const bx = x - Math.sin(yaw) * 0.025
    const bz = z - Math.cos(yaw) * 0.025
    const fx = x + Math.sin(yaw) * 0.02
    const fz = z + Math.cos(yaw) * 0.02
    addVisual('box', 'matte', bx, y, bz, w + 0.08, h + 0.08, 0.04, COLORS.darkMetal, yaw)
    signs.push({ x: fx, y, z: fz, w, h, yaw, title, subtitle, style: 'plaque' })
  }

  const addAcUnit = (x, y, z, yaw = 0) => {
    const dx = Math.sin(yaw), dz = Math.cos(yaw)
    addSolidBox('matte', x + dx * 0.22, y, z + dz * 0.22, 0.86, 0.56, 0.42, COLORS.acBody, { yaw, collide: true })
    addVisual('cylinder', 'matte', x + dx * 0.44 - dz * 0.14, y, z + dz * 0.44 + dx * 0.14, 0.38, 0.04, 0.38, COLORS.acFan, yaw, Math.PI / 2)
  }

  const addRailingRun = (x0, z0, x1, z1, yBase, height = 1.05, color = COLORS.darkMetal, postStep = 1.4, bars = 3) => {
    const dx = x1 - x0, dz = z1 - z0
    const len = Math.hypot(dx, dz)
    if (len < 0.05) return
    const yaw = Math.atan2(dx, dz)
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
    // Solid collision barrier for the entire railing run
    addCollider(cx, yBase + height / 2, cz, 0.12, height, len, yaw)
    // Square posts
    const posts = Math.max(2, Math.round(len / postStep) + 1)
    for (let i = 0; i < posts; i++) {
      const t = i / (posts - 1)
      addVisual('box', 'matte', x0 + dx * t, yBase + height / 2, z0 + dz * t, 0.06, height, 0.06, color, yaw)
    }
    // Top rail + horizontal bars
    addVisual('box', 'matte', cx, yBase + height - 0.03, cz, 0.075, 0.06, len, color, yaw)
    for (let b = 1; b <= bars; b++) {
      const by = yBase + (height * b) / (bars + 1.1)
      addVisual('box', 'matte', cx, by, cz, 0.04, 0.038, len, color, yaw)
    }
  }

  const addReceptionSofa = ({ x, z, w, d, h, color, facing }) => {
    const main = color === 'green' ? COLORS.sofaGreen : COLORS.sofaYellow
    const trim = color === 'green' ? COLORS.sofaGreenTrim : COLORS.sofaYellowTrim
    addCollider(x, h / 2, z, w, h, d, 0)
    // Plinth & chrome feet
    addVisual('box', 'matte', x, 0.08, z, w - 0.06, 0.1, d - 0.06, trim)
    addVisual('box', 'matte', x, 0.25, z, w - 0.02, 0.26, d - 0.02, main)
    if (facing === 'east' || facing === 'west') {
      const bx = x + (facing === 'east' ? -w / 2 + 0.12 : w / 2 - 0.12)
      addVisual('box', 'matte', bx, 0.59, z, 0.22, 0.5, d - 0.04, trim)
      for (const ez of [-d / 2 + 0.11, d / 2 - 0.11]) {
        addVisual('box', 'matte', x, 0.44, z + ez, w - 0.04, 0.36, 0.18, trim)
      }
      for (let i = -1; i <= 1; i++) {
        addVisual('box', 'matte', x + (facing === 'east' ? 0.08 : -0.08), 0.39, z + i * (d * 0.31), w - 0.24, 0.1, d * 0.29, main)
      }
    } else {
      const bz = z + (facing === 'south' ? -d / 2 + 0.12 : d / 2 - 0.12)
      addVisual('box', 'matte', x, 0.59, bz, w - 0.04, 0.5, 0.22, trim)
      for (const ex of [-w / 2 + 0.11, w / 2 - 0.11]) {
        addVisual('box', 'matte', x + ex, 0.44, z, 0.18, 0.36, d - 0.04, trim)
      }
      for (const sign of [-1, 1]) {
        addVisual('box', 'matte', x + sign * (w * 0.23), 0.39, z + (facing === 'south' ? 0.08 : -0.08), w * 0.44, 0.1, d - 0.24, main)
      }
    }
  }

  // A rounded tub sofa, channel-tufted, on gold legs (reception photos 08, 15):
  // seat, a back and arms of one height `h`, with rounded caps and corners.
  const addLoungeSofa = ({ x, z, w, d, h, color, facing }) => {
    const main = color === 'navy' ? COLORS.sofaNavy : COLORS.sofaOrange
    const trim = color === 'navy' ? COLORS.sofaNavyTrim : COLORS.sofaOrangeTrim
    addCollider(x, h / 2, z, w, h, d, 0)
    // Facing ±z only: f is +1 when the seat faces +z (south).
    const f = facing === 'south' ? 1 : -1
    const cap = 0.2, top = h - cap / 2
    const back = z - f * (d / 2 - 0.12)
    const seatTop = 0.44
    addVisual('box', 'matte', x, 0.18, z, w - 0.06, 0.1, d - 0.06, trim)
    addVisual('box', 'matte', x, (0.23 + seatTop) / 2, z + f * 0.05, w - 0.36, seatTop - 0.23, d - 0.26, main)
    // Back: a panel with a rounded top, wrapping round the corners.
    addVisual('box', 'matte', x, (0.23 + top) / 2, back, w - 0.24, top - 0.23, cap, main)
    addVisual('cylinder', 'matte', x, top, back, cap, w - 0.24, cap, main, 0, 0, Math.PI / 2)
    for (const side of [-1, 1]) {
      const ax = x + side * (w / 2 - cap / 2)
      addVisual('cylinder', 'matte', ax, (0.23 + top) / 2, back, cap, top - 0.23, cap, main)
      addVisual('bush', 'matte', ax, top, back, cap, cap, cap, main)
      // Arm: a slightly lower rounded roll forward from the back corner.
      addVisual('box', 'matte', ax, (0.23 + top - 0.08) / 2, z + f * 0.06, cap, top - 0.31, d - 0.3, main)
      addVisual('cylinder', 'matte', ax, top - 0.08, z + f * 0.06, cap, d - 0.3, cap, main, 0, Math.PI / 2)
    }
    // Vertical channel tufting on the back's inner face.
    const channels = Math.round((w - 0.3) / 0.075)
    for (let i = 1; i < channels; i++) addVisual('box', 'matte', x - (w - 0.3) / 2 + (i * (w - 0.3)) / channels, (seatTop + top) / 2, back + f * (cap / 2 + 0.004), 0.014, top - seatTop - 0.04, 0.008, trim)
    // Tapered gold legs.
    for (const lx of [-w / 2 + 0.12, w / 2 - 0.12]) {
      for (const lz of [-d / 2 + 0.12, d / 2 - 0.12]) addVisual('cylinder', 'matte', x + lx, 0.065, z + lz, 0.03, 0.13, 0.03, COLORS.goldLeg)
    }
  }

  // ===========================================================================
  // 1. GROUND FLOOR RECEPTION AREA, COUNSELLING HALL & CORRIDORS (y = 0)
  // ===========================================================================
  const { groundY, floorHeight, slabThickness, groundClearHeight, upperClearHeight, parapetTopY } = INTERIOR_DIMS
  const L1Y = floorHeight
  const L1SlabBase = floorHeight - slabThickness // 3.60

  // Ground corridor slabs
  for (const c of [CORRIDORS.south, CORRIDORS.north, CORRIDORS.west, CORRIDORS.east]) {
    addSlab('corridorFloor', c.x0, c.x1, c.z0, c.z1, -0.3, groundY, '#ffffff', { surface: true })
  }

  // Reddish-brown border strips along covered corridors (01:44-01:54)
  for (const bz of [10.16, 14.02]) {
    addVisual('box', 'matte', 0, 0.005, bz, 36, 0.01, 0.3, COLORS.floorBorder)
  }
  for (const bz of [-10.16, -13.84]) {
    addVisual('box', 'matte', 0, 0.005, bz, 36, 0.01, 0.3, COLORS.floorBorder)
  }
  for (const bx of [-17.84, -14.16, 14.16, 17.84]) {
    addVisual('box', 'matte', bx, 0.005, 0, 0.3, 0.01, 24, COLORS.floorBorder)
  }

  // Dividing Wall (z = 14.2) separating Reception Area from Courtyard South Corridor:
  // ONLY Left Path (west) & Right Path (east) connect through to the Courtyard corridors.
  const portals = getBlockBPortals()
  addWallRun({
    axis: 'x',
    fixed: CORRIDORS.south.z1,
    from: -18.0,
    to: 18.0,
    yBase: groundY,
    yTop: L1SlabBase,
    dado: true,
    openings: [
      { start: RECEPTION_AREA.leftPath.x0, end: RECEPTION_AREA.leftPath.x1, headY: 3.15 },
      { start: RECEPTION_AREA.rightPath.x0, end: RECEPTION_AREA.rightPath.x1, headY: 3.15 },
    ],
  })
  for (const wx of [-9.0, 8.2]) {
    addWindow({ axis: 'x', fixed: CORRIDORS.south.z1, center: wx, width: 2.6, sillY: 2.62, topY: 3.25, grille: true, glassColor: COLORS.glassDark })
  }
  // Archway frames & bidirectional directional signs at Left Path and Right Path
  for (const [cx, x0, x1, recTitle, recSub, corTitle, corSub] of [
    [-16.0, RECEPTION_AREA.leftPath.x0, RECEPTION_AREA.leftPath.x1, '← LEFT PATH', 'Covered Corridor · Courtyard · B017', '← RECEPTION', 'Main Entry & Counselling Hall'],
    [16.0, RECEPTION_AREA.rightPath.x0, RECEPTION_AREA.rightPath.x1, 'RIGHT PATH →', 'Courtyard · Staircase · B008 / B009', 'RECEPTION →', 'Main Entry & Counselling Hall'],
  ]) {
    addDoorFrame({ axis: 'x', fixed: CORRIDORS.south.z1, s0: x0, s1: x1, yBase: groundY, height: 3.15, openLeaf: false })
    signs.push({ x: cx, y: 2.86, z: CORRIDORS.south.z1 + 0.18, w: 2.8, h: 0.56, yaw: 0, title: recTitle, subtitle: recSub, style: 'room' })
    signs.push({ x: cx, y: 2.86, z: CORRIDORS.south.z1 - 0.18, w: 2.6, h: 0.52, yaw: Math.PI, title: corTitle, subtitle: corSub, style: 'room' })
  }

  // Reception Area floor, ceiling slab & roof parapet (z = 14.2..23.2, single-storey portico height)
  // Polished white marble in large tiles, no border strips (photos 14, 16).
  addSlab('lobbyFloor', RECEPTION_AREA.x0, RECEPTION_AREA.x1, RECEPTION_AREA.z0, RECEPTION_AREA.z1, -0.3, groundY, '#ffffff', { surface: true })
  addSlab('matte', RECEPTION_AREA.x0, RECEPTION_AREA.x1, RECEPTION_AREA.z0, RECEPTION_AREA.z1, L1SlabBase, L1Y, COLORS.wallWhite, { surface: false })
  addVisual('box', 'matte', 0, L1Y + 0.14, RECEPTION_AREA.z1 - 0.12, 36.2, 0.28, 0.24, COLORS.wallWhite)
  addVisual('box', 'matte', 0, L1Y + 0.08, RECEPTION_AREA.z1 + 0.02, 36.2, 0.12, 0.08, COLORS.blueBand)

  // Reception South Exterior Wall (z = 23.2) with twin portals (-4.35, +3.10) & glazed bays
  const southOpenings = [
    { start: -13.5, end: -8.5, headY: 2.65, sillY: 0.95 },
    ...portals.map((p) => ({
      start: p.interior.spawn.x - 1.55,
      end: p.interior.spawn.x + 1.55,
      headY: 2.65,
    })),
    // Two white-framed windows with horizontal bars over the coolers (photo 14).
    { start: 8.4, end: 10.55, headY: 2.65, sillY: 0.95 },
    { start: 11.05, end: 13.2, headY: 2.65, sillY: 0.95 },
  ]
  addWallRun({
    axis: 'x',
    fixed: RECEPTION_AREA.z1,
    from: RECEPTION_AREA.x0,
    to: RECEPTION_AREA.x1,
    yBase: groundY,
    yTop: L1SlabBase,
    dado: true,
    openings: southOpenings,
  })
  addWindow({ axis: 'x', fixed: RECEPTION_AREA.z1, center: -11.0, width: 5.0, sillY: 0.95, topY: 2.65, grille: true })
  for (const center of [9.475, 12.125]) addWindow({ axis: 'x', fixed: RECEPTION_AREA.z1, center, width: 2.15, sillY: 0.95, topY: 2.65, grille: 'horizontal', frameColor: '#f4f4f0' })

  // Entrance vestibules, open glazed doors, and exit thresholds at Reception South Wall
  for (const p of portals) {
    const cx = p.interior.spawn.x
    const zIn = RECEPTION_AREA.z1
    const zOut = zIn + 2.45
    // Vestibule floor & ceiling
    addSlab('corridorFloor', cx - 1.85, cx + 1.85, zIn, zOut, -0.3, groundY, '#ffffff')
    addSlab('matte', cx - 1.85, cx + 1.85, zIn, zOut, 2.75, L1SlabBase, COLORS.wallWhite, { surface: false })
    // Side walls of vestibule
    for (const side of [-1, 1]) {
      addSolidBox('marble', cx + side * 1.7, 0.625, (zIn + zOut) / 2, 0.24, 1.25, 2.45, '#ffffff')
      addSolidBox('matte', cx + side * 1.7, 2.0, (zIn + zOut) / 2, 0.24, 1.5, 2.45, COLORS.wallWhite)
    }
    // End glass exit barrier (translucent backdrop at back of vestibule + glowing exit sign)
    addSolidBox('glass', cx, 1.4, zOut + 0.08, 3.4, 2.8, 0.16, COLORS.glassDark)
    // Dark doorway frame & open glass door leaves
    addDoorFrame({ axis: 'x', fixed: zIn, s0: cx - 1.55, s1: cx + 1.55, yBase: groundY, height: 2.65, openLeaf: false })
    for (const side of [-1, 1]) {
      addVisual('box', 'glass', cx + side * 1.45, 1.22, zIn + 0.55, 0.06, 2.4, 0.96, COLORS.glassTint)
      addVisual('box', 'matte', cx + side * 1.45, 2.4, zIn + 0.55, 0.09, 0.07, 1.0, COLORS.doorFrame)
    }
    // Exit mat & illuminated exit sign facing north into Reception Area
    addVisual('box', 'matte', cx, 0.008, zIn + 1.25, 2.6, 0.012, 1.5, '#3b4248')
    signs.push({
      x: cx,
      y: 2.42,
      z: zIn - 0.18,
      w: 2.1,
      h: 0.42,
      yaw: Math.PI,
      title: `EXIT · ${p.label.toUpperCase()}`,
      subtitle: 'Step into vestibule to return to campus',
      style: 'exit',
    })
  }

  // Reception West Wall (x = -18.0) & East Wall (x = +18.0 with glass partition + Counselling Path doorway)
  addWallRun({
    axis: 'z',
    fixed: RECEPTION_AREA.x0,
    from: RECEPTION_AREA.z0,
    to: RECEPTION_AREA.z1,
    yBase: groundY,
    yTop: L1SlabBase,
    dado: true,
  })
  for (const wz of [16.5, 20.5]) {
    addWindow({ axis: 'z', fixed: RECEPTION_AREA.x0, center: wz, width: 2.1, sillY: 2.55, topY: 3.22, grille: true, glassColor: COLORS.glassDark })
  }

  addWallRun({
    axis: 'z',
    fixed: RECEPTION_AREA.x1,
    from: RECEPTION_AREA.z0,
    to: RECEPTION_AREA.z1,
    yBase: groundY,
    yTop: L1SlabBase,
    dado: true,
    openings: [
      { start: 14.7, end: 17.7, headY: 2.65, sillY: 1.0 }, // Interior white-framed glass partition window
      { start: COUNSELLING_PASSAGE.doorZ0, end: COUNSELLING_PASSAGE.doorZ1, headY: 2.85 },
    ],
  })
  addWindow({ axis: 'z', fixed: RECEPTION_AREA.x1, center: 16.2, width: 3.0, sillY: 1.0, topY: 2.65, grille: false, glassColor: COLORS.glassTint })
  addDoorFrame({
    axis: 'z',
    fixed: RECEPTION_AREA.x1,
    s0: COUNSELLING_PASSAGE.doorZ0,
    s1: COUNSELLING_PASSAGE.doorZ1,
    yBase: groundY,
    height: 2.85,
    openLeaf: false,
  })
  signs.push({
    x: RECEPTION_AREA.x1 - 0.18,
    y: 2.88,
    z: (COUNSELLING_PASSAGE.doorZ0 + COUNSELLING_PASSAGE.doorZ1) / 2,
    w: 2.6,
    h: 0.56,
    yaw: -Math.PI / 2,
    title: 'COUNSELLING HALL →',
    subtitle: 'Admissions & Student Counselling Wing',
    style: 'room',
  })

  // ---------------------------------------------------------------------------
  // Reception lobby (photos 07–16): green walls, coffered ceiling, curved desk,
  // lounge, column, glass office, glass doors to the corridors.
  // ---------------------------------------------------------------------------
  const R = RECEPTION_AREA
  const ceilY = R.ceilingY

  // Sage-green paint on the room side of every wall, over a white skirting.
  // (The walls are shared with the corridors, which keep their marble dado.)
  const paintRun = (axis, fixed, inward, from, to, gaps = []) => {
    const off = fixed + inward * 0.155
    let cursor = from
    const runs = []
    for (const g of [...gaps].sort((p, q) => p.start - q.start)) {
      if (g.start > cursor) runs.push([cursor, g.start, 0, ceilY])
      if (g.sillY) runs.push([g.start, g.end, 0, g.sillY])
      if (g.headY < ceilY) runs.push([g.start, g.end, g.headY, ceilY])
      cursor = Math.max(cursor, g.end)
    }
    if (cursor < to) runs.push([cursor, to, 0, ceilY])
    for (const [s0, s1, y0, y1] of runs) {
      const len = s1 - s0, c = (s0 + s1) / 2
      if (len < 0.02 || y1 - y0 < 0.02) continue
      const at = (y, h, depth, color) => addVisual('box', 'matte', axis === 'x' ? c : off + inward * depth / 2, y, axis === 'x' ? off + inward * depth / 2 : c, axis === 'x' ? len : depth, h, axis === 'x' ? depth : len, color)
      const paintBase = y0 === 0 ? 0.12 : y0
      at((paintBase + y1) / 2, y1 - paintBase, 0.02, COLORS.lobbyGreen)
      if (y0 === 0) at(0.06, 0.12, 0.035, COLORS.skirting)
    }
  }
  paintRun('x', R.z0, 1, R.x0, R.x1, [
    { start: R.leftPath.x0, end: R.leftPath.x1, headY: 3.15 },
    { start: R.rightPath.x0, end: R.rightPath.x1, headY: 3.15 },
    // The glass office front stands here instead of paint.
    { start: R.office.x0, end: R.office.x1, headY: 3.15 },
  ])
  paintRun('x', R.z1, -1, R.x0, R.x1, southOpenings)
  paintRun('z', R.x0, 1, R.z0, R.z1, [16.5, 20.5].map((wz) => ({ start: wz - 1.05, end: wz + 1.05, headY: 3.22, sillY: 2.55 })))
  paintRun('z', R.x1, -1, R.z0, R.z1, [
    { start: 14.7, end: 17.7, headY: 2.65, sillY: 1.0 },
    { start: COUNSELLING_PASSAGE.doorZ0, end: COUNSELLING_PASSAGE.doorZ1, headY: 2.85 },
  ])

  // White false ceiling with crown-moulded coffers, recessed downlights, a warm
  // cove over the desk and white ceiling fans.
  addVisual('box', 'matte', 0, ceilY + 0.03, (R.z0 + R.z1) / 2, R.x1 - R.x0, 0.06, R.z1 - R.z0, COLORS.ceilingWhite)
  const coffers = [
    { x0: -17.2, x1: -1.2, z0: 14.9, z1: 22.5 },
    { x0: 1.2, x1: 17.2, z0: 14.9, z1: 22.5, cove: true },
  ]
  for (const k of coffers) {
    const cx = (k.x0 + k.x1) / 2, cz = (k.z0 + k.z1) / 2, kw = k.x1 - k.x0, kd = k.z1 - k.z0
    // Dropped border beams with a stepped crown moulding (three small steps) on their inner edge.
    const steps = [[0.2, 0.3, 0.06, 0.14], [0.31, 0.22, 0.05, 0.08], [0.37, 0.15, 0.04, 0.05]]
    for (const z of [k.z0, k.z1]) {
      const sign = z === k.z0 ? 1 : -1
      addVisual('box', 'matte', cx, ceilY - 0.14, z, kw + 0.5, 0.28, 0.5, '#fafaf7')
      for (const [o, y, h, d] of steps) addVisual('box', 'matte', cx, ceilY - y, z + sign * o, kw + 0.1 - 2 * o, h, d, '#ecebe5')
    }
    for (const x of [k.x0, k.x1]) {
      const sign = x === k.x0 ? 1 : -1
      addVisual('box', 'matte', x, ceilY - 0.14, cz, 0.5, 0.28, kd + 0.5, '#fafaf7')
      for (const [o, y, h, d] of steps) addVisual('box', 'matte', x + sign * o, ceilY - y, cz, d, h, kd + 0.1 - 2 * o, '#ecebe5')
    }
    // A cross beam halves each coffer, as in the photos.
    addVisual('box', 'matte', cx, ceilY - 0.12, cz, 0.42, 0.24, kd, '#fafaf7')
    if (k.cove) {
      // Warm LED tucked in a recess just inside the beams.
      for (const z of [k.z0 + 0.3, k.z1 - 0.3]) addVisual('box', 'emissive', cx, ceilY - 0.015, z, kw - 0.7, 0.02, 0.05, COLORS.ledWarm)
      for (const x of [k.x0 + 0.3, k.x1 - 0.3]) addVisual('box', 'emissive', x, ceilY - 0.015, cz, 0.05, 0.02, kd - 0.7, COLORS.ledWarm)
    }
    // Recessed round downlights on a 2.2 m grid.
    for (let x = k.x0 + 1.4; x < k.x1 - 0.6; x += 2.2) {
      for (const z of [k.z0 + 1.6, cz + (cz - k.z0 > 2.4 ? 1.1 : 0), k.z1 - 1.6]) {
        if (Math.abs(x - cx) < 0.5) continue
        addVisual('cylinder', 'matte', x, ceilY - 0.005, z, 0.22, 0.015, 0.22, '#d9dad6')
        addVisual('cylinder', 'emissive', x, ceilY - 0.012, z, 0.15, 0.01, 0.15, '#fffdf4')
      }
    }
  }
  for (const [fx, fz] of [[-12.4, 18.7], [-5.6, 18.7], [5.2, 20.2]]) addCeilingFan(fx, ceilY - 0.42, fz, '#ecece8')

  // Structural pillars, white (photo 08).
  for (const [px, pz] of R.pillars) addSolidBox('matte', px, ceilY / 2, pz, 0.52, ceilY, 0.52, '#f6f5f1')

  // Fluted column with a rounded, leafy capital and a moulded base, ringed by
  // potted plants (photos 14, 16).
  {
    const { x: colX, z: colZ, r } = R.column
    addSolidCylinder('matte', colX, 0.12, colZ, r * 2 + 0.34, 0.24, '#f1efe9')
    addVisual('cylinder', 'matte', colX, 0.29, colZ, r * 2 + 0.16, 0.1, r * 2 + 0.16, '#f4f2ec')
    addSolidCylinder('matte', colX, ceilY / 2, colZ, r * 2, ceilY, '#f7f6f2')
    const flutes = 24
    for (let i = 0; i < flutes; i++) {
      const a = (i / flutes) * Math.PI * 2
      addVisual('box', 'matte', colX + Math.sin(a) * (r + 0.004), 1.66, colZ + Math.cos(a) * (r + 0.004), 0.03, 2.7, 0.022, '#e1dfd6', a)
    }
    // Capital: a ring of rounded acanthus-like lobes under a square abacus.
    addVisual('cylinder', 'matte', colX, ceilY - 0.42, colZ, r * 2 + 0.08, 0.1, r * 2 + 0.08, '#f1efe9')
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      addVisual('bush', 'matte', colX + Math.sin(a) * (r + 0.05), ceilY - 0.3, colZ + Math.cos(a) * (r + 0.05), 0.2, 0.18, 0.2, '#f3f1ea')
    }
    addVisual('box', 'matte', colX, ceilY - 0.13, colZ, r * 2 + 0.44, 0.16, r * 2 + 0.44, '#f4f2ec')
    for (let i = 0; i < 5; i++) {
      const a = 0.4 + (i / 5) * Math.PI * 2
      const px = colX + Math.sin(a) * 0.8, pz = colZ + Math.cos(a) * 0.8
      addPlantPot(px, groundY, pz, 0.62)
      // Taller, broader leaves than the standard pot.
      addVisual('bush', 'matte', px, 0.98, pz, 0.34, 0.5, 0.34, COLORS.foliageMid)
    }
  }

  // Curved reception desk: honey-brown vertical slats with warm LED strips at the
  // top and the foot and a cream top; a staff worktop behind carries the
  // monitors (photos 08, 16).
  {
    const d = R.desk
    const pieces = 9
    const span = (d.a1 - d.a0) / pieces
    for (let i = 0; i < pieces; i++) {
      const a = d.a0 + (i + 0.5) * span
      const chord = 2 * d.r * Math.sin(span / 2) + 0.02
      const mid = d.r - d.depth / 2
      const x = d.cx + Math.sin(a) * mid, z = d.cz + Math.cos(a) * mid
      const ox = Math.sin(a), oz = Math.cos(a)
      addSolidBox('matte', x, 0.5, z, chord, 1.0, d.depth, COLORS.deskHoney, { yaw: a })
      // Slats on the visitor face.
      for (let j = -2; j <= 2; j++) {
        const t = (j / 5) * chord
        addVisual('box', 'matte', x + ox * (d.depth / 2 + 0.01) + oz * t, 0.52, z + oz * (d.depth / 2 + 0.01) - ox * t, 0.05, 0.84, 0.03, COLORS.deskSlat, a)
      }
      addVisual('box', 'emissive', x + ox * (d.depth / 2 + 0.02), 0.06, z + oz * (d.depth / 2 + 0.02), chord, 0.035, 0.02, COLORS.ledWarm, a)
      addVisual('box', 'emissive', x + ox * (d.depth / 2 + 0.03), 0.97, z + oz * (d.depth / 2 + 0.03), chord, 0.03, 0.02, COLORS.ledWarm, a)
      addVisual('box', 'matte', x + ox * 0.04, 1.04, z + oz * 0.04, chord + 0.02, 0.06, d.depth + 0.12, COLORS.deskCream, a)
    }
    const wz = d.cz + d.r - d.depth - 0.36
    addSolidBox('matte', d.cx, 0.38, wz, 3.0, 0.76, 0.6, COLORS.deskCream)
    for (const mx of [-0.7, 0.9]) {
      addVisual('box', 'matte', d.cx + mx, 0.775, wz, 0.24, 0.02, 0.16, COLORS.darkMetal)
      addVisual('box', 'matte', d.cx + mx, 0.95, wz - 0.02, 0.05, 0.34, 0.04, COLORS.darkMetal)
      addVisual('box', 'matte', d.cx + mx, 1.26, wz + 0.02, 0.5, 0.32, 0.04, COLORS.darkMetal)
      addVisual('box', 'emissive', d.cx + mx, 1.26, wz + 0.045, 0.44, 0.26, 0.01, '#9cc4e6')
      addSolidBox('matte', d.cx + mx, 0.45, wz - 0.65, 0.5, 0.9, 0.5, COLORS.darkMetal)
    }
  }

  // Navy backdrop with the gold university panel, the NAAC badge and the three
  // accreditation blocks, framed by slatted wood pilasters and a slatted header
  // (photos 08, 16).
  {
    const { x0, x1 } = R.backdrop
    const bz = R.z0 + 0.2
    const cx = (x0 + x1) / 2, w = x1 - x0
    const top = ceilY - 0.32
    addSolidBox('matte', cx, top / 2, bz, w, top, 0.08, COLORS.navyPanel)
    for (const px of [x0 - 0.22, x1 + 0.22]) {
      addSolidBox('matte', px, top / 2, bz, 0.44, top, 0.14, COLORS.slatWood)
      for (let j = -1; j <= 1; j++) addVisual('box', 'matte', px + j * 0.12, top / 2, bz + 0.075, 0.04, top - 0.1, 0.02, COLORS.slatWoodDark)
    }
    addVisual('box', 'matte', cx, (top + ceilY) / 2, bz, w + 0.88, ceilY - top, 0.14, COLORS.slatWood)
    for (let j = 0; j < Math.round((w + 0.88) / 0.12); j++) addVisual('box', 'matte', x0 - 0.44 + 0.06 + j * 0.12, (top + ceilY) / 2, bz + 0.075, 0.035, ceilY - top - 0.04, 0.02, COLORS.slatWoodDark)
    addVisual('box', 'emissive', cx, top - 0.02, bz + 0.05, w, 0.03, 0.02, COLORS.ledWarm)
    signs.push({ x: cx - 0.55, y: 2.3, z: bz + 0.05, w: 3.4, h: 0.95, yaw: 0, title: 'INTEGRAL\nUNIVERSITY', subtitle: '', style: 'goldPanel' })
    signs.push({ x: x1 - 0.72, y: 2.3, z: bz + 0.05, w: 0.95, h: 0.95, yaw: 0, title: 'A+', subtitle: 'ACCREDITED BY NAAC', style: 'brandSmall' })
    signs.push({ x: cx, y: 1.32, z: bz + 0.05, w: w - 0.4, h: 0.82, yaw: 0, title: 'NABH|NABL|ICAR', subtitle: '820 BEDDED HOSPITAL|LABS|', style: 'brandStrip' })
  }

  // Glass-walled office front on the north wall: brown mullions, a transom and
  // a dark room behind the glass, with chairs and a desk (photos 07, 15).
  {
    const { x0, x1 } = R.office
    const cx = (x0 + x1) / 2, w = x1 - x0
    const back = R.z0 + 0.15, glass = R.z0 + 0.3
    addVisual('box', 'matte', cx, 1.6, back, w, 3.1, 0.02, '#46555a')
    addVisual('box', 'matte', cx, 0.38, back + 0.07, w - 0.4, 0.76, 0.1, '#3a3330')
    for (const ox of [x0 + 1.3, x0 + 3.1, x1 - 1.6]) {
      addVisual('box', 'matte', ox, 0.5, glass - 0.08, 0.5, 0.08, 0.04, '#24292c')
      addVisual('box', 'matte', ox, 0.78, glass - 0.1, 0.48, 0.5, 0.03, '#24292c')
    }
    addVisual('box', 'glass', cx, 1.6, glass, w, 3.1, 0.03, '#a9c8c2')
    const bays = Math.round(w / 1.25)
    for (let i = 0; i <= bays; i++) addVisual('box', 'matte', x0 + (i * w) / bays, 1.6, glass + 0.02, 0.07, 3.1, 0.07, COLORS.portalWood)
    for (const y of [0.08, 2.35, 3.12]) addVisual('box', 'matte', cx, y, glass + 0.02, w + 0.07, 0.08, 0.07, COLORS.portalWood)
  }

  // Frameless glass doors with long brass pull bars in brown wood portals at the
  // Left and Right Paths, leaves swung open into the lobby against the jambs
  // (photos 07, 09). Each leaf blocks like a thin wall; the lanes at x = ±16 stay clear.
  for (const p of [R.leftPath, R.rightPath]) {
    const cx = (p.x0 + p.x1) / 2, w = p.x1 - p.x0
    const fz = R.z0 + 0.2
    for (const jx of [p.x0 - 0.12, p.x1 + 0.12]) addVisual('box', 'matte', jx, 1.66, fz, 0.24, 3.32, 0.12, COLORS.portalWood)
    addVisual('box', 'matte', cx, 3.27, fz, w + 0.48, 0.2, 0.12, COLORS.portalWood)
    for (const side of [-1, 1]) {
      const hinge = side < 0 ? p.x0 + 0.06 : p.x1 - 0.06
      const leaf = w / 2 - 0.1
      const lx = hinge, lz = fz + 0.08 + leaf / 2
      // Floor to just under the header, as photographed.
      addVisual('box', 'glass', lx, 1.58, lz, 0.03, 3.08, leaf, '#c4ddd7')
      addCollider(lx, 1.55, lz, 0.05, 3.0, leaf)
      addVisual('box', 'matte', lx, 0.06, lz - leaf / 2 + 0.03, 0.06, 0.06, 0.06, '#b9b9b0')
      addVisual('box', 'matte', lx, 3.08, lz - leaf / 2 + 0.03, 0.06, 0.06, 0.06, '#b9b9b0')
      // Two brass pull bars, one each side of the glass, near the free edge.
      for (const face of [-1, 1]) {
        addVisual('cylinder', 'matte', lx + face * 0.06, 1.15, lz + leaf / 2 - 0.16, 0.035, 1.7, 0.035, COLORS.brass)
        for (const by of [0.42, 1.88]) addVisual('box', 'matte', lx + face * 0.035, by, lz + leaf / 2 - 0.16, 0.06, 0.03, 0.03, COLORS.brass)
      }
      // Frosted X manifestation.
      for (const tilt of [-0.55, 0.55]) addVisual('box', 'matte', lx + 0.018, 1.05, lz, 0.004, 1.1, 0.025, '#eef2f0', 0, tilt)
    }
  }

  // Lounge: rounded channel-tufted sofas on gold legs (photos 08, 15, 16).
  for (const sofa of R.sofas) addLoungeSofa(sofa)
  for (const t of R.coffeeTables) {
    addCollider(t.x, t.h / 2, t.z, t.w, t.h, t.d)
    for (const side of [-1, 1]) {
      addVisual('box', 'matte', t.x + side * (t.w / 2 - 0.06), t.h / 2, t.z, 0.12, t.h, t.d, COLORS.walnut)
      // The white band runs across each walnut end panel.
      addVisual('box', 'matte', t.x + side * (t.w / 2 + 0.002), t.h * 0.34, t.z, 0.01, 0.05, t.d + 0.004, '#f2f1ec')
    }
    addVisual('box', 'matte', t.x, t.h * 0.3, t.z, t.w - 0.2, 0.04, t.d - 0.06, COLORS.walnut)
    addVisual('box', 'glass', t.x, t.h - 0.02, t.z, t.w - 0.06, 0.03, t.d - 0.04, '#bcd3d4')
  }
  // Mostly white flower sprays among broad leaves, with pink, yellow, red and
  // purple accents, at varied heights.
  const accents = ['#eaa6c0', '#f3cf43', '#e2553e', '#9c3f90']
  for (const pl of R.planters) {
    addSolidBox('matte', pl.x, pl.h / 2, pl.z, pl.w, pl.h, pl.d, COLORS.slatWood)
    const slats = Math.round(pl.w / 0.09)
    for (const face of [-1, 1]) {
      for (let i = 1; i < slats; i += 2) addVisual('box', 'matte', pl.x - pl.w / 2 + (i * pl.w) / slats, pl.h / 2, pl.z + face * (pl.d / 2 + 0.005), 0.035, pl.h - 0.04, 0.012, COLORS.slatWoodDark)
    }
    const tufts = Math.max(3, Math.round(pl.w / 0.32))
    for (let i = 0; i < tufts; i++) {
      const fx = pl.x - pl.w / 2 + ((i + 0.5) * pl.w) / tufts
      const j = ((i * 37) % 11) / 11 - 0.5
      const lift = ((i * 53) % 7) / 7
      // Broad leaves: flattened, tilted plates.
      addVisual('box', 'matte', fx, pl.h + 0.16, pl.z + j * 0.12, 0.34, 0.02, 0.16, i % 2 ? COLORS.foliageMid : '#4f8a45', i, 0.5 + j, 0.3)
      addVisual('bush', 'matte', fx, pl.h + 0.12, pl.z, 0.36, 0.22, 0.34, '#3f6f3b')
      // A white spray, sometimes two, and every fourth an accent bloom.
      addVisual('bush', 'matte', fx + 0.06, pl.h + 0.3 + lift * 0.22, pl.z - j * 0.1, 0.22, 0.2 + lift * 0.1, 0.2, '#f5f2ea')
      if (i % 2 === 0) addVisual('bush', 'matte', fx - 0.1, pl.h + 0.24 + lift * 0.12, pl.z + 0.08, 0.16, 0.15, 0.16, '#fbf6e6')
      if (i % 4 === 1) addVisual('bush', 'matte', fx + 0.12, pl.h + 0.26 + lift * 0.16, pl.z + 0.05, 0.17, 0.16, 0.17, accents[(i >> 2) % accents.length])
    }
  }

  // The AI@INTEGRAL standee beside the pillar (photo 08).
  {
    const { x, z, yaw } = R.standee
    const dx = Math.sin(yaw), dz = Math.cos(yaw)
    addVisual('box', 'matte', x - dx * 0.03, 1.05, z - dz * 0.03, 0.88, 1.9, 0.03, '#2a2d31', yaw)
    addCollider(x, 0.95, z, 0.9, 1.9, 0.35, yaw)
    for (const side of [-1, 1]) addVisual('box', 'matte', x + dz * side * 0.4 - dx * 0.18, 0.04, z - dx * side * 0.4 - dz * 0.18, 0.04, 0.04, 0.5, '#3a3c3f', yaw)
    signs.push({ x: x + dx * 0.001, y: 1.05, z: z + dz * 0.001, w: 0.84, h: 1.86, yaw, title: 'AI@INTEGRAL', subtitle: 'IUCARE', style: 'standee' })
  }

  // South wall, east of the entrance (photo 14): two slatted wood portals on two
  // shallow steps, the left with closed slatted doors, the right an open dark
  // doorway, slatted panels above both; then a water dispenser, a bin and two
  // air coolers under the windows.
  {
    const { x0, x1 } = R.portals
    const wallZ = R.z1 - 0.14
    const cx = (x0 + x1) / 2, w = x1 - x0
    addSolidBox('matte', cx, 0.04, wallZ - 0.35, w + 0.5, 0.08, 0.7, '#e9e7e1')
    addSolidBox('matte', cx, 0.12, wallZ - 0.2, w + 0.3, 0.08, 0.4, '#e4e2dc')
    for (const [y, depth, len] of [[0.08, 0.7, w + 0.5], [0.16, 0.4, w + 0.3]]) addVisual('box', 'matte', cx, y + 0.003, wallZ - depth, len, 0.006, 0.03, '#8d8a83')
    const unit = w / 2, doorTop = 2.35
    for (let u = 0; u < 2; u++) {
      const ux = x0 + unit * (u + 0.5)
      // Slatted surround: pilasters and a header panel up to the ceiling.
      for (const side of [-1, 1]) addSolidBox('matte', ux + side * (unit / 2 - 0.09), (doorTop + 0.16) / 2 + 0.04, wallZ - 0.09, 0.18, doorTop - 0.08, 0.18, COLORS.slatWood)
      addVisual('box', 'matte', ux, (doorTop + ceilY) / 2 + 0.08, wallZ - 0.09, unit, ceilY - doorTop - 0.16, 0.18, COLORS.slatWood)
      for (let j = 0; j < Math.round(unit / 0.11); j++) addVisual('box', 'matte', ux - unit / 2 + 0.055 + j * 0.11, (doorTop + ceilY) / 2 + 0.08, wallZ - 0.19, 0.035, ceilY - doorTop - 0.2, 0.02, COLORS.slatWoodDark)
      if (u === 0) {
        // Closed double doors of vertical slats with long pulls.
        for (const side of [-1, 1]) {
          const lx = ux + side * (unit / 4 - 0.045)
          addSolidBox('matte', lx, 0.16 + (doorTop - 0.16) / 2, wallZ - 0.05, unit / 2 - 0.2, doorTop - 0.16, 0.06, COLORS.slatWood)
          for (let j = -2; j <= 2; j++) addVisual('box', 'matte', lx + j * 0.1, 0.16 + (doorTop - 0.16) / 2, wallZ - 0.085, 0.03, doorTop - 0.24, 0.015, COLORS.slatWoodDark)
          addVisual('box', 'matte', ux + side * 0.06, 1.2, wallZ - 0.1, 0.025, 0.9, 0.025, '#7c5a3c')
        }
      } else {
        // An open doorway onto a dark lift lobby (the wall behind stays solid).
        // In front of the wall paint, set back between the slatted pilasters.
        addVisual('box', 'matte', ux, 0.16 + (doorTop - 0.16) / 2, wallZ - 0.06, unit - 0.36, doorTop - 0.16, 0.02, '#16191c')
        addCollider(ux, 1.2, wallZ - 0.06, unit - 0.36, 2.4, 0.1)
      }
    }
    const dx = x1 + 0.55, dz = R.z1 - 0.4
    addSolidBox('matte', dx, 0.5, dz, 0.36, 1.0, 0.36, '#f3f4f2')
    addVisual('box', 'matte', dx, 1.1, dz, 0.34, 0.2, 0.34, '#1f2225')
    addVisual('box', 'matte', dx, 0.8, dz - 0.19, 0.22, 0.1, 0.02, '#2b2f33')
    addSolidBox('matte', x1 + 1.05, 0.3, R.z1 - 0.38, 0.4, 0.6, 0.4, '#2f62b5')
    addVisual('box', 'matte', x1 + 1.05, 0.62, R.z1 - 0.38, 0.43, 0.05, 0.43, '#2a58a3')
    for (const cx2 of R.coolers) {
      const cz = R.z1 - 0.43
      addSolidBox('matte', cx2, 0.68, cz, 1.0, 1.3, 0.56, COLORS.coolerBlack)
      // Radial grille: concentric rings and spokes on the front.
      // Discs stacked forward, largest at the back, in alternating shades: they read as rings.
      ;[0.72, 0.6, 0.48, 0.36, 0.24, 0.12].forEach((ring, k) => addVisual('cylinder', 'matte', cx2, 0.72, cz - 0.285 - k * 0.004, ring, 0.004, ring, k === 5 ? '#6e757b' : k % 2 ? '#2a2e32' : '#454b51', 0, Math.PI / 2))
      for (let g = 0; g < 4; g++) addVisual('box', 'matte', cx2, 0.72, cz - 0.3, 0.7, 0.014, 0.012, '#5b6166', 0, 0, (g * Math.PI) / 4)
      addVisual('box', 'matte', cx2, 1.24, cz - 0.15, 0.5, 0.03, 0.2, '#383d42')
      for (const kx of [-0.12, 0.12]) addVisual('cylinder', 'matte', cx2 + kx, 1.26, cz - 0.15, 0.05, 0.03, 0.05, '#c9ced2')
      for (const wx of [-0.38, 0.38]) addVisual('cylinder', 'matte', cx2 + wx, 0.04, cz, 0.08, 0.08, 0.08, '#111315')
    }
    addPlantPot(R.coolers[1] + 1.5, groundY, R.z1 - 0.42, 0.7)
  }
  for (const [px, pz] of [[-13.5, 22.78], [-6.1, 22.78]]) addPlantPot(px, groundY, pz, 0.8)

  // The maroon direction sign facing anyone coming through the Left Path doors (photo 11).
  addVisual('box', 'matte', CORRIDORS.west.x0 + 0.17, 2.0, 12.4, 0.03, 0.66, 2.28, '#1c1412')
  signs.push({ x: CORRIDORS.west.x0 + 0.19, y: 2.0, z: 12.4, w: 2.2, h: 0.6, yaw: Math.PI / 2, title: 'IQAC  |  Bosch Centre  |  IUCAT', subtitle: 'Department of Computer Application\nDepartment of Electrical Engineering', style: 'maroon' })

  // Counselling Hall Connecting Passage (x = 18.0..22.8, z = 17.8..21.8)
  addSlab('corridorFloor', COUNSELLING_PASSAGE.x0, COUNSELLING_PASSAGE.x1, COUNSELLING_PASSAGE.z0, COUNSELLING_PASSAGE.z1, -0.3, groundY, '#ffffff', { surface: true })
  addSlab('matte', COUNSELLING_PASSAGE.x0, COUNSELLING_PASSAGE.x1, COUNSELLING_PASSAGE.z0, COUNSELLING_PASSAGE.z1, L1SlabBase, L1Y, COLORS.wallWhite, { surface: false })
  for (const bz of [COUNSELLING_PASSAGE.z0 + 0.16, COUNSELLING_PASSAGE.z1 - 0.16]) {
    addVisual('box', 'matte', (COUNSELLING_PASSAGE.x0 + COUNSELLING_PASSAGE.x1) / 2, 0.005, bz, COUNSELLING_PASSAGE.x1 - COUNSELLING_PASSAGE.x0, 0.01, 0.24, COLORS.floorBorder)
  }
  for (const wallZ of [COUNSELLING_PASSAGE.z0, COUNSELLING_PASSAGE.z1]) {
    addWallRun({ axis: 'x', fixed: wallZ, from: COUNSELLING_PASSAGE.x0, to: COUNSELLING_PASSAGE.x1, yBase: groundY, yTop: L1SlabBase, dado: true })
  }
  addWallPlaque((COUNSELLING_PASSAGE.x0 + COUNSELLING_PASSAGE.x1) / 2, 1.95, COUNSELLING_PASSAGE.z0 + 0.18, 0, 'COUNSELLING WING', 'Admissions · Academic Guidance · Scholarships', 2.4, 0.82)
  addTubeLight((COUNSELLING_PASSAGE.x0 + COUNSELLING_PASSAGE.x1) / 2, L1SlabBase - 0.04, 19.8)

  // Counselling Hall (x = 22.8..33.2, z = 14.5..24.2)
  const ch = COUNSELLING_HALL
  const chCx = (ch.x0 + ch.x1) / 2
  const chCz = (ch.z0 + ch.z1) / 2
  addSlab('corridorFloor', ch.x0, ch.x1, ch.z0, ch.z1, -0.3, groundY, '#ffffff', { surface: true })
  addSlab('matte', ch.x0, ch.x1, ch.z0, ch.z1, L1SlabBase, L1Y, COLORS.wallWhite, { surface: false })
  addVisual('box', 'matte', chCx, 0.005, ch.z0 + 0.18, ch.x1 - ch.x0 - 0.2, 0.01, 0.24, COLORS.floorBorder)
  addVisual('box', 'matte', chCx, 0.005, ch.z1 - 0.18, ch.x1 - ch.x0 - 0.2, 0.01, 0.24, COLORS.floorBorder)
  addWallRun({
    axis: 'z',
    fixed: ch.x0,
    from: ch.z0,
    to: ch.z1,
    yBase: groundY,
    yTop: L1SlabBase,
    dado: true,
    openings: [{ start: ch.doorZ0, end: ch.doorZ1, headY: 2.85 }],
  })
  addDoorFrame({
    axis: 'z',
    fixed: ch.x0,
    s0: ch.doorZ0,
    s1: ch.doorZ1,
    yBase: groundY,
    height: 2.85,
    openLeaf: false,
    plaque: { x: ch.x0 - 0.18, y: 2.88, z: 19.8, w: 2.6, h: 0.56, yaw: -Math.PI / 2, title: 'COUNSELLING HALL', subtitle: 'Please Enter for Admissions & Guidance', style: 'room' },
  })
  addWallRun({
    axis: 'z',
    fixed: ch.x1,
    from: ch.z0,
    to: ch.z1,
    yBase: groundY,
    yTop: L1SlabBase,
    dado: true,
    openings: [
      { start: 15.6, end: 17.8, headY: 2.65, sillY: 1.0 },
      { start: 21.0, end: 23.2, headY: 2.65, sillY: 1.0 },
    ],
  })
  addWindow({ axis: 'z', fixed: ch.x1, center: 16.7, width: 2.2, sillY: 1.0, topY: 2.65, grille: true })
  addWindow({ axis: 'z', fixed: ch.x1, center: 22.1, width: 2.2, sillY: 1.0, topY: 2.65, grille: true })
  addWallPlaque(ch.x1 - 0.18, 2.02, 19.4, -Math.PI / 2, 'ADMISSION & COUNSELLING HALL', 'Integral University · Academic Block B', 2.8, 0.92)
  addWallRun({
    axis: 'x',
    fixed: ch.z0,
    from: ch.x0,
    to: ch.x1,
    yBase: groundY,
    yTop: L1SlabBase,
    dado: true,
    openings: [{ start: 26.8, end: 29.6, headY: 3.15, sillY: 2.45 }],
  })
  addWindow({ axis: 'x', fixed: ch.z0, center: 28.2, width: 2.8, sillY: 2.45, topY: 3.15, grille: true, glassColor: COLORS.glassDark })
  addWallRun({
    axis: 'x',
    fixed: ch.z1,
    from: ch.x0,
    to: ch.x1,
    yBase: groundY,
    yTop: L1SlabBase,
    dado: true,
    openings: [{ start: 24.4, end: 31.6, headY: 2.65, sillY: 1.0 }],
  })
  addWindow({ axis: 'x', fixed: ch.z1, center: 26.1, width: 3.2, sillY: 1.0, topY: 2.65, grille: true })
  addWindow({ axis: 'x', fixed: ch.z1, center: 29.9, width: 3.2, sillY: 1.0, topY: 2.65, grille: true })

  // Counselling Hall furniture: waiting sofas (north bay) & 4 counselling desks flanking central aisle
  addReceptionSofa({ x: 25.4, z: 15.25, w: 2.0, d: 0.86, h: 0.84, color: 'green', facing: 'south' })
  addReceptionSofa({ x: 29.8, z: 15.25, w: 2.0, d: 0.86, h: 0.84, color: 'yellow', facing: 'south' })
  for (const dx of [25.8, 30.0]) {
    for (const dz of [17.4, 21.8]) {
      addSolidBox('matte', dx, 0.38, dz, 1.9, 0.76, 0.85, COLORS.woodDesk)
      addVisual('box', 'glass', dx, 0.94, dz, 1.85, 0.36, 0.04, COLORS.glassTint)
      addVisual('box', 'matte', dx + 0.45, 0.98, dz - 0.14, 0.48, 0.34, 0.05, COLORS.darkMetal)
      addVisual('box', 'emissive', dx + 0.45, 0.98, dz - 0.11, 0.42, 0.28, 0.02, '#80b8e8')
      addSolidBox('matte', dx, 0.25, dz - 0.72, 0.46, 0.5, 0.46, COLORS.plasticChair)
      addSolidBox('matte', dx - 0.45, 0.24, dz + 0.72, 0.44, 0.48, 0.44, COLORS.darkMetal)
      addSolidBox('matte', dx + 0.45, 0.24, dz + 0.72, 0.44, 0.48, 0.44, COLORS.darkMetal)
    }
  }
  addPlantPot(32.5, groundY, 15.2, 0.85)
  addPlantPot(32.5, groundY, 23.4, 0.85)
  for (const fx of [25.6, 30.4]) {
    for (const fz of [17.2, 21.6]) {
      addCeilingFan(fx, L1SlabBase - 0.44, fz)
    }
    addTubeLight(fx, L1SlabBase - 0.04, 19.35)
  }

  // Institutional plaques on Courtyard Corridor South Wall (z = 14.01, between Left & Right Paths)
  addWallPlaque(-7.5, 1.95, 14.01, Math.PI, 'ACADEMIC BLOCK B', 'Integral University · Lucknow', 2.2, 0.86)
  addWallPlaque(0.0, 1.95, 14.01, Math.PI, 'FLOOR DIRECTORY', 'Ground: Reception, Counselling, B008, B009, B017 · L1: B115, B117, B139', 2.6, 0.86)
  addWallPlaque(7.5, 1.95, 14.01, Math.PI, 'COURTYARD STAIR', 'To Elevated Gallery & Lecture Halls ↑', 2.1, 0.86)

  // Corridor ceiling lights on Ground Floor
  for (const lx of [-12, -4, 4, 12]) {
    addTubeLight(lx, L1SlabBase - 0.04, 12.1)
    addTubeLight(lx, L1SlabBase - 0.04, -12.0)
  }
  for (const lz of [-8, 0, 8]) {
    addTubeLight(-16.0, L1SlabBase - 0.04, lz, Math.PI / 2)
    addTubeLight(16.0, L1SlabBase - 0.04, lz, Math.PI / 2)
  }

  // Potted plants along ground corridors (away from Left/Right path arches & doorways)
  for (const [px, pz] of [[-13.0, 13.5], [-8.2, 13.5], [0.0, 13.5], [7.2, 13.5], [13.0, 13.5], [-17.3, -7.5], [-17.3, 8.2], [-10.0, -13.4], [0.0, -13.4], [10.0, -13.4]]) {
    addPlantPot(px, groundY, pz, 0.85)
  }

  // Ground North Wall (z = -14.0) with high-level ventilation windows & framed boards
  addWallRun({
    axis: 'x',
    fixed: CORRIDORS.north.z0,
    from: -18.0,
    to: 18.0,
    yBase: groundY,
    yTop: L1SlabBase,
    dado: true,
  })
  for (const wx of [-12.5, -5.5, 1.5, 8.5, 14.0]) {
    addWindow({ axis: 'x', fixed: CORRIDORS.north.z0, center: wx, width: 2.4, sillY: 2.65, topY: 3.3, grille: true, glassColor: COLORS.glassDark })
  }
  addWallPlaque(-9.0, 1.95, -13.82, 0, 'CSE & COMPUTER APPLICATIONS', 'Smart Classrooms & Laboratories · First Floor', 2.3, 0.84)
  addWallPlaque(5.0, 1.95, -13.82, 0, 'DEPARTMENT NOTICE BOARD', 'Academic Timetable & Examination Notices', 2.3, 0.84)

  // Ground West Wall (x = -18.0) with opening to B017
  addWallRun({
    axis: 'z',
    fixed: CORRIDORS.west.x0,
    from: -14.0,
    to: 14.2,
    yBase: groundY,
    yTop: L1SlabBase,
    dado: true,
    openings: [{ start: SECONDARY_ROOMS.B017.door.z0, end: SECONDARY_ROOMS.B017.door.z1, headY: INTERIOR_DIMS.doorHeight }],
  })
  addDoorFrame({
    axis: 'z',
    fixed: -18.0,
    s0: SECONDARY_ROOMS.B017.door.z0,
    s1: SECONDARY_ROOMS.B017.door.z1,
    yBase: groundY,
    plaque: { x: -17.81, y: 2.0, z: 1.55, w: 0.95, h: 0.42, yaw: Math.PI / 2, title: 'B017', subtitle: 'Smart Classroom', style: 'room' },
  })
  for (const wz of [-9.5, -4.5]) {
    addWindow({ axis: 'z', fixed: -18.0, center: wz, width: 2.2, sillY: 2.65, topY: 3.3, grille: true, glassColor: COLORS.glassDark })
  }

  // Ground East Wall (x = +18.0) with openings to B008 & B009
  addWallRun({
    axis: 'z',
    fixed: CORRIDORS.east.x1,
    from: -14.0,
    to: 14.2,
    yBase: groundY,
    yTop: L1SlabBase,
    dado: true,
    openings: [
      { start: SECONDARY_ROOMS.B008.door.z0, end: SECONDARY_ROOMS.B008.door.z1, headY: INTERIOR_DIMS.doorHeight },
      { start: SECONDARY_ROOMS.B009.door.z0, end: SECONDARY_ROOMS.B009.door.z1, headY: INTERIOR_DIMS.doorHeight },
    ],
  })
  addDoorFrame({
    axis: 'z',
    fixed: 18.0,
    s0: SECONDARY_ROOMS.B008.door.z0,
    s1: SECONDARY_ROOMS.B008.door.z1,
    yBase: groundY,
    plaque: { x: 17.81, y: 2.0, z: -8.0, w: 0.95, h: 0.42, yaw: -Math.PI / 2, title: 'B008', subtitle: 'Classroom', style: 'room' },
  })
  addDoorFrame({
    axis: 'z',
    fixed: 18.0,
    s0: SECONDARY_ROOMS.B009.door.z0,
    s1: SECONDARY_ROOMS.B009.door.z1,
    yBase: groundY,
    plaque: { x: 17.81, y: 2.0, z: 1.45, w: 0.95, h: 0.42, yaw: -Math.PI / 2, title: 'B009', subtitle: 'Classroom', style: 'room' },
  })

  // Ground-floor courtyard-facing colonnades (white columns + overhead fascia beam)
  const southCols = [-13.8, -8.8, -1.2, 6.6, 10.2]
  for (const cx of southCols) addSolidBox('matte', cx, L1SlabBase / 2, 10.0, 0.5, L1SlabBase, 0.5, COLORS.wallWhite)
  for (const cx of [-13.8, -9.2, -4.6, 0, 4.6, 9.2, 13.8]) addSolidBox('matte', cx, L1SlabBase / 2, -10.0, 0.5, L1SlabBase, 0.5, COLORS.wallWhite)
  for (const cz of [-5.0, 0.0, 5.0]) {
    addSolidBox('matte', -14.0, L1SlabBase / 2, cz, 0.5, L1SlabBase, 0.5, COLORS.wallWhite)
  }
  for (const cz of [-5.0, 8.5]) {
    addSolidBox('matte', 14.0, L1SlabBase / 2, cz, 0.5, L1SlabBase, 0.5, COLORS.wallWhite)
  }

  // ===========================================================================
  // 2. CENTRAL OPEN-AIR COURTYARD & RIGHT-SIDE STAIRCASE (01:56-02:14)
  // ===========================================================================
  const { court, palms, planters } = COURTYARD_BOUNDS
  addSlab('courtyardPave', COURTYARD_BOUNDS.x0, COURTYARD_BOUNDS.x1, COURTYARD_BOUNDS.z0, COURTYARD_BOUNDS.z1, -0.3, groundY, COLORS.courtyardPave)
  // Blue sports court with white painted playing lines
  addSlab('court', court.x0, court.x1, court.z0, court.z1, -0.02, court.y, '#ffffff', { surface: true })

  // Courtyard palms
  for (const [px, pz, h] of palms) {
    addSolidBox('matte', px, 0.22, pz, 1.15, 0.44, 1.15, COLORS.wallCream)
    addSolidCylinder('matte', px, h * 0.45, pz, 0.42, h * 0.9, COLORS.trunkBrown)
    addVisual('bush', 'matte', px, h * 0.9, pz, 2.8, 1.5, 2.8, COLORS.foliageMid)
    addVisual('bush', 'matte', px + 0.3, h * 0.96, pz - 0.2, 2.0, 1.1, 2.0, COLORS.foliageDark)
  }
  for (const [px, pz] of planters) {
    addPlantPot(px, groundY, pz, 0.95)
  }

  // Right-side (East) Courtyard Staircase: blue treads, light stringer base, dark railings
  const stairWidth = COURTYARD_STAIR.x1 - COURTYARD_STAIR.x0
  const stairCX = (COURTYARD_STAIR.x0 + COURTYARD_STAIR.x1) / 2
  const addStairFlight = ({ zStart, zEnd, steps, yFrom, yTo }) => {
    const dz = (zEnd - zStart) / steps
    const dy = (yTo - yFrom) / steps
    for (let i = 0; i < steps; i++) {
      const top = yFrom + (i + 1) * dy
      const zCenter = zStart + (i + 0.5) * dz
      // Solid riser structure down to floor (or sloping soffit) so player cannot walk under low headroom
      addSolidBox('matte', stairCX, top / 2, zCenter, stairWidth, top, Math.abs(dz) + 0.02, COLORS.stairSide, { surface: true })
      addVisual('box', 'matte', stairCX, top - 0.02, zCenter, stairWidth - 0.08, 0.045, Math.abs(dz) - 0.02, COLORS.stairTread)
    }
  }
  addStairFlight(COURTYARD_STAIR.lowerFlight)
  // Mid landing
  addSlab('matte', COURTYARD_STAIR.x0, COURTYARD_STAIR.x1, COURTYARD_STAIR.midLanding.z0, COURTYARD_STAIR.midLanding.z1, 0, COURTYARD_STAIR.midLanding.y, COLORS.stairSide)
  addVisual('box', 'matte', stairCX, COURTYARD_STAIR.midLanding.y - 0.01, (COURTYARD_STAIR.midLanding.z0 + COURTYARD_STAIR.midLanding.z1) / 2, stairWidth - 0.08, 0.03, 1.72, COLORS.stairTread)
  addStairFlight(COURTYARD_STAIR.upperFlight)
  // Top landing bridging to Level 1 East Gallery
  const topL = COURTYARD_STAIR.topLanding
  addSlab('matte', topL.x0, topL.x1, topL.z0, topL.z1, L1SlabBase, topL.y, COLORS.stairSide)
  addVisual('box', 'matte', (topL.x0 + topL.x1) / 2, topL.y - 0.01, (topL.z0 + topL.z1) / 2, topL.x1 - topL.x0 - 0.08, 0.03, topL.z1 - topL.z0 - 0.08, COLORS.stairTread)

  // Sloped/stepped dark staircase railings on both sides and top landing edge
  for (const flight of [COURTYARD_STAIR.lowerFlight, COURTYARD_STAIR.upperFlight]) {
    const z0 = flight.zStart, z1 = flight.zEnd
    const steps = 4
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 1) / steps
      const yMid = flight.yFrom + (flight.yTo - flight.yFrom) * ((t0 + t1) / 2)
      addRailingRun(COURTYARD_STAIR.x0 + 0.06, z0 + (z1 - z0) * t0, COURTYARD_STAIR.x0 + 0.06, z0 + (z1 - z0) * t1, yMid - 0.15, 1.05, COLORS.darkMetal, 0.95, 2)
      addRailingRun(COURTYARD_STAIR.x1 - 0.06, z0 + (z1 - z0) * t0, COURTYARD_STAIR.x1 - 0.06, z0 + (z1 - z0) * t1, yMid - 0.15, 1.05, COLORS.darkMetal, 0.95, 2)
    }
  }
  addRailingRun(COURTYARD_STAIR.x0 + 0.06, COURTYARD_STAIR.midLanding.z1, COURTYARD_STAIR.x0 + 0.06, COURTYARD_STAIR.midLanding.z0, COURTYARD_STAIR.midLanding.y, 1.05, COLORS.darkMetal, 0.9, 2)
  addRailingRun(COURTYARD_STAIR.x1 - 0.06, COURTYARD_STAIR.midLanding.z1, COURTYARD_STAIR.x1 - 0.06, COURTYARD_STAIR.midLanding.z0, COURTYARD_STAIR.midLanding.y, 1.05, COLORS.darkMetal, 0.9, 2)
  addRailingRun(topL.x0 + 0.06, topL.z1, topL.x0 + 0.06, topL.z0 + 0.06, topL.y, 1.05, COLORS.darkMetal, 1.2, 2)
  addRailingRun(topL.x0 + 0.06, topL.z0 + 0.06, 14.0, topL.z0 + 0.06, topL.y, 1.05, COLORS.darkMetal, 1.2, 2)

  // ===========================================================================
  // 3. LEVEL 1 COURTYARD GALLERIES & UPPER FACADE BANDS (y = 3.90)
  // ===========================================================================
  const L1RoofBase = L1Y + upperClearHeight // 7.70
  const L1RoofTop = L1RoofBase + 0.3 // 8.00

  // Level 1 Corridor Slabs & Roof Slabs around Courtyard (Courtyard center stays OPEN TO SKY)
  for (const c of [CORRIDORS.south, CORRIDORS.north, CORRIDORS.west, CORRIDORS.east]) {
    addSlab('corridorFloor', c.x0, c.x1, c.z0, c.z1, L1SlabBase, L1Y, '#ffffff')
    addSlab('matte', c.x0, c.x1, c.z0, c.z1, L1RoofBase, L1RoofTop, COLORS.wallWhite, { surface: false })
  }

  // Courtyard-facing horizontal blue façade bands (01:56-02:14)
  for (const [axis, fixed, from, to] of [
    ['x', 10.0, -14.0, 14.0],
    ['x', -10.0, -14.0, 14.0],
    ['z', -14.0, -10.0, 10.0],
    ['z', 14.0, -10.0, 10.0],
  ]) {
    const cx = axis === 'x' ? (from + to) / 2 : fixed
    const cz = axis === 'x' ? fixed : (from + to) / 2
    const len = to - from
    // Level 1 floor fascia & blue band
    addVisual('box', 'matte', cx, L1Y - 0.14, cz, axis === 'x' ? len : 0.36, 0.34, axis === 'x' ? 0.36 : len, COLORS.wallWhite)
    addVisual('box', 'matte', cx, L1Y - 0.02, cz, axis === 'x' ? len : 0.4, 0.14, axis === 'x' ? 0.4 : len, COLORS.blueBand)
    // Upper roof parapet & blue band
    addVisual('box', 'matte', cx, L1RoofBase + 0.38, cz, axis === 'x' ? len : 0.32, 0.78, axis === 'x' ? 0.32 : len, COLORS.wallWhite)
    addVisual('box', 'matte', cx, L1RoofBase + 0.12, cz, axis === 'x' ? len : 0.36, 0.14, axis === 'x' ? 0.36 : len, COLORS.blueBand)
  }

  // Level 1 Courtyard balustrades & upper columns
  for (const cx of [-13.8, -9.2, -4.6, 0, 4.6, 9.2, 13.8]) {
    addSolidBox('matte', cx, L1Y + upperClearHeight / 2, 10.0, 0.46, upperClearHeight, 0.46, COLORS.wallWhite)
    addSolidBox('matte', cx, L1Y + upperClearHeight / 2, -10.0, 0.46, upperClearHeight, 0.46, COLORS.wallWhite)
  }
  for (const cz of [-5.0, 0.0, 5.0]) {
    addSolidBox('matte', -14.0, L1Y + upperClearHeight / 2, cz, 0.46, upperClearHeight, 0.46, COLORS.wallWhite)
    addSolidBox('matte', 14.0, L1Y + upperClearHeight / 2, cz, 0.46, upperClearHeight, 0.46, COLORS.wallWhite)
  }
  addRailingRun(-14.0, 10.0, 14.0, 10.0, L1Y, 1.05, COLORS.darkMetal, 1.5, 3)
  addRailingRun(-14.0, -10.0, 14.0, -10.0, L1Y, 1.05, COLORS.darkMetal, 1.5, 3)
  addRailingRun(-14.0, -10.0, -14.0, 10.0, L1Y, 1.05, COLORS.darkMetal, 1.5, 3)
  // East Level 1 railing leaves open the stair landing entry (z = -5.0 .. -2.28)
  addRailingRun(14.0, -10.0, 14.0, -5.0, L1Y, 1.05, COLORS.darkMetal, 1.5, 3)
  addRailingRun(14.0, -2.28, 14.0, 10.0, L1Y, 1.05, COLORS.darkMetal, 1.5, 3)

  // Level 1 South Wall (z = 14.2) with windows overlooking campus lawn side
  addWallRun({
    axis: 'x',
    fixed: CORRIDORS.south.z1,
    from: -18.0,
    to: 18.0,
    yBase: L1Y,
    yTop: L1RoofBase,
    dado: true,
    openings: [
      { start: -13.0, end: -9.5, headY: L1Y + 2.6, sillY: L1Y + 0.9 },
      { start: -2.0, end: 2.0, headY: L1Y + 2.6, sillY: L1Y + 0.9 },
      { start: 9.5, end: 13.0, headY: L1Y + 2.6, sillY: L1Y + 0.9 },
    ],
  })
  for (const [cx, w] of [[-11.25, 3.5], [0, 4.0], [11.25, 3.5]]) {
    addWindow({ axis: 'x', fixed: CORRIDORS.south.z1, center: cx, width: w, sillY: L1Y + 0.9, topY: L1Y + 2.6, grille: true })
  }

  // Level 1 West Wall (x = -18.0) with doorway to Tiered Lecture Classroom B117
  addWallRun({
    axis: 'z',
    fixed: CORRIDORS.west.x0,
    from: -14.0,
    to: 14.2,
    yBase: L1Y,
    yTop: L1RoofBase,
    dado: true,
    openings: [{ start: TIERED_CLASSROOM.door.z0, end: TIERED_CLASSROOM.door.z1, headY: L1Y + 2.55 }],
  })
  addDoorFrame({
    axis: 'z',
    fixed: -18.0,
    s0: TIERED_CLASSROOM.door.z0,
    s1: TIERED_CLASSROOM.door.z1,
    yBase: L1Y,
    height: 2.55,
    plaque: { x: -17.81, y: L1Y + 2.05, z: -5.3, w: 1.55, h: 0.56, yaw: Math.PI / 2, title: 'B117 · LECTURE HALL', subtitle: 'Tiered Smart Classroom', style: 'room' },
  })
  for (const wz of [2.5, 8.5]) {
    addWindow({ axis: 'z', fixed: -18.0, center: wz, width: 2.8, sillY: L1Y + 1.0, topY: L1Y + 2.7, grille: true })
  }

  // Level 1 East Wall (x = +18.0) with doorways to B139 (CSE Lab 1) and B115 (Smart Classroom)
  addWallRun({
    axis: 'z',
    fixed: CORRIDORS.east.x1,
    from: -14.0,
    to: 14.2,
    yBase: L1Y,
    yTop: L1RoofBase,
    dado: true,
    openings: [
      { start: SECONDARY_ROOMS.B139.door.z0, end: SECONDARY_ROOMS.B139.door.z1, headY: L1Y + 2.5 },
      { start: SECONDARY_ROOMS.B115.door.z0, end: SECONDARY_ROOMS.B115.door.z1, headY: L1Y + 2.5 },
    ],
  })
  addDoorFrame({
    axis: 'z',
    fixed: 18.0,
    s0: SECONDARY_ROOMS.B139.door.z0,
    s1: SECONDARY_ROOMS.B139.door.z1,
    yBase: L1Y,
    height: 2.5,
    plaque: { x: 17.81, y: L1Y + 2.05, z: -8.1, w: 1.45, h: 0.52, yaw: -Math.PI / 2, title: 'B139 · CSE LAB 1', subtitle: 'Programming Laboratory', style: 'room' },
  })
  addDoorFrame({
    axis: 'z',
    fixed: 18.0,
    s0: SECONDARY_ROOMS.B115.door.z0,
    s1: SECONDARY_ROOMS.B115.door.z1,
    yBase: L1Y,
    height: 2.5,
    plaque: { x: 17.81, y: L1Y + 2.05, z: 1.55, w: 1.45, h: 0.52, yaw: -Math.PI / 2, title: 'B115', subtitle: 'Smart Classroom', style: 'room' },
  })

  // Level 1 North Wall (z = -14.0) separating Level 1 North Corridor from Elevated Open Gallery
  addWallRun({
    axis: 'x',
    fixed: CORRIDORS.north.z0,
    from: -18.0,
    to: 18.0,
    yBase: L1Y,
    yTop: L1RoofBase,
    dado: false,
    openings: [
      ...ELEVATED_GALLERY.passages.map((p) => ({ start: p.x0, end: p.x1, headY: L1Y + 2.85 })),
      // Grilled windows on the building-side wall facing the Elevated Gallery (03:10-04:16)
      { start: -12.6, end: -9.4, headY: L1Y + 2.55, sillY: L1Y + 0.95 },
      { start: -7.4, end: -4.2, headY: L1Y + 2.55, sillY: L1Y + 0.95 },
      { start: 3.8, end: 7.0, headY: L1Y + 2.55, sillY: L1Y + 0.95 },
      { start: 9.2, end: 12.4, headY: L1Y + 2.55, sillY: L1Y + 0.95 },
    ],
    blueBandY: L1RoofBase - 0.14,
  })

  // ===========================================================================
  // 4. ELEVATED OPEN GALLERY (03:10-04:16)
  // ===========================================================================
  const eg = ELEVATED_GALLERY
  // Repeating grey & white geometric tiled floor slab
  addSlab('galleryFloor', eg.x0, eg.x1, eg.z0, eg.z1, L1SlabBase, eg.y, '#ffffff')
  // Gallery ceiling slab & blue/white outer fascia
  addSlab('matte', eg.x0, eg.x1, eg.z0, eg.z1, L1RoofBase, L1RoofTop, COLORS.wallWhite, { surface: false })
  addVisual('box', 'matte', (eg.x0 + eg.x1) / 2, L1RoofBase + 0.15, eg.z0, eg.x1 - eg.x0, 0.3, 0.34, COLORS.wallWhite)
  addVisual('box', 'matte', (eg.x0 + eg.x1) / 2, L1RoofBase + 0.04, eg.z0 - 0.18, eg.x1 - eg.x0, 0.12, 0.06, COLORS.blueBand)

  // Large cylindrical red-painted columns along North open edge (z = -18.42)
  for (let x = eg.x0 + 0.4; x <= eg.x1 - 0.3; x += eg.columnSpacing) {
    addSolidCylinder('matte', x, eg.y + upperClearHeight / 2, eg.z0 + 0.28, eg.columnRadius * 2, upperClearHeight, COLORS.redGallery)
  }
  addSolidCylinder('matte', eg.x1 - 0.28, eg.y + upperClearHeight / 2, eg.z0 + 0.28, eg.columnRadius * 2, upperClearHeight, COLORS.redGallery)

  // Red-painted metal railings (square posts + 4 horizontal bars) along North, East & West open edges
  addRailingRun(eg.x0 + 0.2, eg.z0 + 0.28, eg.x1 - 0.28, eg.z0 + 0.28, eg.y, eg.railingHeight, COLORS.redGallery, 1.4, 4)
  addRailingRun(eg.x1 - 0.28, eg.z0 + 0.28, eg.x1 - 0.28, eg.z1, eg.y, eg.railingHeight, COLORS.redGallery, 1.4, 4)
  addRailingRun(eg.x0 + 0.2, eg.z0 + 0.28, eg.x0 + 0.2, eg.z1, eg.y, eg.railingHeight, COLORS.redGallery, 1.4, 4)

  // Building-side details along South wall of Elevated Gallery (z = -14.0):
  // grilled windows, recessed panels, white doors, AC condenser units
  for (const wx of [-11.0, -5.8, 5.4, 10.8]) {
    addWindow({ axis: 'x', fixed: eg.z1, center: wx, width: 3.1, sillY: eg.y + 0.95, topY: eg.y + 2.55, grille: true })
  }
  // White framed doors along gallery wall (recessed access doors & lab/gallery signage)
  addDoorFrame({ axis: 'x', fixed: eg.z1, s0: eg.passages[0].x0, s1: eg.passages[0].x1, yBase: eg.y, height: 2.85, openLeaf: false })
  addDoorFrame({ axis: 'x', fixed: eg.z1, s0: eg.passages[1].x0, s1: eg.passages[1].x1, yBase: eg.y, height: 2.85, openLeaf: false })
  addDoorFrame({ axis: 'x', fixed: eg.z1, s0: eg.passages[2].x0, s1: eg.passages[2].x1, yBase: eg.y, height: 2.85, openLeaf: false })
  addWallPlaque(-13.8, eg.y + 2.1, eg.z1 - 0.18, Math.PI, 'ELEVATED GALLERY', 'To Tiered Lecture Hall B117 (West Wing) ←', 2.2, 0.68)
  addWallPlaque(18.6, eg.y + 2.1, eg.z1 - 0.18, Math.PI, 'CSE LABORATORIES', 'B139 · CSE Lab 1 via East Gallery →', 2.1, 0.68)
  // External AC condenser units mounted along the gallery building wall
  for (const acx of [-8.4, -3.2, 2.5, 8.1, 20.8]) {
    addAcUnit(acx, eg.y + 0.72, eg.z1 - 0.16, Math.PI)
  }

  // Gallery overhead lights
  for (let x = -15; x <= 21; x += 6) {
    addTubeLight(x, L1RoofBase - 0.04, (eg.z0 + eg.z1) / 2)
  }

  // Exterior vista visible from Elevated Gallery (North side, strictly outside walkway)
  // Ground-level colonnade & lower building facade
  addSlab('matte', -22, 26, -22.5, -14.0, -0.3, -0.05, COLORS.courtyardPave, { surface: false, collide: false })
  for (let x = -17.6; x <= 23.6; x += 4.2) {
    addVisual('box', 'matte', x, 1.8, -18.3, 0.5, 3.6, 0.5, COLORS.wallWhite)
  }
  addVisual('box', 'matte', 3.0, 3.7, -18.5, 42.6, 0.32, 0.36, COLORS.blueBand)
  // Parking bay & dense row of parked motorcycles (strictly external at z = -25)
  addSlab('matte', -24, 28, -32.0, -22.5, -0.35, -0.08, '#666b70', { surface: false, collide: false })
  addVisual('box', 'matte', 2.0, -0.07, -22.6, 46, 0.02, 0.18, '#e8e4d4')
  for (let mx = -16; mx <= 20; mx += 1.85) {
    const mz = -25.2
    const paint = ['#2a4d8f', '#b2312d', '#282c32', '#646e78', '#d09b38'][Math.abs(Math.round(mx)) % 5]
    addVisual('cylinder', 'matte', mx, 0.25, mz - 0.52, 0.52, 0.14, 0.52, '#222426', 0, 0, Math.PI / 2)
    addVisual('cylinder', 'matte', mx, 0.25, mz + 0.52, 0.52, 0.14, 0.52, '#222426', 0, 0, Math.PI / 2)
    addVisual('box', 'matte', mx, 0.66, mz, 0.28, 0.32, 1.15, paint)
    addVisual('box', 'matte', mx, 0.8, mz + 0.18, 0.26, 0.16, 0.52, '#202225')
    addVisual('box', 'matte', mx, 1.02, mz - 0.42, 0.68, 0.05, 0.06, '#b7bdc2')
  }
  // Lush tree canopies outside the gallery
  for (let tx = -22; tx <= 28; tx += 5.5) {
    const tz = -29.5 - ((Math.abs(tx) * 3) % 4)
    const th = 7.2 + (Math.abs(tx) % 3) * 0.9
    addVisual('cylinder', 'matte', tx, th * 0.35, tz, 0.48, th * 0.7, 0.48, '#6c5a46')
    addVisual('bush', 'matte', tx, th * 0.78, tz, 4.4, 3.8, 4.4, COLORS.foliageMid)
    addVisual('bush', 'matte', tx + 0.8, th * 0.92, tz - 0.6, 3.2, 2.7, 3.2, COLORS.foliageDark)
  }

  // ===========================================================================
  // 5. TIERED LECTURE CLASSROOM (04:18-05:02) — HIGHEST PRIORITY ROOM
  // ===========================================================================
  const tc = TIERED_CLASSROOM
  const tcW = tc.x1 - tc.x0
  const tcD = tc.z1 - tc.z0
  const tcCX = (tc.x0 + tc.x1) / 2
  const tcCZ = (tc.z0 + tc.z1) / 2

  // Front teaching floor & ceiling
  addSlab('matte', tc.x0, tc.x1, tc.teachingZone.z0, tc.teachingZone.z1, L1SlabBase, tc.floorY, COLORS.concreteDark)
  addSlab('matte', tc.x0, tc.x1, tc.z0, tc.z1, tc.ceilingY, tc.ceilingY + 0.3, COLORS.ceilingWhite, { surface: false })

  // Pale blue-grey walls around the lecture classroom
  // South teaching wall (z = -1.5)
  addWallRun({ axis: 'x', fixed: tc.z1, from: tc.x0, to: tc.x1, yBase: tc.floorY, yTop: tc.ceilingY, upperColor: COLORS.wallBlueGrey })
  // North rear wall (z = -14.5) with high horizontal clerestory windows
  addWallRun({
    axis: 'x',
    fixed: tc.z0,
    from: tc.x0,
    to: tc.x1,
    yBase: tc.floorY,
    yTop: tc.ceilingY,
    upperColor: COLORS.wallBlueGrey,
    openings: [
      { start: -31.0, end: -27.4, headY: 7.75, sillY: 6.95 },
      { start: -27.0, end: -23.4, headY: 7.75, sillY: 6.95 },
      { start: -23.0, end: -19.4, headY: 7.75, sillY: 6.95 },
    ],
  })
  for (const wx of [-29.2, -25.2, -21.2]) {
    addWindow({ axis: 'x', fixed: tc.z0, center: wx, width: 3.6, sillY: 6.95, topY: 7.75, grille: true })
  }
  // West exterior wall (x = -32.5) with 4 large vertical daylight windows + metal grilles
  addWallRun({
    axis: 'z',
    fixed: tc.x0,
    from: tc.z0,
    to: tc.z1,
    yBase: tc.floorY,
    yTop: tc.ceilingY,
    upperColor: COLORS.wallBlueGrey,
    openings: [-12.4, -9.4, -6.4, -3.4].map((wz) => ({ start: wz - 0.92, end: wz + 0.92, headY: 7.35, sillY: 5.0 })),
  })
  for (const wz of [-12.4, -9.4, -6.4, -3.4]) {
    addWindow({ axis: 'z', fixed: tc.x0, center: wz, width: 1.84, sillY: 5.0, topY: 7.35, grille: true })
  }
  // East wall (x = -18.0) already has the shared entry opening; add upper wall and close z = -14.5..-14.0 corner
  addWallRun({ axis: 'z', fixed: tc.x1, from: tc.z0, to: tc.z1, yBase: L1RoofBase, yTop: tc.ceilingY, upperColor: COLORS.wallBlueGrey })
  addWallRun({ axis: 'z', fixed: tc.x1, from: tc.z0, to: CORRIDORS.north.z0, yBase: tc.floorY, yTop: L1RoofBase, upperColor: COLORS.wallBlueGrey })

  // Front Teaching Area: Whiteboard, Lectern, AV Monitor, Equipment Table, White Chairs
  // Large whiteboard on South wall
  addVisual('box', 'matte', tcCX, tc.floorY + 1.85, tc.z1 - 0.17, 5.6, 1.55, 0.06, '#bcc2c7')
  addVisual('box', 'whiteboard', tcCX, tc.floorY + 1.85, tc.z1 - 0.21, 5.4, 1.4, 0.03, '#ffffff')
  addVisual('box', 'matte', tcCX, tc.floorY + 1.1, tc.z1 - 0.25, 4.8, 0.06, 0.14, '#8b9298')
  // Teacher's lectern / podium table
  addSolidBox('matte', tcCX, tc.floorY + 0.39, -3.1, 1.7, 0.78, 0.72, COLORS.woodLectern)
  addVisual('box', 'matte', tcCX, tc.floorY + 0.8, -3.1, 1.76, 0.05, 0.78, COLORS.woodDesk)
  // Presentation monitor & keyboard on teacher table
  addVisual('box', 'matte', tcCX - 0.35, tc.floorY + 1.04, -3.0, 0.56, 0.36, 0.05, '#1f2328')
  addVisual('box', 'emissive', tcCX - 0.35, tc.floorY + 1.04, -3.03, 0.5, 0.3, 0.02, '#9ec3e6')
  // Teacher's white plastic chair behind table
  addSolidBox('matte', tcCX, tc.floorY + 0.24, -2.25, 0.46, 0.48, 0.46, COLORS.plasticChair)
  addVisual('box', 'matte', tcCX, tc.floorY + 0.65, -2.06, 0.46, 0.42, 0.06, COLORS.plasticChair)
  // Side AV equipment table + spare white plastic chair
  addSolidBox('matte', -22.2, tc.floorY + 0.38, -2.4, 1.1, 0.76, 0.56, COLORS.woodDesk)
  addVisual('box', 'matte', -22.2, tc.floorY + 0.84, -2.4, 0.48, 0.16, 0.38, '#282c32')
  addSolidBox('matte', -20.8, tc.floorY + 0.24, -2.35, 0.46, 0.48, 0.46, COLORS.plasticChair)
  addVisual('box', 'matte', -20.8, tc.floorY + 0.65, -2.16, 0.46, 0.42, 0.06, COLORS.plasticChair)

  // 6 Ascending Stepped Seating Tiers with Long Wooden Bench Desks & Walkable Aisles
  for (let t = 0; t < tc.tierCount; t++) {
    const zFront = tc.tiersStartZ - t * tc.tierDepth
    const zBack = zFront - tc.tierDepth
    const tierY = tc.floorY + (t + 1) * tc.tierRise
    const prevY = tc.floorY + t * tc.tierRise

    // Solid stepped concrete floor under the bench blocks
    for (const block of tc.benchBlocks) {
      addSlab('matte', block.x0 - 0.15, block.x1 + 0.15, zBack, zFront, L1SlabBase, tierY, COLORS.concreteDark)
    }

    // Smooth two-step risers in all 3 walking aisles spanning flush to the bench slabs
    const aisleSpans = [
      { x0: tc.aisles[0].x0, x1: tc.benchBlocks[0].x0 - 0.15 },
      { x0: tc.benchBlocks[0].x1 + 0.15, x1: tc.benchBlocks[1].x0 - 0.15 },
      { x0: tc.benchBlocks[1].x1 + 0.15, x1: tc.aisles[2].x1 },
    ]
    for (const aisle of aisleSpans) {
      const zMid = (zFront + zBack) / 2
      addSlab('matte', aisle.x0, aisle.x1, zMid, zFront, L1SlabBase, prevY + tc.tierRise * 0.5, COLORS.concreteDark)
      addSlab('matte', aisle.x0, aisle.x1, zBack, zMid, L1SlabBase, tierY, COLORS.concreteDark)
    }

    // Long wooden bench desks + dark metal legs + clear 0.72 m walking aisle per row
    for (const block of tc.benchBlocks) {
      const bx = (block.x0 + block.x1) / 2
      const bw = block.x1 - block.x0
      // Desk unit (at front edge of tier: zFront - 0.04 .. zFront - 0.40)
      const deskZ = zFront - 0.22
      addVisual('box', 'matte', bx, tierY + 0.72, deskZ, bw, 0.055, 0.36, COLORS.woodDesk)
      addVisual('box', 'matte', bx, tierY + 0.5, zFront - 0.06, bw - 0.06, 0.42, 0.04, COLORS.woodLectern)
      for (const lx of [block.x0 + 0.18, bx, block.x1 - 0.18]) {
        addVisual('box', 'matte', lx, tierY + 0.35, deskZ, 0.06, 0.7, 0.32, COLORS.darkMetal)
      }
      // Solid desk collider (prevents walking through desks/metal supports)
      addCollider(bx, tierY + 0.39, deskZ, bw, 0.78, 0.36)

      // Bench seat unit (at rear of tier: zFront - 1.13 .. zFront - 1.47)
      // Leaves 0.73 m clear walkable corridor between desk (zFront - 0.40) and bench (zFront - 1.13)
      const benchZ = zFront - 1.3
      addVisual('box', 'matte', bx, tierY + 0.44, benchZ, bw, 0.05, 0.32, COLORS.woodDesk)
      addVisual('box', 'matte', bx, tierY + 0.74, zFront - 1.44, bw, 0.24, 0.045, COLORS.woodDesk)
      for (const lx of [block.x0 + 0.18, bx, block.x1 - 0.18]) {
        addVisual('box', 'matte', lx, tierY + 0.22, benchZ, 0.06, 0.44, 0.28, COLORS.darkMetal)
        addVisual('box', 'matte', lx, tierY + 0.56, zFront - 1.44, 0.05, 0.42, 0.05, COLORS.darkMetal)
      }
      // Solid bench collider
      addCollider(bx, tierY + 0.4, benchZ - 0.02, bw, 0.8, 0.34)
    }
  }

  // Classroom ceiling fans, fluorescent strip lights & projector
  for (const fx of [-28.8, -21.7]) {
    for (const fz of [-4.0, -8.5, -12.4]) addCeilingFan(fx, tc.ceilingY - 0.44, fz)
  }
  for (const lx of [-29.8, -25.25, -20.7]) {
    for (const lz of [-3.4, -7.8, -12.0]) addTubeLight(lx, tc.ceilingY - 0.04, lz)
  }
  // Ceiling-mounted projector
  addVisual('cylinder', 'matte', tcCX, tc.ceilingY - 0.32, -6.5, 0.05, 0.64, 0.05, COLORS.darkMetal)
  addVisual('box', 'matte', tcCX, tc.ceilingY - 0.65, -6.5, 0.38, 0.16, 0.42, '#e6e8ea')
  addVisual('cylinder', 'matte', tcCX, tc.ceilingY - 0.65, -6.27, 0.1, 0.06, 0.1, '#262b30', 0, Math.PI / 2)

  // ===========================================================================
  // 6. SECONDARY VERIFIED ROOMS (B017, B008, B009, B139, B115)
  // ===========================================================================
  const buildClassroomShell = (room, ceilingY, wallColor = COLORS.wallWhite, { skipNorthWall = false } = {}) => {
    const slabBase = room.y - slabThickness
    addSlab('corridorFloor', room.x0, room.x1, room.z0, room.z1, slabBase, room.y, '#ffffff')
    addSlab('matte', room.x0, room.x1, room.z0, room.z1, ceilingY, ceilingY + slabThickness, COLORS.ceilingWhite, { surface: false })
    // Perimeter walls (excluding the shared corridor wall)
    if (!skipNorthWall) {
      addWallRun({ axis: 'x', fixed: room.z0, from: room.x0, to: room.x1, yBase: room.y, yTop: ceilingY, upperColor: wallColor, dado: room.y === 0 })
    }
    addWallRun({ axis: 'x', fixed: room.z1, from: room.x0, to: room.x1, yBase: room.y, yTop: ceilingY, upperColor: wallColor, dado: room.y === 0 })
    const outerX = room.door.wall === 'east' ? room.x0 : room.x1
    const zMid = (room.z0 + room.z1) / 2
    addWallRun({
      axis: 'z',
      fixed: outerX,
      from: room.z0,
      to: room.z1,
      yBase: room.y,
      yTop: ceilingY,
      upperColor: wallColor,
      dado: room.y === 0,
      openings: [
        { start: zMid - 3.0, end: zMid - 0.8, headY: room.y + 2.65, sillY: room.y + 1.0 },
        { start: zMid + 0.8, end: zMid + 3.0, headY: room.y + 2.65, sillY: room.y + 1.0 },
      ],
    })
    addWindow({ axis: 'z', fixed: outerX, center: zMid - 1.9, width: 2.2, sillY: room.y + 1.0, topY: room.y + 2.65, grille: true })
    addWindow({ axis: 'z', fixed: outerX, center: zMid + 1.9, width: 2.2, sillY: room.y + 1.0, topY: room.y + 2.65, grille: true })

    // Ceiling fans & lights
    const cx = (room.x0 + room.x1) / 2
    for (const dx of [-2.1, 2.1]) {
      addCeilingFan(cx + dx, ceilingY - 0.44, zMid)
      addTubeLight(cx + dx, ceilingY - 0.04, zMid - 2.3)
      addTubeLight(cx + dx, ceilingY - 0.04, zMid + 2.3)
    }
    // Whiteboard & lectern at North end (z0)
    addVisual('box', 'whiteboard', cx, room.y + 1.75, room.z0 + 0.17, 3.8, 1.3, 0.03, '#ffffff')
    addSolidBox('matte', cx - 1.2, room.y + 0.38, room.z0 + 1.35, 1.35, 0.76, 0.65, COLORS.woodLectern)
    addSolidBox('matte', cx - 1.2, room.y + 0.24, room.z0 + 0.68, 0.44, 0.48, 0.44, COLORS.plasticChair)
  }

  // Ground Floor Smart Classroom B017
  buildClassroomShell(SECONDARY_ROOMS.B017, L1SlabBase, COLORS.wallBlueGrey)
  for (const rz of [1.8, 4.0, 6.2]) {
    for (const rx of [-24.8, -21.2]) {
      addSolidBox('matte', rx, 0.38, rz, 2.2, 0.76, 0.48, COLORS.woodDesk)
      addSolidBox('matte', rx, 0.24, rz + 0.62, 2.0, 0.48, 0.34, COLORS.woodLectern)
    }
  }

  // Ground Floor Classrooms B008 & B009
  for (const room of [SECONDARY_ROOMS.B008, SECONDARY_ROOMS.B009]) {
    buildClassroomShell(room, L1SlabBase, COLORS.wallWhite, { skipNorthWall: room.id === 'B009' })
    const cx = (room.x0 + room.x1) / 2
    for (let r = 0; r < 3; r++) {
      const rz = (room.id === 'B008' ? -9.5 : room.z0) + 3.2 + r * 2.05
      for (const dx of [-2.0, 1.6]) {
        addSolidBox('matte', cx + dx, 0.38, rz, 2.2, 0.76, 0.46, COLORS.woodDesk)
        addSolidBox('matte', cx + dx, 0.24, rz + 0.6, 2.0, 0.48, 0.32, COLORS.woodLectern)
      }
    }
  }

  // Level 1 CSE Lab 1 (B139) with computer workstations
  buildClassroomShell(SECONDARY_ROOMS.B139, L1RoofBase, COLORS.wallBlueGrey)
  for (let row = 0; row < 3; row++) {
    const rz = SECONDARY_ROOMS.B139.z0 + 4.8 + row * 2.5
    for (const bx of [21.2, 25.0]) {
      addSolidBox('matte', bx, L1Y + 0.38, rz, 2.6, 0.76, 0.62, '#d8d5cc')
      for (const mx of [-0.75, 0.75]) {
        addVisual('box', 'matte', bx + mx, L1Y + 1.0, rz - 0.14, 0.52, 0.36, 0.05, '#202428')
        addVisual('box', 'emissive', bx + mx, L1Y + 1.0, rz - 0.11, 0.46, 0.3, 0.02, '#7db4df')
        addSolidBox('matte', bx + mx, L1Y + 0.23, rz + 0.58, 0.42, 0.46, 0.42, COLORS.darkMetal)
      }
    }
  }

  // Level 1 Smart Classroom B115
  buildClassroomShell(SECONDARY_ROOMS.B115, L1RoofBase, COLORS.wallBlueGrey, { skipNorthWall: true })
  for (let row = 0; row < 3; row++) {
    const rz = SECONDARY_ROOMS.B115.z0 + 3.2 + row * 2.0
    for (const bx of [21.0, 24.8]) {
      addSolidBox('matte', bx, L1Y + 0.38, rz, 2.2, 0.76, 0.46, COLORS.woodDesk)
      addSolidBox('matte', bx, L1Y + 0.24, rz + 0.58, 2.0, 0.48, 0.32, COLORS.woodLectern)
    }
  }

  // Interior lighting anchors (gentle indirect fill without ceiling glare)
  lights.push(
    { x: -9.0, y: 2.4, z: 18.8, color: '#fff8ea', intensity: 2.6, distance: 17 },
    { x: 0.0, y: 2.4, z: 18.8, color: '#fff9ef', intensity: 2.8, distance: 17 },
    { x: 9.2, y: 2.4, z: 18.8, color: '#fff8ea', intensity: 2.6, distance: 17 },
    { x: 20.4, y: 2.3, z: 19.8, color: '#fff9ef', intensity: 2.2, distance: 12 },
    { x: 28.0, y: 2.4, z: 19.3, color: '#fffaf2', intensity: 2.8, distance: 16 },
    { x: 0, y: 2.2, z: 12.1, color: '#fff6e4', intensity: 2.2, distance: 18 },
    { x: -16, y: 2.2, z: 0, color: '#fff6e4', intensity: 2.2, distance: 18 },
    { x: 0, y: 2.2, z: -12, color: '#fff6e4', intensity: 2.2, distance: 18 },
    { x: 16, y: 2.2, z: 0, color: '#fff6e4', intensity: 2.2, distance: 18 },
    { x: -23, y: 2.2, z: 3.5, color: '#fff9ef', intensity: 2.8, distance: 16 },
    { x: 22.8, y: 2.2, z: -6.0, color: '#fff9ef', intensity: 2.6, distance: 15 },
    { x: 22.8, y: 2.2, z: 3.5, color: '#fff9ef', intensity: 2.6, distance: 15 },
    { x: -25.25, y: 6.2, z: -4.2, color: '#f4f8ff', intensity: 3.2, distance: 22 },
    { x: -25.25, y: 6.2, z: -10.5, color: '#f4f8ff', intensity: 2.8, distance: 20 },
    { x: 22.8, y: 6.0, z: -6.0, color: '#f4f8ff', intensity: 2.8, distance: 17 },
    { x: 22.8, y: 6.0, z: 4.0, color: '#f4f8ff', intensity: 2.8, distance: 17 },
  )

  return {
    boxes,
    visuals,
    signs,
    fans,
    lights,
    portals,
    roomDirectory: BLOCK_B_ROOM_DIRECTORY,
  }
}

export function createBlockBInteriorSpace(data = buildBlockBInteriorData()) {
  return createWalkSpace(INTERIOR_WALK_OUTLINE, data.boxes, [])
}

function makeCanvasTexture(width, height, draw, repeat = null) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  draw(ctx, width, height)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
  }
  return tex
}

function createInteriorTextures() {
  const corridorFloor = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = COLORS.floorCream
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#d3cab7'
    ctx.lineWidth = 3
    for (let i = 0; i <= 4; i++) {
      const p = (i * w) / 4
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke()
    }
  }, true)

  const galleryFloor = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#eceef0'
    ctx.fillRect(0, 0, w, h)
    const half = w / 2
    ctx.fillStyle = '#a4abb2'
    for (const [ox, oy] of [[0, 0], [half, half]]) {
      ctx.fillRect(ox, oy, half, half)
    }
    ctx.fillStyle = '#cfd4d9'
    for (const [ox, oy] of [[half, 0], [0, half]]) {
      ctx.beginPath()
      ctx.moveTo(ox + half / 2, oy + 12)
      ctx.lineTo(ox + half - 12, oy + half / 2)
      ctx.lineTo(ox + half / 2, oy + half - 12)
      ctx.lineTo(ox + 12, oy + half / 2)
      ctx.closePath()
      ctx.fill()
    }
    ctx.strokeStyle = '#8b9299'
    ctx.lineWidth = 2
    ctx.strokeRect(0, 0, w, h)
  }, true)

  const marble = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = COLORS.marbleDark
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(130, 96, 78, 0.34)'
    ctx.lineWidth = 2.5
    for (let i = 0; i < 14; i++) {
      ctx.beginPath()
      ctx.moveTo((i * 37) % w, 0)
      ctx.bezierCurveTo((i * 53) % w, h * 0.35, (i * 89 + 40) % w, h * 0.65, (i * 61 + 20) % w, h)
      ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(30, 18, 14, 0.45)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(1, 1, w - 2, h - 2)
  }, true)

  const courtyardPave = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = COLORS.courtyardPave
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#c8bfb0'
    ctx.lineWidth = 2
    for (let i = 0; i <= 4; i++) {
      const p = (i * w) / 4
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke()
    }
  }, true)

  const court = makeCanvasTexture(512, 320, (ctx, w, h) => {
    ctx.fillStyle = COLORS.courtBlue
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#f8fbff'
    ctx.lineWidth = 6
    const m = 24
    ctx.strokeRect(m, m, w - 2 * m, h - 2 * m)
    ctx.beginPath()
    ctx.moveTo(w / 2, m); ctx.lineTo(w / 2, h - m)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(w / 2, h / 2, 48, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeRect(m, m + 42, 76, h - 2 * (m + 42))
    ctx.strokeRect(w - m - 76, m + 42, 76, h - 2 * (m + 42))
  })

  const whiteboard = makeCanvasTexture(512, 192, (ctx, w, h) => {
    ctx.fillStyle = '#f7f9fb'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#254a78'
    ctx.font = '600 22px sans-serif'
    ctx.fillText('INTEGRAL UNIVERSITY · ACADEMIC BLOCK B', 28, 42)
    ctx.fillStyle = '#4f5d6b'
    ctx.font = '16px monospace'
    ctx.fillText('CS-201: Data Structures & Algorithms', 28, 82)
    ctx.fillText('O(n log n)  ->  Divide & Conquer', 28, 114)
    ctx.strokeStyle = '#3367b0'
    ctx.lineWidth = 2.5
    ctx.strokeRect(330, 62, 140, 88)
  })

  // Reception: polished white marble in 1.2 m tiles with soft grey veins.
  const lobbyFloor = makeCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#eeeeea'
    ctx.fillRect(0, 0, w, h)
    // Soft, cloudy grey veins running mostly one way, as polished vitrified tile.
    ctx.lineCap = 'round'
    for (let i = 0; i < 7; i++) {
      const y0 = (i * 83) % h
      ctx.strokeStyle = `rgba(160, 162, 160, ${0.07 + (i % 3) * 0.04})`
      ctx.lineWidth = 6 + (i % 3) * 5
      ctx.beginPath()
      ctx.moveTo(0, y0)
      ctx.bezierCurveTo(w * 0.35, y0 + 18, w * 0.65, y0 - 14, w, y0 + 10)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(150, 152, 150, 0.16)'
      ctx.lineWidth = 1.2
      ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(190, 190, 186, 0.9)'
    ctx.lineWidth = 2
    for (const p of [0, w / 2]) {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke()
    }
  }, true)

  return { corridorFloor, galleryFloor, marble, courtyardPave, court, whiteboard, lobbyFloor }
}

// Reception signage (photos 08, 11): drawn at the plane's own aspect ratio.
const brandStyles = new Set(['goldPanel', 'brandSmall', 'brandStrip', 'standee', 'maroon'])
function drawBrandSign(ctx, cw, ch, title, subtitle, style) {
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const fit = (text, weight, size, max) => {
    let px = size
    do { ctx.font = `${weight} ${px}px sans-serif`; px -= 2 } while (ctx.measureText(text).width > max && px > 10)
  }
  if (style === 'goldPanel') {
    ctx.fillStyle = '#d2ad3c'; ctx.fillRect(0, 0, cw, ch)
    ctx.strokeStyle = '#8a6a1c'; ctx.lineWidth = 6; ctx.strokeRect(8, 8, cw - 16, ch - 16)
    // A plain roundel standing in for the crest, then the name in two lines.
    ctx.fillStyle = '#1d2f6b'; ctx.beginPath(); ctx.arc(ch * 0.5, ch / 2, ch * 0.33, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#d2ad3c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(ch * 0.5, ch / 2, ch * 0.23, 0, Math.PI * 2); ctx.stroke()
    ctx.fillStyle = '#1d2f6b'
    const lines = title.split('\n')
    lines.forEach((line, i) => {
      fit(lines.reduce((a, b) => (a.length > b.length ? a : b)), 800, ch * 0.38, cw - ch * 1.15)
      ctx.textAlign = 'left'
      ctx.fillText(line, ch * 0.95, ch * (0.5 + (i - (lines.length - 1) / 2) * 0.38))
    })
  } else if (style === 'brandSmall') {
    ctx.fillStyle = '#1d2f6b'; ctx.fillRect(0, 0, cw, ch)
    ctx.fillStyle = '#e1bf4f'; fit(title, 800, ch * 0.5, cw - 20); ctx.fillText(title, cw / 2, ch * 0.4)
    ctx.fillStyle = '#f2f2ee'; fit(subtitle, 600, ch * 0.13, cw - 16); ctx.fillText(subtitle, cw / 2, ch * 0.8)
  } else if (style === 'brandStrip') {
    // Three accreditation blocks: name, ACCREDITED, and a smaller line.
    ctx.fillStyle = '#1d2f6b'; ctx.fillRect(0, 0, cw, ch)
    const names = title.split('|'), notes = subtitle.split('|'), col = cw / names.length
    names.forEach((name, i) => {
      const cx = col * (i + 0.5)
      if (i) { ctx.fillStyle = '#c9a440'; ctx.fillRect(col * i - 1, ch * 0.15, 2, ch * 0.7) }
      ctx.fillStyle = '#e8c65a'; fit(name, 800, ch * 0.3, col - 24); ctx.fillText(name, cx, ch * 0.28)
      ctx.fillStyle = '#f2f2ee'; fit('ACCREDITED', 700, ch * 0.15, col - 30); ctx.fillText('ACCREDITED', cx, ch * 0.55)
      if (notes[i]) { ctx.fillStyle = '#e8c65a'; fit(notes[i], 700, ch * 0.12, col - 30); ctx.fillText(notes[i], cx, ch * 0.78) }
    })
  } else if (style === 'standee') {
    ctx.fillStyle = '#f7f7f4'; ctx.fillRect(0, 0, cw, ch)
    ctx.fillStyle = '#1d2f6b'; fit('INTEGRAL UNIVERSITY', 800, cw * 0.09, cw - 40); ctx.fillText('INTEGRAL UNIVERSITY', cw / 2, ch * 0.06)
    ctx.fillStyle = '#25336e'; fit(title, 800, cw * 0.14, cw - 40); ctx.fillText(title, cw / 2, ch * 0.17)
    ctx.fillStyle = '#d6322e'; ctx.fillRect(cw * 0.08, ch * 0.23, cw * 0.84, ch * 0.07)
    ctx.fillStyle = '#ffffff'; fit(subtitle, 800, ch * 0.05, cw * 0.8); ctx.fillText(subtitle, cw / 2, ch * 0.265)
    ctx.fillStyle = '#4a5563'
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(cw * (0.14 + i * 0.18), ch * 0.36, cw * 0.06, 0, Math.PI * 2); ctx.fill() }
    // Middle bands: a heading and partner tiles, as on the photographed standee.
    ctx.fillStyle = '#25336e'; ctx.fillRect(cw * 0.08, ch * 0.43, cw * 0.84, ch * 0.025)
    ctx.fillStyle = '#ffffff'; fit('STRONG INDUSTRY COLLABORATION', 700, ch * 0.016, cw * 0.8); ctx.fillText('STRONG INDUSTRY COLLABORATION', cw / 2, ch * 0.443)
    ctx.fillStyle = '#e6e8ec'
    for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) ctx.fillRect(cw * (0.1 + i * 0.28), ch * (0.48 + r * 0.06), cw * 0.24, ch * 0.045)
    ctx.fillStyle = '#2b2f36'; ctx.fillRect(0, ch * 0.62, cw, ch * 0.38)
    ctx.fillStyle = '#e7c75a'; fit('Learn · Innovate · Integrate', 600, ch * 0.03, cw - 40); ctx.fillText('Learn · Innovate · Integrate', cw / 2, ch * 0.7)
    ctx.fillStyle = '#ffffff'; ctx.fillRect(cw * 0.36, ch * 0.76, cw * 0.28, cw * 0.28)
  } else {
    // Maroon wood-effect direction sign with gold lettering.
    ctx.fillStyle = '#5e1a1d'; ctx.fillRect(0, 0, cw, ch)
    ctx.fillStyle = 'rgba(30, 6, 8, 0.35)'
    for (let i = 0; i < 12; i++) ctx.fillRect(0, (i * ch) / 12, cw, ch / 30)
    // A large left arrow spanning all three rows, then the lines of text.
    ctx.fillStyle = '#e2b54a'
    ctx.beginPath(); ctx.moveTo(cw * 0.03, ch * 0.5); ctx.lineTo(cw * 0.11, ch * 0.12); ctx.lineTo(cw * 0.09, ch * 0.5); ctx.lineTo(cw * 0.11, ch * 0.88); ctx.closePath(); ctx.fill()
    const lines = [title, ...subtitle.split('\n')]
    ctx.textAlign = 'left'
    lines.forEach((line, i) => { fit(line, 700, ch * 0.2, cw * 0.84); ctx.fillText(line, cw * 0.14, ch * (0.22 + i * 0.28)) })
  }
}

function createSignMesh({ x, y, z, w, h, yaw, title, subtitle, style }) {
  if (brandStyles.has(style)) {
    const cw = 512, ch = Math.max(64, Math.min(1280, Math.round((512 * h) / w)))
    const tex = makeCanvasTexture(cw, ch, (ctx) => drawBrandSign(ctx, cw, ch, title, subtitle, style))
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }))
    mesh.position.set(x, y, z)
    mesh.rotation.y = yaw
    return { mesh, tex }
  }
  const tex = makeCanvasTexture(512, 192, (ctx, cw, ch) => {
    if (style === 'exit') {
      ctx.fillStyle = '#174e38'
      ctx.fillRect(0, 0, cw, ch)
      ctx.strokeStyle = '#9fe2c3'
      ctx.lineWidth = 8
      ctx.strokeRect(6, 6, cw - 12, ch - 12)
      ctx.fillStyle = '#ffffff'
      ctx.font = '700 40px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(title, cw / 2, 82)
      ctx.fillStyle = '#cceee0'
      ctx.font = '500 24px sans-serif'
      ctx.fillText(subtitle, cw / 2, 138)
    } else if (style === 'clock') {
      ctx.fillStyle = '#181c22'
      ctx.fillRect(0, 0, cw, ch)
      ctx.strokeStyle = '#505864'
      ctx.lineWidth = 10
      ctx.strokeRect(5, 5, cw - 10, ch - 10)
      ctx.fillStyle = '#f03e34'
      ctx.font = '700 84px monospace'
      ctx.textAlign = 'center'
      ctx.fillText(title, cw / 2, 114)
      ctx.fillStyle = '#9aa6b5'
      ctx.font = '600 22px sans-serif'
      ctx.fillText(subtitle, cw / 2, 162)
    } else if (style === 'room') {
      ctx.fillStyle = '#1d375c'
      ctx.fillRect(0, 0, cw, ch)
      ctx.strokeStyle = '#d4e2f5'
      ctx.lineWidth = 8
      ctx.strokeRect(6, 6, cw - 12, ch - 12)
      ctx.fillStyle = '#ffffff'
      ctx.font = '700 48px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(title, cw / 2, 86)
      ctx.fillStyle = '#cdddf5'
      ctx.font = '500 26px sans-serif'
      ctx.fillText(subtitle, cw / 2, 142)
    } else {
      ctx.fillStyle = '#f8f6ef'
      ctx.fillRect(0, 0, cw, ch)
      ctx.fillStyle = '#254f8f'
      ctx.fillRect(0, 0, cw, 54)
      ctx.fillStyle = '#ffffff'
      ctx.font = '700 26px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(title, cw / 2, 36)
      ctx.fillStyle = '#2a333d'
      ctx.font = '500 22px sans-serif'
      ctx.fillText(subtitle, cw / 2, 118)
    }
  })
  const mat = new THREE.MeshBasicMaterial({ map: tex })
  const geo = new THREE.PlaneGeometry(w, h)
  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.set(x, y, z)
  mesh.rotation.y = yaw
  return { mesh, tex }
}

/**
 * Build the complete Three.js interior scene, lighting, fans, and collision space
 * for World B (Academic Block B Interior).
 */
export function buildBlockBInteriorScene() {
  const data = buildBlockBInteriorData()
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#cbe0ec')
  scene.fog = new THREE.FogExp2('#cbe0ec', 0.0042)

  // Lighting: open daylight for the courtyard & elevated gallery + interior fill
  const hemi = new THREE.HemisphereLight('#f2f7ff', '#c9c4b5', 1.65)
  const sun = new THREE.DirectionalLight('#fffaf0', 1.95)
  sun.position.set(-18, 36, 14)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 2, far: 110 })
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.06
  scene.add(hemi, sun, sun.target)

  const pointLights = []
  for (const l of data.lights) {
    const light = new THREE.PointLight(l.color, l.intensity, l.distance, 1.0)
    light.position.set(l.x, l.y, l.z)
    scene.add(light)
    pointLights.push(light)
  }

  const textures = createInteriorTextures()
  const geometries = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 18),
    bush: new THREE.DodecahedronGeometry(0.5),
  }

  const applyWorldTiling = (material, scale) => {
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        #ifdef USE_INSTANCING
          float sx = length(instanceMatrix[0].xyz);
          float sy = length(instanceMatrix[1].xyz);
          float sz = length(instanceMatrix[2].xyz);
          float uScale = abs(normal.x) > 0.5 ? sz : sx;
          float vScale = abs(normal.y) > 0.5 ? sz : sy;
          vMapUv *= vec2(uScale, vScale) * ${scale.toFixed(3)};
        #endif`,
      )
    }
    return material
  }

  const materials = {
    matte: new THREE.MeshLambertMaterial({ color: 0xffffff }),
    corridorFloor: applyWorldTiling(new THREE.MeshLambertMaterial({ map: textures.corridorFloor }), 0.45),
    galleryFloor: applyWorldTiling(new THREE.MeshLambertMaterial({ map: textures.galleryFloor }), 0.72),
    marble: applyWorldTiling(new THREE.MeshLambertMaterial({ map: textures.marble }), 0.55),
    // Two 1.2 m tiles per texture repeat.
    lobbyFloor: applyWorldTiling(new THREE.MeshStandardMaterial({ map: textures.lobbyFloor, roughness: 0.28, metalness: 0 }), 1 / 2.4),
    courtyardPave: applyWorldTiling(new THREE.MeshLambertMaterial({ map: textures.courtyardPave }), 0.42),
    court: new THREE.MeshLambertMaterial({ map: textures.court }),
    whiteboard: new THREE.MeshLambertMaterial({ map: textures.whiteboard }),
    glass: new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.44, depthWrite: false }),
    emissive: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  }

  // Batch visuals into InstancedMeshes by (shape + mat)
  const batches = new Map()
  for (const item of data.visuals) {
    const key = `${item.shape}:${item.mat}`
    if (!batches.has(key)) batches.set(key, { shape: item.shape, mat: item.mat, items: [] })
    batches.get(key).items.push(item)
  }

  const meshes = []
  const dummy = new THREE.Object3D()
  const tint = new THREE.Color()
  for (const { shape, mat, items } of batches.values()) {
    const mesh = new THREE.InstancedMesh(geometries[shape], materials[mat], items.length)
    mesh.castShadow = mat !== 'glass' && mat !== 'emissive' && mat !== 'corridorFloor' && mat !== 'lobbyFloor' && mat !== 'galleryFloor' && mat !== 'courtyardPave' && mat !== 'court'
    mesh.receiveShadow = mat !== 'emissive'
    items.forEach((it, idx) => {
      dummy.position.set(it.x, it.y, it.z)
      dummy.rotation.set(it.pitch, it.yaw, it.roll, 'YXZ')
      dummy.scale.set(it.w, it.h, it.d)
      dummy.updateMatrix()
      mesh.setMatrixAt(idx, dummy.matrix)
      mesh.setColorAt(idx, tint.set(it.color))
    })
    scene.add(mesh)
    meshes.push(mesh)
  }

  // Signs & plaques
  const signMeshes = []
  const signTextures = []
  for (const s of data.signs) {
    const { mesh, tex } = createSignMesh(s)
    scene.add(mesh)
    signMeshes.push(mesh)
    signTextures.push(tex)
  }

  // Animated ceiling fans
  // Three blades reaching out from the hub (not three bars through it).
  const fanBladeGeo = new THREE.BoxGeometry(0.62, 0.02, 0.14).translate(0.4, 0, 0)
  const fanBladeMat = new THREE.MeshLambertMaterial({ color: '#e8eaec' })
  const fanHubs = data.fans.map((f) => {
    const hub = new THREE.Group()
    hub.position.set(f.x, f.y, f.z)
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(fanBladeGeo, fanBladeMat)
      blade.rotation.y = (i * Math.PI * 2) / 3
      hub.add(blade)
    }
    scene.add(hub)
    return hub
  })

  const space = createBlockBInteriorSpace(data)

  return {
    scene,
    space,
    portals: data.portals,
    roomDirectory: data.roomDirectory,
    update(dt) {
      for (const hub of fanHubs) hub.rotation.y += dt * 4.2
    },
    dispose() {
      for (const m of meshes) m.dispose()
      for (const g of Object.values(geometries)) g.dispose()
      for (const m of Object.values(materials)) m.dispose()
      for (const t of Object.values(textures)) t.dispose()
      for (const m of signMeshes) m.geometry.dispose(), m.material.dispose()
      for (const t of signTextures) t.dispose()
      fanBladeGeo.dispose()
      fanBladeMat.dispose()
      for (const l of pointLights) l.dispose()
      sun.shadow.dispose()
    },
  }
}
