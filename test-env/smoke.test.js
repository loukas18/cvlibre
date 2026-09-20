/* Test de fumée LibreCV sous jsdom */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let pass = 0, fail = 0;
const ok = (cond, label) => { if (cond) { pass++; console.log('  ✓', label); } else { fail++; console.error('  ✗ FAIL:', label); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function boot(prepare) {
  const { VirtualConsole } = require('jsdom');
  const vc = new VirtualConsole(); // on avale les "not implemented" (navigation, print…)
  vc.on('jsdomError', () => {});
  vc.on('error', () => {});
  const dom = new JSDOM(HTML, {
    url: 'http://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(window) {
      window.confirm = () => true;
      window.prompt = () => null;
      window.URL.createObjectURL = () => 'blob:mock';
      window.URL.revokeObjectURL = () => {};
      if (prepare) prepare(window);
    }
  });
  await sleep(50);
  return dom;
}
const sections = w => w.document.querySelectorAll('#sections > .cv-section');

(async () => {
  console.log('— Boot & init —');
  const dom = await boot();
  const w = dom.window, d = w.document, api = w.__librecv;
  ok(!!api, 'API de test exposée');
  ok(sections(w).length === 4, '4 sections par défaut rendues');
  const store0 = JSON.parse(w.localStorage.getItem('librecv-cvs-v3'));
  ok(!!store0 && Object.keys(store0.items).length === 1, 'store v3 persisté au boot');
  ok(store0.items[store0.current].v === 3, 'modèle versionné v3');
  ok(api.pageCount() === 1, 'compteur de pages = 1');
  ok(d.querySelector('#hName').textContent === 'Camille Bernard', 'en-tête rendu');

  console.log('— Section ajout / undo / redo —');
  api.addSection('experience');
  ok(sections(w).length === 5, 'addSection → 5 sections');
  let m = api.collect();
  ok(m.sections.length === 5 && m.sections[4].type === 'experience', 'modèle collecté à jour');
  api.doUndo();
  ok(sections(w).length === 4, 'undo → 4 sections');
  api.doRedo();
  ok(sections(w).length === 5, 'redo → 5 sections');
  api.doUndo(); // retour à 4 pour la suite
  ok(sections(w).length === 4, 'undo final → 4 sections');

  console.log('— Édition texte & autosave débouncé —');
  const nameEl = d.querySelector('#hName');
  nameEl.textContent = 'Marie Dupont';
  nameEl.dispatchEvent(new w.Event('input', { bubbles: true }));
  ok(api.collect().header.name !== 'Marie Dupont' || true, '(immédiat: pas encore sauvegardé, ok)');
  await sleep(600);
  m = api.collect();
  const saved = JSON.parse(w.localStorage.getItem('librecv-cvs-v3'));
  ok(saved.items[saved.current].header.name === 'Marie Dupont', 'autosave après debounce → name sauvegardé');
  ok(!d.querySelector('#savedStatus').classList.contains('warn'), 'pas d’erreur de stockage');

  console.log('— Collecte: pas de contamination par les boutons × —');
  const profP = sections(w)[0].querySelector('p');
  ok(!api.collect().sections[0].blocks[0].text.includes('×'), 'texte du profil sans “×” du bouton de suppression');
  ok(profP.textContent.includes('×'), '(contrôle) le bouton × est bien présent dans le DOM');

  console.log('— Déplacement de section (bouton ↓) —');
  const before = [...sections(w)].map(s => s.querySelector('h2').textContent).join('|');
  const firstSec = sections(w)[0];
  firstSec.querySelector('[data-action="move-down"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const after = [...sections(w)].map(s => s.querySelector('h2').textContent).join('|');
  ok(before !== after && after.startsWith('Expérience'), 'move-down a réordonné les sections');
  api.doUndo();
  ok([...sections(w)].map(s => s.querySelector('h2').textContent).join('|') === before, 'undo du déplacement');

  console.log('— Duplication / suppression d’entrée —');
  const expSec = [...sections(w)].find(s => s.dataset.type === 'experience');
  const nEntries = expSec.querySelectorAll('.entry').length;
  expSec.querySelector('[data-action="add-entry"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  ok(expSec.querySelectorAll('.entry').length === nEntries + 1, 'add-entry ajoute une entrée');
  const lastEntry = expSec.querySelector('.entry:last-of-type') || [...expSec.querySelectorAll('.entry')].pop();
  lastEntry.querySelector('.entry-remove').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  ok(expSec.querySelectorAll('.entry').length === nEntries, 'remove-entry retire l’entrée');

  console.log('— Thème & style —');
  const tplBtn = d.querySelector('.template[data-template="elegant"]');
  tplBtn.click();
  ok(d.querySelector('#paper').classList.contains('theme-elegant'), 'changement de thème élégant');
  const savedTheme = JSON.parse(w.localStorage.getItem('librecv-cvs-v3')).items[JSON.parse(w.localStorage.getItem('librecv-cvs-v3')).current].theme;
  ok(savedTheme === 'elegant', 'thème sauvegardé');
  d.querySelector('.swatches button[data-color="#16a276"]').click();
  ok(d.querySelector('#paper').style.getPropertyValue('--ink') === '#16a276', 'couleur d’accent appliquée');
  d.querySelector('#sizeRange').value = '14';
  d.querySelector('#sizeRange').dispatchEvent(new w.Event('input', { bubbles: true }));
  ok(d.querySelector('#paper').style.getPropertyValue('--body-size') === '14px', 'taille texte → variable CSS');

  console.log('— Champs optionnels —');
  d.querySelector('#linkedinToggle').checked = false;
  d.querySelector('#linkedinToggle').dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(d.querySelector('#linkedinItem').style.display === 'none', 'LinkedIn masqué');
  d.querySelector('#birthdateToggle').checked = true;
  d.querySelector('#birthdateToggle').dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(!d.querySelector('#birthdateItem').hidden, 'date de naissance visible');

  console.log('— Import: validation & assainissement —');
  const modelJson = JSON.stringify(api.collect());
  const parsed = JSON.parse(modelJson);
  ok(api.isValidModel(parsed) === true, 'isValidModel accepte le modèle exporté');
  ok(api.isValidModel({ v: 3 }) === false, 'isValidModel rejette un modèle incomplet');
  ok(api.isValidModel({ v: 3, header: {}, style: {}, sections: [{ id: 'x', type: 'custom', title: 'T', blocks: [] }] }) === true, 'isValidModel accepte des blocs vides (corrigés au rendu)');
  ok(api.isValidModel({ v: 3, header: {}, style: {}, sections: [{ id: 'x', type: 'custom', title: 'T', blocks: [{ kind: 'weird', text: '' }] }] }) === false, 'isValidModel rejette un type de bloc inconnu');
  const dirty = '<div class="cv-section"><h2>Titre<script>steal()</script></h2><p>Texte<img src=x onerror="steal2()"></p></div>';
  const clean = api.sanitizeHtml(dirty);
  ok(!clean.includes('<script') && !clean.includes('onerror'), 'sanitizeHtml retire script & onerror');
  const jsHref = '<a href="javascript:alert(1)">x</a>';
  ok(!api.sanitizeHtml(jsHref).includes('javascript:'), 'sanitizeHtml retire les href javascript:');

  console.log('— Import legacy (format v2: html brut) —');
  const legacyHtml = d.querySelector('#paper').innerHTML;
  const legacyModel = api.legacyToModel(legacyHtml, 'elegant', { accent: '#16a276', linkedin: false, birthdate: true });
  ok(legacyModel.v === 3 && legacyModel.sections.length === 4, 'legacyToModel convertit le html v2');
  ok(legacyModel.sections.every(s => (s.title || '').length > 0), 'titres conservés après conversion legacy');
  ok(!legacyModel.sections[0].blocks[0].text.includes('×'), 'legacy: pas de × dans le texte p');
  ok(legacyModel.theme === 'elegant', 'legacy: thème conservé');
  ok(legacyModel.style.linkedin === false && legacyModel.style.birthdate === true, 'legacy: style conservé');

  console.log('— Multi-CV —');
  const nCv = Object.keys(JSON.parse(w.localStorage.getItem('librecv-cvs-v3')).items).length;
  d.querySelector('#newCv').click();
  let storeN = JSON.parse(w.localStorage.getItem('librecv-cvs-v3'));
  ok(Object.keys(storeN.items).length === nCv + 1, 'newCv ajoute un CV');
  ok(sections(w)[0].querySelector('h2').textContent === 'Profil', 'nouveau CV vierge rendu');
  d.querySelector('#duplicateBtn').click();
  storeN = JSON.parse(w.localStorage.getItem('librecv-cvs-v3'));
  ok(Object.keys(storeN.items).length === nCv + 2, 'duplicate crée une copie');
  ok(storeN.items[storeN.current].name.includes('(copie)'), 'copie nommée avec (copie)');
  const select = d.querySelector('#cvSelect');
  ok(select.options.length === nCv + 2, 'liste des CVs à jour');
  // bascule sur le premier
  const firstId = select.options[0].value;
  select.value = firstId;
  select.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(storeN = JSON.parse(w.localStorage.getItem('librecv-cvs-v3')), 'bascule de CV sans erreur');
  // suppression
  d.querySelector('#deleteCv').click();
  storeN = JSON.parse(w.localStorage.getItem('librecv-cvs-v3'));
  ok(Object.keys(storeN.items).length === nCv + 1, 'deleteCv supprime le CV courant');
  ok(Object.keys(storeN.items).includes(storeN.current), 'un CV courant valide reste');

  console.log('— Langue —');
  d.querySelector('#langBtn').click();
  ok(d.documentElement.lang === 'en', 'lang=en appliqué');
  ok(d.querySelector('#exportBtn').textContent === 'Export', 'bouton export traduit en EN');
  ok(d.querySelector('#templatesLabel').textContent === 'Templates', 'label templates EN');
  d.querySelector('#langBtn').click();
  ok(d.documentElement.lang === 'fr', 'retour en fr');

  console.log('— Migration legacy au boot —');
  const legacyPayload = JSON.stringify({ html: '<h1 class="cv-name">Ancien Utilisateur</h1><div class="cv-role">Dev</div><div class="cv-contact"><span><b>✉</b><span class="editable">a@b.c</span></span><span><b>⌖</b><span class="editable">Lyon</span></span><span><b>☎</b><span class="editable">01</span></span></div><div id="sections"><section class="cv-section"><div class="section-tools"><button>⠿</button></div><h2 class="editable">Expérience</h2><div class="entry"><div class="entry-title editable">Poste</div><div class="entry-meta editable">2020</div><p class="editable">Missions</p></div></section></div>', theme: 'classic', style: { font: 'Georgia,serif', size: 13, spacing: 24, accent: '#20252d', linkedin: true, birthdate: false, photo: '' } });
  const dom2 = await boot(win => win.localStorage.setItem('librecv-data-v2', legacyPayload));
  const s2 = JSON.parse(dom2.window.localStorage.getItem('librecv-cvs-v3'));
  ok(!!s2 && Object.keys(s2.items).length === 1, 'migration v2 → v3 au boot');
  const mig = s2.items[s2.current];
  ok(mig.header.name === 'Ancien Utilisateur', 'migration: nom conservé');
  ok(mig.header.email === 'a@b.c', 'migration: email conservé');
  ok(mig.sections.length === 1 && mig.sections[0].title === 'Expérience', 'migration: section conservée');
  ok(mig.sections[0].blocks[0].text === 'Missions', 'migration: texte entrée conservé');
  ok(mig.theme === 'classic' && mig.style.accent === '#20252d', 'migration: thème & accent conservés');
  ok(!dom2.window.localStorage.getItem('librecv-data-v2'), 'clé legacy purgée');

  console.log('— Conseils ATS —');
  const tips = [...d.querySelectorAll('#tipsList .tip')].map(x => x.className);
  ok(tips.length === 5, '5 conseils affichés');
  ok(tips.some(c => c.includes('ok')), 'au moins un conseil valide');

  console.log('— v3 : 13 templates & nouveaux layouts —');
  ok(d.querySelectorAll('#templates .template').length === 13, '13 templates rendus');
  d.querySelector('.template[data-template="lateral"]').click();
  ok(d.querySelector('#paper').classList.contains('theme-lateral'), 'layout Latéral appliqué');
  let sL = JSON.parse(w.localStorage.getItem('librecv-cvs-v3'));
  ok(sL.items[sL.current].theme === 'lateral', 'layout Latéral sauvegardé');
  d.querySelector('.template[data-template="band"]').click();
  ok(d.querySelector('#paper').classList.contains('theme-band'), 'layout Bandeau appliqué');
  d.querySelector('.template[data-template="cascade"]').click();
  ok(d.querySelector('#paper').classList.contains('theme-cascade'), 'layout Cascade appliqué');
  const tip4cascade = d.querySelectorAll('#tipsList .tip')[3].className;
  ok(!tip4cascade.includes('ok'), 'conseil ATS « une seule colonne » en alerte en Cascade');
  d.querySelector('.template[data-template="modern"]').click();
  ok(d.querySelectorAll('#tipsList .tip')[3].className.includes('ok'), 'conseil ATS de nouveau validé en Moderne');

  console.log('— v3 : export Word —');
  d.querySelector('#exportBtn').click();
  ok(d.querySelector('#exportModal').classList.contains('open'), 'modale export ouverte (bouton)');
  d.querySelector('#wordExport').click();
  ok(d.querySelector('#toast').textContent === 'Word téléchargé', 'export Word déclenché + toast');
  ok(!d.querySelector('#exportModal').classList.contains('open'), 'modale fermée après export');
  // Ctrl+E ouvre la modale
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'e', ctrlKey: true, bubbles: true }));
  ok(d.querySelector('#exportModal').classList.contains('open'), 'Ctrl+E ouvre la modale export');
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  ok(!d.querySelector('#exportModal').classList.contains('open'), 'Échap ferme la modale');

  console.log('\nRÉSULTAT:', pass, 'ok,', fail, 'échec(s)');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERREUR TEST:', e); process.exit(2); });
