'use strict';
/* ============================================================
   touch.js — планшет: место для экранной клавиатуры, страница не
   масштабируется вместо карты, подсветка не залипает после касания.
   ============================================================ */
(function () {
  const root = document.documentElement, vv = window.visualViewport;
  const coarse = window.matchMedia && matchMedia('(pointer:coarse)').matches;
  const on = () => { if (root.classList.contains('touch')) return; root.classList.add('touch'); if (!matchMedia('(any-hover:hover)').matches) dropHover(); };

  /* на экране без мыши :hover держится после касания до следующего нажатия — убираем эти правила */
  function dropHover() {
    const clean = list => { for (let i = list.cssRules.length - 1; i >= 0; i--) {
      const r = list.cssRules[i]; if (r.cssRules && !r.selectorText) { clean(r); continue; }
      if (!r.selectorText || !r.selectorText.includes(':hover')) continue;
      const keep = r.selectorText.split(/,(?![^(]*\))/).filter(x => !x.includes(':hover'));
      if (keep.length) r.selectorText = keep.join(','); else list.deleteRule(i);
    } };
    [...document.styleSheets].forEach(s => { try { clean(s); } catch (e) { /* чужая таблица шрифтов */ } });
  }

  /* клавиатура закрывает низ экрана: окна поднимаются над ней, поле ввода остаётся на виду */
  function fit() {
    const kb = vv.scale > 1.05 ? 0 : Math.max(0, Math.round(window.innerHeight - vv.height)), open = kb > 120;
    root.style.setProperty('--kb', (open ? kb : 0) + 'px'); document.body.classList.toggle('kbd', open);
    if (!open) return;
    window.scrollTo(0, 0);
    const a = document.activeElement; if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) requestAnimationFrame(() => a.scrollIntoView({ block: 'nearest' }));
  }
  if (vv) vv.addEventListener('resize', fit);

  /* пояснение к показателю: с мышью оно всплывает само, пальцем открывается касанием */
  document.addEventListener('click', e => {
    const old = document.getElementById('mtip'); if (old) old.remove(); if (!root.classList.contains('touch')) return;
    const m = e.target.closest && e.target.closest('#metrics .metric'); if (!m || !m.title || (old && old.dataset.k === m.id)) return;
    const d = document.createElement('div'), r = m.getBoundingClientRect(); d.id = 'mtip'; d.dataset.k = m.id; d.textContent = m.title; document.body.append(d);
    d.style.left = Math.max(8, Math.min(innerWidth - d.offsetWidth - 8, r.left)) + 'px'; d.style.top = r.bottom + 10 + 'px';
  }, true);
  /* экранная клавиатура открывается только тогда, когда игрок сам нажал на поле. Код ставит курсор в поле лишь для мыши и обычной клавиатуры:
     иначе на планшете она выскакивает при выборе исполнителя, готового приказа, вопроса ведущему и закрывает пол-экрана */
  let finger = coarse;
  window.addEventListener('pointerdown', e => { finger = e.pointerType !== 'mouse'; }, true);
  [HTMLInputElement, HTMLTextAreaElement].forEach(C => { const f = HTMLElement.prototype.focus; C.prototype.focus = function (o) { if (finger && !/^(checkbox|radio|button|range)$/.test(this.type)) return; f.call(this, o); }; });
  document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
  if (coarse) on(); else window.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') on(); });
})();
