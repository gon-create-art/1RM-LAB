// Rendu global et gestion des événements (chargé en dernier).

function R() {
  $('#us').innerHTML = U.map(u => `<button class="chip${u === S.u ? ' on' : ''}" data-u="${u}">${u}${u === ME ? ' ✎' : ''}</button>`).join('');
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.v === S.v));
  $('#m').innerHTML = S.v === 'h' ? home() : S.v === 's' ? seance() : S.v === 'l' ? planning() : prog();
  if (S.v === 'h') lst();
}

document.addEventListener('click', e => {
  const t = e.target, c = s => t.closest(s);

  // En-tête
  if (c('#lk')) { lock(); return; }
  if (c('#sy')) { pull(); return; }
  if (c('#th')) {
    const d = document.documentElement;
    const cu = d.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    d.dataset.theme = S.t = cu === 'dark' ? 'light' : 'dark';
    save();
    return;
  }

  // Fermeture de la fiche
  if (t.dataset.x) { $('#ov').innerHTML = ''; if (S.v === 'h') lst(); return; }

  // Profil / onglet
  const u = c('[data-u]'); if (u) { S.u = u.dataset.u; save(); R(); pull(1); return; }
  const v = c('[data-v]'); if (v) { S.v = v.dataset.v; save(); R(); window.scrollTo(0, 0); return; }

  // Toute modification est refusée hors de son propre profil
  if (!canEdit() && c('[data-pd],[data-go],[data-t],[data-rm],#fin,[data-del],#sv')) return;

  // Planning
  const pd = c('[data-pd]');
  if (pd) { const p = pd.dataset.pd.split('|'); S.pl[S.u][p[0]].splice(+p[1], 1); save(); R(); return; }
  const go = c('[data-go]');
  if (go) {
    const d = go.dataset.go;
    S.s = S.s || {};
    S.s[S.u] = { ex: (S.pl[S.u][d] || []).slice(), d: {} };
    S.v = 's';
    save(); R(); window.scrollTo(0, 0);
    return;
  }

  // Séance
  const tb = c('[data-t]');
  if (tb) {
    const s = S.s[S.u], p = tb.dataset.t.split('|'), key = s.ex[p[0]] + p[1];
    s.d[key] = !s.d[key];
    save();
    if (s.d[key]) rest(90);
    R();
    return;
  }
  const rm = c('[data-rm]'); if (rm) { S.s[S.u].ex.splice(+rm.dataset.rm, 1); save(); R(); return; }
  const tm = c('[data-tm]');
  if (tm) { if (tm.dataset.tm === '30') TR += 30; else { clearInterval(TI); $('#tm').hidden = true; } return; }
  if (c('#fin')) { S.s[S.u] = { ex: [], d: {} }; save(); R(); tip('Séance terminée, bravo ! 💪'); return; }

  // Exercices
  const r = c('.row'); if (r) { sheet(+r.dataset.i); return; }
  const dl = c('[data-del]'); if (dl) { L().splice(+dl.dataset.del, 1); save(); hist(); return; }
  if (c('#sv')) {
    const w = +$('#w').value, r = +$('#r').value;
    if (!(w > 0 && r >= 1 && r <= 12)) { calc(); return; }
    const pb = best(A[cur].n), pr = pb > 0 && est(w, r) > pb + .05;
    L().push({ d: today(), e: A[cur].n, w, r });
    save(); hist(); push(A[cur].n, w, r);
    const b = $('#sv');
    b.textContent = pr ? '🏆 Nouveau record !' : 'Enregistré ✓';
    setTimeout(() => { if ($('#sv')) $('#sv').textContent = 'Enregistrer la série'; }, pr ? 2500 : 1200);
  }
});

document.addEventListener('input', e => {
  const i = e.target.id;
  if (i === 'w' || i === 'r') calc();
  if (i === 'q') { q = e.target.value; lst(); }
});

document.addEventListener('change', e => {
  const i = e.target.id, val = e.target.value;
  if (!canEdit() && (e.target.dataset.pa !== undefined || i === 'sa')) return;
  if (e.target.dataset.pa !== undefined && val) {
    const d = e.target.dataset.pa, pl = (S.pl = S.pl || {})[S.u] = S.pl[S.u] || {};
    (pl[d] = pl[d] || []).push(val);
    save(); R();
    return;
  }
  if (i === 'ps') { S.p = val; save(); R(); }
  if (i === 'sa' && val) {
    const s = (S.s = S.s || {})[S.u] = S.s[S.u] || { ex: [], d: {} };
    if (s.ex.indexOf(val) < 0) s.ex.push(val);
    save(); R();
  }
});

// Verrouillage
let HT = 0;
document.addEventListener('submit', e => { e.preventDefault(); unlock($('#gp').value); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) HT = Date.now();
  else if (KEY && Date.now() - HT > 300000) lock();  // reverrouille après 5 min en arrière-plan
});

// Démarrage
if (S.t) document.documentElement.dataset.theme = S.t;
if (CFG.PASSWORD) unlock(CFG.PASSWORD);
else setTimeout(() => $('#gp').focus(), 50);
