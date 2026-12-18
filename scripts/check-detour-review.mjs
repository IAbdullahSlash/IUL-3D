// Warns ahead of the hostel detour review date that test/routing-service.test.js
// enforces (W27A.05). Exits 1 once the date has passed. Never moves the date:
// that needs a dated review decision in docs/remaining-work/registers/detours.csv.
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../test/routing-service.test.js', import.meta.url), 'utf8')
const reviewBy = source.match(/const reviewBy = '(\d{4}-\d{2}-\d{2})'/)?.[1]
if (!reviewBy) throw new Error('reviewBy not found in test/routing-service.test.js')
const pairs = [...source.matchAll(/^\s+'([a-z0-9-]+\|[a-z0-9-]+)': \{ ceiling/gm)].map(m => m[1])
const today = process.env.DETOUR_TODAY ?? new Date().toISOString().slice(0, 10)
const days = Math.round((Date.parse(reviewBy) - Date.parse(today)) / 86_400_000)
const register = readFileSync(new URL('../docs/remaining-work/registers/detours.csv', import.meta.url), 'utf8')
const pending = register.trim().split(/\r?\n/).slice(1).filter(line => line.split(',')[7] === 'Pending').length

console.log(`${pairs.length} unresolved detours, ${pending} pending in detours.csv, review by ${reviewBy} UTC`)
if (days < 0) {
  console.error(`Overdue by ${-days} days. npm test fails until each pair has a dated decision in detours.csv and test/routing-service.test.js is updated to match: a new reviewBy date, or the pair moved out of unresolvedDetours.`)
  process.exit(1)
}
const level = days <= 7 ? 'URGENT' : days <= 14 ? 'Soon' : days <= 30 ? 'Upcoming' : 'OK'
console.log(`${level}: ${days} days left${days <= 30 ? '. Record a dated decision for each pair in detours.csv.' : '.'}`)
