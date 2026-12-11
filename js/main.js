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
  if (c('#lk')) { logout(); return; }
  if (c('#sy')) { sync(true); return; }
  if (c('#th')) {
    const d = document.documentElement;
    const cu = d.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    d.dataset.theme = S.t = cu === 'dark' ? 'light' : 'dark';
    save();
    return;
  }

  // Fermeture de la fiche
  if (t.dataset.x) { $('#ov').innerHTML = ''; if (S.v === 'h') lst(); return; }

  // Profil / onglet : affichage instantané depuis les données locales, sans appel réseau
  const u = c('[data-u]'); if (u) { S.u = u.dataset.u; save(); R(); return; }
  const v = c('[data-v]');
  if (v) { S.v = v.dataset.v; if (S.v === 'h') closeGroups(); save(); R(); window.scrollTo(0, 0); return; }

  // Toute modification est refusée hors de son propre profil
  if (!canEdit() && c('[data-pd],[data-go],[data-t],[data-rm],#fin,[data-del],[data-ed],#ca,#sv')) return;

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

  // Exercices : catégorie, groupes repliables, fiche
  const k = c('[data-k]'); if (k) { S.k = k.dataset.k; closeGroups(); save(); R(); return; }
  const g = c('[data-g]'); if (g) { toggleGroup(g.dataset.g); return; }
  const r = c('.row'); if (r) { sheet(+r.dataset.i); return; }
  const dl = c('[data-del]');
  if (dl) {
    const id = dl.dataset.del;
    if (ED === id) editEnd();
    act({ op: 'delete', u: S.u, id });
    hist();
    return;
  }
  const ed = c('[data-ed]'); if (ed) { editStart(ed.dataset.ed); return; }
  if (c('#ca')) { editEnd(); return; }
  if (c('#sv')) {
    const a = A[cur], n = a.n, w = inW(), r = inR(), d = $('#dt').value;
    if (!okv(a.c, w, r)) { calc(); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { tip('Choisis une date valide.'); return; }
    const fl = (m, ms) => {
      $('#sv').textContent = m;
      setTimeout(() => { if ($('#sv') && !ED) $('#sv').textContent = 'Enregistrer la série'; }, ms);
    };
    if (ED) {
      const id = ED;
      editEnd();
      if (!L().some(o => o.id === id)) { tip('Cette série n’existe plus.'); return; }
      act({ op: 'update', u: S.u, id, d, w, r });
      hist();
      fl('Modifié ✓', 1200);
    } else {
      const pb = best(n), pr = pb > 0 && val({ w, r }, a.c) > pb + .05;
      act({ op: 'add', u: S.u, s: { id: uid(), d, e: n, w, r } });
      hist();
      fl(pr ? '🏆 Nouveau record !' : 'Enregistré ✓', pr ? 2500 : 1200);
    }
  }
});

document.addEventListener('input', e => {
  const i = e.target.id;
  if (i === 'w' || i === 'r') calc();
  if (i === 'q') { q = e.target.value; SCL.clear(); lst(); }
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

// Connexion
document.addEventListener('submit', e => { e.preventDefault(); unlock($('#gp').value); });

// Démarrage : session encore valide → on entre directement, sinon écran de mot de passe
if (S.t) document.documentElement.dataset.theme = S.t;
rebuildCatalog();  // catalogue du dernier sync (S.cat), sinon catalogue de secours
if (hasSession()) enter();
else {
  if (S.tk) clearSession();  // jeton expiré
  if (CFG.PASSWORD) unlock(CFG.PASSWORD);
  else setTimeout(() => $('#gp').focus(), 50);
}
