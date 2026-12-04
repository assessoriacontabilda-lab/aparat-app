/* APARAT anexo-pagamento.js v1 (04/12/2026)
   Reclamacao de cliente: "tentei anexar o extrato do pagamento da guia DAS e do honorario e nao consegui".
   O que estava errado:
   - Em "Minhas Guias"/"Honorarios" o anexo so aparecia escondido: "Ja paguei" -> "Como voce pagou?" ->
     "Anexar (opcional)". E o campo de arquivo ficava DENTRO de caixas que o app redesenha sozinho
     (lista a cada ~36 s, cartao da tela inicial a cada 20 s): se o cliente demorava escolhendo o PDF,
     o campo era trocado e o arquivo nao ia.
   - No cartao das guias (client-pages.js) o "Anexar Comprovante" criava um campo solto, fora da tela
     (no iPhone nao abre) e recusava arquivo acima de 900 KB (foto de celular passa disso).
   Solucao (nao mexe no aparat-fix.js nem nas regras):
   - Botao "Anexar comprovante ou extrato" direto em CADA guia e honorario em aberto, sem passar pelo
     "Ja paguei". O campo de arquivo e um so, fixo no <body>, aberto por <label for> (Android e iPhone).
   - Foto e reduzida sozinha e PDF pequeno vai inteiro (mesma funcao __PAGOU__.guardarComprovante).
   - Grava em 'pagamentos' como declaracao com comprovante (o escritorio ve em "Pagamentos declarados"
     com o botao Comprovante). Se ja havia aviso sem arquivo, grava um complemento (complementaDe) e o
     comprovante-depois.js tira o aviso antigo da lista do escritorio.
   - Faixa fixa embaixo da tela mostra "Enviando...", "Enviado" ou o motivo do erro. */
;(function(){
  if(window.__APARAT_ANEXO_PG__) return; window.__APARAT_ANEXO_PG__=1;

  var INP='apap-inp', alvo=null, enviando=false;
  function el(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function db(){ try{ if(typeof fdb!=='undefined' && fdb) return fdb; if(window.firebase && firebase.apps && firebase.apps.length) return firebase.firestore(); }catch(e){} return null; }
  function p2(n){ return ('0'+n).slice(-2); }
  function agoraBR(){ var d=new Date(); return p2(d.getDate())+'/'+p2(d.getMonth()+1)+' às '+p2(d.getHours())+'h'+p2(d.getMinutes()); }
  function cliente(){ try{ return (typeof CURRENT_CLIENTE!=='undefined' && CURRENT_CLIENTE) ? String(CURRENT_CLIENTE) : ''; }catch(e){ return ''; } }
  function ehAdmin(){ try{ var u=firebase.auth().currentUser; return !!u && typeof ADMIN_EMAIL!=='undefined' && String(u.email||'').toLowerCase()===String(ADMIN_EMAIL).toLowerCase(); }catch(e){ return false; } }
  function vendoComo(){ try{ return !!sessionStorage.getItem('apVerComo'); }catch(e){ return false; } }
  function aparece(e){ return !!e && e.style.display!=='none' && e.offsetParent!==null; }
  function temArquivo(p){ return !!(p && (p.comprovanteData || p.comprovanteUrl)); }
  function pago(s){ return /pago|conclu|quitad|baixad|recebid/i.test(String(s||'')); }

  function css(){
    if(el('apap-css')) return;
    var s=document.createElement('style'); s.id='apap-css';
    s.textContent=
       '#'+INP+'{position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0}'
      +'.apap-bt{display:block;margin-top:9px;border:2px dashed var(--azul-light,#7f95ff);background:rgba(51,85,255,.08);border-radius:12px;'
      +'padding:11px 10px;text-align:center;font-size:13.5px;font-weight:800;cursor:pointer;color:inherit;line-height:1.3;width:100%;box-sizing:border-box}'
      +'.apap-bt small{display:block;font-weight:500;font-size:11px;opacity:.85;margin-top:2px}'
      +'#ap-cobra .apap-bt{border-color:rgba(255,255,255,.8);background:rgba(255,255,255,.12);color:#fff}'
      +'#apap-faixa{position:fixed;left:10px;right:10px;bottom:calc(78px + env(safe-area-inset-bottom,0px));z-index:99970;border-radius:14px;padding:13px 14px;'
      +'font-size:14px;font-weight:700;color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.35);display:flex;gap:10px;align-items:center;max-width:560px;margin:0 auto}'
      +'#apap-faixa.env{background:#2442c9}#apap-faixa.ok{background:#0e9f6e}#apap-faixa.er{background:#c0312a}'
      +'#apap-faixa span{flex:1}#apap-faixa button{font:inherit;font-size:13px;font-weight:800;border:0;border-radius:10px;padding:8px 11px;background:rgba(255,255,255,.22);color:#fff;cursor:pointer}';
    document.head.appendChild(s);
  }
  function input(){
    var i=el(INP);
    if(!i){ i=document.createElement('input'); i.type='file'; i.id=INP; i.accept='image/*,application/pdf'; document.body.appendChild(i); i.onchange=escolheu; }
    return i;
  }
  function faixa(tipo, txt, fechar){
    css(); var f=el('apap-faixa');
    if(!tipo){ if(f) f.remove(); return; }
    if(!f){ f=document.createElement('div'); f.id='apap-faixa'; document.body.appendChild(f); }
    f.className=tipo; f.innerHTML='<span>'+txt+'</span>'+(fechar?'<button type="button">OK</button>':'');
    var b=f.querySelector('button'); if(b) b.onclick=function(){ f.remove(); };
    if(tipo==='ok') setTimeout(function(){ if(el('apap-faixa')===f) f.remove(); }, 6000);
  }
  function botao(col, id, tipo, desc){
    var b=document.createElement('label'); b.className='apap-bt'; b.htmlFor=INP;
    b.setAttribute('data-apap', col+'|'+id);
    b.innerHTML='\u{1F4CE} Anexar comprovante ou extrato do pagamento<small>Foto, print ou PDF · a APARAT confere e dá baixa</small>';
    b.addEventListener('click', function(){ alvo={col:col, id:String(id), tipo:tipo, desc:desc||''}; });
    return b;
  }
  function declaracoes(){ try{ return (window.__PAGOU__ && window.__PAGOU__.cache) ? window.__PAGOU__.cache() : []; }catch(e){ return []; } }
  function jaComArquivo(col, id){
    return declaracoes().some(function(p){ return p.status==='aguardando' && p.refColecao===col && String(p.refId)===String(id) && temArquivo(p); });
  }

  function pintar(){
    if(enviando) return;
    if(ehAdmin() && !vendoComo()) return;
    var vc=el('view-cliente'); if(!aparece(vc) || !cliente()) return;
    css(); input();

    /* 1) caixas "Pagou? Avise a APARAT" (Honorarios e Minhas Guias): itens em aberto */
    [].forEach.call(document.querySelectorAll('#ap-pg-hon .ap-pgit, #ap-pg-obr .ap-pgit'), function(it){
      if(it.querySelector('.apap-bt')) return;
      var bt=it.querySelector('[data-pgdec]'); if(!bt) return;
      var tipo=bt.getAttribute('data-pgtipo')==='honorario'?'honorario':'guia';
      var col=tipo==='honorario'?'honorarios':'obrigacoes', id=it.getAttribute('data-pgit');
      var b=botao(col, id, tipo, (it.querySelector('b')||{}).textContent||'');
      bt.parentNode.insertBefore(b, bt);
      if(/^✅ Já paguei$/.test(bt.textContent.trim())) bt.textContent='✅ Já paguei (sem comprovante)';
    });

    /* 2) cartoes de guias do client-pages.js: troca o botao antigo (campo solto, limite 900 KB) */
    var api=window.__APARAT_CLIENT_PAGES__;
    [].forEach.call(document.querySelectorAll('#ap-obrig-real button[onclick*="anexarComp"]'), function(bo){
      var m=(bo.getAttribute('onclick')||'').match(/anexarComp\('([^']+)'\)/); if(!m) return;
      var reg=null; try{ (api.obr||[]).forEach(function(a){ if(a.id===m[1]) reg=a; }); }catch(e){}
      if(reg && pago(reg.x.status)){ bo.remove(); return; }
      var b=botao('obrigacoes', m[1], 'guia', reg?(reg.x.tipo||'Guia'):'Guia');
      b.style.marginTop='0'; b.style.flexBasis='100%';
      bo.parentNode.replaceChild(b, bo);
    });
    /* 3) cartoes de honorarios do client-pages.js: nao tinham anexo */
    [].forEach.call(document.querySelectorAll('#ap-hon-real button[onclick*="avisarHon"]'), function(bo){
      if(bo.parentNode.querySelector('.apap-bt')) return;
      var m=(bo.getAttribute('onclick')||'').match(/avisarHon\('([^']+)'\)/); if(!m) return;
      var b=botao('honorarios', m[1], 'honorario', 'Honorário'); b.style.flexBasis='100%';
      bo.parentNode.appendChild(b);
    });
  }

  /* cartao da tela inicial (#ap-cobra): o botao do cobra-anexo.js passa a usar este fluxo */
  document.addEventListener('click', function(ev){
    var b=ev.target && ev.target.closest ? ev.target.closest('#ap-cobra-anexo') : null;
    if(!b || (ehAdmin() && !vendoComo())) return;
    ev.stopPropagation(); ev.preventDefault();
    var itens=[]; try{ itens=window.__COBRA__.itens()||[]; }catch(e){}
    var h3=document.querySelector('#ap-cobra .cx h3'), titulo=h3?h3.textContent.trim():'';
    var it=null; itens.forEach(function(x){ if(!it && String(x.desc||'').trim()===titulo) it=x; });
    if(!it) it=itens.filter(function(x){ return x.tipo==='honorario'; })[0] || itens[0];
    if(!it){ faixa('er','Não encontrei o pagamento em aberto. Abra Honorários ou Minhas Guias.',true); return; }
    alvo={col:it.colecao, id:String(it.id), tipo:it.tipo, desc:it.desc||''};
    css(); var i=input(); try{ i.click(); }catch(e){}
  }, true);

  async function escolheu(){
    var inp=el(INP), f=inp.files && inp.files[0];
    if(!f || enviando){ inp.value=''; return; }
    var a=alvo; inp.value='';
    if(!a){ faixa('er','Toque de novo no botão de anexar da guia ou honorário.',true); return; }
    if(vendoComo()){ faixa('er','Você está vendo o app como o cliente: nada é gravado.',true); return; }
    enviando=true;
    faixa('env','\u{23F3} Enviando '+esc(f.name)+'... não feche o app');
    try{
      var P=window.__PAGOU__; if(!(P && P.guardarComprovante && P.declarar)) throw new Error('o app ainda está carregando, tente em alguns segundos');
      var d=db(); if(!d) throw new Error('sem conexão com a internet');
      var sn=await d.collection(a.col).doc(a.id).get();
      if(!sn.exists) throw new Error('esse pagamento não existe mais no app');
      var o=sn.data()||{}; o.id=a.id;
      var comp;
      try{ comp=await P.guardarComprovante(f, cliente()); }
      catch(e){ throw new Error(/application\/pdf/.test(f.type||'')
        ? 'o PDF é grande demais ('+(f.size/1048576).toFixed(1).replace('.',',')+' MB). Tire um print da tela do comprovante e anexe o print.'
        : (e.message||'arquivo grande demais')); }
      try{ await P.carregar(); }catch(e){}
      var ant=null;
      declaracoes().forEach(function(p){ if(!ant && p.status==='aguardando' && p.refColecao===a.col && String(p.refId)===a.id && p.cliente===cliente()) ant=p; });
      if(ant){
        var dados={cliente:cliente(), tipo:a.tipo, refColecao:a.col, refId:a.id,
                   descricao:ant.descricao||a.desc, valor:ant.valor||0, vencimento:String(ant.vencimento||o.vencimento||''),
                   competencia:String(ant.competencia||o.competencia||o.referencia||''), status:'aguardando', forma:'comprovante',
                   declaradoEm:new Date().toISOString(), declaradoEmBR:agoraBR(), origem:'cliente', complementaDe:ant.id};
        if(ant.viaQR) dados.viaQR=true;
        Object.keys(comp||{}).forEach(function(k){ dados[k]=comp[k]; });
        try{ dados.criadoEm=firebase.firestore.FieldValue.serverTimestamp(); }catch(e){ dados.criadoEm=new Date(); }
        await d.collection('pagamentos').add(dados);
      } else {
        await P.declarar(o, a.tipo, a.col, comp, 'comprovante');
      }
      faixa('ok','\u{2705} Comprovante enviado! A APARAT vai conferir e dar baixa.');
      try{ await P.carregar(); await P.blocoCliente('honorario'); await P.blocoCliente('guia'); }catch(e){}
      try{ if(window.__COBRA__) await window.__COBRA__.atualizar(true); }catch(e){}
    }catch(e){
      var msg=String((e && (e.message||e))||'erro');
      if(/permission|insufficient/i.test(msg)) msg='o app não deixou gravar (permissão). Avise a APARAT pelo WhatsApp.';
      faixa('er','\u{26A0}\u{FE0F} Não consegui enviar: '+esc(msg),true);
    }
    enviando=false; alvo=null;
    setTimeout(pintar, 400);
  }

  window.__ANEXO_PG__={pintar:pintar, _jaComArquivo:jaComArquivo};
  function iniciar(){
    pintar();
    try{ new MutationObserver(function(){ pintar(); }).observe(document.body,{childList:true,subtree:true}); }catch(e){}
    setInterval(pintar, 2500);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
