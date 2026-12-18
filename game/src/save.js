// save.js — saved build persistence: campaign progress, deck, relics and the
// Endless Court record (unlock + best depth, inside run.endless) in localStorage,
// so Continue resumes the exact run. All access is guarded (private mode, file://, etc).

const KEY = 'ashen-court-save-v1';

export function loadSavedBuild() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !data.run || !Array.isArray(data.run.deck)) return null;
    return data;
  } catch {
    return null;
  }
}

export function storeSavedBuild(state) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ run: state.run, savedAt: Date.now() }));
  } catch { /* storage unavailable — the run simply will not persist */ }
}

export function clearSavedBuild() {
  try { window.localStorage.removeItem(KEY); } catch { /* ignore */ }
}
