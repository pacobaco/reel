// Builds lib/tunes.json from the O'Neill's Music of Ireland (1903) ABC transcriptions
// shipped in the music21 corpus (music21/corpus/oneills1850). Run scripts/parse-oneills.mjs first.
import fs from 'fs';
import abcjs from 'abcjs';
const all = JSON.parse(fs.readFileSync(process.argv[2] || '/workspace/reel-build/all.json', 'utf8'));
// [O'Neill number, type] — every tune here exists in the source; type follows O'Neill's sections.
const PICK = [
  [708,'jig'],[732,'jig'],[755,'jig'],[775,'jig'],[795,'jig'],[847,'jig'],[861,'jig'],[898,'jig'],
  [929,'jig'],[965,'jig'],[966,'jig'],[971,'jig'],[987,'jig'],[1000,'jig'],[1003,'jig'],[1019,'jig'],
  [1043,'jig'],[1099,'jig'],[964,'jig'],
  [1116,'slip jig'],[1155,'slip jig'],[1150,'slip jig'],
  [1191,'reel'],[1199,'reel'],[1218,'reel'],[1240,'reel'],[1268,'reel'],[1277,'reel'],[1284,'reel'],
  [1308,'reel'],[1343,'reel'],[1392,'reel'],[1406,'reel'],[1418,'reel'],[1425,'reel'],[1509,'reel'],
  [1518,'reel'],[1519,'reel'],[1264,'reel'],
  [1556,'hornpipe'],[1575,'hornpipe'],[1577,'hornpipe'],[1603,'hornpipe'],[1700,'hornpipe'],
  [1733,'hornpipe'],[1753,'hornpipe'],[1627,'hornpipe'],[1642,'hornpipe'],[1628,'hornpipe'],
  [1793,'set dance'],
  [1814,'march'],
  [203,'air'],[392,'air'],[199,'air'],[507,'air'],[188,'air'],[422,'air'],
];
const small = new Set(['the','of','to','a','an','and','in','on','at','for','from','is']);
function cleanTitle(t) {
  t = t.trim().replace(/\.(?=,|$)/g, '').replace(/\s*\.\s*$/, '').trim();
  const m = t.match(/^(.*),\s*(The|A)$/i); if (m) t = `${m[2]} ${m[1]}`;
  if (t === t.toUpperCase()) t = t.toLowerCase();
  t = t.replace(/\s*\((1st|2nd) Setting\)|\.?\s*(1st|2nd) Setting/i, '');
  return t.split(/\s+/).map((w, i) => (i > 0 && small.has(w.toLowerCase())) ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1)).join(' ')
    .replace(/O'n/g, "O'N").replace(/Mcl/g, 'McL');
}
const slug = s => s.toLowerCase().replace(/^the /, '').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function transcriber(z) {
  for (const s of z) {
    if (/henrik\.norbeck/.test(s)) return 'Henrik Norbeck';
    const m = s.replace(/"/g, '').match(/(?:transcri\w*|\d{4}) (?:by|be)\s+([^,<(]+?)(?:[,<(]|\s+\d|$)/i);
    if (m) return m[1].trim().replace(/A\. ?LEE WORMAN|LEE WORMAN/i, 'A. Lee Worman').replace(/^mvhplank$/, 'mvhplank').replace(/Trish s?O'Nei$/, "Trish O'Neil");
    if (/henrik\.norbeck/.test(s)) return 'Henrik Norbeck';
  }
  return 'uncredited volunteer (O\'Neill\'s ABC project)';
}
const out = []; const seen = new Set();
for (const [num, type] of PICK) {
  const t = all.find(x => Number(x.X) === num);
  if (!t) { console.error('missing', num); continue; }
  // Keep only the musical body plus essential headers; source fields are kept as metadata.
  const lines = t.abc.split('\n');
  const kIdx = lines.findIndex(l => /^K:/.test(l));
  const body = lines.slice(kIdx + 1).filter(l => !/^[A-JL-Za-z]:/.test(l) && !/^%/.test(l)).join('\n').trim();
  const title = cleanTitle(t.T[0]);
  const M = (t.M || '4/4').replace(/\s/g, '');
  const abc = [`X:1`, `T:${title}`, `M:${M}`, `L:${t.L || '1/8'}`, `K:${t.K}`, body].join('\n');
  const [tune] = abcjs.parseOnly(abc);
  const audio = tune.setUpAudio({});
  const notes = audio.tracks[0].filter(e => e.cmd === 'note');
  if (notes.length < 16) { console.error('too few notes', num, title); continue; }
  let id = slug(title); if (type === 'air' && (seen.has(id) || ['blackbird','morning-star'].includes(id))) id += '-air'; if (type === 'set dance') id += '-set-dance'; if (seen.has(id)) id += '-' + num; seen.add(id);
  const key = t.K.replace(/\s.*/, '');
  out.push({ id, title, type, meter: M, key, oneill: num, transcriber: transcriber(t.Z), abc,
    lowest: Math.min(...notes.map(n => n.pitch)), highest: Math.max(...notes.map(n => n.pitch)) });
}
fs.writeFileSync('lib/tunes.json', JSON.stringify(out, null, 1));
console.log(out.length, 'tunes');
for (const o of out) console.log(o.oneill, o.type.padEnd(9), o.meter.padEnd(4), o.key.padEnd(5), o.id.padEnd(34), o.transcriber, o.lowest, o.highest);
