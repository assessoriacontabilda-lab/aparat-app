/* APARAT limpeza-app.js v2 (05/12/2026) - v2: relatorio-cliente.js tambem le as guias sem o filtro (relatorio anual do cliente)
   v1 (04/12/2026)
   Pedido do Daniel: "limpa a aba de comunicacao (Urgencias, Informativos, Solicitacoes) e as guias
   dos clientes, ta aparecendo tudo embolado para eles". Escolha dele: ARQUIVAR (nao apagar).

   COMO FUNCIONA
   - Arquivar = gravar {ocultoApp:true, ocultoEm, ocultoPor} no proprio documento. Nada e apagado.
     Campo proprio (nao "arquivado") porque o arquivar-notas.js trata "arquivado" como NOTA FISCAL e
     mostraria a guia no bloco "Notas arquivadas" do cliente.
   - O que esta arquivado some:
       * no APP DO CLIENTE (e no "ver como cliente"): filtro nas leituras do Firestore das colecoes
         obrigacoes, urgencias e informativos (Query.get e onSnapshot). Solicitacoes do cliente somem pela
         getMine (o fat-mei.js le solicitacoes direto para somar o faturamento MEI - esse nao e filtrado).
       * no PAINEL: listas que usam dbGetAll (Guias, Urgencias, Informativos, Solicitacoes, painel inicial).
     Leituras diretas do escritorio (Painel Seguro DAS, faturamento automatico, robos) NAO sao filtradas,
     entao nenhum calculo muda.
   - Guias de NOTA FISCAL lancadas pela aba Guias (tipo NF-e / status Emitida) ficam FORA da limpeza:
     o faturamento automatico (fat-auto.js) usa esses documentos.
   - Painel: botao "Limpar / arquivar" no topo das abas Guias, Urgencias, Informativos e Solicitacoes.
     Janela com filtro por cliente, atalhos de selecao (pagas, repetidas, antigas...), e a lista
     "Arquivados" com o botao Voltar para o app. */
;(function(){
  if(window.__APARAT_LIMPEZA__) return; window.__APARAT_LIMPEZA__=1;

  var CAMPO='ocultoApp';
  var SDK_COLS={obrigacoes:1, urgencias:1, informativos:1};
  var DBALL_COLS={obrigacoes:1, urgencias:1, informativos:1, solicitacoes:1};
  var MINE_COLS={obrigacoes:1, urgencias:1, informativos:1, solicitacoes:1};
  var semFiltro=0;   /* leituras do proprio modulo veem tudo */

  function el(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function db(){ try{ if(typeof fdb!=='undefined' && fdb) return fdb; if(window.firebase && firebase.apps && firebase.apps.length) return firebase.firestore(); }catch(e){} return null; }
  function aviso(m,t){ try{ if(typeof notif==='function'){ notif(m,t); return; } }catch(e){} try{ alert(m); }catch(e){} }
  function p2(n){ return ('0'+n).slice(-2); }
  function agoraBR(){ var d=new Date(); return p2(d.getDate())+'/'+p2(d.getMonth()+1)+'/'+d.getFullYear()+' '+p2(d.getHours())+'h'+p2(d.getMinutes()); }
  function ehAdmin(){ try{ var u=firebase.auth().currentUser; return !!u && typeof ADMIN_EMAIL!=='undefined' && String(u.email||'').toLowerCase()===String(ADMIN_EMAIL).toLowerCase(); }catch(e){ return false; } }
  function vendoComo(){ try{ return !!sessionStorage.getItem('apVerComo'); }catch(e){ return false; } }
  function oculto(o){ return !!(o && o[CAMPO]===true); }
  /* REGRA DO DANIEL (04/12/2026): no painel Guias e no app do cliente so aparece o mes de trabalho.
     Mes de trabalho = mes anterior ao atual (em dezembro faz-se a competencia de novembro).
     Guia PAGA ou de competencia ANTERIOR ao mes de trabalho fica arquivada sozinha.
     "Voltar para o app" grava ocultoApp:false e vence a regra. Nota fiscal nunca entra. */
  function mesTrabalho(){ var d=new Date(); d.setDate(1); d.setMonth(d.getMonth()-1); return d.getFullYear()+'-'+p2(d.getMonth()+1); }
  function compGuia(o){
    var t=String(o.competencia||'').trim(), m=t.match(/^(\d{1,2})\/(\d{4})$/); if(m) return m[2]+'-'+p2(m[1]);
    m=t.match(/^(\d{4})-(\d{2})/); if(m) return m[1]+'-'+m[2];
    m=String(o.vencimento||'').match(/^(\d{4})-(\d{2})/); if(m){ var d=new Date(+m[1],+m[2]-2,1); return d.getFullYear()+'-'+p2(d.getMonth()+1); }
    return '';
  }
  function autoArquivada(o){
    if(!o || o[CAMPO]===false || o[CAMPO]===true || ehNF(o)) return false;
    if(pago(o)) return true;
    var c=compGuia(o); return !!c && c<mesTrabalho();
  }
  function escondida(o){ return oculto(o) || autoArquivada(o); }
  var mostrarArqGuias=false;
  /* quem le guias para CALCULO (controle MEI, faturamento) continua vendo tudo */
  function chamadaDeCalculo(){ try{ return /mei-controle|fat-auto|fat-mei|fat-grafico|pseg-|relatorio-cliente/.test(new Error().stack||''); }catch(e){ return false; } }
  function filtrarCliente(){ return !semFiltro && (!ehAdmin() || vendoComo()); }
  function num(v){ v=(''+(v==null?'':v)).replace(/[^0-9,.-]/g,''); if(v.indexOf(',')>-1) v=v.replace(/\./g,'').replace(',','.'); return parseFloat(v)||0; }
  function money(n){ return 'R$ '+(Number(n)||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}); }
  function dataBR(v){ var m=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})/); return m?m[3]+'/'+m[2]+'/'+m[1]:String(v||''); }
  function ehNF(o){ return /nf-?e|nfs-?e|nota\s*fiscal/i.test(String(o.tipo||'')) || /emitid/i.test(String(o.status||'')); }
  function pago(o){ return /pago|conclu|quitad|baixad|recebid/i.test(String(o.status||'')); }

  /* ================= 1) esconder nas leituras do cliente (SDK compat) ================= */
  function colecaoDe(q){
    try{ if(q && typeof q.id==='string' && q.path && !q._delegate._query.collectionGroup) return q.id; }catch(e){}
    try{ var p=q._delegate._query.path; return p.lastSegment(); }catch(e){}
    return '';
  }
  function embrulharSnap(snap, regra){
    regra=regra||oculto;
    try{
      var docs=snap.docs.filter(function(x){ return !regra(x.data()); });
      if(docs.length===snap.docs.length) return snap;
      var w=Object.create(snap);
      Object.defineProperty(w,'docs',{value:docs});
      Object.defineProperty(w,'size',{value:docs.length});
      Object.defineProperty(w,'empty',{value:!docs.length});
      w.forEach=function(cb,ctx){ docs.forEach(function(x){ cb.call(ctx,x); }); };
      w.docChanges=function(o){ var v=snap.docChanges(o)||[]; return v.filter(function(c){ try{ return !regra(c.doc.data()); }catch(e){ return true; } }); };
      return w;
    }catch(e){ return snap; }
  }
  function patchSDK(){
    try{
      var Q=firebase.firestore.Query; if(!Q || Q.prototype.__apLimp) return;
      var oGet=Q.prototype.get, oSnap=Q.prototype.onSnapshot;
      Q.prototype.get=function(){
        var q=this, r=oGet.apply(this,arguments), col=colecaoDe(q);
        if(!SDK_COLS[col] || !filtrarCliente() || chamadaDeCalculo()) return r;
        var regra = col==='obrigacoes' ? escondida : oculto;
        return r.then(function(s){ return embrulharSnap(s, regra); });
      };
      Q.prototype.onSnapshot=function(){
        var a=[].slice.call(arguments);
        var col=colecaoDe(this);
        if(SDK_COLS[col] && filtrarCliente() && !chamadaDeCalculo()){
          var regra = col==='obrigacoes' ? escondida : oculto;
          for(var i=0;i<a.length;i++){
            if(typeof a[i]==='function'){ var f=a[i]; a[i]=function(s){ return f.call(this, embrulharSnap(s, regra)); }; break; }
            if(a[i] && typeof a[i].next==='function'){ var ob=a[i], nx=ob.next;
              a[i]={next:function(s){ return nx.call(ob, embrulharSnap(s, regra)); }, error:ob.error&&ob.error.bind(ob), complete:ob.complete&&ob.complete.bind(ob)}; break; }
          }
        }
        return oSnap.apply(this,a);
      };
      Q.prototype.__apLimp=1;
    }catch(e){}
  }

  /* ================= 2) esconder nas listas do painel (dbGetAll / getMine) ================= */
  function patchFuncoes(){
    try{
      if(typeof window.dbGetAll==='function' && !window.dbGetAll.__apLimp){
        var o1=window.dbGetAll;
        var w1=async function(store){ var pilha=''; try{ pilha=new Error().stack||''; }catch(e){} var v=await o1.apply(this,arguments);
          if(DBALL_COLS[store] && !semFiltro){ try{
            var tabela = store==='obrigacoes' && /carregarObrigacoes/.test(pilha);
            if(tabela && mostrarArqGuias) {}
            else v=v.filter(function(x){ return !(tabela ? escondida(x) : oculto(x)); });
          }catch(e){} }
          return v; };
        w1.__apLimp=1; w1.__arq=o1.__arq; window.dbGetAll=w1;
      }
      if(typeof window.getMine==='function' && !window.getMine.__apLimp){
        var o2=window.getMine;
        var w2=async function(col){ var v=await o2.apply(this,arguments);
          if(MINE_COLS[col] && !semFiltro){ try{ var auto=col==='obrigacoes' && filtrarCliente(); v=v.filter(function(x){ return !(auto ? escondida(x) : oculto(x)); }); }catch(e){} }
          return v; };
        w2.__apLimp=1; w2.__arq=o2.__arq; window.getMine=w2;
      }
    }catch(e){}
  }

  /* ================= 3) janela de limpeza no painel ================= */
  var CFG={
    obrigacoes:  {pg:'pp-obrig',        nome:'guias',        tit:'\u{1F9F9} Limpar guias dos clientes', porCli:'cliente'},
    urgencias:   {pg:'pp-urgencias',    nome:'avisos',       tit:'\u{1F9F9} Limpar Urgências (avisos)', porCli:'dest'},
    informativos:{pg:'pp-informativos', nome:'informativos', tit:'\u{1F9F9} Limpar Informativos',      porCli:''},
    solicitacoes:{pg:'pp-solicitacoes', nome:'solicitações', tit:'\u{1F9F9} Limpar Solicitações',      porCli:'cliente'}
  };
  var J={col:'', itens:[], marc:{}, cli:'', aba:'ativos', carregando:false};

  function css(){
    if(el('lp-css')) return;
    var s=document.createElement('style'); s.id='lp-css';
    s.textContent=
       '.lp-barra{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:var(--card);border:1.5px dashed rgba(51,85,255,.45);border-radius:14px;padding:11px 14px;margin:0 0 14px}'
      +'.lp-barra span{flex:1;min-width:180px;font-size:12px;color:var(--cinza)}'
      +'.lp-barra b{display:block;font-size:13.5px;color:inherit}'
      +'.lp-bt{font:inherit;font-size:13px;font-weight:800;padding:10px 15px;border-radius:11px;border:1.5px solid var(--border);background:transparent;color:inherit;cursor:pointer;white-space:nowrap}'
      +'.lp-bt.az{background:var(--azul,#3355ff);border-color:var(--azul,#3355ff);color:#fff}'
      +'.lp-bt.vd{background:#0e9f6e;border-color:#0e9f6e;color:#fff}'
      +'.lp-bt:disabled{opacity:.5;cursor:default}'
      +'#lp-fundo{position:fixed;inset:0;background:rgba(5,8,20,.66);display:flex;align-items:center;justify-content:center;padding:12px;z-index:99980}'
      +'#lp-modal{background:var(--card,#12122a);color:inherit;border:1px solid var(--border);border-radius:18px;width:100%;max-width:760px;max-height:92vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.4)}'
      +'#lp-modal .lp-cab{padding:16px 18px 10px;border-bottom:1px solid var(--border)}'
      +'#lp-modal h4{margin:0 0 4px;font-size:16px}'
      +'#lp-modal .lp-sub{font-size:12px;color:var(--cinza);margin:0}'
      +'.lp-tabs{display:flex;gap:6px;margin-top:10px}'
      +'.lp-tab{font:inherit;font-size:12.5px;font-weight:800;padding:7px 13px;border-radius:999px;border:1.5px solid var(--border);background:transparent;color:var(--cinza);cursor:pointer}'
      +'.lp-tab.on{background:var(--azul,#3355ff);border-color:var(--azul,#3355ff);color:#fff}'
      +'.lp-fil{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:10px 18px;border-bottom:1px solid var(--border)}'
      +'.lp-fil select{font:inherit;font-size:13px;padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--bg,transparent);color:inherit;max-width:100%}'
      +'.lp-chip{font:inherit;font-size:12px;font-weight:700;padding:6px 11px;border-radius:999px;border:1.5px solid rgba(51,85,255,.4);background:rgba(51,85,255,.08);color:inherit;cursor:pointer}'
      +'.lp-corpo{overflow:auto;padding:6px 18px;flex:1;-webkit-overflow-scrolling:touch}'
      +'.lp-l{display:flex;align-items:center;gap:11px;padding:10px 4px;border-bottom:1px dotted var(--border);cursor:pointer}'
      +'.lp-l input{width:20px;height:20px;flex:none;accent-color:#3355ff}'
      +'.lp-l .i{flex:1;min-width:0}.lp-l b{display:block;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      +'.lp-l small{display:block;font-size:11.5px;color:var(--cinza);margin-top:1px}'
      +'.lp-tag{font-size:10.5px;font-weight:800;padding:3px 9px;border-radius:999px;white-space:nowrap}'
      +'.lp-tag.pg{background:rgba(14,159,110,.16);color:#16b981}.lp-tag.rp{background:rgba(180,83,9,.18);color:#e2a03f}'
      +'.lp-tag.ve{background:rgba(217,45,32,.16);color:#ff6b60}.lp-tag.ab{background:rgba(51,85,255,.16);color:#7f95ff}'
      +'.lp-vazio{padding:26px 6px;text-align:center;color:var(--cinza);font-size:13px}'
      +'.lp-nota{font-size:11.5px;color:var(--cinza);padding:8px 4px}'
      +'.lp-pe{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:12px 18px;border-top:1px solid var(--border)}'
      +'.lp-pe .cont{flex:1;font-size:12.5px;color:var(--cinza);min-width:150px}'
      +'.lp-conf{background:rgba(51,85,255,.1);border:1.5px solid rgba(51,85,255,.4);border-radius:12px;padding:11px 13px;margin:8px 18px 0;font-size:13px}';
    document.head.appendChild(s);
  }

  function barras(){
    if(!ehAdmin() || vendoComo()) return;
    Object.keys(CFG).forEach(function(col){
      var c=CFG[col], pg=el(c.pg); if(!pg || pg.querySelector('.lp-barra')) return;
      css();
      var b=document.createElement('div'); b.className='lp-barra';
      b.innerHTML='<span><b>'+c.tit+'</b>Arquiva o que não precisa mais aparecer. Nada é apagado: volta quando quiser.</span>'
        +'<button class="lp-bt az" type="button">\u{1F4E6} Limpar / arquivar</button>';
      if(col==='obrigacoes'){
        b.querySelector('span').innerHTML='<b>\u{1F4CB} Guias de '+nomeMes(mesTrabalho())+'</b>Aparecem só as guias do mês que você está fazendo. Pagas e de meses anteriores ficam arquivadas sozinhas (o cliente também só vê o mês atual).';
        var t=document.createElement('label'); t.className='lp-bt'; t.style.display='inline-flex'; t.style.gap='7px'; t.style.alignItems='center';
        t.innerHTML='<input type="checkbox" id="lp-verarq" style="width:18px;height:18px"> Ver arquivadas';
        b.appendChild(t);
        t.querySelector('input').onchange=function(){ mostrarArqGuias=this.checked; try{ carregarObrigacoes(); }catch(e){} };
      }
      b.querySelector('button').onclick=function(){ abrir(col); };
      var ref=pg.querySelector('.ap-pgadm'); /* caixa "Pagamentos declarados" fica em cima */
      if(ref && ref.parentNode===pg) pg.insertBefore(b, ref.nextSibling); else pg.insertBefore(b, pg.firstChild);
    });
  }

  function msDe(o){
    var c=o.criadoEm;
    if(c){ if(typeof c.toMillis==='function') return c.toMillis(); if(c.seconds) return c.seconds*1000; var t=Date.parse(c); if(!isNaN(t)) return t; }
    var m=String(o.data||'').match(/(\d{2})\/(\d{2})\/(\d{4})/); if(m) return new Date(+m[3],+m[2]-1,+m[1]).getTime();
    m=String(o.vencimento||'').match(/^(\d{4})-(\d{2})-(\d{2})/); if(m) return new Date(+m[1],+m[2]-1,+m[3]).getTime();
    return 0;
  }
  var MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  function nomeMes(ym){ var m=String(ym).match(/^(\d{4})-(\d{2})/); return m?(MESES[+m[2]-1]+'/'+m[1]):ym; }
  function dias(ms){ return ms ? Math.floor((Date.now()-ms)/86400000) : 9999; }
  function compISO(t){
    t=String(t||'').trim(); var m=t.match(/^(\d{1,2})\/(\d{4})$/); if(m) return m[2]+'-'+p2(m[1]);
    m=t.match(/^(\d{4})-(\d{2})/); if(m) return m[1]+'-'+m[2]; return t.toLowerCase();
  }
  function normTipo(t){ t=String(t||'').toLowerCase(); if(/das/.test(t)) return 'das'; return t.replace(/\s+/g,' ').trim(); }

  async function ler(col){
    var d=db(); if(!d) return [];
    semFiltro++;
    try{ var s=await d.collection(col).get(), v=[]; s.forEach(function(x){ var o=x.data()||{}; o.id=x.id; delete o.arquivoData; delete o.comprovanteData; delete o.respostaArquivoData; v.push(o); }); return v; }
    catch(e){ aviso('Não consegui ler: '+(e.message||e),'erro'); return []; }
    finally{ semFiltro--; }
  }

  /* classifica cada item e marca as repetidas (guias) */
  function preparar(col, v){
    v.forEach(function(o){ o._ms=msDe(o); o._dias=dias(o._ms); o._tags=[]; });
    if(col==='obrigacoes'){
      var nf=v.filter(ehNF); J.nf=nf.length;
      v=v.filter(function(o){ return !ehNF(o); });
      var grupos={};
      v.forEach(function(o){ var k=o.cliente+'|'+normTipo(o.tipo)+'|'+compISO(o.competencia); if(!o.competencia) return; (grupos[k]=grupos[k]||[]).push(o); });
      Object.keys(grupos).forEach(function(k){
        var g=grupos[k]; if(g.length<2) return;
        /* fica a melhor: paga > com arquivo > mais nova */
        g.sort(function(a,b){ return (pago(b)-pago(a)) || ((!!b.arquivoNome)-(!!a.arquivoNome)) || (b._ms-a._ms); });
        g.slice(1).forEach(function(o){ o._rep=1; });
      });
      var hoje=new Date().toISOString().slice(0,10);
      v.forEach(function(o){
        if(pago(o)) o._tags.push(['pg','Paga']);
        if(o._rep) o._tags.push(['rp','Repetida']);
        var venc=String(o.vencimento||'').slice(0,10);
        if(!pago(o) && venc && venc<hoje){ o._venc=1; o._tags.push(['ve','Vencida']); }
        if(!pago(o) && !(venc && venc<hoje)) o._tags.push(['ab','Em aberto']);
      });
      v.sort(function(a,b){ return String(a.cliente).localeCompare(String(b.cliente)) || String(b.vencimento||'').localeCompare(String(a.vencimento||'')); });
    } else {
      if(col==='solicitacoes') v.forEach(function(o){ if(/conclu|atendid/i.test(String(o.status||''))) o._tags.push(['pg','Concluída']); else o._tags.push(['ab',o.status||'Nova']); });
      v.sort(function(a,b){ return b._ms-a._ms; });
    }
    return v;
  }

  function quemDe(o){ var c=CFG[J.col].porCli; return c ? String(o[c]||'') : ''; }
  function visiveis(){
    return J.itens.filter(function(o){
      if((J.aba==='arquivados') !== (J.col==='obrigacoes' ? escondida(o) : oculto(o))) return false;
      if(J.cli && quemDe(o)!==J.cli) return false;
      return true;
    });
  }
  function linha(o){
    var t, det=[];
    if(J.col==='obrigacoes'){
      t=(o.cliente||'(sem cliente)')+' · '+(o.tipo||'Guia');
      if(o.competencia) det.push('comp. '+esc(o.competencia));
      if(num(o.valor)) det.push(money(num(o.valor)));
      if(o.vencimento) det.push('vence '+dataBR(o.vencimento));
      if(o.status) det.push(esc(o.status));
      if(o.arquivoNome) det.push('\u{1F4CE}');
    } else if(J.col==='solicitacoes'){
      t=(o.cliente||'(sem cliente)')+' · '+(o.servico||o.tipo||'Solicitação');
      if(o.mensagem) det.push(esc(String(o.mensagem).slice(0,70)));
      if(o.data) det.push(esc(o.data));
    } else {
      t=o.titulo||'(sem título)';
      if(o.dest) det.push('para: '+esc(o.dest));
      if(o.cat) det.push(esc(o.cat));
      if(o.data) det.push(esc(o.data));
    }
    if(oculto(o) && o.ocultoEm) det.push('arquivado em '+esc(o.ocultoEm));
    else if(J.col==='obrigacoes' && autoArquivada(o)) det.push(pago(o)?'arquivada sozinha (paga)':'arquivada sozinha (mês anterior)');
    var tags=(o._tags||[]).map(function(x){ return '<span class="lp-tag '+x[0]+'">'+esc(x[1])+'</span>'; }).join(' ');
    return '<label class="lp-l"><input type="checkbox" data-lp="'+esc(o.id)+'"'+(J.marc[o.id]?' checked':'')+'>'
      +'<div class="i"><b>'+esc(t)+'</b><small>'+det.join(' · ')+'</small></div>'+tags+'</label>';
  }

  function render(){
    var m=el('lp-modal'); if(!m) return;
    var c=CFG[J.col], v=visiveis(), arq=J.aba==='arquivados';
    var nAtivos=J.itens.filter(function(o){ return !(J.col==='obrigacoes' ? escondida(o) : oculto(o)); }).length, nArq=J.itens.length-nAtivos;
    var quem={}; if(c.porCli) J.itens.forEach(function(o){ var q=quemDe(o); if(q) quem[q]=1; });
    var h='<div class="lp-cab"><h4>'+c.tit+'</h4><p class="lp-sub">Marque o que vai sair da tela. Fica guardado em "Arquivados" e pode voltar quando quiser.</p>'
      +'<div class="lp-tabs"><button class="lp-tab'+(arq?'':' on')+'" data-aba="ativos">No app ('+nAtivos+')</button>'
      +'<button class="lp-tab'+(arq?' on':'')+'" data-aba="arquivados">\u{1F4E6} Arquivados ('+nArq+')</button></div></div>';
    h+='<div class="lp-fil">';
    if(c.porCli){
      h+='<select id="lp-cli"><option value="">'+(J.col==='urgencias'?'Todos os destinos':'Todos os clientes')+'</option>'
        +Object.keys(quem).sort().map(function(q){ return '<option'+(q===J.cli?' selected':'')+'>'+esc(q)+'</option>'; }).join('')+'</select>';
    }
    if(!arq){
      if(J.col==='obrigacoes') h+='<button class="lp-chip" data-sel="pg">Marcar pagas</button><button class="lp-chip" data-sel="rp">Marcar repetidas</button><button class="lp-chip" data-sel="ve60">Vencidas há +60 dias</button>';
      else if(J.col==='solicitacoes') h+='<button class="lp-chip" data-sel="pg">Marcar concluídas</button><button class="lp-chip" data-sel="d30">Mais de 30 dias</button>';
      else h+='<button class="lp-chip" data-sel="d30">Mais de 30 dias</button>';
    }
    h+='<button class="lp-chip" data-sel="tudo">Marcar tudo</button><button class="lp-chip" data-sel="nada">Desmarcar</button></div>';
    h+='<div class="lp-corpo">';
    if(J.carregando) h+='<div class="lp-vazio">\u{23F3} Buscando...</div>';
    else if(!v.length) h+='<div class="lp-vazio">'+(arq?'Nada arquivado aqui.':'Nada para limpar aqui. \u{2705}')+'</div>';
    else v.forEach(function(o){ h+=linha(o); });
    if(J.col==='obrigacoes' && J.nf && !arq) h+='<div class="lp-nota">\u{2139}\u{FE0F} '+J.nf+' nota(s) fiscal(is) lançada(s) pela aba Guias não aparecem aqui: o faturamento usa esses lançamentos.</div>';
    h+='</div>';
    var n=v.filter(function(o){ return J.marc[o.id]; }).length;
    h+='<div id="lp-confbox"></div><div class="lp-pe"><span class="cont">'+n+' marcado(s) de '+v.length+'</span>'
      +'<button class="lp-bt" data-x="fechar">Fechar</button>'
      +(arq?'<button class="lp-bt vd" data-x="voltar"'+(n?'':' disabled')+'>\u{21A9}\u{FE0F} Voltar para o app ('+n+')</button>'
           :'<button class="lp-bt az" data-x="arquivar"'+(n?'':' disabled')+'>\u{1F4E6} Arquivar ('+n+')</button>')+'</div>';
    m.innerHTML=h;

    [].forEach.call(m.querySelectorAll('[data-aba]'),function(b){ b.onclick=function(){ J.aba=b.getAttribute('data-aba'); J.marc={}; render(); }; });
    var s=el('lp-cli'); if(s) s.onchange=function(){ J.cli=s.value; J.marc={}; render(); };
    [].forEach.call(m.querySelectorAll('[data-sel]'),function(b){ b.onclick=function(){ selecionar(b.getAttribute('data-sel')); }; });
    [].forEach.call(m.querySelectorAll('[data-lp]'),function(cb){ cb.onchange=function(){ if(cb.checked) J.marc[cb.getAttribute('data-lp')]=1; else delete J.marc[cb.getAttribute('data-lp')]; atualizarPe(); }; });
    m.querySelector('[data-x=fechar]').onclick=fechar;
    var ba=m.querySelector('[data-x=arquivar]'); if(ba) ba.onclick=function(){ confirmar(true); };
    var bv=m.querySelector('[data-x=voltar]'); if(bv) bv.onclick=function(){ confirmar(false); };
  }
  function atualizarPe(){
    var v=visiveis(), n=v.filter(function(o){ return J.marc[o.id]; }).length, m=el('lp-modal'); if(!m) return;
    var c=m.querySelector('.lp-pe .cont'); if(c) c.textContent=n+' marcado(s) de '+v.length;
    var b=m.querySelector('[data-x=arquivar]')||m.querySelector('[data-x=voltar]');
    if(b){ b.disabled=!n; b.innerHTML=(J.aba==='arquivados'?'\u{21A9}\u{FE0F} Voltar para o app (':'\u{1F4E6} Arquivar (')+n+')'; }
    var cb=el('lp-confbox'); if(cb) cb.innerHTML='';
  }
  function selecionar(k){
    var v=visiveis();
    if(k==='nada'){ J.marc={}; render(); return; }
    v.forEach(function(o){
      var ok = k==='tudo' || (k==='pg' && (J.col==='obrigacoes'?pago(o):/conclu|atendid/i.test(String(o.status||''))))
            || (k==='rp' && o._rep) || (k==='ve60' && o._venc && o._dias>60) || (k==='d30' && o._dias>30);
      if(k==='ve60' && o._venc){ var vv=String(o.vencimento||'').match(/^(\d{4})-(\d{2})-(\d{2})/); ok = !!vv && (Date.now()-new Date(+vv[1],+vv[2]-1,+vv[3]).getTime())>60*86400000; }
      if(ok) J.marc[o.id]=1;
    });
    render();
  }
  function confirmar(arquivar){
    var ids=visiveis().filter(function(o){ return J.marc[o.id]; }).map(function(o){ return o.id; });
    if(!ids.length) return;
    var cb=el('lp-confbox'); if(!cb) return;
    cb.innerHTML='<div class="lp-conf">'+(arquivar
        ? 'Arquivar <b>'+ids.length+'</b> '+CFG[J.col].nome+'? Elas saem da tela do cliente e do painel, mas ficam guardadas em "Arquivados".'
        : 'Voltar <b>'+ids.length+'</b> '+CFG[J.col].nome+' para o app? O cliente volta a ver.')
      +'<div style="display:flex;gap:8px;margin-top:9px"><button class="lp-bt" data-c="nao">Cancelar</button><button class="lp-bt '+(arquivar?'az':'vd')+'" data-c="sim">Sim, '+(arquivar?'arquivar':'voltar')+'</button></div></div>';
    cb.querySelector('[data-c=nao]').onclick=function(){ cb.innerHTML=''; };
    cb.querySelector('[data-c=sim]').onclick=function(){ executar(ids, arquivar, this); };
  }
  async function executar(ids, arquivar, bt){
    var d=db(); if(!d) return; bt.disabled=true; bt.textContent='\u{23F3} Gravando...';
    var dados = arquivar ? {ocultoApp:true, ocultoEm:agoraBR(), ocultoPor:'limpeza'} : {ocultoApp:false, ocultoEm:'', ocultoPor:''};
    var ok=0, erro=0;
    for(var i=0;i<ids.length;i+=400){
      var lote=d.batch();
      ids.slice(i,i+400).forEach(function(id){ lote.set(d.collection(J.col).doc(String(id)), dados, {merge:true}); });
      try{ await lote.commit(); ok+=Math.min(400, ids.length-i); }catch(e){ erro+=Math.min(400, ids.length-i); }
    }
    J.itens.forEach(function(o){ if(ids.indexOf(o.id)>-1 && !erro){ o.ocultoApp=arquivar; o.ocultoEm=dados.ocultoEm; } });
    J.marc={};
    aviso(erro ? ('Gravei '+ok+', falharam '+erro+'. Tente de novo.') : (arquivar ? ('\u{1F4E6} '+ok+' arquivado(s).') : ('\u{21A9}\u{FE0F} '+ok+' de volta no app.')), erro?'erro':'ok');
    render(); recarregarListas();
  }
  function recarregarListas(){
    ['carregarObrigacoes','carregarUrgencias','carregarInformativos','carregarSolicitacoes','atualizarDashboard'].forEach(function(f){ try{ if(typeof window[f]==='function') window[f](); }catch(e){} });
  }
  async function abrir(col){
    css(); fechar();
    J={col:col, itens:[], marc:{}, cli:'', aba:'ativos', carregando:true};
    var f=document.createElement('div'); f.id='lp-fundo'; f.innerHTML='<div id="lp-modal"></div>';
    f.addEventListener('click',function(e){ if(e.target===f) fechar(); });
    document.body.appendChild(f); render();
    J.itens=preparar(col, await ler(col)); J.carregando=false; render();
  }
  function fechar(){ var f=el('lp-fundo'); if(f) f.remove(); }

  window.__LIMPEZA__={abrir:abrir, oculto:oculto, escondida:escondida, mesTrabalho:mesTrabalho, _embrulharSnap:embrulharSnap, _colecaoDe:colecaoDe};

  function tick(){ patchSDK(); patchFuncoes(); try{ barras(); }catch(e){} }
  tick();
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', tick);
  setInterval(tick, 2500);
})();
