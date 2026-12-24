/* nota-pdf-xml.js v1 - APARAT (24/12/2026)
   Pedido do Daniel: "tem que ter o anexo dos 2, do pdf e do xml, mas para o cliente tem que aparecer so o pdf".
   PAINEL: dois anexos lado a lado (PDF que o cliente ve, XML que so o escritorio ve). XML posto no campo do
     PDF vai sozinho para o campo certo. Nota com XML e sem PDF nao e registrada como Envio.
     Campos no banco: PDF em arquivoData/arquivo; XML em nfXmlData/nfXmlNome (os mesmos do fat-auto.js).
     Editar uma nota antiga que so tinha XML e anexar o PDF guarda o XML no campo certo, sem perder nada.
   CLIENTE: o XML enviado pelo escritorio nao aparece; no lugar fica "PDF a caminho". */
(function(){
  if (window.__APARAT_PDF_XML__) return;
  window.__APARAT_PDF_XML__ = 1;
  function el(i){ return document.getElementById(i); }
  function arqDe(i){ var x = el(i); return x && x.files && x.files[0] || null; }
  function fXml(f){ return !!f && (/\.xml$/i.test(f.name || '') || /xml/i.test(f.type || '')); }
  /* anexo gravado: olha o tipo do arquivo e o nome */
  function ehXml(dado, nome){ return !!dado && (/^data:[^,]*xml/i.test(String(dado).slice(0, 80)) || (/\.xml$/i.test(nome || '') && !/^data:(application\/pdf|image\/)/i.test(String(dado).slice(0, 40)))); }
  window.notaEhXml = ehXml;
  function fala(t, c){ try { if (typeof notif === 'function') notif(t, c || 'warn'); } catch (e) {} }
  function noCliente(){ var v = el('view-cliente'); return !!(v && v.style.display !== 'none' && v.offsetParent !== null); }

  /* ---------- campo do PDF recebeu um XML ---------- */
  var PAR = { 'nf-file': 'fa-nf-xml', 'ap-rsp-file': 'fa-rsp-xml', 'gan-file': '', 'oba-file': '' };
  function caixa(i, txt){
    var id = 'aviso-xml-' + i.id, c = el(id);
    if (!txt) { if (c) c.remove(); return; }
    if (!c) {
      c = document.createElement('div'); c.id = id; c.setAttribute('role', 'alert');
      c.style.cssText = 'background:#FDECEC;color:#8E1420;border:1.5px solid #C81E2B;border-radius:12px;padding:12px 14px;margin:8px 0 12px;font-size:14px;font-weight:600;line-height:1.45';
      var ref = i.id === 'nf-file' ? (el('npx-par') || i.parentElement) : i;
      ref.parentNode.insertBefore(c, ref.nextSibling);
    }
    c.textContent = txt;
  }
  document.addEventListener('change', function(ev){
    var i = ev.target;
    if (!i || i.type !== 'file' || !(i.id in PAR)) return;
    var x = [].filter.call(i.files || [], fXml)[0];
    if (!x) { caixa(i, ''); return; }
    ev.stopImmediatePropagation();
    var dest = PAR[i.id] && el(PAR[i.id]);
    i.value = '';
    if (i.id === 'nf-file' && el('nf-file-preview')) el('nf-file-preview').style.display = 'none';
    var foi = false;
    if (dest) try { var dt = new DataTransfer(); dt.items.add(x); dest.files = dt.files; dest.dispatchEvent(new Event('change', { bubbles: true })); foi = true; } catch (e) {}
    caixa(i, foi ? 'Esse arquivo é o XML, então coloquei no campo do XML. Agora anexe o PDF da nota (DANFE ou DANFSe), que é o que o cliente abre.'
                 : 'Esse arquivo é o XML: no celular do cliente ele abre só como código. Anexe o PDF da nota (DANFE ou DANFSe).');
    fala('Falta o PDF da nota.');
  }, true);

  /* ---------- painel: os dois anexos lado a lado ---------- */
  function estilo(){
    if (el('npx-css')) return;
    var s = document.createElement('style'); s.id = 'npx-css';
    s.textContent = '#npx-par{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:6px 0 12px}@media(max-width:640px){#npx-par{grid-template-columns:1fr}}'
      + '#npx-par>div{margin:0!important;background:rgba(51,85,255,.07)!important;border-color:var(--azul-light)!important}'
      + '#npx-xml{border:2px dashed #3333FF55;border-radius:10px;padding:16px;text-align:center;cursor:pointer}'
      + '.npx-t{font-size:12px;font-weight:700;color:var(--azul-light);margin-top:6px}.npx-s{font-size:12px;color:var(--cinza);margin-top:4px}'
      + '.npx-ok{font-size:12px;font-weight:700;color:var(--verde);margin-top:6px;overflow-wrap:anywhere}'
      + '#fa-nf .fa-xmlln{display:none}'
      + '.npx-b{display:inline-block;border:1px solid currentColor;background:none;border-radius:8px;padding:4px 9px;margin:2px 4px 2px 0;font:700 11px inherit;color:var(--azul-light);cursor:pointer}.npx-f{font-size:11px;font-weight:700;color:var(--laranja)}';
    document.head.appendChild(s);
  }
  function montar(){
    var fi = el('nf-file'), fx = el('fa-nf-xml');
    if (!fi || !fx || el('npx-par')) return;
    estilo();
    var cp = fi.parentElement, par = document.createElement('div'); par.id = 'npx-par';
    cp.parentNode.insertBefore(par, cp); par.appendChild(cp);
    var t = [].filter.call(cp.children, function(d){ return /anexar/i.test(d.textContent); })[0];
    if (t) t.textContent = '1. PDF da nota';
    var s = document.createElement('div'); s.className = 'npx-s'; s.textContent = 'O cliente vê este no app'; cp.appendChild(s);
    var cx = document.createElement('div'); cx.id = 'npx-xml';
    cx.innerHTML = '<div style="font-size:28px">\u{1F5C2}\u{FE0F}</div><div class="npx-t">2. XML da nota</div><div class="npx-s">Só o escritório vê</div><div class="npx-ok" id="npx-nome"></div>';
    cx.onclick = function(){ fx.click(); }; par.appendChild(cx);
    fx.addEventListener('change', nomeXml);
  }
  function nomeXml(){ var f = arqDe('fa-nf-xml'), n = el('npx-nome'); if (n) n.textContent = f ? '✔ ' + f.name : ''; }

  /* ---------- registrar ---------- */
  function ler(f){ return new Promise(function(ok, err){ var r = new FileReader(); r.onload = function(){ ok(r.result); }; r.onerror = err; r.readAsDataURL(f); }); }
  function ligar(){
    var orig = window.enviarNota;
    if (typeof orig !== 'function' || orig.__npx) return;
    var nv = async function(){
      var p = arqDe('nf-file'), x = arqDe('fa-nf-xml'), envio = (el('nf-tipo') || {}).value === 'Envio';
      var id = (typeof editNfId !== 'undefined' && editNfId) || '', velha = null, extra = null;
      if (id) try { velha = (await dbGetAll('notas')).find(function(n){ return String(n.id) === String(id); }); } catch (e) {}
      var velhoXml = velha && ehXml(velha.arquivoData, velha.arquivo || velha.arquivoNome);
      var temPdf = !!p || !!(velha && velha.arquivoData && !velhoXml);
      if (x && !fXml(x)) { fala('O campo 2 só aceita o arquivo XML.'); return; }
      if (envio && !temPdf && (x || velhoXml)) { caixa(el('nf-file'), 'Falta o PDF da nota. Sem ele o cliente não consegue abrir.'); fala('Anexe o PDF da nota.'); return; }
      if (p && x && (p.size + x.size) * 1.37 > 1000000) { fala('O PDF e o XML juntos passam do limite do app (cerca de 700 KB). Use um PDF menor.'); return; }
      if (envio && p && !x && !velhoXml && !(velha && velha.nfXmlData) && !confirm('Falta o XML da nota. Registrar só com o PDF?')) return;
      if (x) extra = { nfXmlData: await ler(x), nfXmlNome: x.name };
      else if (p && velhoXml) extra = { nfXmlData: velha.arquivoData, nfXmlNome: velha.arquivo || velha.arquivoNome || 'nota.xml' };
      var a = window.dbAdd, u = window.dbUpdate, gravou = 0;
      function mais(st, d){ if (st !== 'notas') return d; gravou = 1; return extra ? Object.assign({}, d, extra) : d; }
      var na = function(st, d){ return a.call(this, st, mais(st, d)); }, nu = function(st, i, d){ return u.call(this, st, i, mais(st, d)); };
      window.dbAdd = na; window.dbUpdate = nu;
      try { return await orig.apply(this, arguments); }
      finally {
        if (window.dbAdd === na) window.dbAdd = a;
        if (window.dbUpdate === nu) window.dbUpdate = u;
        var f = arqDe('nf-file');
        if (gravou && !f) { if (el('fa-nf-xml')) el('fa-nf-xml').value = ''; nomeXml(); caixa(el('nf-file'), ''); }
      }
    };
    for (var k in orig) try { nv[k] = orig[k]; } catch (e) {}
    nv.__npx = 1; window.enviarNota = nv;
  }

  /* ---------- painel: PDF e XML na lista ---------- */
  function botoes(n){
    estilo();
    var x = ehXml(n.arquivoData, n.arquivo || n.arquivoNome), h = '';
    if (n.arquivoData && !x) h += '<button type="button" class="npx-b" onclick="abrirNotaArquivo(\'' + n.id + '\')">PDF</button>';
    else if (x) h += '<span class="npx-f">Falta o PDF</span> ';
    if (n.nfXmlData || x) h += '<button type="button" class="npx-b" onclick="baixarNotaXml(\'' + n.id + '\')">XML</button>';
    return h || '—';
  }
  /* a tabela e redesenhada por mais de um modulo: observa e troca o "Ver" sempre que ela muda */
  var lendo = 0;
  async function decorar(){
    var tb = el('nf-tbody'); if (lendo || !tb || !tb.querySelector('span[onclick^="abrirNotaArquivo"]')) return;
    lendo = 1;
    try {
      var por = {}; (await dbGetAll('notas')).forEach(function(n){ por[n.id] = n; });
      [].forEach.call(tb.querySelectorAll('span[onclick^="abrirNotaArquivo"]'), function(s){
        var n = por[(s.getAttribute('onclick').match(/'([^']+)'/) || [])[1]];
        if (n) s.parentNode.innerHTML = botoes(n);
      });
    } catch (e) { console.warn('[nota-pdf-xml] lista', e); }
    lendo = 0;
  }
  function lista(){
    var tb = el('nf-tbody'); if (!tb || tb.__npx) return; tb.__npx = 1;
    new MutationObserver(function(){ setTimeout(decorar, 50); }).observe(tb, { childList: true });
    decorar();
  }
  window.baixarNotaXml = async function(id){
    var n = (await dbGetAll('notas')).find(function(o){ return String(o.id) === String(id); }); if (!n) return;
    var d = n.nfXmlData || n.arquivoData, url = URL.createObjectURL(await (await fetch(d)).blob()), a = document.createElement('a');
    a.href = url; a.download = String(n.nfXmlNome || n.arquivo || 'nota.xml').replace(/[\\\/:*?"<>|]+/g, '-');
    document.body.appendChild(a); a.click(); setTimeout(function(){ a.remove(); URL.revokeObjectURL(url); }, 4000);
  };

  /* ---------- cliente: so PDF ---------- */
  function filtrar(){
    var g = window.getMine;
    if (typeof g !== 'function' || g.__npx) return;
    var ng = async function(col){
      var v = await g.apply(this, arguments);
      if (!noCliente()) return v;
      return v.map(function(o){
        if (col === 'solicitacoes' && ehXml(o.respostaArquivoData, o.respostaArquivoNome)) return Object.assign({}, o, { respostaArquivoData: '', resposta: (o.resposta ? o.resposta + ' · ' : '') + 'PDF a caminho' });
        if (col === 'obrigacoes' && ehXml(o.arquivoData, o.arquivoNome)) return Object.assign({}, o, { arquivoData: '' });
        if (col === 'notas' && o.origem !== 'cliente' && ehXml(o.arquivoData, o.arquivo || o.arquivoNome)) return Object.assign({}, o, { arquivoData: '', descricao: (o.descricao ? o.descricao + ' · ' : '') + 'PDF a caminho' });
        return o;
      });
    };
    ng.__npx = 1; window.getMine = ng;
  }
  filtrar();
  var n = 0, t = setInterval(function(){
    filtrar(); lista(); montar();
    ligar();
    if (++n > 120 || (el('npx-par') && window.enviarNota && window.enviarNota.__npx)) clearInterval(t);
  }, 500);
})();
