/* =============================================================
   APARAT - A NOTA CHEGA DENTRO DO PEDIDO DO CLIENTE
   Modulo: __APARAT_NOTAPED__   \u00b7   v1   \u00b7   19/12/2026

   POR QUE EXISTE
   O cliente pediu uma nota pelo app (formulario "Pedir emissao de nota", colecao 'notas',
   tipo 'Pedido'). O escritorio enviou a nota como um "Envio" separado e respondeu o pedido
   so com texto. No app do cliente o cartao do pedido mostrava apenas "Aparat respondeu: ..."
   e NUNCA o arquivo - nem quando o pedido estava ligado a nota. Quem pede pela aba
   Solicitacoes (MEI) recebe a nota dentro do proprio pedido; quem pede pelo formulario nao
   recebia. Este modulo deixa os dois iguais.

   O QUE FAZ
   1) APP DO CLIENTE: em cada cartao de "Meus pedidos de nota" que ja tem nota enviada pelo
      escritorio, mostra "Nota fiscal pronta" + botao "Baixar nota". Le so os documentos do
      proprio cliente (where cliente == eu), como as regras do Firestore exigem.
   2) PAINEL: quando existe um pedido em aberto e uma nota do escritorio para o mesmo cliente,
      com o mesmo valor, criada depois do pedido e ainda sem ligacao, liga os dois
      (nota.pedidoId / pedido.notaId) e marca o pedido como "Emitida". So grava esses campos.
   3) PAINEL: o botao "Responder ao cliente" do pedido abre uma janela com a mensagem E a opcao
      de anexar a nota. Com anexo, registra a nota pelo mesmo caminho do "Registrar Nota Fiscal"
      (Drive, faturamento e ficha continuam ligados), liga ao pedido e conclui como "Emitida".
   v2 - UM CAMINHO SO (pedido do Daniel em 19/12/2026: tirar o que esta repetido):
   4) CLIENTE: "Emitir nota fiscal" na aba Solicitacoes leva ao formulario "Pedir emissao de nota".
   5) PAINEL: "NF-e Emitida" na aba Guias leva a Notas Fiscais > Honorarios APARAT
      (a NFS-e dos honorarios passa a ser lancada so la). Guias antigas desse tipo continuam como estao.
   6) Leitura do banco so quando a aba Notas abre (antes: a cada 30 s com ela aberta).

   COMO ACHA A NOTA DE UM PEDIDO
   a) ligacao gravada (pedido.notaId ou nota.pedidoId);
   b) senao: nota do escritorio, do mesmo cliente, com arquivo, mesmo valor, criada depois do
      pedido e ainda nao usada por outro pedido - sempre a mais antiga que servir, comecando
      pelo pedido mais antigo (dois pedidos de mesmo valor em meses diferentes nao se misturam).

   Regra do app: a area do cliente usa style.display, NUNCA a classe .active.
   ============================================================= */
(function(){
  if(window.__APARAT_NOTAPED__) return;
  window.__APARAT_NOTAPED__={versao:2};

  var COL='notas', ST_OK='Emitida';
  function el(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function db(){ try{ if(typeof fdb!=='undefined' && fdb) return fdb; if(window.firebase && firebase.apps && firebase.apps.length) return firebase.firestore(); }catch(e){} return null; }
  function aviso(m,t){ try{ if(typeof notif==='function'){ notif(m,t||'success'); return; } }catch(e){} }
  function agoraBR(){ return new Date().toLocaleString('pt-BR'); }
  function aparece(e){ return !!e && e.style.display!=='none' && e.offsetParent!==null; }
  function ehAdmin(){
    try{ var u=firebase.auth().currentUser; if(!u) return false;
      if(typeof ADMIN_EMAIL!=='undefined' && ADMIN_EMAIL) return u.email===ADMIN_EMAIL; return true; }catch(e){ return false; }
  }
  function nomeCli(){ try{ return (typeof CURRENT_CLIENTE!=='undefined' && CURRENT_CLIENTE)?CURRENT_CLIENTE:''; }catch(e){ return ''; } }
  /* valor em texto: "14.000,00" = 14000 ; "1.060" = 1060 ; "1290.00" = 1290 */
  function num(v){
    v=String(v==null?'':v).replace(/[^0-9,.-]/g,''); if(!v) return 0;
    if(v.indexOf(',')>-1) return parseFloat(v.replace(/\./g,'').replace(',','.'))||0;
    var i=v.lastIndexOf('.');
    if(i>-1 && /^\d{3}$/.test(v.slice(i+1))) return parseFloat(v.replace(/\./g,''))||0;
    return parseFloat(v)||0;
  }
  function moeda(n){ return 'R$ '+(Number(n)||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}); }
  /* criadoEm pode ser Timestamp, "19/12/2026, 12:52:52" ou ISO */
  function ms(ts){
    try{
      if(!ts) return 0;
      if(typeof ts.toMillis==='function') return ts.toMillis();
      if(ts.seconds) return ts.seconds*1000;
      var m=String(ts).match(/^(\d{2})\/(\d{2})\/(\d{4})(?:,?\s+(\d{2}):(\d{2})(?::(\d{2}))?)?/);
      if(m) return new Date(+m[3], +m[2]-1, +m[1], +(m[4]||0), +(m[5]||0), +(m[6]||0)).getTime();
      return Date.parse(ts)||0;
    }catch(e){ return 0; }
  }
  function ehPedido(x){ return String(x && x.tipo || '')==='Pedido'; }
  function temArquivo(x){ return !!(x && (x.arquivoData || x.arquivoUrl || x.pdfData)); }
  /* nota de SAIDA lancada pelo escritorio (nao e pedido, nao e entrada/honorario, nao veio do cliente) */
  function ehNotaDoEscritorio(x){
    if(!x || ehPedido(x)) return false;
    if(x.direcao==='entrada' || x.direcao==='honorario') return false;
    if(String(x.origem||'')==='cliente' || String(x.tipo||'')==='Recebimento') return false;
    return true;
  }

  /* devolve [{ped, nota, gravado}] para UM cliente (itens = documentos de 'notas' desse cliente) */
  function casar(itens){
    var peds=itens.filter(ehPedido).slice().sort(function(a,b){ return ms(a.criadoEm)-ms(b.criadoEm); });
    var notas=itens.filter(ehNotaDoEscritorio);
    var porId={}; notas.forEach(function(n){ porId[String(n.id)]=n; });
    var usada={}, pares=[];
    /* a) ligacao gravada */
    peds.forEach(function(p){
      var n = p.notaId ? porId[String(p.notaId)] : null;
      if(!n) n=notas.filter(function(x){ return String(x.pedidoId||'')===String(p.id); })[0];
      if(n){ usada[String(n.id)]=1; pares.push({ped:p, nota:n, gravado:true}); }
    });
    /* b) mesmo valor, criada depois do pedido, ainda livre */
    peds.forEach(function(p){
      if(pares.some(function(q){ return q.ped===p; })) return;
      var vp=num(p.valor), tp=ms(p.criadoEm); if(!vp || !tp) return;
      var cand=notas.filter(function(n){
        return !usada[String(n.id)] && !n.pedidoId && temArquivo(n) && Math.abs(num(n.valor)-vp)<0.005 && ms(n.criadoEm)>=tp;
      }).sort(function(a,b){ return ms(a.criadoEm)-ms(b.criadoEm); })[0];
      if(cand){ usada[String(cand.id)]=1; pares.push({ped:p, nota:cand, gravado:false}); }
    });
    return pares;
  }

  /* ---------------- baixar (igual ao resto do app: blob + download, sem target=_blank) ---------------- */
  function nomeSeguro(n){ n=String(n||'nota.pdf').replace(/[\\/:*?"<>|]+/g,'_').trim(); return n||'nota.pdf'; }
  async function baixar(n){
    var dado=n.arquivoData||n.arquivoUrl||n.pdfData||'';
    var nome=nomeSeguro(n.arquivoNome||n.arquivo||n.pdfNome||('nota_'+(n.numero||n.id)+'.pdf'));
    if(!dado){ aviso('Esta nota ainda n\u00e3o tem o arquivo anexado.','info'); return; }
    try{
      var b=await (await fetch(dado)).blob(), url=URL.createObjectURL(b);
      var a=document.createElement('a'); a.href=url; a.download=nome; a.style.display='none';
      document.body.appendChild(a); a.click(); setTimeout(function(){ a.remove(); URL.revokeObjectURL(url); },4000);
      aviso('\u2B07\uFE0F Baixando '+nome,'info');
    }catch(e){ try{ window.open(dado,'_blank'); }catch(e2){ aviso('N\u00e3o consegui abrir o arquivo.','warn'); } }
  }

  /* ================= APP DO CLIENTE ================= */
  var cacheCli=[], tCli=0, donoCli='', lendo=false;
  async function lerCliente(forcar){
    var cli=nomeCli(), d=db(); if(!cli || !d) return [];
    if(!forcar && donoCli===cli && tCli && (Date.now()-tCli)<120000) return cacheCli;
    if(lendo) return cacheCli; lendo=true;
    try{
      var s=await d.collection(COL).where('cliente','==',cli).get(), v=[];
      s.forEach(function(x){ var o=x.data()||{}; o.id=x.id; v.push(o); });
      cacheCli=v; tCli=Date.now(); donoCli=cli;
    }catch(e){ try{ console.warn('[nota-no-pedido] leitura falhou: '+((e&&(e.code||e.message))||e)); }catch(_){ } }
    lendo=false; return cacheCli;
  }
  function estilo(){
    if(el('np-css')) return;
    var s=document.createElement('style'); s.id='np-css';
    s.textContent='.np-box{margin-top:10px;border:1px solid rgba(14,159,110,.45);background:rgba(14,159,110,.10);border-radius:12px;padding:11px 12px;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}'
      +'.np-box b{font-size:14px;color:#0E9F6E}.np-box span{display:block;font-size:12px;color:var(--cinza);margin-top:2px}'
      +'.np-bt{font:inherit;font-size:14px;font-weight:800;border:0;border-radius:10px;padding:11px 16px;background:#0E9F6E;color:#fff;cursor:pointer;width:auto!important;margin:0!important}';
    document.head.appendChild(s);
  }
  async function cliente(){
    var alvo=el('nf2-meus'), vc=el('view-cliente');
    if(!alvo || !aparece(vc)) return;
    var cartoes=[].slice.call(alvo.querySelectorAll('.nf2-ped'));
    if(!cartoes.length) return;
    if(cartoes.every(function(c){ return c.getAttribute('data-np')==='1'; })) return;
    var itens=await lerCliente(false);
    /* os cartoes estao na ordem do app: pedidos do mais novo para o mais antigo */
    var peds=itens.filter(ehPedido).slice().sort(function(a,b){ return ms(b.criadoEm)-ms(a.criadoEm); });
    if(peds.length!==cartoes.length){ itens=await lerCliente(true); peds=itens.filter(ehPedido).slice().sort(function(a,b){ return ms(b.criadoEm)-ms(a.criadoEm); }); }
    if(peds.length!==cartoes.length) return;       /* lista mudou no meio: tenta de novo na proxima volta */
    var pares=casar(itens); estilo();
    cartoes.forEach(function(c,i){
      if(c.getAttribute('data-np')==='1') return;
      var p=peds[i];
      /* conferencia: o cartao tem de mostrar o valor deste pedido */
      if((c.textContent||'').indexOf(moeda(num(p.valor)))<0) return;
      c.setAttribute('data-np','1');
      var par=pares.filter(function(q){ return q.ped===p; })[0];
      if(!par || !temArquivo(par.nota)) return;
      var n=par.nota, det=[];
      if(n.numero) det.push('n\u00ba '+esc(n.numero));
      if(num(n.valor)) det.push(esc(moeda(num(n.valor))));
      var box=document.createElement('div'); box.className='np-box';
      box.innerHTML='<div><b>\u2714 Nota fiscal pronta</b><span>'+det.join(' \u00b7 ')+'</span></div>'
        +'<button type="button" class="np-bt">\u2B07\uFE0F Baixar nota</button>';
      box.querySelector('.np-bt').onclick=function(){ baixar(n); };
      c.appendChild(box);
      /* a linha do tempo passa a mostrar "Emitida" mesmo se o status ficou em outro passo */
      var et=c.querySelectorAll('.nf2-et');
      [].forEach.call(et,function(e){ if(/A Aparat respondeu/.test(e.textContent||'')) return; e.classList.remove('on'); e.classList.add('done'); });
    });
  }

  /* ================= PAINEL: liga pedido e nota ================= */
  var tPainel=0, ligando=false, abaAnt=false;
  async function painel(){
    var vp=el('view-painel'), pg=el('pp-notas');
    if(!vp || !vp.classList.contains('active') || !ehAdmin()) return;
    var ativa=!!pg && pg.classList.contains('active');
    var abriu=ativa && !abaAnt; abaAnt=ativa;
    if(!ativa) return;                                            /* so com a aba Notas Fiscais aberta */
    if(ligando) return;
    if(!abriu && (Date.now()-tPainel)<600000) return;             /* le ao abrir a aba; aberta, a cada 10 min */
    ligando=true; tPainel=Date.now();
    var d=db(), feitos=[];
    try{
      var s=await d.collection(COL).get(), porCli={};
      s.forEach(function(x){ var o=x.data()||{}; o.id=x.id; if(!o.cliente) return; (porCli[o.cliente]=porCli[o.cliente]||[]).push(o); });
      for(var cli in porCli){
        if(!porCli[cli].some(ehPedido)) continue;
        var pares=casar(porCli[cli]).filter(function(q){ return !q.gravado; });
        for(var i=0;i<pares.length;i++){
          var p=pares[i].ped, n=pares[i].nota;
          /* reconfere no banco antes de gravar (alguem pode ter ligado/excluido nesse meio tempo) */
          var sp=await d.collection(COL).doc(String(p.id)).get(), sn=await d.collection(COL).doc(String(n.id)).get();
          if(!sp.exists || !sn.exists) continue;
          if((sp.data()||{}).notaId || (sn.data()||{}).pedidoId) continue;
          await d.collection(COL).doc(String(n.id)).update({pedidoId:String(p.id)});
          var dp={notaId:String(n.id)};
          if(String(p.status||'')!==ST_OK){ dp.status=ST_OK; dp.emitidaEm=agoraBR(); dp.atualizadoEm=agoraBR(); }
          await d.collection(COL).doc(String(p.id)).update(dp);
          feitos.push(cli);
        }
      }
    }catch(e){ try{ console.warn('[nota-no-pedido] painel: '+((e&&(e.code||e.message))||e)); }catch(_){ } }
    ligando=false;
    if(feitos.length){
      aviso('\u{1F9FE} '+feitos.length+' pedido(s) de nota ligado(s) \u00e0 nota enviada: '+feitos.filter(function(c,i,a){ return a.indexOf(c)===i; }).join(', '),'info');
      try{ if(typeof carregarNotas==='function') carregarNotas(); }catch(e){}
    }
  }

  /* ================= PAINEL: "Responder ao cliente" com opcao de anexar a nota ================= */
  var respondendo=false;
  function fecharModal(){ var m=el('np-modal'); if(m) m.remove(); }
  function lerPedido(id){ return db().collection(COL).doc(String(id)).get().then(function(s){ if(!s.exists) return null; var o=s.data()||{}; o.id=s.id; return o; }); }
  async function abrirResposta(id){
    var p=null; try{ p=await lerPedido(id); }catch(e){}
    if(!p){ aviso('N\u00e3o achei este pedido. Atualize a tela.','warn'); return; }
    estilo(); fecharModal();
    var m=document.createElement('div'); m.id='np-modal';
    m.style.cssText='position:fixed;inset:0;z-index:99990;background:rgba(8,12,30,.55);display:flex;align-items:center;justify-content:center;padding:16px';
    m.innerHTML='<div style="background:var(--card,#fff);color:inherit;border:1px solid var(--border,#dde);border-radius:16px;max-width:520px;width:100%;max-height:92vh;overflow:auto;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.35)">'
      +'<div style="font-size:17px;font-weight:800;margin-bottom:4px">\u{1F4AC} Responder ao cliente</div>'
      +'<div style="font-size:13px;color:var(--cinza);margin-bottom:14px">'+esc(p.cliente||'')+'<br>Pedido de nota: <b>'+esc(p.tomador||'')+'</b> \u00b7 <b>'+esc(moeda(num(p.valor)))+'</b></div>'
      +'<label style="font-size:12px;font-weight:700;display:block;margin-bottom:5px">Mensagem para o cliente</label>'
      +'<textarea id="np-txt" rows="3" placeholder="Ex.: Segue a sua nota fiscal." style="width:100%!important;box-sizing:border-box;font:inherit;font-size:14px;border:1px solid var(--border,#dde);border-radius:10px;padding:10px;background:transparent;color:inherit">'+esc(p.resposta||'')+'</textarea>'
      +'<div style="margin-top:14px;border:1px dashed rgba(14,159,110,.6);background:rgba(14,159,110,.07);border-radius:12px;padding:12px">'
        +'<div style="font-size:14px;font-weight:800;color:#0E9F6E;margin-bottom:6px">\u{1F4CE} Anexar a nota fiscal (PDF ou XML)</div>'
        +'<input id="np-file" type="file" accept=".pdf,.xml,.png,.jpg,.jpeg" style="width:auto!important;max-width:100%;font-size:13px"/>'
        +'<div id="np-numbox" style="display:none;margin-top:10px"><label style="font-size:12px;font-weight:700;display:block;margin-bottom:5px">N\u00famero da nota</label>'
        +'<input id="np-num" type="text" inputmode="numeric" placeholder="Ex.: 2" style="width:140px!important;font:inherit;font-size:14px;border:1px solid var(--border,#dde);border-radius:10px;padding:9px 10px;background:transparent;color:inherit"/></div>'
        +'<div style="font-size:12px;color:var(--cinza);margin-top:8px">Com a nota anexada, o pedido \u00e9 conclu\u00eddo como <b>Emitida</b>, a nota fica ligada a ele e o cliente recebe o bot\u00e3o <b>Baixar nota</b> dentro do pr\u00f3prio pedido. At\u00e9 700 KB.</div>'
      +'</div>'
      +'<div id="np-erro" style="display:none;margin-top:10px;font-size:13px;font-weight:700;color:#C81E1E"></div>'
      +'<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px;flex-wrap:wrap">'
        +'<button type="button" id="np-canc" style="width:auto!important;margin:0!important;font:inherit;font-size:14px;font-weight:700;padding:11px 16px;border-radius:10px;border:1px solid var(--border,#dde);background:transparent;color:inherit;cursor:pointer">Cancelar</button>'
        +'<button type="button" id="np-env" class="np-bt">\u{1F4E4} Enviar resposta</button>'
      +'</div></div>';
    (el('view-painel')||document.body).appendChild(m);
    el('np-canc').onclick=fecharModal;
    el('np-file').onchange=function(){ var tem=!!(this.files && this.files[0]); el('np-numbox').style.display=tem?'block':'none'; el('np-env').textContent=tem?'\u2705 Enviar a nota e concluir o pedido':'\u{1F4E4} Enviar resposta'; };
    el('np-env').onclick=function(){ enviarResposta(p); };
    try{ el('np-txt').focus(); }catch(e){}
  }
  function erroModal(t){ var e=el('np-erro'); if(e){ e.textContent='\u26A0 '+t; e.style.display='block'; } }
  async function enviarResposta(p){
    if(respondendo) return;
    var d=db(); if(!d) return;
    var txt=String((el('np-txt')||{}).value||'').trim();
    var fi=el('np-file'), file=(fi && fi.files && fi.files[0])?fi.files[0]:null;
    if(!txt && !file){ erroModal('Escreva a mensagem ou anexe a nota.'); return; }
    if(file && file.size>700*1024){ erroModal('Arquivo acima de 700 KB. Reduza o PDF e tente de novo.'); return; }
    respondendo=true; var bt=el('np-env'); if(bt){ bt.disabled=true; bt.textContent='\u23F3 Enviando...'; }
    try{
      if(!file){
        await d.collection(COL).doc(String(p.id)).update({resposta:txt, respostaEm:agoraBR(), status:'Aguardando o cliente'});
        aviso('\u{1F4AC} Resposta enviada. O cliente v\u00ea no app dele.','info');
      }else{
        /* reconfere: o pedido ainda esta sem nota? (evita duas notas para o mesmo pedido) */
        var agora=await lerPedido(p.id);
        if(!agora){ throw new Error('O pedido n\u00e3o existe mais.'); }
        if(agora.notaId){ throw new Error('Este pedido j\u00e1 tem uma nota ligada. Reabra o pedido se precisar trocar.'); }
        /* usa o MESMO caminho do botao "Registrar Nota Fiscal" (Drive, faturamento e ficha continuam ligados) */
        var sel=el('nf-cli'), nfFile=el('nf-file');
        if(!sel || !nfFile || typeof window.enviarNota!=='function'){ throw new Error('Abra a aba Notas Fiscais e tente de novo.'); }
        var tem=false; [].forEach.call(sel.options,function(o){ if(o.value===p.cliente) tem=true; });
        if(!tem){ var o=document.createElement('option'); o.value=p.cliente; o.textContent=p.cliente; sel.appendChild(o); }
        sel.value=p.cliente;
        function setV(id,x){ var e=el(id); if(e) e.value=(x==null?'':x); }
        setV('nf-tipo','Envio');
        setV('nf-num', String((el('np-num')||{}).value||'').trim());
        setV('nf-val', num(p.valor).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}));
        setV('nf-desc', p.tomador ? ('Tomador: '+p.tomador) : (p.descricao||''));
        var h=new Date(); setV('nf-data', h.getFullYear()+'-'+('0'+(h.getMonth()+1)).slice(-2)+'-'+('0'+h.getDate()).slice(-2));
        var dt=new DataTransfer(); dt.items.add(file); nfFile.files=dt.files;
        window.__apNF2Pedido={id:p.id, cliente:p.cliente||''};
        await window.enviarNota();
        try{ nfFile.value=''; }catch(e){}
        /* confere no banco se a nota entrou e ficou ligada; se o gancho antigo nao ligou, liga aqui */
        var s=await d.collection(COL).where('cliente','==',p.cliente).get(), itens=[];
        s.forEach(function(x){ var q=x.data()||{}; q.id=x.id; itens.push(q); });
        var ped=itens.filter(function(q){ return String(q.id)===String(p.id); })[0]||{};
        var nota=itens.filter(function(q){ return String(q.pedidoId||'')===String(p.id) || (ped.notaId && String(q.id)===String(ped.notaId)); })[0];
        if(!nota){
          nota=itens.filter(function(q){ return ehNotaDoEscritorio(q) && !q.pedidoId && temArquivo(q) && Math.abs(num(q.valor)-num(p.valor))<0.005; })
                    .sort(function(a,b){ return ms(b.criadoEm)-ms(a.criadoEm); })[0];
          if(!nota) throw new Error('A nota n\u00e3o foi gravada. Confira o arquivo e tente de novo.');
          await d.collection(COL).doc(String(nota.id)).update({pedidoId:String(p.id)});
        }
        var dp={status:ST_OK, notaId:String(nota.id), respostaEm:agoraBR(), atualizadoEm:agoraBR()};
        if(!ped.emitidaEm) dp.emitidaEm=agoraBR();
        dp.resposta = txt || 'Sua nota fiscal est\u00e1 pronta. Toque em "Baixar nota".';
        await d.collection(COL).doc(String(p.id)).update(dp);
        window.__apNF2Pedido=null;
        aviso('\u2705 Nota enviada e pedido de '+(p.cliente||'cliente')+' conclu\u00eddo. O cliente j\u00e1 pode baixar.','success');
      }
      fecharModal();
      try{ if(typeof carregarNotas==='function') carregarNotas(); }catch(e){}
    }catch(e){
      window.__apNF2Pedido=null;
      erroModal((e && (e.message||e.code)) || 'N\u00e3o consegui enviar.');
      if(bt){ bt.disabled=false; bt.textContent='\u{1F4E4} Tentar de novo'; }
    }
    respondendo=false;
  }
  /* troca a caixinha de texto antiga do botao "Responder ao cliente" por esta janela (captura o clique antes) */
  document.addEventListener('click', function(ev){
    try{
      var b=ev.target && ev.target.closest ? ev.target.closest('[data-nf2-resp]') : null;
      if(!b || !ehAdmin()) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      abrirResposta(b.getAttribute('data-nf2-resp'));
    }catch(e){}
  }, true);

  /* ================= UM CAMINHO SO (v2) ================= */
  var NF_SOL='Emitir nota fiscal', NF_GUIA='NF-e Emitida';
  function abrirFormNotaCliente(){
    var t=[].slice.call(document.querySelectorAll('#view-cliente .ap-tile')).filter(function(e){ return e.getAttribute('data-k')==='nota'; })[0];
    if(t) t.click();
    setTimeout(function(){
      var b=el('nf2-bt-pedir'); if(b && !b.classList.contains('on')) b.click();
      var alvo=el('nf2-cli')||b; if(alvo && alvo.scrollIntoView) alvo.scrollIntoView({behavior:'smooth',block:'start'});
    },500);
  }
  function irHonorariosAparat(){
    try{ if(typeof pPage==='function') pPage('notas'); }catch(e){}
    var n=0, t=setInterval(function(){
      var b=document.querySelector('[data-nfe-m="hon"]'); n++;
      if(b){ clearInterval(t); b.click(); try{ b.scrollIntoView({behavior:'smooth',block:'center'}); }catch(e){} }
      else if(n>20) clearInterval(t);
    },250);
  }
  function caminhoUnico(){
    /* cliente: Solicitacoes > "Emitir nota fiscal" */
    var ss=el('cli-sol-serv');
    if(ss && !ss.__np){
      ss.__np=1;
      [].forEach.call(ss.options,function(o){ if(o.value===NF_SOL) o.textContent='\u{1F9FE} Emitir nota fiscal (abre o formul\u00e1rio de nota)'; });
      ss.addEventListener('change',function(){
        if(ss.value!==NF_SOL) return;
        ss.value='';
        aviso('\u{1F9FE} O pedido de nota agora \u00e9 feito no formul\u00e1rio de nota. Abrindo para voc\u00ea...','info');
        abrirFormNotaCliente();
      });
    }
    /* painel: Guias > tipo "NF-e Emitida" */
    var ot=el('ob-tipo');
    if(ot && !ot.__np){
      ot.__np=1; var antes=ot.value;
      [].forEach.call(ot.options,function(o){ if(o.value===NF_GUIA) o.textContent='NF-e Emitida \u2192 lan\u00e7ar em Notas Fiscais'; });
      ot.addEventListener('focus',function(){ if(ot.value!==NF_GUIA) antes=ot.value; });
      ot.addEventListener('change',function(){
        if(ot.value!==NF_GUIA){ antes=ot.value; return; }
        if(!ehAdmin()) return;
        ot.value=(antes && antes!==NF_GUIA)?antes:(ot.options[0]?ot.options[0].value:'');
        aviso('\u{1F9FE} A NFS-e dos honor\u00e1rios agora \u00e9 lan\u00e7ada em Notas Fiscais \u203a Honor\u00e1rios APARAT. Abrindo...','info');
        irHonorariosAparat();
      });
    }
  }
  /* trava extra: se alguem chamar o envio da solicitacao com "Emitir nota fiscal", vai para o formulario */
  document.addEventListener('click',function(ev){
    try{
      var b=ev.target && ev.target.closest ? ev.target.closest('#cli-sol-btn') : null; if(!b) return;
      var ss=el('cli-sol-serv'); if(!ss || ss.value!==NF_SOL) return;
      ev.preventDefault(); ev.stopImmediatePropagation(); ss.value=''; abrirFormNotaCliente();
    }catch(e){}
  },true);

  window.__APARAT_NOTAPED__.casar=casar;
  setInterval(function(){ try{ caminhoUnico(); }catch(e){} try{ cliente(); }catch(e){} try{ painel(); }catch(e){} }, 1500);
})();
