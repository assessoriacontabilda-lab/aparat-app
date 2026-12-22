/* pix-valor.js v1 - APARAT (07/12/2026)
   Botao "Copiar chave PIX" da aba Honorarios do cliente (#ap-pix-btn / #ap-pix2-btn)
   passa a copiar o PIX COPIA E COLA ja com o valor dos honorarios em aberto.
   Sem honorario em aberto (ou se algo falhar) -> copia so a chave, como antes.
   Nao mexe no aparat-fix.js: intercepta o clique em captura e usa window.__COBRA__.pix. */
(function () {
  if (window.__APARAT_PIX_VALOR__) return;
  window.__APARAT_PIX_VALOR__ = 1;

  var IDS = ['ap-pix-btn', 'ap-pix2-btn'];
  var TXT = '\ud83d\udccb Copiar PIX com o valor';

  function cliente() {
    try { return (typeof CURRENT_CLIENTE !== 'undefined' && CURRENT_CLIENTE) ? String(CURRENT_CLIENTE) : ''; } catch (e) { return ''; }
  }
  function num(v) {
    var s = String(v == null ? '' : v).replace(/[^\d,.-]/g, '');
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    var n = parseFloat(s);
    return isFinite(n) ? Math.round(n * 100) / 100 : 0;
  }
  function pago(st) { return /pago|confirm|baixad|quitad/i.test(String(st || '')); }
  function soAZ(s) {
    s = String(s || '');
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s.toUpperCase().replace(/[^A-Z0-9]/g, '');
  }
  function money(n) { var p = n.toFixed(2).split('.'); return 'R$ ' + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + p[1]; }
  function aviso(m) { try { if (typeof notif === 'function') { notif(m, 'success'); return; } } catch (e) {} }

  async function abertos(nome) {
    var d = null;
    try { d = firebase.firestore(); } catch (e) {}
    if (!d) return null;
    var q = await d.collection('honorarios').where('cliente', '==', nome).get();
    var lista = [];
    q.forEach(function (x) {
      var o = x.data() || {};
      if (pago(o.status) || !o.vencimento) return;
      var v = num(o.valor);
      if (v <= 0) return;
      lista.push({ id: x.id, ref: String(o.referencia || ''), venc: String(o.vencimento), valor: v });
    });
    lista.sort(function (a, b) { return a.venc < b.venc ? -1 : a.venc > b.venc ? 1 : 0; });
    return lista;
  }

  function txidDe(lista, nome) {
    var base = lista.length === 1 ? 'HON' + soAZ(lista[0].ref).slice(0, 6) : 'HONVARIOS';
    return (base + soAZ(nome).slice(0, 10)).slice(0, 25) || 'APARAT';
  }

  async function copiar(txt) {
    try { await navigator.clipboard.writeText(txt); return true; } catch (e) {}
    try {
      var ta = document.createElement('textarea');
      ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy');
      document.body.removeChild(ta); return ok;
    } catch (e) { return false; }
  }

  function original(id) {
    try {
      if (id === 'ap-pix2-btn' && typeof window.copiarPixAparat2 === 'function') return window.copiarPixAparat2();
      if (typeof window.copiarPixAparat === 'function') return window.copiarPixAparat();
    } catch (e) {}
  }

  async function aoClicar(btn) {
    var nome = cliente();
    var lista = null;
    try { if (nome && window.__COBRA__ && typeof window.__COBRA__.pix === 'function') lista = await abertos(nome); } catch (e) { lista = null; }
    if (!lista || !lista.length) { original(btn.id); return; }
    var total = Math.round(lista.reduce(function (s, x) { return s + x.valor; }, 0) * 100) / 100;
    var codigo = '';
    try { codigo = window.__COBRA__.pix(total, txidDe(lista, nome)); } catch (e) { codigo = ''; }
    if (!codigo || typeof codigo !== 'string') { original(btn.id); return; }
    var ok = await copiar(codigo);
    if (!ok) { original(btn.id); return; }
    var meses = lista.map(function (x) { return x.ref; }).filter(Boolean).join(', ');
    btn.textContent = '\u2705 Copiado com ' + money(total);
    setTimeout(function () { btn.textContent = TXT; }, 3000);
    aviso('PIX copiado com o valor de ' + money(total) + (meses ? ' (' + meses + ')' : '') + '. Cole no app do seu banco em "PIX Copia e Cola".');
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('#ap-pix-btn,#ap-pix2-btn') : null;
    if (!b) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    aoClicar(b);
  }, true);

  function rotular() {
    IDS.forEach(function (id) {
      var b = document.getElementById(id);
      if (b && /Copiar chave PIX/i.test(b.textContent)) b.textContent = TXT;
    });
    var card = document.getElementById('ap-pix-card');
    if (card && !card.querySelector('.apv-dica')) {
      var p = document.createElement('div');
      p.className = 'apv-dica';
      p.style.cssText = 'font-size:12px;opacity:.85;margin-top:6px';
      p.textContent = 'O c\u00f3digo j\u00e1 vai com o valor dos seus honor\u00e1rios em aberto. No banco, use "PIX Copia e Cola".';
      var b1 = document.getElementById('ap-pix-btn');
      if (b1 && b1.parentNode) b1.parentNode.insertBefore(p, b1.nextSibling);
    }
  }
  rotular();
  setInterval(rotular, 1500);
})();
