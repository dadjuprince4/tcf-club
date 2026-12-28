/* Registre des séries.
   - Compréhension orale : data/co/serie-NN.json + data/co/index.json (état)
   - Compréhension écrite : data/ce/serie-NN.json + data/ce/index.json (état) */
const pad = (n) => String(n).padStart(2, '0');

export function hasContent(id) {
  return /^c[oe]-\d+$/.test(id);
}

export async function loadSeries(id) {
  const m = /^(co|ce)-(\d+)$/.exec(id);
  if (!m) return null;
  try {
    const r = await fetch(`data/${m[1]}/serie-${pad(m[2])}.json`, { cache: 'no-cache' });
    return r.ok ? await r.json() : null;
  } catch (e) { return null; }
}

/* État des séries : prêtes ou non (data/<épreuve>/index.json) */
const manifests = {};
export async function loadManifest(skill = 'co') {
  if (manifests[skill]) return manifests[skill];
  try {
    const r = await fetch(`data/${skill}/index.json`, { cache: 'no-cache' });
    manifests[skill] = r.ok ? await r.json() : [];
  } catch (e) { manifests[skill] = []; }
  return manifests[skill];
}
