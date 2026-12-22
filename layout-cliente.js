/* layout-cliente.js v1 - novo visual do app do cliente (dez/2026).
   So troca a apresentacao: cabecalho, inicio, Pagar, Menu e barra fixa.
   As telas de sempre continuam as mesmas; este arquivo toca nos botoes que ja existem (#ap-grid .ap-tile[data-k]). */
(function(){
  if (window.__APARAT_LAYOUT_CLI__) return;
  window.__APARAT_LAYOUT_CLI__ = { versao: 1 };
  var $ = function(id){ return document.getElementById(id); };
  var D = {
    casa:'M4 11l8-7 8 7v9h-5v-6H9v6H4z', pagar:'M3 6h18v12H3zM3 10h18M7 15h3', nota:'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
    graf:'M4 20h16M6 20V11M12 20V5M18 20v-7', menu:'M4 7h16M4 12h16M4 17h16', sino:'M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4',
    sobe:'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4', guia:'M6 4h12v17H6zM9 2h6v4H9zM9 11h6M9 15h6', chat:'M4 5h16v11H10l-5 4v-4H4z',
    linha:'M4 20h16M5 15l5-5 4 3 6-7', cad:'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4', pes:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0',
    ped:'M6 4h12v17H6zM9 2h6v4H9zM9 13l2 2 4-4', calc:'M6 3h12v18H6zM9 7h6M9 12h1M14 12h1M9 16h1M14 16h1', lua:'M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10',
    esc:'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4', sair:'M10 4H5v16h5M14 8l4 4-4 4M18 12H9', seta:'M9 5l7 7-7 7', vol:'M15 5l-7 7 7 7',
    x:'M6 6l12 12M18 6L6 18', baixa:'M12 4v12M7 11l5 5 5-5M4 20h16', grade:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'
  };
  function ic(k, c){ return '<svg class="lc-i ' + (c || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + D[k] + '"/></svg>'; }
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"']/g, function(m){ return '&#' + m.charCodeAt(0) + ';'; }); }
  /* regra num() da casa: 1.060 = 1060 | 1290.00 = 1290 */
  function num(v){
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var s = String(v == null ? '' : v).replace(/[^0-9.,-]/g, '');
    if (!s) return 0;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
    var n = parseFloat(s); return isFinite(n) ? n : 0;
  }
  function rs(v){ return 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function hojeISO(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function iso(v){
    if (v && v.toDate) { var d = v.toDate(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
    var s = String(v || ''), m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    return m ? m[3] + '-' + m[2] + '-' + m[1] : s.slice(0, 10);
  }
  function br(s){ return s ? s.split('-').reverse().join('/') : ''; }
  function vis(e){ return !!e && e.style.display !== 'none' && e.offsetParent !== null; }
  function ativo(){ var v = $('view-cliente'); return !!v && v.style.display !== 'none' && !!$('ap-grid'); }
  function cliente(){ try { return (typeof CURRENT_CLIENTE !== 'undefined' && CURRENT_CLIENTE) || ''; } catch (e) { return ''; } }
  function ehCliente(){ try { return CURRENT_ROLE === 'cliente'; } catch (e) { return false; } }

  /* ---------- estilo ---------- */
  var css = [
  'body.lc-on{--lb:#0C1226;--lcard:#182040;--lk:#F1F4FC;--ls:#AEB8D3;--ll:#2B3560;--la:#2F50EA;--lt:#A9BAFF;--lf:#253060}',
  'body.lc-on.ap-tema-claro{--lb:#F4F7FC;--lcard:#fff;--lk:#101A33;--ls:#55607A;--ll:#E1E7F2;--la:#2443DB;--lt:#2443DB;--lf:#EEF2FF}',
  'body.lc-on #view-cliente{background:var(--lb)!important;padding-bottom:calc(92px + env(safe-area-inset-bottom))!important}',
  /* o que saiu da frente do conteudo */
  'body.lc-on.lc-cli .top-switch,body.lc-on #view-cliente>.cli-top,body.lc-on #view-cliente>.apnt-faixa,body.lc-on #ap-proxvenc2,body.lc-on .wcard,body.lc-on .segbadge,body.lc-on .rel-neon,body.lc-on #ap-grid,body.lc-on #btn-notif,body.lc-on #view-cliente>.botnav,body.lc-on #ap-inst-bar,body.lc-on #apnt-arv,body.lc-on #apnt-neve,body.lc-on .apnt-bt,body.lc-on #ap-cal-fab,body.lc-on #aparat-bot:not(.lc-bot){display:none!important}',
  'body.lc-on:not(.lc-pagar) #ap-cobra{display:none!important}',
  'body.lc-on #aparat-bot.lc-bot{bottom:calc(96px + env(safe-area-inset-bottom))!important}',
  'body.lc-on #lgpd-bar{bottom:calc(76px + env(safe-area-inset-bottom))!important;z-index:91!important}',
  /* cabecalho das telas que ja existiam */
  'body.lc-on #ap-pg-top{background:var(--lcard)!important;border:0!important;padding:12px 18px!important;gap:12px!important;align-items:center;top:0!important}',
  'body.lc-on #ap-pg-volta{width:44px!important;height:44px!important;min-width:44px;border:0!important;border-radius:22px!important;background:var(--lf)!important;box-shadow:none!important;display:grid!important;place-items:center;cursor:pointer}',
  'body.lc-on #ap-pg-volta svg{width:22px!important;height:22px!important}body.lc-on #ap-pg-volta path{stroke:var(--lt)!important;stroke-width:2.2!important}',
  'body.lc-on #ap-pg-tit{font-size:20px!important;font-weight:600!important;color:var(--lk)!important;line-height:1.25!important}body.lc-on #ap-pg-cli{font-size:13px!important;color:var(--ls)!important}',
  'body.lc-on #ap-pg-logo{display:none!important}',
  /* pecas novas */
  '#lc-top,#lc-tela,#lc-nav{font-family:Poppins,system-ui,sans-serif;color:var(--lk);line-height:1.45;box-sizing:border-box}#lc-tela *,#lc-top *,#lc-nav *{box-sizing:border-box;min-width:0}',
  '#lc-top button,#lc-tela button,#lc-nav button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;box-shadow:none;text-transform:none;letter-spacing:0;width:auto}',
  '#lc-top :focus-visible,#lc-tela :focus-visible,#lc-nav :focus-visible{outline:3px solid #F2A900;outline-offset:2px}',
  '.lc-i{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none;display:block}',
  '#lc-top{position:sticky;top:0;z-index:40;background:var(--lcard);display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:68px;padding:12px 18px}',
  '#lc-top h1{font-size:21px;font-weight:600;margin:0;line-height:1.2;color:var(--lk)}#lc-top .e{display:flex;align-items:center;gap:12px}',
  '#lc-top img{width:118px;height:41px;object-fit:contain;flex:none;display:block}body.lc-on:not(.ap-tema-claro) #lc-top img{background:#fff;border-radius:10px;padding:3px 6px}',
  '#lc-top button.lc-r{width:46px;height:46px;border-radius:23px;background:var(--lf);color:var(--lt);display:grid;place-items:center;position:relative;flex:none}',
  '.lc-p{position:absolute;top:1px;right:1px;width:13px;height:13px;border-radius:7px;background:#C81E2B;border:2px solid var(--lcard)}',
  '#lc-tela{max-width:640px;margin:0 auto;padding:18px 18px 8px;display:flex;flex-direction:column;gap:16px}#lc-tela>*{flex:none}',
  '#lc-tela h2{font-size:16px;font-weight:600;margin:0;line-height:1.35;color:var(--lk)}#lc-tela p{margin:0}.lc-s{font-size:14px;color:var(--ls)}',
  '.lc-c{background:var(--lcard);border-radius:22px;padding:18px 20px;display:flex;flex-direction:column;gap:12px}#lc-tela .lc-az{background:var(--la)!important;color:#fff!important}#lc-tela .lc-az .lc-s,#lc-tela .lc-az .lc-v{color:#fff!important}',
  '.lc-v{font-size:32px;font-weight:700;line-height:1.15}.lc-l{display:flex;align-items:center;justify-content:space-between;gap:12px}',
  '#lc-tela .lc-b{min-height:48px;border-radius:14px;background:var(--la);color:#fff;font-size:15px;font-weight:600;padding:8px 14px;width:100%}#lc-tela .lc-b.c{background:var(--lf);color:var(--lt)}#lc-tela .lc-az .lc-b{background:#fff;color:#2443DB}',
  '.lc-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}#lc-tela .lc-2 .lc-b{font-size:14px;padding:8px 6px}.lc-2 b{font-size:17px;font-weight:600;display:block}',
  '.lc-at{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}#lc-tela .lc-at button{display:flex;flex-direction:column;align-items:center;gap:7px;font-size:13px;line-height:1.25;font-weight:500}',
  '.lc-at span{width:58px;height:58px;border-radius:19px;background:var(--lcard);color:var(--lt);display:grid;place-items:center;position:relative}',
  '.lc-t{border-radius:10px;padding:3px 10px;font-size:13px;font-weight:600;white-space:nowrap;flex:none!important;background:#E6ECFF;color:#1E37B8}.lc-t.v{background:#FDE8EA;color:#A81522}.lc-t.a{background:#FFF0D6;color:#7A4700}',
  '.lc-li{background:var(--lcard);border-radius:20px;padding:4px 18px}#lc-tela .lc-li button{width:100%;min-height:52px;display:flex;align-items:center;gap:13px;text-align:left;font-size:15px;font-weight:500;padding:6px 0}#lc-tela .lc-li button+button{border-top:1px solid var(--ll)}',
  '.lc-li .lc-i{width:22px;height:22px;color:var(--lt)}.lc-li .s{width:18px;height:18px;color:var(--ls)}.lc-li span{flex:1}.lc-li i{width:11px;height:11px;border-radius:6px;background:#C81E2B;flex:none}',
  '.lc-f{display:flex;align-items:center;gap:10px;font-size:14px;background:#FDE8EA;color:#7D0F1A;border-radius:14px;padding:2px 4px 2px 14px}.lc-f span{flex:1}.lc-f button{width:44px;height:44px;display:grid!important;place-items:center;flex:none}',
  '#lc-nav{position:fixed;left:0;right:0;bottom:0;z-index:90;background:var(--lcard);border-top:1px solid var(--ll);padding:6px max(6px,calc(50vw - 320px)) calc(10px + env(safe-area-inset-bottom));display:grid;grid-template-columns:repeat(5,1fr)}',
  '#lc-nav button{min-height:50px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:13px;font-weight:500;color:var(--ls);position:relative}#lc-nav button[aria-current]{color:var(--lt)}#lc-nav .lc-p{left:calc(50% + 7px);right:auto}',
  /* cobranca com PIX (bloco que ja existia) dentro da tela Pagar */
  'body.lc-on.lc-pagar #ap-cobra{max-width:604px;margin:18px auto 0!important;padding:0 18px!important;background:none!important;border:0!important}',
  'body.lc-on.lc-pagar #ap-cobra .cx{background:var(--lcard)!important;color:var(--lk)!important;border:0!important;border-radius:22px!important;box-shadow:none!important;padding:20px!important;margin:0!important}',
  'body.lc-on.lc-pagar #ap-cobra .cx h3,body.lc-on.lc-pagar #ap-cobra .cx .vl,body.lc-on.lc-pagar #ap-cobra .cx .tt{color:var(--lk)!important}',
  'body.lc-on.lc-pagar #ap-cobra .cx .vc,body.lc-on.lc-pagar #ap-cobra .cx .hv2-dica,body.lc-on.lc-pagar #ap-cobra .cx small{color:var(--ls)!important}',
  'body.lc-on.lc-pagar #ap-cobra .mais{display:none!important}',
  'body.lc-on.lc-pagar #ap-cobra .hv2-pagar,body.lc-on.lc-pagar #ap-cobra .bt.claro{background:var(--la)!important;color:#fff!important;border:0!important;border-radius:14px!important;font-weight:600!important}',
  'body.lc-on.lc-pagar #ap-cobra .bt.sec{background:var(--lf)!important;color:var(--lt)!important;border:0!important;border-radius:14px!important;font-weight:600!important}',
  'body.lc-on.lc-pagar #ap-cobra-anexo{background:var(--lf)!important;color:var(--lt)!important;border-color:var(--lt)!important}'
  ].join('\n');
  var st = document.createElement('style'); st.id = 'lc-css'; st.textContent = css; document.head.appendChild(st);

  /* ---------- dados (sempre filtrados pelo cliente) ---------- */
  var dados = { honorarios: null, obrigacoes: null, faturamento: null, pagamentos: null }, dono = null, soltar = [];
  function ouvir(){
    var c = cliente(); if (!c || c === dono) return;
    var banco; try { banco = fdb; } catch (e) { return; } if (!banco) return;
    soltar.forEach(function(f){ try { f(); } catch (e) {} }); soltar = []; dono = c;
    Object.keys(dados).forEach(function(col){
      dados[col] = null;
      try {
        soltar.push(banco.collection(col).where('cliente', '==', c).onSnapshot(function(s){
          if (dono !== c) return;
          var l = []; s.forEach(function(d){ var o = d.data() || {}; o.__id = d.id; l.push(o); }); dados[col] = l; pintar();
        }, function(){ if (dono === c) { dados[col] = 'erro'; pintar(); } }));
      } catch (e) { dados[col] = 'erro'; }
    });
  }
  function lista(c){ return Array.isArray(dados[c]) ? dados[c] : []; }
  function contas(){
    var declarado = {};
    lista('pagamentos').forEach(function(p){ if (/aguard/i.test(p.status || '')) declarado[p.refId] = 1; });
    var h = hojeISO(), fora = /pago|conclu|entreg|cancel|substitu|arquiv/i, l = [];
    function por(x, col){
      if (fora.test(x.status || '') || x.ocultoApp) return;
      var v = iso(x.vencimento), valor = num(x.valor);
      if (valor <= 0) return;
      l.push({ id: x.__id, hon: col === 'honorarios', nome: col === 'honorarios' ? 'Honor\u00e1rio ' + (x.referencia || '') : (x.tipo || 'Guia'), comp: x.competencia || '', venc: v, v: valor, decl: !!declarado[x.__id], atraso: !!v && v < h, hoje: v === h });
    }
    lista('honorarios').forEach(function(x){ por(x, 'honorarios'); });
    lista('obrigacoes').forEach(function(x){ if (!/nf-?s?-?e|nota fiscal|extrato/i.test(x.tipo || '')) por(x, 'obrigacoes'); });
    return l.sort(function(a, b){ return (a.venc || '9') < (b.venc || '9') ? -1 : 1; });
  }

  /* ---------- navegacao ---------- */
  var tela = 'inicio', origem = null, html = '';
  function bloco(k, rot){
    var g = $('ap-grid'); if (!g) return null;
    var t = k && g.querySelector('.ap-tile[data-k="' + k + '"]'); if (t) return t;
    var a = g.querySelectorAll('.ap-tile');
    for (var i = 0; i < a.length; i++) { var n = a[i].querySelector('.lb'); if (n && n.textContent.trim() === rot) return a[i]; }
    return null;
  }
  function ponto(rot){ var t = bloco('', rot), d = t && t.querySelector('.dt'); return !!d && d.style.display !== 'none' && getComputedStyle(d).display !== 'none'; }
  function pagina(){ var t = $('ap-pg-top'); return vis(t); }
  function fecharPagina(){ if (pagina()) $('ap-pg-volta').click(); }
  function topo(){ var v = $('view-cliente'); if (v) v.scrollTop = 0; window.scrollTo(0, 0); }
  function ir(t){ origem = null; fecharPagina(); tela = t; html = ''; pintar(); topo(); }
  function abrir(rot){
    var t = bloco('', rot); if (!t) return;
    origem = pagina() ? origem : tela; t.click(); setTimeout(function(){ pintar(); topo(); }, 60);
  }
  var TIT = { pagar: 'Pagar', menu: 'Menu' };
  var CONHECIDOS = { 'Honor\u00e1rios': 'pagar', 'Minhas Guias': 'guia', 'Faturamento': 'linha', 'Avisos': 'sino', 'Meus Dados': 'pes', 'Documentos Seguros': 'cad', 'Calculadora': 'calc', 'Meus Pedidos': 'ped', 'Nota Fiscal': 'nota', 'Meus Extratos': 'graf', 'Falar Conosco': 'chat' };

  /* ---------- telas novas ---------- */
  function linha(icone, nome, acao, p){ return '<button type="button" ' + acao + '>' + ic(icone) + '<span>' + esc(nome) + '</span>' + (p ? '<i aria-label="novo"></i>' : '') + ic('seta', 's') + '</button>'; }
  function liT(rot, nome){ return bloco('', rot) ? linha(CONHECIDOS[rot] || 'grade', nome || rot, 'data-abre="' + esc(rot) + '"', ponto(rot)) : ''; }
  function grupo(t, l){ return l ? '<div><p class="lc-s" style="font-weight:600;margin-bottom:6px">' + t + '</p><div class="lc-li">' + l + '</div></div>' : ''; }
  function etiqueta(x){ return x.decl ? '<span class="lc-t">Em confer\u00eancia</span>' : x.atraso ? '<span class="lc-t v">Em atraso</span>' : x.hoje ? '<span class="lc-t a">Vence hoje</span>' : '<span class="lc-t">A vencer</span>'; }
  function carregando(){ return dados.honorarios === null || dados.obrigacoes === null || dados.pagamentos === null; }
  function falhou(){ return dados.honorarios === 'erro' || dados.obrigacoes === 'erro'; }

  function inicio(){
    var c = contas().filter(function(x){ return !x.decl; }), t = 0, at = 0, hj = 0;
    c.forEach(function(x){ t += x.v; if (x.atraso) at++; else if (x.hoje) hj++; });
    var res = !c.length ? 'Tudo em dia. Nada em aberto.' : at ? at + (at > 1 ? ' contas em atraso' : ' conta em atraso') + (hj ? ' e ' + hj + ' vence' + (hj > 1 ? 'm' : '') + ' hoje' : '') : hj ? hj + (hj > 1 ? ' contas vencem hoje' : ' conta vence hoje') : 'Pr\u00f3ximo vencimento em ' + br(c[0].venc);
    var fx = document.querySelector('#view-cliente>.apnt-faixa'), festa = fx && fx.style.display !== 'none' && !fx.classList.contains('lc-fechada');
    var h = new Date().getHours(), f = lista('faturamento').filter(function(x){ return /^\d{4}-\d{2}$/.test(x.mesRef || ''); }).sort(function(a, b){ return a.mesRef < b.mesRef ? 1 : -1; })[0];
    var mes = f ? ['janeiro', 'fevereiro', 'mar\u00e7o', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'][+f.mesRef.slice(5) - 1] + ' de ' + f.mesRef.slice(0, 4) : '';
    return '<div><p class="lc-s">' + (h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite') + '</p><h1 style="font-size:20px;font-weight:600;margin:0;line-height:1.3;color:var(--lk)">' + esc(cliente()) + '</h1></div>' +
      (festa ? '<div class="lc-f"><span>Boas festas! A APARAT deseja um \u00f3timo 2027.</span><button type="button" data-faz="festa" aria-label="Fechar aviso">' + ic('x') + '</button></div>' : '') +
      '<div class="lc-c lc-az"><div><p class="lc-s">Em aberto</p><p class="lc-v">' + (falhou() ? 'Indispon\u00edvel' : carregando() ? 'Carregando' : rs(t)) + '</p><p class="lc-s">' + (falhou() ? 'N\u00e3o foi poss\u00edvel ler suas contas agora.' : carregando() ? 'Buscando suas contas.' : res) + '</p></div><button type="button" class="lc-b" data-vai="pagar">' + (c.length ? 'Ver e pagar' : 'Ver pagamentos') + '</button></div>' +
      '<div class="lc-at">' + [['nota', 'Pedir nota', 'Nota Fiscal'], ['sobe', 'Enviar extrato', 'Meus Extratos'], ['guia', 'Minhas guias', 'Minhas Guias'], ['chat', 'Falar conosco', 'Falar Conosco']].map(function(a){ return '<button type="button" data-abre="' + a[2] + '"><span>' + ic(a[0]) + (ponto(a[2]) ? '<em class="lc-p"></em>' : '') + '</span>' + a[1] + '</button>'; }).join('') + '</div>' +
      '<div class="lc-c"><div class="lc-l"><h2>Minha empresa</h2><span class="lc-s">' + mes + '</span></div>' +
      (f ? '<div class="lc-2"><div><p class="lc-s">Faturamento</p><b>' + rs(num(f.faturamento)) + '</b></div><div><p class="lc-s">Despesas</p><b>' + rs(num(f.despesa)) + '</b></div></div>' : '<p class="lc-s">O faturamento aparece aqui quando a APARAT lan\u00e7ar o m\u00eas.</p>') +
      '<div class="lc-2"><button type="button" class="lc-b c" data-faz="mes">Relat\u00f3rio mensal</button><button type="button" class="lc-b c" data-faz="ano">Relat\u00f3rio anual</button></div></div>';
  }
  function pagar(){
    var cob = $('ap-cobra'), tx = cob && cob.style.display !== 'none' && cob.querySelector('h3') ? cob.querySelector('h3').textContent.trim() : '', pulou = false;
    var l = contas().filter(function(x){ if (!pulou && tx && x.nome === tx) { pulou = true; return false; } return true; });
    var r = l.map(function(x){
      return '<div class="lc-c"><div class="lc-l"><div><h2>' + esc(x.nome) + '</h2><p class="lc-s">' + [x.comp ? 'compet\u00eancia ' + esc(x.comp) : '', x.venc ? (x.atraso ? 'venceu em ' : 'vence em ') + br(x.venc) : ''].filter(Boolean).join(', ') + '</p></div>' + etiqueta(x) + '</div><p class="lc-v">' + rs(x.v) + '</p>' +
        (x.decl ? '<p class="lc-s">Pagamento informado. A APARAT vai conferir e dar baixa.</p>' : '<button type="button" class="lc-b" data-abre="' + (x.hon ? 'Honor\u00e1rios' : 'Minhas Guias') + '">' + (x.hon ? 'Pagar ou anexar comprovante' : 'Abrir guia ou anexar comprovante') + '</button>') + '</div>';
    }).join('');
    if (!r && !tx) r = '<div class="lc-c"><h2>' + (falhou() ? 'N\u00e3o foi poss\u00edvel ler suas contas agora.' : carregando() ? 'Buscando suas contas.' : 'Tudo em dia. Nada em aberto.') + '</h2></div>';
    return r + grupo('Hist\u00f3rico', liT('Honor\u00e1rios', 'Todos os honor\u00e1rios') + liT('Minhas Guias', 'Todas as guias'));
  }
  function menu(){
    var usados = {}, m = function(r, n){ usados[r] = 1; return liT(r, n); };
    var a = m('Faturamento', 'Faturamento e relat\u00f3rios') + m('Documentos Seguros', 'Documentos seguros') + m('Meus Dados', 'Meus dados');
    var b = m('Avisos') + m('Meus Pedidos', 'Meus pedidos') + m('Falar Conosco', 'Falar conosco') + ($('aparat-bot') ? linha('chat', 'Tirar d\u00favida com o assistente', 'data-faz="bot"') : '');
    var p = m('Honor\u00e1rios') + m('Minhas Guias', 'Minhas guias') + m('Nota Fiscal', 'Notas fiscais') + m('Meus Extratos', 'Extratos');
    var c = m('Calculadora') + ($('ap-cal-fab') ? linha('ped', 'Calend\u00e1rio', 'data-faz="cal"') : '');
    var o = ''; [].forEach.call(document.querySelectorAll('#ap-grid .ap-tile .lb'), function(e){ var n = e.textContent.trim(); if (!usados[n]) o += liT(n); });
    var bi = $('btn-install-app'), bn = $('btn-notif');
    c += o + (bn && bn.style.display !== 'none' ? linha('sino', 'Ativar notifica\u00e7\u00f5es', 'data-faz="notif"') : '') + linha('lua', document.body.classList.contains('ap-tema-claro') ? 'Usar tema escuro' : 'Usar tema claro', 'data-faz="tema"') +
      (bi && bi.style.display !== 'none' ? linha('baixa', 'Instalar o app', 'data-faz="instalar"') : '') + linha('esc', 'Privacidade e LGPD', 'data-faz="lgpd"') + (ehCliente() ? linha('sair', 'Sair', 'data-faz="sair"') : '');
    return grupo('Minha empresa', a) + grupo('Financeiro e envios', p) + grupo('Atendimento', b) + grupo('Ajustes', c);
  }
  var FAZ = {
    festa: function(){ var f = document.querySelector('#view-cliente>.apnt-faixa'), b = f && f.querySelector('button'); if (f) f.classList.add('lc-fechada'); if (b) b.click(); },
    mes: function(){ var b = document.querySelector('.rel-neon .rel-big[data-m="mes"]'); if (b) b.click(); },
    ano: function(){ var b = document.querySelector('.rel-neon .rel-big[data-m="ano"]'); if (b) b.click(); },
    bot: function(){ if (typeof toggleChat === 'function') toggleChat(); },
    cal: function(){ var b = $('ap-cal-fab'); if (b) b.click(); },
    notif: function(){ var b = $('btn-notif'); if (b) b.click(); },
    instalar: function(){ var b = $('btn-install-app'); if (b) b.click(); },
    lgpd: function(){ if (typeof politicaPrivacidade === 'function') politicaPrivacidade(); },
    sair: function(){ var b = $('btn-sair'); if (b) b.click(); },
    tema: function(){
      var g = $('ap-menu-bt'); if (!g) return; g.click();
      setTimeout(function(){
        var cx = $('ap-gaveta'), a = cx ? cx.querySelectorAll('*') : [], alvo = null;
        for (var i = 0; i < a.length; i++) if (!a[i].children.length && /tema (escuro|claro)/i.test(a[i].textContent)) alvo = a[i];
        if (alvo) alvo.click();
        setTimeout(function(){ var k = $('ap-cortina'); if (k && k.classList.contains('on')) k.click(); html = ''; pintar(); }, 60);
      }, 60);
    }
  };

  /* ---------- montagem ---------- */
  var marcaTop = '', marcaNav = '';
  function pintar(){
    var v = $('view-cliente'), on = ativo(), pg = on && pagina();
    document.body.classList.toggle('lc-on', on); document.body.classList.toggle('lc-cli', on && ehCliente());
    document.body.classList.toggle('lc-pagar', on && !pg && tela === 'pagar');
    var nav = $('lc-nav');
    if (!on) { if (nav) nav.style.display = 'none'; return; }
    ouvir();
    var nd = $('nf2-doc'); if (nd && nd.inputMode !== 'text') nd.inputMode = 'text';   /* CNPJ com letras */
    var top = $('lc-top'), cx = $('lc-tela');
    if (!top) { top = document.createElement('header'); top.id = 'lc-top'; marcaTop = ''; }
    if (v.firstElementChild !== top) v.insertBefore(top, v.firstElementChild);
    if (!cx) { cx = document.createElement('div'); cx.id = 'lc-tela'; html = ''; }
    var cob = $('ap-cobra'), antes = cob && cob.parentNode === v ? cob : top;
    if (antes.nextElementSibling !== cx) v.insertBefore(cx, antes.nextElementSibling);
    if (!nav) { nav = document.createElement('nav'); nav.id = 'lc-nav'; nav.setAttribute('aria-label', 'Menu principal'); document.body.appendChild(nav); marcaNav = ''; }
    nav.style.display = '';
    top.style.display = pg ? 'none' : ''; cx.style.display = pg ? 'none' : '';
    if (pg) { var tt = $('ap-pg-tit'), lim = tt && tt.textContent.replace(/^[^A-Za-z\u00c0-\u00ff0-9]+/, ''); if (tt && lim && lim !== tt.textContent) tt.textContent = lim; }
    var logo = '<img src="Artboard%201logo.png" alt="Aparat Contabilidade">';
    var mt = tela === 'inicio' ? logo + '<button type="button" class="lc-r" data-abre="Avisos" aria-label="Avisos' + (ponto('Avisos') ? ', h\u00e1 novidades' : '') + '">' + ic('sino') + (ponto('Avisos') ? '<em class="lc-p"></em>' : '') + '</button>'
      : '<div class="e"><button type="button" class="lc-r" data-vai="inicio" aria-label="Voltar">' + ic('vol') + '</button><h1>' + TIT[tela] + '</h1></div>' + logo;
    if (mt !== marcaTop) { marcaTop = mt; top.innerHTML = mt; }
    var tit = pg && $('ap-pg-tit') ? $('ap-pg-tit').textContent : '', at = !pg ? tela : /honor|guia/i.test(tit) ? 'pagar' : /nota/i.test(tit) ? 'nota' : /extrato/i.test(tit) ? 'ext' : 'menu';
    var mn = [['casa', 'In\u00edcio', 'data-vai="inicio"', 'inicio'], ['pagar', 'Pagar', 'data-vai="pagar"', 'pagar', ponto('Honor\u00e1rios') || ponto('Minhas Guias')], ['nota', 'Notas', 'data-abre="Nota Fiscal"', 'nota', ponto('Nota Fiscal')], ['graf', 'Extratos', 'data-abre="Meus Extratos"', 'ext', ponto('Meus Extratos')], ['menu', 'Menu', 'data-vai="menu"', 'menu']].map(function(b){
      return '<button type="button" ' + b[2] + (b[3] === at ? ' aria-current="page"' : '') + '>' + ic(b[0]) + b[1] + (b[4] ? '<em class="lc-p"></em>' : '') + '</button>'; }).join('');
    if (mn !== marcaNav) { marcaNav = mn; nav.innerHTML = mn; }
    if (!pg) { var n = tela === 'pagar' ? pagar() : tela === 'menu' ? menu() : inicio(); if (n !== html) { html = n; cx.innerHTML = n; } }
  }
  document.addEventListener('click', function(e){
    var volta = e.target.closest && e.target.closest('#ap-pg-volta');
    if (volta) { setTimeout(function(){ if (!pagina() && origem) { tela = origem; origem = null; } html = ''; pintar(); topo(); }, 30); return; }
    var b = e.target.closest && e.target.closest('#lc-top button,#lc-tela button,#lc-nav button'); if (!b) return;
    if (b.dataset.vai) ir(b.dataset.vai);
    else if (b.dataset.abre) { if (b.closest('#lc-nav')) { tela = 'inicio'; origem = 'inicio'; } abrir(b.dataset.abre); }
    else if (FAZ[b.dataset.faz]) { FAZ[b.dataset.faz](); setTimeout(pintar, 80); }
  });

  /* ---------- pedido de nota: CNPJ/CPF primeiro e com conferencia dos digitos ---------- */
  function docOk(t){
    t = String(t || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (/^(.)\1+$/.test(t)) return false;
    var cpf = t.length === 11 && /^\d+$/.test(t), cnpj = t.length === 14 && /\d\d$/.test(t); if (!cpf && !cnpj) return false;
    function dv(b){ var s = 0, p = 2; for (var k = b.length - 1; k >= 0; k--) { s += (b.charCodeAt(k) - 48) * p; p = p === (cpf ? 99 : 9) ? 2 : p + 1; } var m = s % 11; return m < 2 ? 0 : 11 - m; }
    var b = t.slice(0, -2), d = dv(b); return t.slice(-2) === '' + d + dv(b + d);
  }
  window.__APARAT_LAYOUT_CLI__.docOk = docOk;
  document.addEventListener('click', function(e){
    if (!e.target.closest || !e.target.closest('#nf2-enviar')) return;
    var d = $('nf2-doc'), er = $('nf2-erro'); if (!d || !d.value.trim() || docOk(d.value)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (er) { er.textContent = 'O CNPJ ou CPF do tomador n\u00e3o confere. Veja os n\u00fameros e tente de novo.'; er.style.display = 'block'; }
    d.focus(); d.scrollIntoView({ block: 'center' });
  }, true);

  /* valor certo nos cartoes de pagamento (1.060 = mil e sessenta), achado pelo id do registro */
  function valores(){
    ['honorarios', 'obrigacoes'].forEach(function(c){
      if (!Array.isArray(dados[c])) return;
      dados[c].forEach(function(x){
        var e = x.__id && document.querySelector('.ap-pgit[data-pgit="' + String(x.__id).replace(/["\\]/g, '') + '"] .val'), v = num(x.valor);
        if (e && v > 0 && e.textContent !== rs(v)) e.textContent = rs(v);
      });
    });
    try {   /* valor escrito no cartao do QR */
      var it = window.__COBRA__ && __COBRA__.itens; it = (typeof it === 'function' ? it.call(__COBRA__) : it) || []; it = it[0];
      var vl = document.querySelector('#ap-cobra .cx .vl'), r = it && Array.isArray(dados[it.colecao]) && dados[it.colecao].filter(function(x){ return x.__id === it.id; })[0], w = r ? num(r.valor) : 0;
      if (vl && w > 0 && w !== it.valor && vl.textContent.trim() === rs(it.valor)) vl.textContent = rs(w);
    } catch (e) {}
    document.querySelectorAll('#cli-hon-lista .lcinfo>span').forEach(function(e){
      var m = e.textContent.match(/^R\$\s*([\d.,]+)( \u00b7 .*)$/), v = m ? num(m[1]) : 0, t = v > 0 ? rs(v) + m[2] : '';
      if (t && t !== e.textContent) e.textContent = t;
    });
  }
  setInterval(function(){ pintar(); valores(); }, 700); pintar(); valores();
})();
