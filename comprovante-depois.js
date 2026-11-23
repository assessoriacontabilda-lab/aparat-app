/* APARAT comprovante-depois.js v1 (23/11/2026)
   Problema: desde o honorarios-v2.js (20/11) o toque em "Pagar agora com PIX" ja grava a declaracao
   em 'pagamentos' (status aguardando, viaQR). O cartao #ap-cobra vira "AGUARDANDO CONFERENCIA" e a
   lista de Honorarios mostra "Aguardando conferencia" - nos dois lugares SEM botao de anexo.
   Resultado: o cliente nao conseguia mandar o comprovante do honorario depois de pagar.
   Solucao (sem mexer no aparat-fix.js nem nas regras do Firestore):
   - CLIENTE: botao "Anexar o comprovante" no cartao aguardando e em cada item aguardando sem arquivo.
     Como a regra so deixa o cliente CRIAR em 'pagamentos', o comprovante vai num doc novo
     (mesmo honorario, forma 'comprovante', complementaDe = id da declaracao anterior).
     O input de arquivo fica fixo no <body> (os cartoes sao redesenhados a cada 6 s / 20 s e
     apagavam o input enquanto o cliente escolhia o arquivo) e e aberto por <label for>, que
     funciona em Android e iPhone.
   - ESCRITORIO: a declaracao antiga (sem arquivo) e marcada 'substituida' sozinha, para nao
     aparecer em dobro em "Pagamentos declarados". */
;(function(){
  if(window.__APARAT_COMPDEPOIS__) return; window.__APARAT_COMPDEPOIS__=1;

  var INP='apcd-inp', alvo=null, enviando=false;
  function el(id){ return document.getElementById(id); }
  function db(){ try{ if(typeof fdb!=='undefined' && fdb) return fdb; if(window.firebase && firebase.apps && firebase.apps.length) return firebase.firestore(); }catch(e){} return null; }
  function aviso(m,t){ try{ if(typeof notif==='function'){ notif(m,t); return; } }catch(e){} try{ alert(m); }catch(e){} }
  function p2(n){ return ('0'+n).slice(-2); }
  function agoraBR(){ var d=new Date(); return p2(d.getDate())+'/'+p2(d.getMonth()+1)+' às '+p2(d.getHours())+'h'+p2(d.getMinutes()); }
  function cliente(){ try{ return (typeof CURRENT_CLIENTE!=='undefined' && CURRENT_CLIENTE) ? String(CURRENT_CLIENTE) : ''; }catch(e){ return ''; } }
  function ehAdmin(){ try{ var u=firebase.auth().currentUser; return !!u && typeof ADMIN_EMAIL!=='undefined' && u.email===ADMIN_EMAIL; }catch(e){ return false; } }
  function vendoComo(){ try{ return !!sessionStorage.getItem('apVerComo'); }catch(e){ return false; } }
  function aparece(e){ return !!e && e.style.display!=='none' && e.offsetParent!==null; }
  function temArquivo(p){ return !!(p && (p.comprovanteData || p.comprovanteUrl)); }

  function css(){
    if(el('apcd-css')) return;
    var s=document.createElement('style'); s.id='apcd-css';
    s.textContent=
       '#'+INP+'{position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0}'
      +'.apcd-bt{display:block;margin-top:10px;border:2px dashed rgba(255,255,255,.75);background:rgba(255,255,255,.12);border-radius:13px;'
      +'padding:12px 10px;text-align:center;font-size:14px;font-weight:800;cursor:pointer;color:#fff;line-height:1.3}'
      +'.apcd-bt small{display:block;font-weight:500;font-size:11.5px;opacity:.9;margin-top:3px}'
      +'.ap-pgit .apcd-bt{color:inherit;border-color:var(--border);background:transparent;font-size:13px}'
      +'.apcd-bt.ocupado{opacity:.7;pointer-events:none}';
    document.head.appendChild(s);
  }
  function input(){
    var i=el(INP);
    if(!i){ i=document.createElement('input'); i.type='file'; i.id=INP; i.accept='image/*,application/pdf'; document.body.appendChild(i); i.onchange=escolheu; }
    return i;
  }

  /* declaracoes do cliente aguardando conferencia e ainda sem arquivo */
  function semArquivo(){
    var c=[]; try{ c=(window.__PAGOU__ && window.__PAGOU__.cache) ? window.__PAGOU__.cache() : []; }catch(e){}
    var nome=cliente(), comArq={};
    c.forEach(function(p){ if(p.status==='aguardando' && temArquivo(p)) comArq[p.refColecao+'|'+p.refId]=1; });
    return c.filter(function(p){ return p.cliente===nome && p.status==='aguardando' && !temArquivo(p) && !comArq[p.refColecao+'|'+p.refId]; })
            .sort(function(a,b){ return String(b.declaradoEm||'').localeCompare(String(a.declaradoEm||'')); });
  }

  function botao(dec, extra){
    var b=document.createElement('label'); b.className='apcd-bt'; b.htmlFor=INP;
    b.setAttribute('data-apcd', dec.id);
    b.innerHTML='\u{1F4CE} Anexar o comprovante do pagamento<small>'+(extra||'Foto, print ou PDF · a APARAT confere e dá baixa')+'</small>';
    b.addEventListener('click', function(){ alvo=dec.id; });
    return b;
  }

  function pintarCliente(){
    if(ehAdmin() && !vendoComo()) return;
    var vc=el('view-cliente'); if(!aparece(vc) || !cliente()) return;
    css(); input();
    var lista=semArquivo(), porRef={};
    lista.forEach(function(p){ if(!porRef[p.refColecao+'|'+p.refId]) porRef[p.refColecao+'|'+p.refId]=p; });

    /* 1) cartao da tela inicial "AGUARDANDO CONFERENCIA" */
    var ag=document.querySelector('#ap-cobra .cx.ag');
    if(ag && !ag.querySelector('.apcd-bt') && lista.length){
      var hon=lista.filter(function(p){ return p.tipo==='honorario'; })[0] || lista[0];
      ag.appendChild(botao(hon, (hon.descricao||'')+' · foto, print ou PDF'));
    }
    /* 2) itens "Aguardando conferencia" das listas de Honorarios / Guias */
    [].slice.call(document.querySelectorAll('.ap-pgit')).forEach(function(it){
      if(it.querySelector('.apcd-bt') || !it.querySelector('.ap-pgtag.ag')) return;
      var id=it.getAttribute('data-pgit'), dec=null;
      ['honorarios','obrigacoes'].forEach(function(col){ if(!dec && porRef[col+'|'+id]) dec=porRef[col+'|'+id]; });
      if(!dec) return;
      var inf=it.querySelector('.inf[style]');   /* texto antigo dizia "comprovante enviado" mesmo sem arquivo */
      if(inf && /comprovante enviado/.test(inf.textContent)) inf.textContent='\u{1F55C} avisado em '+(dec.declaradoEmBR||'')+' · falta o comprovante';
      it.appendChild(botao(dec));
    });
  }

  async function escolheu(){
    var inp=el(INP), f=inp.files && inp.files[0];
    if(!f || enviando) { inp.value=''; return; }
    var c=[]; try{ c=window.__PAGOU__.cache(); }catch(e){}
    var dec=null; c.forEach(function(p){ if(p.id===alvo) dec=p; });
    if(!dec) dec=semArquivo()[0];
    if(!dec){ inp.value=''; aviso('Não encontrei o pagamento para anexar. Fale com a APARAT.','erro'); return; }
    if(vendoComo()){ inp.value=''; aviso('Você está vendo o app como o cliente: nada é gravado.','info'); return; }
    enviando=true;
    var bts=[].slice.call(document.querySelectorAll('.apcd-bt'));
    bts.forEach(function(b){ b.classList.add('ocupado'); b.innerHTML='⏳ Enviando '+f.name.replace(/[<>&]/g,'')+'...<small>Não feche o app</small>'; });
    try{
      if(!(window.__PAGOU__ && window.__PAGOU__.guardarComprovante)) throw new Error('módulo de pagamentos indisponível');
      var comp=await window.__PAGOU__.guardarComprovante(f, cliente());
      var d=db(); if(!d) throw new Error('Sem conexão com o banco');
      var dados={cliente:dec.cliente, tipo:dec.tipo, refColecao:dec.refColecao, refId:String(dec.refId),
                 descricao:dec.descricao||'', valor:dec.valor||0, vencimento:String(dec.vencimento||''),
                 competencia:String(dec.competencia||''), status:'aguardando', forma:'comprovante',
                 declaradoEm:new Date().toISOString(), declaradoEmBR:agoraBR(), origem:'cliente',
                 complementaDe:dec.id};
      if(dec.viaQR) dados.viaQR=true;
      Object.keys(comp||{}).forEach(function(k){ dados[k]=comp[k]; });
      try{ dados.criadoEm=firebase.firestore.FieldValue.serverTimestamp(); }catch(e){ dados.criadoEm=new Date(); }
      await d.collection('pagamentos').add(dados);
      aviso('Pronto! Comprovante enviado, a APARAT vai conferir.','ok');
      try{ await window.__PAGOU__.carregar(); await window.__PAGOU__.blocoCliente('honorario'); await window.__PAGOU__.blocoCliente('guia'); }catch(e){}
      try{ if(window.__COBRA__) await window.__COBRA__.atualizar(true); }catch(e){}
    }catch(e){
      aviso('Não consegui enviar o arquivo: '+(e && (e.message||e)),'erro');
    }
    enviando=false; inp.value='';
    [].slice.call(document.querySelectorAll('.apcd-bt')).forEach(function(b){ b.remove(); });
    setTimeout(pintarCliente, 300);
  }

  /* escritorio: a declaracao antiga sem arquivo sai da lista quando chega o comprovante */
  var limpando=false;
  async function limparAdmin(){
    if(limpando || !ehAdmin() || vendoComo()) return; var d=db(); if(!d) return;
    limpando=true;
    try{
      var s=await d.collection('pagamentos').where('status','==','aguardando').get(), novos=[];
      s.forEach(function(x){ var o=x.data()||{}; if(o.complementaDe) novos.push({id:x.id, ant:String(o.complementaDe)}); });
      for(var i=0;i<novos.length;i++){
        var r=d.collection('pagamentos').doc(novos[i].ant), a=await r.get();
        if(a.exists && (a.data()||{}).status==='aguardando')
          await r.set({status:'substituida', substituidaPor:novos[i].id, substituidaEm:new Date().toISOString()},{merge:true});
      }
      if(novos.length && window.__PAGOU__){ try{ await window.__PAGOU__.carregar(); window.__PAGOU__.pintarAdmin && window.__PAGOU__.pintarAdmin(); }catch(e){} }
    }catch(e){}
    limpando=false;
  }

  function tick(){ if(enviando) return; try{ pintarCliente(); }catch(e){} }
  function iniciar(){
    tick();
    try{ new MutationObserver(function(){ tick(); }).observe(document.body,{childList:true,subtree:true}); }catch(e){}
    setInterval(tick, 2500);
    setTimeout(limparAdmin, 6000); setInterval(limparAdmin, 60000);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
