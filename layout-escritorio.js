/* layout-escritorio.js v1 - novo visual do painel do escritorio (dez/2026).
   So troca a apresentacao: menu lateral, topo com setinha de voltar, Inicio e Todas as funcoes.
   As abas continuam as mesmas; este arquivo toca nos itens do menu que ja existem (.sidebar .nav-item). */
(function(){
  if (window.__APARAT_LAYOUT_ESC__) return;
  window.__APARAT_LAYOUT_ESC__ = { versao: 1 };
  var $ = function(id){ return document.getElementById(id); };
  var D = {
    casa:'M4 11l8-7 8 7v9h-5v-6H9v6H4z', gente:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 7M18 15a7 7 0 0 1 4 6',
    guia:'M6 4h12v17H6zM9 2h6v4H9zM9 11h6M9 15h6', pagar:'M3 6h18v12H3zM3 10h18M7 15h3', escudo:'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4',
    nota:'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5', graf:'M4 20h16M6 20V11M12 20V5M18 20v-7', chat:'M4 5h16v11H10l-5 4v-4H4z', agenda:'M4 6h16v15H4zM4 11h16M8 3v5M16 3v5',
    menu:'M4 7h16M4 12h16M4 17h16', linha:'M4 20h16M5 15l5-5 4 3 6-7', grade:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    calc:'M6 3h12v18H6zM9 7h6M9 12h1M14 12h1M9 16h1M14 16h1', ped:'M6 4h12v17H6zM9 2h6v4H9zM9 13l2 2 4-4', sino:'M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4',
    sobe:'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4', cad:'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4', pasta:'M3 6h6l2 3h10v11H3z', pes:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0',
    lua:'M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10', sair:'M10 4H5v16h5M14 8l4 4-4 4M18 12H9', baixa:'M12 4v12M7 11l5 5 5-5M4 20h16', seta:'M9 5l7 7-7 7', vol:'M15 5l-7 7 7 7'
  };
  function ic(k, c){ return '<svg class="le-i ' + (c || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + D[k] + '"/></svg>'; }
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"']/g, function(m){ return '&#' + m.charCodeAt(0) + ';'; }); }
  function norm(s){ return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9. ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function num(v){ /* 1.060 = 1060 | 1290.00 = 1290 */
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var s = String(v == null ? '' : v).replace(/[^0-9.,-]/g, ''); if (!s) return 0;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.'); else if (/\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
    var n = parseFloat(s); return isFinite(n) ? n : 0;
  }
  function rs(v){ return 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function isoD(d){ return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function iso(v){ if (v && v.toDate) return isoD(v.toDate()); var s = String(v || ''), m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : s.slice(0, 10); }
  function ativo(){ var v = $('view-painel'); try { if (CURRENT_ROLE !== 'admin') return false; } catch (e) { return false; } return !!v && v.classList.contains('active') && v.style.display !== 'none' && !!$('pp-inicio') && !!$('hm-chips'); }

  /* rotulo do menu antigo -> nome curto, icone, pagina (pp-...) e grupo */
  var IT = [
    ['clientes', 'Clientes', 'gente', 'clientes', 0], ['fichas dos clientes', 'Fichas dos clientes', 'pes', 'fichas', 0], ['agenda', 'Agenda', 'agenda', 'agu', 0], ['guias', 'Guias', 'guia', 'obrig', 0],
    ['honorarios', 'Honor\u00e1rios', 'pagar', 'honorarios', 0], ['painel seguro das', 'Painel Seguro DAS', 'escudo', 'pseg', 0], ['notas fiscais', 'Notas fiscais', 'nota', 'notas', 0], ['extratos', 'Extratos', 'graf', 'extratos', 0],
    ['controle mei', 'Controle MEI', 'linha', 'meictl', 0], ['dashboard', 'Dashboard', 'grade', 'dash', 0], ['calculadora hp 12c', 'Calculadora HP 12C', 'calc', '', 0],
    ['solicitacoes', 'Solicita\u00e7\u00f5es', 'chat', 'solicitacoes', 1], ['urgencias', 'Urg\u00eancias', 'sino', 'urgencias', 1], ['informativos', 'Informativos', 'nota', 'informativos', 1], ['recebidos', 'Recebidos', 'sobe', 'recebidos', 1], ['doc. solicitados', 'Documentos solicitados', 'ped', 'pedidos', 1],
    ['documentos seguros', 'Documentos seguros', 'cad', 'docseg', 2], ['documentos', 'Documentos', 'pasta', 'docs', 2], ['faturamento', 'Faturamento', 'linha', 'faturamento', 2], ['financeiro', 'Financeiro', 'pagar', 'financeiro', 2], ['arquivados', 'Arquivados', 'pasta', 'arquivados', 2],
    ['meu escritorio', 'Meu escrit\u00f3rio', 'casa', 'escritorio', 3], ['ver app do cliente', 'Ver app do cliente', 'gente', '', 3], ['seguranca', 'Seguran\u00e7a', 'escudo', 'seguranca', 3], ['dados cadastrais', 'Dados cadastrais', 'pes', 'dados', 3]
  ];
  var GR = ['Dia a dia', 'Comunica\u00e7\u00e3o', 'Documentos', 'Sistema'];
  var LADO = ['clientes', 'guias', 'honorarios', 'painel seguro das', 'notas fiscais', 'extratos', 'solicitacoes', 'agenda'];
  function info(k){ for (var i = 0; i < IT.length; i++) if (IT[i][0] === k) return IT[i]; return null; }
  function itens(){
    var r = {}, l = document.querySelectorAll('#view-painel .sidebar .nav-item');
    [].forEach.call(l, function(e){
      if (e.id === 'mg-volta' || e.id === 'mg-tema' || e.id === 'ap-nav-inicio' || e.classList.contains('mg-row')) return;
      var c = e.cloneNode(true); [].forEach.call(c.querySelectorAll('.ni,.nav-dot,small'), function(x){ x.remove(); });
      var t = c.textContent.trim(), k = norm(t); if (k && !r[k]) r[k] = { el: e, txt: t };
    });
    return r;
  }
  function ponto(e){ var d = e && e.querySelector('.nav-dot'); return !!d && getComputedStyle(d).display !== 'none'; }

  var css = [
  'body.le-on{--eb:#0C1226;--ec:#182040;--ek:#F1F4FC;--es:#AEB8D3;--el:#2B3560;--ea:#2F50EA;--et:#A9BAFF;--ef:#253060}',
  'body.le-on.ap-esc-claro{--eb:#F4F7FC;--ec:#fff;--ek:#101A33;--es:#55607A;--el:#E1E7F2;--ea:#2443DB;--et:#2443DB;--ef:#EEF2FF}',
  'body.le-on .top-switch,body.le-on #view-painel>.sidebar,body.le-on #aparat-bot,body.le-on #ap-inst-bar,body.le-on #apnt-arv,body.le-on #apnt-neve,body.le-on .apnt-bt,body.le-on #ap-cal-fab,body.le-on #fc-topo,body.le-on #pp-inicio>*:not(.hm-busca),body.le-on.le-menu #pp-inicio{display:none!important}',
  'body.le-on #view-painel{background:var(--eb)!important;min-height:100vh;padding:0!important}body.le-on .pmain{background:var(--eb)!important;padding:0 28px 32px!important;min-width:0}',
  'body.le-on .hm-busca{max-width:none!important;margin:0 0 18px!important}body.le-on #hm-q{height:50px!important;padding:0 16px 0 46px!important;border-radius:14px!important;font-size:16px!important;border:1.5px solid var(--el)!important;background:var(--ec)!important;color:var(--ek)!important}body.le-on .hm-lupa{left:16px!important;top:50%!important;transform:translateY(-50%)!important;line-height:1!important}',
  '#le-lado,#le-top,#le-tela,#le-nav{font-family:Poppins,system-ui,sans-serif;color:var(--ek);line-height:1.45}#le-lado,#le-top,#le-tela,#le-nav,#le-lado *,#le-top *,#le-tela *,#le-nav *{box-sizing:border-box;min-width:0}',
  '#le-lado button,#le-top button,#le-tela button,#le-nav button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;box-shadow:none;width:auto;text-align:left}',
  '#le-lado :focus-visible,#le-top :focus-visible,#le-tela :focus-visible,#le-nav :focus-visible{outline:3px solid #F2A900;outline-offset:2px}',
  '.le-i{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none;display:block}',
  '#le-lado{width:236px;flex:none;background:var(--ec);padding:20px 14px;display:flex;flex-direction:column;gap:4px;position:sticky;top:0;height:100vh;overflow:auto}#le-lado img{width:150px;height:52px;object-fit:contain;margin:0 0 14px 6px;flex:none}',
  '#le-lado button{min-height:46px;border-radius:14px;padding:0 12px;display:flex;align-items:center;gap:11px;font-size:15px;font-weight:500;color:var(--es);flex:none}#le-lado button span{flex:1}#le-lado button[aria-current]{background:var(--ef);color:var(--et)}',
  '.le-p{width:11px;height:11px;border-radius:6px;background:#C81E2B;flex:none;display:block}',
  '#le-top{display:flex;align-items:center;gap:12px;min-height:76px;padding:16px 0 10px}#le-top h1{font-size:25px;font-weight:600;line-height:1.2;margin:0;color:var(--ek);flex:1}#le-top img{display:none;width:112px;height:39px;object-fit:contain}',
  'body.le-on:not(.ap-esc-claro) #le-top img,body.le-on:not(.ap-esc-claro) #le-lado img{background:#fff;border-radius:10px;padding:3px 6px}',
  '#le-top button{width:44px;height:44px;border-radius:22px;background:var(--ef);color:var(--et);display:grid;place-items:center;flex:none}',
  '#le-tela{display:flex;flex-direction:column;gap:20px}#le-tela h2{font-size:17px;font-weight:600;margin:0 0 10px;line-height:1.3;color:var(--ek)}#le-tela p{margin:0}.le-s{font-size:14px;color:var(--es)}',
  '#le-tela .le-az{background:var(--ea)!important;color:#fff!important;border-radius:22px;padding:18px 20px}#le-tela .le-az *{color:#fff!important}.le-v{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px}.le-v small{display:block;font-size:14px}.le-v b{display:block;font-size:28px;font-weight:700;line-height:1.3}',
  '.le-2{display:grid;grid-template-columns:3fr 2fr;gap:22px;align-items:start}.le-g{display:grid;grid-template-columns:1fr 1fr;gap:22px;align-items:start}',
  '.le-li{background:var(--ec);border-radius:20px;padding:4px 18px}#le-tela .le-li button{width:100%;min-height:52px;display:flex;align-items:center;gap:13px;font-size:15px;font-weight:500;padding:7px 0}#le-tela .le-li button+button{border-top:1px solid var(--el)}.le-li button>span{flex:1}.le-li small{display:block;font-size:13px;font-weight:400;color:var(--es)}.le-li .le-i{color:var(--et)}.le-li .s{width:18px;height:18px;color:var(--es)}',
  '#le-tela .le-li .le-n{min-width:34px;height:34px;padding:0 7px;border-radius:11px;display:grid;place-items:center;font-size:15px;font-weight:700;flex:none;background:#E6ECFF;color:#1E37B8}#le-tela .le-n.r{background:#FDE8EA!important;color:#A81522!important}#le-tela .le-n.a{background:#FFF0D6!important;color:#7A4700!important}',
  '.le-m{display:none}#le-nav{display:none}',
  '@media(max-width:768px){body.le-on #view-painel{display:block!important}#le-lado{display:none}body.le-on .pmain{padding:0 16px calc(96px + env(safe-area-inset-bottom))!important}#le-top{margin:0 -16px 16px;padding:12px 16px;min-height:68px;background:var(--ec);position:sticky;top:0;z-index:40}#le-top h1{font-size:20px}#le-top img{display:block}.le-2,.le-g{grid-template-columns:1fr}.le-v b{font-size:21px}.le-pc{display:none}',
  '#le-tela .le-m{display:block}.le-at{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}#le-tela .le-at button{background:var(--ec);border-radius:20px;min-height:92px;padding:12px 6px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;font-size:13px;font-weight:500;line-height:1.25}.le-at .le-i{width:26px;height:26px;color:var(--et)}',
  'body.le-on #le-nav{position:fixed;left:0;right:0;bottom:0;z-index:90;background:var(--ec);border-top:1px solid var(--el);padding:6px 6px calc(10px + env(safe-area-inset-bottom));display:grid;grid-template-columns:repeat(5,1fr)}#le-nav button{min-height:50px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:13px;font-weight:500;color:var(--es)}#le-nav button[aria-current]{color:var(--et)}}'
  ].join('\n');
  var st = document.createElement('style'); st.id = 'le-css'; st.textContent = css; document.head.appendChild(st);

  /* ---------- dados do resumo ---------- */
  var dados = { honorarios: null, obrigacoes: null, clientes: null }, ouvindo = false;
  function ouvir(){
    if (ouvindo) return; var b; try { b = fdb; } catch (e) { return; } if (!b) return; ouvindo = true;
    Object.keys(dados).forEach(function(c){
      try { b.collection(c).onSnapshot(function(s){ var l = []; s.forEach(function(d){ l.push(d.data() || {}); }); dados[c] = l; pintar(); }, function(){ dados[c] = 'erro'; pintar(); }); } catch (e) { dados[c] = 'erro'; }
    });
  }
  /* guias vencidas de verdade: nota fiscal e extrato nao sao guia */
  function vencidas(){
    if (!Array.isArray(dados.obrigacoes) || !Array.isArray(dados.clientes)) return null;
    var at = {}, h = isoD(new Date());
    dados.clientes.forEach(function(c){ if (c.nome && !/inativ|desativ|encerr|baix|cancel|suspens/i.test(c.status || '')) at[c.nome] = 1; });
    return dados.obrigacoes.filter(function(x){ var d = iso(x.vencimento);
      return at[x.cliente] && !x.ocultoApp && d && d < h && !/pago|conclu|entreg|cancel|substitu|arquiv/i.test(x.status || '') && !/nf-?s?-?e|nota fiscal|extrato/i.test(x.tipo || ''); }).length;
  }
  function resumo(){
    var ok = Array.isArray(dados.honorarios) && Array.isArray(dados.obrigacoes) && Array.isArray(dados.clientes);
    if (!ok) return { txt: Object.keys(dados).some(function(c){ return dados[c] === 'erro'; }) ? 'Indispon\u00edvel' : 'Carregando' };
    var at = {}, lim = new Date(); lim = isoD(new Date(lim.getFullYear(), lim.getMonth() + 1, 0));
    dados.clientes.forEach(function(c){ if (c.nome && !/inativ|desativ|encerr|baix|cancel|suspens/i.test(c.status || '')) at[c.nome] = 0; });
    function soma(l, tipo){ var t = 0; l.forEach(function(x){
      if (!(x.cliente in at) || x.ocultoApp || /pago|conclu|entreg|cancel|substitu|arquiv/i.test(x.status || '')) return;
      if (tipo && /nf-?s?-?e|nota fiscal|extrato/i.test(x.tipo || '')) return;
      var v = num(x.valor), d = iso(x.vencimento); if (v <= 0 || (d && d > lim)) return; t += v; at[x.cliente]++; }); return t; }
    var h = soma(dados.honorarios), g = soma(dados.obrigacoes, 1);
    return { h: rs(h), g: rs(g), cli: Object.keys(at).map(function(n){ return [n, at[n]]; }).sort(function(a, b){ return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); }) };
  }

  /* ---------- navegacao ---------- */
  var pilha = [], atual = 'inicio', voltando = false, rotulo = '';
  function pagina(){
    var p = document.querySelector('#view-painel .pmain>.ppage.active'), id = p ? p.id.replace('pp-', '') : '';
    return id || 'inicio';
  }
  function topo(){ window.scrollTo(0, 0); var m = document.querySelector('#view-painel .pmain'); if (m) m.scrollTop = 0; }
  function inicioJa(){ var i = $('ap-nav-inicio'); if (i) i.click(); }
  function ir(k){
    if (k === 'menu') { if (atual === 'menu') return; pilha.push(atual); atual = 'menu'; pintar(); topo(); return; }
    if (k === 'inicio') { pilha = []; atual = 'inicio'; inicioJa(); pintar(); topo(); return; }
    var x = itens()[k]; if (!x) return;
    var antes = pagina(), era = atual; x.el.click();
    setTimeout(function(){ var p = pagina(); if (p !== antes || era === 'menu' && p !== 'inicio') { if (p !== era) { pilha.push(era); atual = p; rotulo = x.txt; } } pintar(); topo(); }, 60);
  }
  function voltar(){
    var p = pilha.pop() || 'inicio'; voltando = true;
    if (p === 'menu') atual = 'menu';
    else if (p === 'inicio') { atual = 'inicio'; inicioJa(); }
    else if (p === 'fichas' && $('fc-volta2') && /ficha/i.test($('fc-volta2').textContent)) { atual = p; $('fc-volta2').click(); }   /* volta para o mesmo cliente */
    else { var i = IT.filter(function(x){ return x[3] === p; })[0], x = i && itens()[i[0]]; if (x) { atual = p; x.el.click(); } else { atual = 'inicio'; inicioJa(); } }
    setTimeout(function(){ if (atual !== 'menu') atual = pagina(); voltando = false; pintar(); topo(); }, 80);
  }

  /* ---------- telas ---------- */
  function li(k, x){ var n = info(k); return '<button type="button" data-le="' + esc(k) + '">' + ic(n ? n[2] : 'pasta') + '<span>' + esc(n ? n[1] : x.txt) + '</span>' + (ponto(x.el) ? '<i class="le-p"></i>' : '') + ic('seta', 's') + '</button>'; }
  function faz(i, t, a){ return '<button type="button" data-faz="' + a + '">' + ic(i) + '<span>' + t + '</span>' + ic('seta', 's') + '</button>'; }
  function menu(){
    var l = itens(), g = ['', '', '', '']; IT.forEach(function(i){ if (l[i[0]]) { g[i[4]] += li(i[0], l[i[0]]); delete l[i[0]]; } });
    Object.keys(l).forEach(function(k){ g[0] += li(k, l[k]); });
    var bi = $('btn-install-app');
    g[3] += ($('ap-esc-tema') ? faz('lua', document.body.classList.contains('ap-esc-claro') ? 'Usar tema escuro' : 'Usar tema claro', 'tema') : '') + ($('aparat-bot') ? faz('chat', 'Assistente', 'bot') : '') + (bi && bi.style.display !== 'none' ? faz('baixa', 'Instalar o app', 'instalar') : '') + faz('sair', 'Sair', 'sair');
    return '<div class="le-g">' + g.map(function(h, i){ return h ? '<section><h2>' + GR[i] + '</h2><div class="le-li">' + h + '</div></section>' : ''; }).join('') + '</div>';
  }
  function inicio(){
    var r = resumo(), ch = document.querySelectorAll('#hm-chips .hm-chip'), l = itens();
    var t = [].map.call(ch, function(c, i){ var b = c.querySelector('b'), n = b ? b.textContent : '', x = c.textContent.replace(n, '').trim().split(' \u00b7 '); if (!b) return '<p class="le-s" style="padding:12px 0">' + esc(c.textContent) + '</p>';
      if (/guias?\s+vencida/i.test(x[0])) { var q = vencidas(); if (q === 0) return ''; if (q) { n = String(q); x[0] = q > 1 ? 'guias vencidas' : 'guia vencida'; } }
      return '<button type="button" data-chip="' + i + '"><em class="le-n ' + (c.classList.contains('r') ? 'r' : c.classList.contains('a') ? 'a' : '') + '" style="font-style:normal">' + esc(n) + '</em><span>' + esc(x[0].charAt(0).toUpperCase() + x[0].slice(1)) + (x[1] ? '<small>' + esc(x.slice(1).join(', ')) + '</small>' : '') + '</span>' + ic('seta', 's') + '</button>'; }).join('');
    var sub = $('hm-sub') ? $('hm-sub').textContent.replace(' \u00b7 ', ', ') : '';
    return '<div class="le-az"><p class="le-s">Em aberto at\u00e9 o fim do m\u00eas</p><div class="le-v"><button type="button" data-le="honorarios"><small>Honor\u00e1rios</small><b>' + (r.h || r.txt) + '</b></button><button type="button" data-le="guias"><small>Guias</small><b>' + (r.g || r.txt) + '</b></button></div></div>' +
      '<div class="le-2"><section><h2>O que fazer hoje</h2><div class="le-li">' + (t || '<p class="le-s" style="padding:12px 0">Tudo em dia por aqui.</p>') + '</div></section>' +
      (r.cli && r.cli.length ? '<section class="le-pc"><h2>Seus clientes</h2><div class="le-li">' + r.cli.slice(0, 8).map(function(c){ return '<button type="button" data-cli="' + esc(c[0]) + '">' + ic('pes') + '<span>' + esc(c[0]) + '<small>' + (c[1] ? c[1] + (c[1] > 1 ? ' contas em aberto' : ' conta em aberto') : 'Em dia') + '</small></span>' + ic('seta', 's') + '</button>'; }).join('') + '</div></section>' : '') +
      '<section class="le-m"><h2>Mais usados</h2><div class="le-at">' + ['fichas dos clientes', 'painel seguro das', 'notas fiscais', 'extratos', 'honorarios', 'solicitacoes'].filter(function(k){ return l[k]; }).map(function(k){ var n = info(k); return '<button type="button" data-le="' + k + '">' + ic(n[2]) + n[1] + '</button>'; }).join('') + '</div></section></div>' +
      '<p class="le-s">' + esc(sub) + '</p>';
  }
  var FAZ = {
    tema: function(){ $('ap-esc-tema').click(); }, bot: function(){ if (typeof toggleChat === 'function') toggleChat(); },
    instalar: function(){ $('btn-install-app').click(); }, sair: function(){ $('btn-sair').click(); }
  };

  /* ---------- montagem ---------- */
  var m = {};
  function por(id, h){ var e = $(id); if (m[id] !== h || !e.firstChild) { m[id] = h; e.innerHTML = h; } }
  function cria(tag, id){ var e = document.createElement(tag); e.id = id; m[id] = null; return e; }
  function pintar(){
    var on = ativo(), nav = $('le-nav'); document.body.classList.toggle('le-on', on);
    ['le-lado', 'le-top', 'le-tela', 'le-nav'].forEach(function(i){ if (!on && $(i)) $(i).style.display = 'none'; });
    if (!on) { document.body.classList.remove('le-menu'); return; }
    ouvir();
    var v = $('view-painel'), pm = v.querySelector('.pmain'), pi = $('pp-inicio'), la = $('le-lado') || cria('nav', 'le-lado'), tp = $('le-top') || cria('header', 'le-top'), te = $('le-tela') || cria('div', 'le-tela');
    la.setAttribute('aria-label', 'Menu do painel');
    if (v.firstElementChild !== la) v.insertBefore(la, v.firstElementChild);
    if (pm.firstElementChild !== tp) pm.insertBefore(tp, pm.firstElementChild);
    if (pi.nextElementSibling !== te) pm.insertBefore(te, pi.nextElementSibling);
    if (!nav) { nav = cria('nav', 'le-nav'); nav.setAttribute('aria-label', 'Menu principal'); document.body.appendChild(nav); }
    var pg = pagina();
    if (!voltando && atual !== 'menu' && pg !== atual) { if (pg === 'inicio') pilha = []; else pilha.push(atual); atual = pg; }
    if (atual === 'menu' && pg !== 'inicio' && m.pgMenu !== undefined && m.pgMenu !== pg) { pilha.push('menu'); atual = pg; }
    m.pgMenu = atual === 'menu' ? pg : undefined;
    var ehMenu = atual === 'menu'; document.body.classList.toggle('le-menu', ehMenu);
    var ps = v.querySelectorAll('.pmain>.ppage.active'); [].forEach.call(ps, function(p){ if (p.id !== 'pp-inicio') p.style.visibility = ''; p.classList.toggle('le-some', ehMenu); });
    var l = itens(), d = info(''), nome = '';
    IT.forEach(function(i){ if (i[3] === atual) nome = i[1]; });
    if (atual === 'calend' || atual === 'agenda') nome = 'Agenda';
    var sd = $('hm-saud') ? $('hm-saud').textContent.replace(/[^A-Za-z\u00c0-\u00ff, ]/g, '').trim() : 'In\u00edcio';
    var logo = '<img src="Artboard%201logo.png" alt="Aparat Contabilidade">';
    por('le-top', (atual === 'inicio' ? '' : '<button type="button" data-volta="1" aria-label="Voltar">' + ic('vol') + '</button>') + '<h1>' + esc(atual === 'inicio' ? sd : ehMenu ? 'Todas as fun\u00e7\u00f5es' : nome || rotulo || 'Painel') + '</h1>' + logo);
    function bt(k, t, i, e){ var n = info(k); return '<button type="button" data-le="' + k + '"' + ((n ? n[3] === atual || k === 'clientes' && atual === 'fichas' : k === atual) ? ' aria-current="page"' : '') + '>' + ic(i) + '<span>' + t + '</span>' + (e && ponto(e) ? '<i class="le-p"></i>' : '') + '</button>'; }
    por('le-lado', logo + bt('inicio', 'In\u00edcio', 'casa') + LADO.filter(function(k){ return l[k]; }).map(function(k){ var n = info(k); return bt(k, n[1], n[2], l[k].el); }).join('') + bt('menu', 'Todas as fun\u00e7\u00f5es', 'menu'));
    por('le-nav', bt('inicio', 'In\u00edcio', 'casa') + bt('clientes', 'Clientes', 'gente') + bt('guias', 'Guias', 'guia') + bt('agenda', 'Agenda', 'agenda') + bt('menu', 'Menu', 'menu'));
    la.style.display = tp.style.display = nav.style.display = '';
    te.style.display = atual === 'inicio' || ehMenu ? '' : 'none';
    if (te.style.display === '') por('le-tela', ehMenu ? menu() : inicio());
  }
  st.textContent += '\nbody.le-on .le-some{display:none!important}';
  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('#le-lado button,#le-top button,#le-tela button,#le-nav button'); if (!b) return;
    var x = b.dataset;
    if (x.volta) voltar();
    else if (x.le) ir(x.le);
    else if (x.chip) { var c = document.querySelectorAll('#hm-chips .hm-chip')[+x.chip]; if (c) c.click(); setTimeout(function(){ pintar(); topo(); }, 80); }
    else if (x.cli) { var q = $('hm-q'); if (!q) return; q.value = x.cli; q.dispatchEvent(new Event('input', { bubbles: true })); setTimeout(function(){ var r = $('hm-res') && $('hm-res').firstElementChild; if (r) r.click(); q.value = ''; setTimeout(function(){ pintar(); topo(); }, 80); }, 120); }
    else if (FAZ[x.faz]) { FAZ[x.faz](); setTimeout(pintar, 80); }
  });
  setInterval(pintar, 700); pintar();
})();
