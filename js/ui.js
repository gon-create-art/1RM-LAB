// Éléments d'interface partagés : notification (toast) et minuteur de repos.

let tt;
function tip(m) {
  const t = $('#ts');
  t.textContent = m;
  t.classList.add('on');
  clearTimeout(tt);
  tt = setTimeout(() => t.classList.remove('on'), 2800);
}

let TI = null, TR = 0;  // intervalle du minuteur, secondes restantes
function rest(sec) {
  clearInterval(TI);
  TR = sec;
  const e = $('#tm');
  e.hidden = false;
  const u = () => { e.innerHTML = `⏱ Repos ${Math.floor(TR / 60)}:${p2(TR % 60)} <button data-tm="30">+30 s</button><button data-tm="0" aria-label="Arrêter">✕</button>`; };
  u();
  TI = setInterval(() => {
    TR--;
    if (TR <= 0) {
      clearInterval(TI);
      e.hidden = true;
      tip('Repos terminé : série suivante !');
      if (navigator.vibrate) navigator.vibrate([250, 100, 250]);
    } else u();
  }, 1000);
}
