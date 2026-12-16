// Only expose a validated public Git revision. Local exports may supply
// VITE_CAMPUS_REVISION explicitly, as before.
const revision = process.env.VITE_CAMPUS_REVISION || process.env.VERCEL_GIT_COMMIT_SHA

export default {
  define: /^[a-f0-9]{7,40}$/i.test(revision)
    ? { 'import.meta.env.VITE_CAMPUS_REVISION': JSON.stringify(revision) }
    : {},
}
