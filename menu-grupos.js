/* =============================================================
   APARAT - MENU DO PAINEL EM GRUPOS DE ICONES
   Modulo: __APARAT_MENUGR__   \u00b7   v1   \u00b7   20/12/2026

   PEDIDO DO DANIEL (20/12/2026): o menu lateral do painel, que
   tem 26 itens numa lista so, vira 5 grupos:
     \u2b50 Principal   \u2014 Clientes, Fichas dos Clientes, Agenda,
        Dashboard, Guias, Calculadora, Painel Seguro DAS,
        Notas Fiscais, Solicitacoes, Extratos, Honorarios,
        Controle MEI
     \ud83d\udce3 Comunicacao \u2014 Urgencias, Informativos, Recebidos,
        Doc. Solicitados
     \ud83d\udcc2 Documentos  \u2014 Documentos Seguros, Documentos,
        Faturamento, Financeiro, Arquivados
     \u2699\ufe0f Sistema     \u2014 Meu Escritorio, Ver app do cliente,
        Seguranca, Dados Cadastrais
     \ud83c\udfa8 Aparencia   \u2014 Tema claro/escuro
   "Inicio" fica fixo em cima, fora dos grupos (e a tela que ele
   mais abre). SO NO PAINEL: o menu do app do cliente nao muda.

   COMO FUNCIONA
   - Nao mexe nos itens: so mostra/esconde com style.display.
     Os onclick originais (navAba) continuam os mesmos.
   - Item novo que outro modulo criar cai no grupo pelo texto;
     texto desconhecido cai em Principal (nada some do menu).
   - A bolinha vermelha de aviso de um item acende a bolinha do
     grupo dele, para ver de fora que tem pendencia dentro.
   - O grupo aberto fica aberto ate trocar; "\u2190 Menu" volta aos
     grupos. Interval proprio com trava reaplica (outros modulos
     mexem no menu).
   - Tema: troca localStorage.apTemaEscritorio claro/escuro e
     recarrega a pagina (mesma chave que o app ja usa).
   ============================================================= */
(function(){
  if(window.__APARAT_MENUGR__) return;
  window.__APARAT_MENUGR__={versao:1};

  var grupo=null; /* null = tela dos grupos */

  function ehAdmin(){ return typeof CURRENT_ROLE!=='undefined' && CURRENT_ROLE==='admin'; }
  function nav(){
    var i=document.querySelector('#view-painel .sidebar .nav-item');
    return i?i.parentElement:null;
  }
  function norm(s){
    s=String(s||'').toLowerCase();
    try{ s=s.normalize('NFD').replace(/[\u0300-\u036f]/g,''); }catch(e){}
    return s.replace(/[^a-z0-9. ]/g,' ').replace(/\s+/g,' ').trim();
  }

  var G={P:'P',C:'C',D:'D',S:'S',A:'A'};
  var GRUPOS=[
    {id:'P', emo:'\u2B50',      nome:'Principal',    sub:'o dia a dia do escrit\u00F3rio'},
    {id:'C', emo:'\u{1F4E3}',   nome:'Comunica\u00E7\u00E3o', sub:'urg\u00EAncias e avisos'},
    {id:'D', emo:'\u{1F4C2}',   nome:'Documentos',   sub:'arquivos e faturamento'},
    {id:'S', emo:'\u2699\uFE0F',nome:'Sistema',      sub:'escrit\u00F3rio e seguran\u00E7a'},
    {id:'A', emo:'\u{1F3A8}',   nome:'Apar\u00EAncia', sub:'tema do painel'}
  ];

  function classe(t){
    t=norm(t);
    if(/inicio/.test(t)) return 'FIXO';
    if(/documentos seguros/.test(t)) return G.D;
    if(/doc\.? solicitados/.test(t)) return G.C;
    if(/dados cadastrais/.test(t)) return G.S;
    if(/urgenc|informativ|recebidos/.test(t)) return G.C;
    if(/faturamento|arquivados|financeiro|^documentos$/.test(t)) return G.D;
    if(/escritorio|ver app|seguranca/.test(t)) return G.S;
    if(/^tema|tema claro/.test(t)) return G.A;
    /* Principal: clientes, fichas, agenda, dashboard, guias, calculadora,
       painel seguro das, notas, solicitacoes, extratos, honorarios, controle mei
       e qualquer item novo que nao casou acima (nada some do menu) */
    return G.P;
  }

  function css(){
    if(document.getElementById('mg-css')) return;
    var s=document.createElement('style'); s.id='mg-css';
    s.textContent=''
      +'.mg-row{position:relative}'
      +'.mg-row small{display:block;font-weight:500;font-size:10.5px;opacity:.65;margin-top:1px}'
      +'.mg-dot{position:absolute;top:50%;right:12px;transform:translateY(-50%);width:9px;height:9px;'
      +'border-radius:50%;background:#ff3b30}'
      +'.mg-volta{opacity:.85;font-size:12.5px}';
    document.head.appendChild(s);
  }

  /* o item "Tema" (so existe dentro de Aparencia) */
  function itemTema(n){
    var t=document.getElementById('mg-tema');
    if(t) return t;
    t=document.createElement('div'); t.id='mg-tema'; t.className='nav-item';
    t.setAttribute('data-mg-extra','1');
    var atual=''; try{ atual=localStorage.getItem('apTemaEscritorio')||'escuro'; }catch(e){}
    t.innerHTML='\u{1F3A8} Tema: '+(atual==='claro'?'claro':'escuro')+' \u2192 trocar';
    t.onclick=function(){
      try{
        var v=(localStorage.getItem('apTemaEscritorio')==='claro')?'escuro':'claro';
        localStorage.setItem('apTemaEscritorio', v);
      }catch(e){}
      location.reload();
    };
    n.appendChild(t);
    return t;
  }

  function linhas(n){
    var h=document.getElementById('mg-home');
    if(!h){
      h=document.createElement('div'); h.id='mg-home';
      GRUPOS.forEach(function(g){
        var d=document.createElement('div');
        d.className='nav-item mg-row'; d.setAttribute('data-mg',g.id);
        d.innerHTML=g.emo+' '+g.nome+'<small>'+g.sub+'</small><span class="mg-dot" style="display:none"></span>';
        d.onclick=function(){ grupo=g.id; aplicar(); };
        h.appendChild(d);
      });
      n.insertBefore(h, n.firstChild);
    }
    var v=document.getElementById('mg-volta');
    if(!v){
      v=document.createElement('div'); v.id='mg-volta'; v.className='nav-item mg-volta';
      v.innerHTML='\u2190 Menu';
      v.onclick=function(){ grupo=null; aplicar(); };
      n.insertBefore(v, n.firstChild);
    }
    return {h:h, v:v};
  }

  function aplicar(){
    if(!ehAdmin()) return;
    var n=nav(); if(!n) return;
    css();
    var ui=linhas(n); itemTema(n);
    var pend={P:false,C:false,D:false,S:false,A:false};
    var kids=[].slice.call(n.children);

    /* fixos primeiro: volta, home e o Inicio sempre no topo */
    var inicio=null;
    kids.forEach(function(k){
      if(k===ui.h||k===ui.v) return;
      if(/nav-sec/.test(k.className)){ k.style.display='none'; return; } /* rotulos antigos saem */
      if(!/nav-item/.test(k.className)) return;
      var g=k.getAttribute('data-mg-extra')?'A':classe(k.textContent);
      if(g==='FIXO'){ inicio=k; k.style.display=''; return; }
      var tem=!!k.querySelector('.nav-dot');
      if(tem) pend[g]=true;
      k.style.display=(grupo===g)?'':'none';
    });

    /* ordem no topo: volta (se dentro de grupo), Inicio, grupos */
    if(n.firstChild!==ui.v) n.insertBefore(ui.v, n.firstChild);
    if(inicio && ui.v.nextSibling!==inicio) n.insertBefore(inicio, ui.v.nextSibling);
    var depois=inicio?inicio.nextSibling:ui.v.nextSibling;
    if(depois!==ui.h) n.insertBefore(ui.h, depois);

    ui.v.style.display=(grupo===null)?'none':'';
    ui.h.style.display=(grupo===null)?'':'none';
    [].forEach.call(ui.h.querySelectorAll('[data-mg]'),function(d){
      var p=d.querySelector('.mg-dot');
      if(p) p.style.display=pend[d.getAttribute('data-mg')]?'':'none';
    });
  }

  function tic(){ try{ aplicar(); }catch(e){} }
  if(window.__APARAT_MENUGR_T__) clearInterval(window.__APARAT_MENUGR_T__);
  window.__APARAT_MENUGR_T__=setInterval(tic, 1200);
  if(document.readyState!=='loading') tic(); else document.addEventListener('DOMContentLoaded', tic);
})();
