// Campus time is India Standard Time (UTC+05:30, no daylight saving), whatever
// the visitor's own time zone.
const istOffsetMinutes = 330

/** The campus clock for `date`: fractional hour, whole minutes and an HH:MM label. */
export function campusTime(date = new Date()) {
  const utcMinutes = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60
  const minutes = (utcMinutes + istOffsetMinutes) % 1440
  const whole = Math.floor(minutes)
  return { hour: minutes / 60, minutes: whole, label: clockLabel(whole / 60) }
}

export function clockLabel(hour) {
  const minutes = Math.round(hour * 60) % 1440
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

/** Night for the HUD's sun or moon icon: between dusk and dawn. */
export const isNightHour = (hour) => hour < 6 || hour >= 18.75
