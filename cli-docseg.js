/* APARAT - DOCUMENTOS SEGUROS NO APP DO CLIENTE (v1, 27/11/2026)
   Pedido do Daniel: "no app do cliente esta faltando a aba Documentos Seguros, onde ele pode baixar o
   certificado digital, a certidao de inteiro teor e o contrato do CNPJ".
   O QUE ESTAVA ERRADO
   - O escritorio envia 5 documentos pela aba "Documentos Seguros" do painel (docseg-module.js), mas o
     cliente so via um carrossel escondido dentro do quadradinho "Meus Dados", e esse carrossel
     (aparat-fix.js) so conhecia 3 tipos: Cartao CNPJ, Certidao e Certificado. Contrato Social e
     Alvara nunca apareciam para o cliente.
   O QUE ESTE MODULO FAZ
   - quadradinho proprio "Documentos Seguros" na tela inicial do cliente (logo depois de "Meus Dados"),
     com bolinha vermelha quando chega documento novo;
   - pagina com os 5 documentos (Certificado Digital, Certidao de Inteiro Teor, Contrato Social,
     Cartao CNPJ, Alvara), cada um com Ver e Baixar, nome do arquivo, data de envio e validade;
   - documento que ainda nao foi enviado mostra "Pedir a APARAT" (abre o WhatsApp com o pedido pronto);
   - o carrossel antigo de "Meus Dados" fica escondido (para nao repetir a mesma informacao).
   LEITURA: a mesma do app hoje - docseg onde cliente == uid do login (meta + partes). Nada e gravado.
   VARIAS EMPRESAS no mesmo login: so mostra documento cujo clienteNome e da empresa ativa.
   So roda no app do cliente (#view-cliente usa style.display, nunca a classe .active). */
;(function(){
  if(window.__APARAT_CLI_DOCSEG__) return; window.__APARAT_CLI_DOCSEG__=1;

  var WA='5516988699203';
  var TIPOS=[
    {key:'certificado', ic:'\u{1F4B3}', nome:'Certificado Digital',       sub:'Arquivo do certificado A1 da empresa', validade:true},
    {key:'certidao',    ic:'\u{1F4DC}', nome:'Certidão de Inteiro Teor',  sub:'Certidão completa da Junta Comercial'},
    {key:'contrato',    ic:'\u{1F4D1}', nome:'Contrato Social',           sub:'Contrato do CNPJ registrado'},
    {key:'cnpj',        ic:'\u{1FAAA}', nome:'Cartão CNPJ',               sub:'Comprovante de inscrição na Receita'},
    {key:'alvara',      ic:'\u{1F3DB}\u{FE0F}', nome:'Alvará de Funcionamento', sub:'Licença da Prefeitura', validade:true}
  ];
  var docs={}, carregou=false, carregando=false, erro='';

  function el(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function aparece(e){ return !!e && e.style.display!=='none' && e.offsetParent!==null; }
  function ativa(){ try{ return (typeof CURRENT_CLIENTE!=='undefined' && CURRENT_CLIENTE) ? String(CURRENT_CLIENTE) : ''; }catch(e){ return ''; } }
  function uid(){ try{ var u=firebase.auth().currentUser; return u ? u.uid : ''; }catch(e){ return ''; } }
  function col(){ return firebase.firestore().collection('docseg'); }
  function noCliente(){ return aparece(el('view-cliente')) && !!ativa() && !!uid(); }
  function multi(){ return document.body.classList.contains('ap-me-multi'); }
  function aviso(m,t){ try{ if(typeof notif==='function') return notif(m,t||'info'); }catch(e){} }

  function hojeISO(){ var d=new Date(); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); }
  function dataBR(iso){ var m=String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})/); return m?(m[3]+'/'+m[2]+'/'+m[1]):''; }
  function dias(iso){ if(!iso) return null; var a=new Date(iso+'T12:00:00'), b=new Date(hojeISO()+'T12:00:00'); return Math.round((a-b)/86400000); }
  function quando(ts){ try{ var d=ts&&ts.toDate?ts.toDate():null; return d?d.toLocaleDateString('pt-BR'):''; }catch(e){ return ''; } }
  function tamanho(b){ b=+b||0; return b>=1048576 ? (b/1048576).toFixed(1).replace('.',',')+' MB' : Math.max(1,Math.round(b/1024))+' KB'; }

  /* mesmo criterio de nome do docseg-module (sem acento, numero, ltda/me...) */
  var FORA={ltda:1,me:1,epp:1,eireli:1,slu:1,mei:1,de:1,da:1,do:1,das:1,dos:1,e:1,em:1,com:1,sa:1};
  function palavras(n){ var s=String(n||'').toLowerCase(); try{ s=s.normalize('NFD').replace(/[̀-ͯ]/g,''); }catch(e){}
    return s.replace(/[^a-z ]+/g,' ').split(/\s+/).filter(function(w){ return w.length>1 && !FORA[w]; }).sort(); }
  function mesmoNome(a,b){ var A=palavras(a), B=palavras(b); if(!A.length||!B.length) return false; if(A.join(' ')===B.join(' ')) return true;
    var me=A.length<=B.length?A:B, ma=A.length<=B.length?B:A; if(me.length<2) return false; return me.every(function(w){ return ma.indexOf(w)>=0; }); }

  /* ================= leitura ================= */
  async function carregar(){
    if(carregando) return; carregando=true; erro='';
    try{
      var s=await col().where('cliente','==',uid()).where('meta','==',true).get(), m={};
      s.forEach(function(d){ var x=d.data()||{}; if(x.chunk||!x.tipoKey) return;
        if(multi() && !(x.clienteNome && mesmoNome(x.clienteNome,ativa()))) return;   /* outra empresa do mesmo login */
        x.__id=d.id; m[x.tipoKey]=x; });
      docs=m; carregou=true;
    }catch(e){ erro=(e&&(e.code||e.message))||'erro'; }
    carregando=false;
  }
  async function arquivo(meta){
    if(meta.arquivoData) return meta.arquivoData;
    if(meta.data && !meta.partes) return meta.data;
    var n=meta.partes||0; if(!n) return null;
    var r=await Promise.all(Array.from({length:n},function(_,i){ return col().doc(meta.__id+'__p'+i).get(); }));
    var s=''; r.forEach(function(d){ if(d.exists) s+=(d.data().data||''); }); return s||null;
  }
  function blob(d){ var p=String(d).split(','), mime=(p[0].match(/:(.*?);/)||[])[1]||'application/octet-stream', bin=atob(p[1]||''), a=new Uint8Array(bin.length);
    for(var i=0;i<bin.length;i++) a[i]=bin.charCodeAt(i); return new Blob([a],{type:mime}); }
  function nomeArq(t,meta){ var n=String(meta.arquivoNome||'').trim(); if(n) return n;
    return (t.nome+' '+ativa()).replace(/[^\wÀ-ú -]+/g,'').trim().replace(/\s+/g,'-')+'.pdf'; }

  async function acao(key,baixar,bt){
    var t=TIPOS.filter(function(x){ return x.key===key; })[0], meta=docs[key]; if(!t||!meta) return;
    var txt=bt?bt.textContent:''; if(bt){ bt.disabled=true; bt.textContent='Abrindo...'; }
    try{
      var d=await arquivo(meta); if(!d){ aviso('Arquivo não encontrado. Avise a APARAT.','warn'); return; }
      var b=blob(d), url=URL.createObjectURL(b);
      if(baixar){ var a=document.createElement('a'); a.href=url; a.download=nomeArq(t,meta); document.body.appendChild(a); a.click(); a.remove(); aviso('Download iniciado: '+nomeArq(t,meta),'success'); }
      else if(/pdf|image/.test(b.type)){ var w=window.open(url,'_blank'); if(!w){ var a2=document.createElement('a'); a2.href=url; a2.download=nomeArq(t,meta); document.body.appendChild(a2); a2.click(); a2.remove(); } }
      else { var a3=document.createElement('a'); a3.href=url; a3.download=nomeArq(t,meta); document.body.appendChild(a3); a3.click(); a3.remove(); aviso('Este tipo de arquivo não abre no celular: foi baixado.','info'); }
      setTimeout(function(){ try{ URL.revokeObjectURL(url); }catch(e){} },60000);
    }catch(e){ aviso('Não consegui abrir agora. Confira a internet e tente de novo.','warn'); }
    finally{ if(bt){ bt.disabled=false; bt.textContent=txt; } }
  }

  /* ================= bolinha de novidade ================= */
  function assinatura(){ return TIPOS.map(function(t){ var d=docs[t.key]; return d?(t.key+':'+(d.arquivoNome||'')+':'+(d.tamanho||0)):''; }).join('|'); }
  function chaveVisto(){ return 'apCdsVisto_'+uid()+'_'+ativa(); }
  function bolinha(){ var d=document.querySelector('.ap-tile[data-k="docseg"] .dt'); if(!d) return;
    var a=assinatura(), v=''; try{ v=localStorage.getItem(chaveVisto())||''; }catch(e){}
    d.style.display=(a.replace(/\|/g,'') && a!==v)?'block':'none'; }
  function marcarVisto(){ try{ localStorage.setItem(chaveVisto(),assinatura()); }catch(e){} bolinha(); }

  /* ================= tela ================= */
  function css(){
    if(el('cds-css')) return;
    var s=document.createElement('style'); s.id='cds-css';
    s.textContent=
       '#view-cliente #sec-docs{display:none!important}'
      +'#cds-pg{position:fixed;inset:0;z-index:9000;background:#f4f7fc;color:#0b1730;overflow:auto;-webkit-overflow-scrolling:touch;display:none}'
      +'#cds-pg .cds-top{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:12px;padding:12px 14px;background:#0b1f4d;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.25)}'
      +'#cds-pg .cds-volta{width:46px;height:46px;border-radius:50%;border:3px solid #3B82F6;background:#101a3a;color:#9cc4ff;font-size:24px;font-weight:900;cursor:pointer;box-shadow:0 0 12px #3B82F6;flex-shrink:0}'
      +'#cds-pg .cds-tt{flex:1;min-width:0}#cds-pg .cds-tt b{display:block;font-size:19px}#cds-pg .cds-tt small{display:block;font-size:13px;opacity:.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      +'#cds-pg .cds-top img{width:42px;height:42px;border-radius:11px;background:#09142a;object-fit:contain}'
      +'#cds-pg .cds-c{max-width:620px;margin:0 auto;padding:16px 14px 60px}'
      +'#cds-pg .cds-info{font-size:14px;line-height:1.5;color:#3d4a63;background:#e8f0ff;border:1px solid #c5d6f5;border-radius:12px;padding:11px 13px;margin-bottom:14px}'
      +'#cds-pg .cds-d{background:#fff;border:1.5px solid #d6deec;border-radius:16px;padding:14px;margin-bottom:12px}'
      +'#cds-pg .cds-h{display:flex;align-items:center;gap:12px}'
      +'#cds-pg .cds-ic{width:48px;height:48px;border-radius:13px;background:#eaf1ff;display:flex;align-items:center;justify-content:center;font-size:26px;flex-shrink:0}'
      +'#cds-pg .cds-h b{display:block;font-size:17px}#cds-pg .cds-h small{display:block;font-size:13px;color:#51607a}'
      +'#cds-pg .cds-a{font-size:13px;color:#51607a;margin:10px 0 0;word-break:break-word}'
      +'#cds-pg .cds-v{display:inline-block;font-size:12.5px;font-weight:800;padding:4px 10px;border-radius:999px;margin-top:8px}'
      +'#cds-pg .v-ok{background:#d9f7e8;color:#0b6b3a}#cds-pg .v-av{background:#fff1d6;color:#8a5300}#cds-pg .v-ve{background:#fdecea;color:#a3160b}'
      +'#cds-pg .cds-b{display:flex;gap:8px;margin-top:12px}'
      +'#cds-pg .cds-b button,#cds-pg .cds-b a{flex:1;font:inherit;font-size:16px;font-weight:800;padding:13px 10px;border-radius:12px;border:0;cursor:pointer;text-align:center;text-decoration:none}'
      +'#cds-pg .b-ver{background:#2e5bff;color:#fff}#cds-pg .b-bx{background:#18a957;color:#fff}#cds-pg .b-pd{background:#eef2f8;color:#27344d;border:1px solid #c6d0e2!important}'
      +'#cds-pg .cds-falta{opacity:.85;border-style:dashed}'
      +'#cds-pg .cds-at{display:block;width:100%;font:inherit;font-size:16px;font-weight:700;padding:13px;border-radius:12px;border:1px solid #c6d0e2;background:transparent;color:#27344d;cursor:pointer;margin-top:4px}'
      +'#cds-pg .cds-msg{text-align:center;padding:30px 10px;font-size:15px;color:#51607a}';
    document.head.appendChild(s);
  }
  function validadeHtml(t,d){
    if(!t.validade || !d.validade) return '';
    var n=dias(d.validade), c='v-ok', tx='Válido até '+dataBR(d.validade);
    if(n<0){ c='v-ve'; tx='Vencido em '+dataBR(d.validade)+' — fale com a APARAT'; }
    else if(n<=60){ c='v-av'; tx='Vence em '+dataBR(d.validade)+' ('+n+(n===1?' dia)':' dias)'); }
    return '<span class="cds-v '+c+'">'+tx+'</span>';
  }
  function pedidoWa(t){ return 'https://wa.me/'+WA+'?text='+encodeURIComponent('Olá, Daniel! Sou da empresa '+ativa()+' e preciso do documento "'+t.nome+'" pelo app da APARAT.'); }
  function desenhar(){
    var c=el('cds-lista'); if(!c) return;
    if(!carregou && !erro){ c.innerHTML='<div class="cds-msg">Carregando seus documentos...</div>'; return; }
    if(erro && !carregou){ c.innerHTML='<div class="cds-msg">Não consegui carregar agora. Confira a internet e toque em Atualizar.</div>'; return; }
    var h='';
    TIPOS.forEach(function(t){
      var d=docs[t.key];
      h+='<div class="cds-d'+(d?'':' cds-falta')+'"><div class="cds-h"><div class="cds-ic">'+t.ic+'</div><div><b>'+esc(t.nome)+'</b><small>'+esc(t.sub)+'</small></div></div>';
      if(d){
        var env=quando(d.criadoEm);
        h+='<div class="cds-a">\u{1F4CE} '+esc(d.arquivoNome||'documento')+(d.tamanho?' · '+tamanho(d.tamanho):'')+(env?' · enviado em '+env:'')+'</div>'
          +validadeHtml(t,d)
          +'<div class="cds-b"><button class="b-ver" data-cds-ver="'+t.key+'">\u{1F441} Ver</button><button class="b-bx" data-cds-bx="'+t.key+'">\u{2B07} Baixar</button></div>';
      }else{
        h+='<div class="cds-a">Ainda não enviado pela APARAT.</div>'
          +'<div class="cds-b"><a class="b-pd" href="'+pedidoWa(t)+'" target="_blank" rel="noopener">\u{1F4AC} Pedir à APARAT</a></div>';
      }
      h+='</div>';
    });
    c.innerHTML=h;
    [].forEach.call(c.querySelectorAll('[data-cds-ver]'),function(b){ b.onclick=function(){ acao(b.getAttribute('data-cds-ver'),false,b); }; });
    [].forEach.call(c.querySelectorAll('[data-cds-bx]'),function(b){ b.onclick=function(){ acao(b.getAttribute('data-cds-bx'),true,b); }; });
  }
  function pagina(){
    var p=el('cds-pg'); if(p) return p;
    p=document.createElement('div'); p.id='cds-pg';
    p.innerHTML='<div class="cds-top"><button class="cds-volta" id="cds-volta" aria-label="Voltar">←</button>'
      +'<div class="cds-tt"><b>\u{1F512} Documentos Seguros</b><small id="cds-emp"></small></div><img src="icone-aparat.png" alt="APARAT"></div>'
      +'<div class="cds-c"><div class="cds-info">\u{1F512} Só você vê estes documentos. Toque em <b>Baixar</b> para salvar no celular. O certificado digital tem senha: peça à APARAT e não envie a ninguém.</div>'
      +'<div id="cds-lista"></div><button class="cds-at" id="cds-at">\u{1F504} Atualizar</button></div>';
    document.body.appendChild(p);
    el('cds-volta').onclick=function(){ fechar(); };
    el('cds-at').onclick=async function(){ carregou=false; desenhar(); await carregar(); desenhar(); bolinha(); };
    return p;
  }
  async function abrir(){
    css(); var p=pagina(); el('cds-emp').textContent=ativa();
    p.style.display='block'; p.scrollTop=0;
    try{ if(!(history.state&&history.state.apCds)) history.pushState({apCds:1},''); }catch(e){}
    desenhar(); await carregar(); desenhar(); marcarVisto();
  }
  function fechar(pop){
    var p=el('cds-pg'); if(!p || p.style.display==='none') return;
    p.style.display='none';
    if(pop!==false){ try{ if(history.state&&history.state.apCds) history.back(); }catch(e){} }
  }
  window.addEventListener('popstate',function(){ fechar(false); });

  function quadradinho(){
    var g=el('ap-grid'); if(!g || g.querySelector('.ap-tile[data-k="docseg"]')) return !!g;
    var d=document.createElement('div'); d.className='ap-tile'; d.setAttribute('data-k','docseg');
    d.innerHTML='<span class="dt"></span><div class="ic">\u{1F512}</div><div class="lb">Documentos Seguros</div>';
    d.onclick=function(){ abrir(); };
    var dep=g.querySelector('.ap-tile[data-k="dados"]');
    if(dep && dep.nextSibling) g.insertBefore(d,dep.nextSibling); else g.appendChild(d);
    return true;
  }
  /* atalho antigo (sem quadradinhos) e o card "Meus Documentos" do bot: tambem abrem a pagina */
  window.abrirDocsSeguros=abrir;

  var ocupado=false, ultimo='', voltas=0;
  async function tick(){
    if(ocupado) return; ocupado=true;
    try{
      if(noCliente()){
        css(); quadradinho();
        var k=uid()+'|'+ativa();
        voltas++;
        if(k!==ultimo){ ultimo=k; carregou=false; docs={}; await carregar(); }
        else if(voltas%40===0 && !(el('cds-pg') && el('cds-pg').style.display==='block')) await carregar();   /* ~5 min: documento novo acende a bolinha */
        bolinha();
      }else{ ultimo=''; fechar(false); }
    }catch(e){}
    ocupado=false;
  }
  [1500,3500,7000].forEach(function(t){ setTimeout(tick,t); });
  setInterval(tick,8000);
  try{ firebase.auth().onAuthStateChanged(function(){ ultimo=''; setTimeout(tick,1500); }); }catch(e){}
  console.log('[cli-docseg] v1 carregado');
})();
