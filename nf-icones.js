/* =============================================================
   APARAT - ABA NOTAS FISCAIS EM ICONES (painel do escritorio)
   Modulo: __APARAT_NFICO__   \u00b7   v1   \u00b7   20/12/2026

   PEDIDO DO DANIEL (20/12/2026): a aba Notas Fiscais abre com
   icones e sub-icones, em vez de tudo empilhado numa pagina so.

   O QUE FAZ (so no PAINEL; o app do cliente nao muda)
   1) Ao abrir a aba Notas Fiscais, mostra 6 icones:
      Pedidos de nota \u00b7 Saidas (vendas) \u00b7 Entradas (compras) \u00b7
      Servicos recebidos \u00b7 Honorarios APARAT \u00b7 Arquivados.
      Com numero laranja do que esta pendente.
   2) Tocar num icone mostra so aquela parte, com a barra
      "\u2190 Notas Fiscais" para voltar aos icones.
      - Pedidos de nota  -> bloco dos pedidos (#nf2-box, com o
        "Notas emitidas pela APARAT", resumo do mes e Arquivar mes)
      - Saidas/Entradas/Servicos/Honorarios -> a area das sub-abas
        (#nfe-tabs e os blocos do nf-entrada.js), ja na sub-aba
        certa; a barra de pilulas continua como sub-icones
      - Arquivados -> vai para a pagina Arquivados que ja existe
   3) Nada e criado nem apagado no banco: e so organizacao de tela.
      Os outros modulos continuam donos do conteudo; este modulo
      so mostra e esconde com style.display (regra do app).
   4) Toda vez que a aba abre de novo, volta para os icones.

   Regras seguidas: style.display (nunca .active), width:auto nos
   botoes, carrega uma vez, interval proprio com trava (os outros
   modulos re-renderizam a aba e este reaplica o modo atual).
   ============================================================= */
(function(){
  if(window.__APARAT_NFICO__) return;
  window.__APARAT_NFICO__={versao:1};

  var modo='home'; /* home | ped | saidas | ent | srv | hon */
  var estavaVisivel=false;

  function el(id){ return document.getElementById(id); }
  function aparece(e){ return !!e && e.style.display!=='none' && e.offsetParent!==null; }
  function ehAdmin(){ return typeof CURRENT_ROLE!=='undefined' && CURRENT_ROLE==='admin'; }
  function pg(){ return el('pp-notas'); }

  function css(){
    if(el('nfi-css')) return;
    var s=document.createElement('style'); s.id='nfi-css';
    s.textContent=''
      +'#nfi-home{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:14px;margin:4px 0 10px}'
      +'.nfi-ic{position:relative;background:var(--card,#fff);border:1px solid var(--border,#dfe3ef);border-radius:18px;'
      +'padding:20px 10px 16px;text-align:center;cursor:pointer;width:auto!important;font:inherit;color:inherit;'
      +'transition:transform .12s, box-shadow .12s}'
      +'.nfi-ic:hover{transform:translateY(-2px);box-shadow:0 6px 16px rgba(13,19,48,.12);border-color:var(--azul,#3355ff)}'
      +'.nfi-ic .e{width:58px;height:58px;border-radius:16px;margin:0 auto 10px;display:flex;align-items:center;'
      +'justify-content:center;font-size:28px;background:rgba(51,85,255,.10)}'
      +'.nfi-ic b{display:block;font-size:14px;line-height:1.25}'
      +'.nfi-ic small{display:block;font-size:11.5px;color:var(--cinza,#6a7190);margin-top:4px;line-height:1.35}'
      +'.nfi-bol{position:absolute;top:10px;right:10px;background:#ff8a00;color:#fff;font-size:11px;font-weight:800;'
      +'padding:2px 9px;border-radius:999px}'
      +'#nfi-volta{display:flex;align-items:center;gap:10px;margin:0 0 12px}'
      +'#nfi-volta button{font:inherit;font-size:13px;font-weight:700;padding:8px 15px;border-radius:999px;'
      +'border:1px solid var(--border,#dfe3ef);background:var(--card,#fff);color:inherit;cursor:pointer;width:auto!important}'
      +'#nfi-volta button:hover{border-color:var(--azul,#3355ff)}'
      +'#nfi-volta .nfi-onde{font-size:13.5px;font-weight:800}';
    document.head.appendChild(s);
  }

  /* ---- contadores para as bolinhas (le o que os outros modulos ja mostram) ---- */
  function numDe(texto, re){ var m=String(texto||'').match(re); return m?parseInt(m[1],10)||0:0; }
  function badges(){
    var b={ped:0, ent:0, srv:0, hon:0};
    try{
      var nb=el('nok-box'); if(nb) b.ped=numDe(nb.textContent, /(\d+)\s+em aberto/i);
      var t=el('nfe-tabs');
      if(t){
        [].forEach.call(t.querySelectorAll('[data-nfe-m]'), function(bt){
          var n=numDe(bt.textContent, /(\d+)\s/);
          var m=bt.getAttribute('data-nfe-m');
          if(m==='ent') b.ent=n; if(m==='srv') b.srv=n; if(m==='hon') b.hon=n;
        });
      }
    }catch(e){}
    return b;
  }

  /* ---- a grade de icones ---- */
  function home(){
    var p=pg(); if(!p) return null;
    var h=el('nfi-home');
    if(!h){
      h=document.createElement('div'); h.id='nfi-home';
      p.insertBefore(h, p.firstChild);
    }
    var b=badges();
    var ass=[b.ped,b.ent,b.srv,b.hon].join('|');
    if(h.getAttribute('data-a')!==ass){
      h.setAttribute('data-a',ass);
      function tile(m,emo,tit,sub,n,rot){
        return '<button class="nfi-ic" data-nfi="'+m+'">'
          +(n?('<span class="nfi-bol">'+n+' '+rot+'</span>'):'')
          +'<div class="e">'+emo+'</div><b>'+tit+'</b><small>'+sub+'</small></button>';
      }
      h.innerHTML=
         tile('ped','\u{1F4E8}','Pedidos de nota','o cliente pediu pelo app', b.ped, 'em aberto')
        +tile('saidas','\u{1F4E4}','Sa\u00EDdas (vendas)','notas que o cliente emitiu', 0,'')
        +tile('ent','\u{1F4E5}','Entradas (compras)','notas de fornecedores', b.ent, b.ent>1?'novas':'nova')
        +tile('srv','\u{1F488}','Servi\u00E7os recebidos','NFS-e de parceiros', b.srv, b.srv>1?'novas':'nova')
        +tile('hon','\u{1F3E2}','Honor\u00E1rios APARAT','NFS-e do escrit\u00F3rio', b.hon, 'sem NFS-e')
        +tile('arq','\u{1F4E6}','Arquivados','meses j\u00E1 fechados', 0,'');
      [].forEach.call(h.querySelectorAll('[data-nfi]'), function(bt){
        bt.onclick=function(){ abrir(bt.getAttribute('data-nfi')); };
      });
    }
    return h;
  }

  function volta(rotulo){
    var p=pg(); if(!p) return null;
    var v=el('nfi-volta');
    if(!v){
      v=document.createElement('div'); v.id='nfi-volta';
      v.innerHTML='<button id="nfi-volta-bt">\u2190 Notas Fiscais</button><span class="nfi-onde"></span>';
      p.insertBefore(v, p.firstChild);
      el('nfi-volta-bt').onclick=function(){ modo='home'; aplicar(); };
    }
    v.querySelector('.nfi-onde').textContent=rotulo||'';
    return v;
  }

  var ROT={ped:'\u{1F4E8} Pedidos de nota', saidas:'\u{1F4E4} Sa\u00EDdas (vendas)', ent:'\u{1F4E5} Entradas (compras)',
           srv:'\u{1F488} Servi\u00E7os recebidos', hon:'\u{1F3E2} Honor\u00E1rios APARAT'};

  function abrir(m){
    if(m==='arq'){ try{ if(typeof pPage==='function'){ pPage('arquivados'); return; } }catch(e){} }
    modo=m; aplicar();
    if(m!=='ped' && m!=='home'){
      /* liga a sub-aba certa do nf-entrada.js (as pilulas viram os sub-icones) */
      try{
        var bt=document.querySelector('#nfe-tabs [data-nfe-m="'+m+'"]');
        if(bt && !/\bon\b/.test(bt.className)) bt.click();
      }catch(e){}
    }
  }

  /* ---- mostra/esconde os blocos conforme o modo (so com style.display) ---- */
  function aplicar(){
    var p=pg(); if(!p || !ehAdmin()) return;
    css();
    var h=home(); var v=volta(ROT[modo]||'');
    if(!h||!v) return;
    /* outros modulos reinserem os blocos deles no topo: a barra e a grade ficam sempre primeiro */
    if(p.firstChild!==v) p.insertBefore(v, p.firstChild);
    if(v.nextSibling!==h) p.insertBefore(h, v.nextSibling);
    var kids=[].slice.call(p.children);
    kids.forEach(function(k){
      if(k===h){ k.style.display=(modo==='home')?'grid':'none'; return; }
      if(k===v){ k.style.display=(modo==='home')?'none':'flex'; return; }
      var ehPed=(k.id==='nf2-box');
      var mostra;
      if(modo==='home') mostra=false;
      else if(modo==='ped') mostra=ehPed;
      else mostra=!ehPed; /* saidas/ent/srv/hon: a area das sub-abas inteira; o nf-entrada.js cuida do resto */
      if(mostra){ if(k.getAttribute('data-nfi-off')){ k.style.display=''; k.removeAttribute('data-nfi-off'); } }
      else { if(k.style.display!=='none'){ k.style.display='none'; k.setAttribute('data-nfi-off','1'); } }
    });
  }

  function tic(){
    try{
      var p=pg(); if(!p || !ehAdmin()) { estavaVisivel=false; return; }
      var vis=aparece(p);
      if(vis && !estavaVisivel){ modo='home'; } /* abriu a aba agora: comeca nos icones */
      estavaVisivel=vis;
      if(vis) aplicar();
    }catch(e){}
  }

  if(window.__APARAT_NFICO_T__) clearInterval(window.__APARAT_NFICO_T__);
  window.__APARAT_NFICO_T__=setInterval(tic, 900);
  if(document.readyState!=='loading') tic(); else document.addEventListener('DOMContentLoaded', tic);
})();
