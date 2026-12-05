/* APARAT relatorio-cliente.js v1 (05/12/2026)
   Pedido do Daniel: "no app tem que dar para tirar um relatorio com imagem, bem ilustrado, com os dados
   contabeis bem detalhados e claros, sem muita informacao desnecessaria, para imprimir ou mandar em PDF
   para os clientes".
   O QUE FAZ (so no painel do escritorio; NAO grava nada no banco)
   - Botao "Relatorio do cliente (PDF)" no topo das abas Faturamento e Clientes.
   - Escolhe cliente + mes de referencia (padrao: mes de trabalho = mes anterior) e monta uma pagina A4:
       1. cabecalho com a logo, cliente, CNPJ, regime e periodo;
       2. resumo do mes: faturamento, despesas, resultado e impostos (com a variacao sobre o mes anterior);
       3. grafico dos ultimos 12 meses (faturamento x despesas);
       4. acumulado do ano x limite do regime (MEI 81 mil / ME 360 mil / EPP 4,8 mi) e RBT12 com a faixa do Simples;
       5. impostos e guias da competencia (valor, vencimento, situacao) e a carga sobre o faturamento;
       6. movimento bancario do extrato OFX do mes (entradas, saidas e para onde foi o dinheiro);
       7. pontos de atencao automaticos (limite, guia em atraso, queda de faturamento, extrato faltando);
       8. rodape com o contador responsavel e o aviso de que e um relatorio gerencial.
   - Botao "Imprimir / Salvar em PDF" (no celular: Imprimir > Salvar como PDF) e "Compartilhar" quando o
     aparelho permite.
   DE ONDE LE: clientes, faturamento, obrigacoes, extratos (resumo gravado pelo extrato-resumo.js). */
;(function(){
  if(window.__APARAT_RELAT__) return; window.__APARAT_RELAT__=1;

  var LOGO='Artboard%201logo.png';
  var MES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  var MESC=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  var LIM={MEI:81000, ME:360000, EPP:4800000};
  var FAIXAS=[180000,360000,720000,1800000,3600000,4800000];

  function el(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function db(){ try{ if(typeof fdb!=='undefined' && fdb) return fdb; if(window.firebase && firebase.apps && firebase.apps.length) return firebase.firestore(); }catch(e){} return null; }
  function ehAdmin(){ try{ var u=firebase.auth().currentUser; return !!u && typeof ADMIN_EMAIL!=='undefined' && String(u.email||'').toLowerCase()===String(ADMIN_EMAIL).toLowerCase(); }catch(e){ return false; } }
  function vendoComo(){ try{ return !!sessionStorage.getItem('apVerComo'); }catch(e){ return false; } }
  function p2(n){ return ('0'+n).slice(-2); }
  function num(v){ if(typeof v==='number') return v; v=(''+(v==null?'':v)).replace(/[^0-9,.-]/g,''); if(v.indexOf(',')>-1) v=v.replace(/\./g,'').replace(',','.'); return parseFloat(v)||0; }
  function moeda(n){ return 'R$ '+(Number(n)||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}); }
  function curto(n){ n=Number(n)||0; if(Math.abs(n)>=1e6) return (n/1e6).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mi'; if(Math.abs(n)>=1e3) return (n/1e3).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mil'; return n.toLocaleString('pt-BR',{maximumFractionDigits:0}); }
  function pct(a,b){ return b ? (a/b*100) : 0; }
  function fmtPct(v){ return (Number(v)||0).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%'; }
  function chave(s){ return String(s||'').trim().toLowerCase(); }
  function ymAdd(ym,k){ var a=+ym.slice(0,4), m=+ym.slice(5,7)-1+k; var d=new Date(a,m,1); return d.getFullYear()+'-'+p2(d.getMonth()+1); }
  function ymNome(ym){ return MES[+ym.slice(5,7)-1]+'/'+ym.slice(0,4); }
  function ymCurto(ym){ return MESC[+ym.slice(5,7)-1]+'/'+ym.slice(2,4); }
  function mesTrabalho(){ var d=new Date(); d.setDate(1); d.setMonth(d.getMonth()-1); return d.getFullYear()+'-'+p2(d.getMonth()+1); }
  function compISO(t){ t=String(t||'').trim(); var m=t.match(/^(\d{1,2})\/(\d{4})$/); if(m) return m[2]+'-'+p2(m[1]); m=t.match(/^(\d{4})-(\d{2})/); if(m) return m[1]+'-'+m[2]; return ''; }
  function dataBR(v){ var m=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})/); return m?m[3]+'/'+m[2]+'/'+m[1]:String(v||''); }
  function hojeBR(){ var d=new Date(); return p2(d.getDate())+'/'+p2(d.getMonth()+1)+'/'+d.getFullYear(); }
  function ehNF(o){ return /nf-?e|nfs-?e|nota\s*fiscal/i.test(String(o.tipo||'')) || /emitid/i.test(String(o.status||'')); }
  function pago(o){ return /pago|conclu|quitad|baixad|recebid/i.test(String(o.status||'')); }
  function regimeDe(c){ var r=String((c&&c.regime)||''); if(/mei/i.test(r)) return 'MEI'; if(/epp/i.test(r)) return 'EPP'; if(/presumido/i.test(r)) return 'Lucro Presumido'; if(/real/i.test(r)) return 'Lucro Real'; return 'ME'; }
  function nomeRegime(r){ return r==='MEI'?'MEI (Simples Nacional)':(r==='ME'?'Microempresa (Simples Nacional)':(r==='EPP'?'Empresa de Pequeno Porte (Simples Nacional)':r)); }

  /* ------------------------------ leitura ------------------------------ */
  async function lerCol(col, nome){
    var d=db(), v=[]; if(!d) return v;
    try{ var s=await d.collection(col).where('cliente','==',nome).get(); s.forEach(function(x){ var o=x.data()||{}; o.id=x.id; delete o.arquivoData; delete o.comprovanteData; v.push(o); }); }catch(e){}
    return v;
  }
  async function clientes(){
    var d=db(), v=[]; if(!d) return v;
    try{ var s=await d.collection('clientes').get(); s.forEach(function(x){ var o=x.data()||{}; o.id=x.id; if(o.nome) v.push(o); }); }catch(e){}
    return v.filter(function(c){ return !/inativ|baixad|encerr/i.test(String(c.status||'')); }).sort(function(a,b){ return String(a.nome).localeCompare(String(b.nome)); });
  }

  async function montarDados(cli, ym){
    var nome=cli.nome;
    var r=await Promise.all([lerCol('faturamento',nome), lerCol('obrigacoes',nome), lerCol('extratos',nome)]);
    var fat=r[0], obr=r[1], ext=r[2];
    var mes={};
    fat.forEach(function(f){ var k=String(f.mesRef||''); if(!/^\d{4}-\d{2}$/.test(k)) return; var x=mes[k]||(mes[k]={fat:0,desp:0}); x.fat+=num(f.faturamento); x.desp+=num(f.despesa); });
    function M(k){ return mes[k]||{fat:0,desp:0}; }
    var serie=[]; for(var i=11;i>=0;i--){ var k=ymAdd(ym,-i); serie.push({ym:k, fat:M(k).fat, desp:M(k).desp}); }
    var ano=ym.slice(0,4), acum=0; Object.keys(mes).forEach(function(k){ if(k.slice(0,4)===ano && k<=ym) acum+=mes[k].fat; });
    var rbt12=0; for(var j=1;j<=12;j++) rbt12+=M(ymAdd(ym,-j)).fat;
    var guias=obr.filter(function(o){ return !ehNF(o) && compISO(o.competencia)===ym; })
                 .sort(function(a,b){ return String(a.vencimento||'').localeCompare(String(b.vencimento||'')); });
    var impostos=guias.reduce(function(s,o){ return s+num(o.valor); },0);
    var hoje=new Date().toISOString().slice(0,10);
    var atrasadas=obr.filter(function(o){ return !ehNF(o) && !pago(o) && o.vencimento && String(o.vencimento).slice(0,10)<hoje && compISO(o.competencia)<=ym; });
    var extr=ext.filter(function(e){ return e.competencia===ym && e.resumo; })[0] || null;
    var grupos=null; try{ if(extr && window.__EXTRES__ && window.__EXTRES__.gruposSaida) grupos=window.__EXTRES__.gruposSaida(extr.resumo, nome); }catch(e){}
    var reg=regimeDe(cli);
    return {cli:cli, ym:ym, reg:reg, atual:M(ym), anterior:M(ymAdd(ym,-1)), serie:serie, acum:acum, rbt12:rbt12,
            guias:guias, impostos:impostos, atrasadas:atrasadas, extr:extr, grupos:grupos,
            limite:LIM[reg]||0, temDados:fat.length>0};
  }

  /* ------------------------------ graficos (SVG) ------------------------------ */
  function graficoBarras(serie){
    var W=680, H=230, L=52, B=34, T=14, max=1;
    serie.forEach(function(s){ max=Math.max(max,s.fat,s.desp); });
    var passo=Math.pow(10,Math.floor(Math.log10(max))), topo=Math.ceil(max/passo)*passo; if(topo/passo>6){ passo*=2; topo=Math.ceil(max/passo)*passo; }
    var ch=H-B-T, cw=(W-L-8)/serie.length, bw=Math.min(18,(cw-8)/2);
    var g='<svg viewBox="0 0 '+W+' '+H+'" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="Arial,sans-serif">';
    for(var v=0; v<=topo+0.001; v+=passo){ var y=T+ch-(v/topo)*ch; g+='<line x1="'+L+'" x2="'+(W-4)+'" y1="'+y+'" y2="'+y+'" stroke="#e5e8f0"/><text x="'+(L-6)+'" y="'+(y+4)+'" font-size="10" fill="#7a8199" text-anchor="end">'+curto(v)+'</text>'; }
    serie.forEach(function(s,i){
      var x=L+i*cw+cw/2, hf=(s.fat/topo)*ch, hd=(s.desp/topo)*ch, ult=i===serie.length-1;
      g+='<rect x="'+(x-bw-1)+'" y="'+(T+ch-hf)+'" width="'+bw+'" height="'+Math.max(hf,0)+'" rx="3" fill="'+(ult?'#2442c9':'#7f95ff')+'"/>';
      g+='<rect x="'+(x+1)+'" y="'+(T+ch-hd)+'" width="'+bw+'" height="'+Math.max(hd,0)+'" rx="3" fill="'+(ult?'#e8833a':'#f5c39b')+'"/>';
      g+='<text x="'+x+'" y="'+(H-B+16)+'" font-size="10" fill="'+(ult?'#14182b':'#7a8199')+'" font-weight="'+(ult?'700':'400')+'" text-anchor="middle">'+ymCurto(s.ym)+'</text>';
    });
    g+='</svg>';
    return g;
  }
  function barraLimite(acum, lim){
    var p=Math.min(pct(acum,lim),100), cor=p>=90?'#d92d20':(p>=70?'#e8833a':'#0e9f6e');
    return '<div class="lim"><div class="lim-b"><div class="lim-f" style="width:'+p.toFixed(1)+'%;background:'+cor+'"></div></div>'
      +'<div class="lim-t"><span><b>'+moeda(acum)+'</b> faturados no ano</span><span>limite '+moeda(lim)+' · <b style="color:'+cor+'">'+fmtPct(pct(acum,lim))+' usado</b></span></div></div>';
  }
  function rosca(itens){
    var tot=itens.reduce(function(s,x){ return s+x.v; },0); if(!tot) return '';
    var R=54, r=32, cx=64, cy=64, a=-Math.PI/2, g='<svg viewBox="0 0 128 128" width="128" height="128">';
    itens.forEach(function(x){ if(!x.v) return; var f=x.v/tot, b=a+f*2*Math.PI, big=f>0.5?1:0;
      if(f>=0.9999){ g+='<circle cx="'+cx+'" cy="'+cy+'" r="'+((R+r)/2)+'" fill="none" stroke="'+x.c+'" stroke-width="'+(R-r)+'"/>'; }
      else g+='<path d="M'+(cx+R*Math.cos(a))+' '+(cy+R*Math.sin(a))+' A'+R+' '+R+' 0 '+big+' 1 '+(cx+R*Math.cos(b))+' '+(cy+R*Math.sin(b))+' L'+(cx+r*Math.cos(b))+' '+(cy+r*Math.sin(b))+' A'+r+' '+r+' 0 '+big+' 0 '+(cx+r*Math.cos(a))+' '+(cy+r*Math.sin(a))+' Z" fill="'+x.c+'"/>';
      a=b; });
    return g+'</svg>';
  }

  /* ------------------------------ pagina ------------------------------ */
  function variacao(a,b,inverso){
    if(!b) return a?'<small class="neu">sem mês anterior</small>':'';
    var v=pct(a-b,b), up=v>=0, bom=inverso?!up:up;
    return '<small class="'+(bom?'up':'down')+'">'+(up?'▲':'▼')+' '+fmtPct(Math.abs(v))+' vs '+'mês anterior</small>';
  }
  function atencao(D){
    var v=[];
    if(D.limite){ var p=pct(D.acum,D.limite); if(p>=100) v.push(['r','O faturamento do ano já passou do limite do '+D.reg+'. Fale com a APARAT para regularizar.']); else if(p>=80) v.push(['a','O faturamento do ano já usou '+fmtPct(p)+' do limite do '+D.reg+'. Acompanhe as próximas notas.']); }
    if(D.atrasadas.length) v.push(['r',D.atrasadas.length+' guia(s) vencida(s) sem pagamento: '+D.atrasadas.slice(0,3).map(function(o){ return esc(o.tipo||'Guia')+' ('+esc(o.competencia||'')+')'; }).join(', ')+'.']);
    if(D.anterior.fat && D.atual.fat < D.anterior.fat*0.7) v.push(['a','O faturamento caiu '+fmtPct(pct(D.anterior.fat-D.atual.fat,D.anterior.fat))+' em relação ao mês anterior.']);
    if(!D.extr && D.reg!=='MEI') v.push(['a','O extrato bancário de '+ymNome(D.ym)+' ainda não foi enviado. Mande pelo app (aba Extratos) até o dia 10.']);
    if(!D.atual.fat) v.push(['a','Não há faturamento lançado em '+ymNome(D.ym)+'. Se houve venda ou serviço, avise a APARAT.']);
    if(!v.length) v.push(['v','Tudo em ordem neste mês. Continue mandando as notas e o extrato até o dia 10.']);
    return v;
  }

  function html(D){
    var c=D.cli, a=D.atual, res=a.fat-a.desp, carga=pct(D.impostos,a.fat);
    var faixa=0; FAIXAS.forEach(function(f,i){ if(!faixa && D.rbt12<=f) faixa=i+1; }); if(!faixa) faixa=7;
    var h='<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
      +'<title>Relatório contábil - '+esc(c.nome)+' - '+ymNome(D.ym)+'</title><style>'
      +'@page{size:A4;margin:12mm}*{box-sizing:border-box}body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#14182b;background:#eef1f7;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
      +'.pg{max-width:794px;margin:0 auto;background:#fff;padding:26px 30px}'
      +'.cab{display:flex;align-items:center;gap:16px;border-bottom:3px solid #2442c9;padding-bottom:14px}.cab img{height:52px}'
      +'.cab .t{flex:1;text-align:right}.cab h1{font-size:19px;margin:0;color:#2442c9}.cab p{margin:3px 0 0;font-size:12px;color:#5b6278}'
      +'.cli{display:flex;flex-wrap:wrap;gap:6px 22px;background:#f4f6fc;border-radius:12px;padding:12px 16px;margin:14px 0 4px;font-size:12.5px}.cli b{display:block;font-size:10.5px;color:#7a8199;text-transform:uppercase;letter-spacing:.4px;font-weight:700}'
      +'h2{font-size:14.5px;margin:20px 0 9px;color:#14182b;display:flex;align-items:center;gap:8px}h2 span{display:inline-flex;width:24px;height:24px;border-radius:7px;background:#2442c9;color:#fff;align-items:center;justify-content:center;font-size:12px}'
      +'.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.cd{border:1px solid #e3e7f1;border-radius:12px;padding:11px 12px;border-top:4px solid #2442c9}'
      +'.cd.d{border-top-color:#e8833a}.cd.r{border-top-color:#0e9f6e}.cd.i{border-top-color:#7c3aed}.cd b{display:block;font-size:10.5px;color:#7a8199;text-transform:uppercase;letter-spacing:.3px}'
      +'.cd strong{display:block;font-size:17px;margin:4px 0 2px;white-space:nowrap}.cd small{font-size:10.5px}.up{color:#0e9f6e}.down{color:#d92d20}.neu{color:#7a8199}'
      +'.leg{display:flex;gap:16px;font-size:11px;color:#5b6278;margin:2px 0 4px}.leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}'
      +'.lim{margin-top:4px}.lim-b{height:16px;background:#eceff6;border-radius:99px;overflow:hidden}.lim-f{height:100%;border-radius:99px}.lim-t{display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;font-size:12px;margin-top:6px;color:#3b4258}'
      +'.dois{display:grid;grid-template-columns:1fr 1fr;gap:12px}.box{border:1px solid #e3e7f1;border-radius:12px;padding:12px 14px;font-size:12.5px}.box b.n{font-size:16px;display:block;margin-top:2px}'
      +'table{width:100%;border-collapse:collapse;font-size:12px}th{text-align:left;font-size:10.5px;color:#7a8199;text-transform:uppercase;letter-spacing:.3px;border-bottom:2px solid #e3e7f1;padding:7px 6px}td{padding:8px 6px;border-bottom:1px solid #eef0f6}td.v{text-align:right;white-space:nowrap}th.v{text-align:right}'
      +'.tg{font-size:10.5px;font-weight:700;padding:3px 8px;border-radius:99px;white-space:nowrap}.tg.p{background:#e3f7ee;color:#0b7a55}.tg.a{background:#fdecea;color:#b42318}.tg.e{background:#eef1ff;color:#2442c9}'
      +'.mov{display:flex;gap:16px;align-items:center}.mov ul{list-style:none;margin:0;padding:0;flex:1;font-size:12px}.mov li{display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px dotted #e3e7f1}.mov li i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}'
      +'.at{list-style:none;margin:0;padding:0}.at li{padding:8px 12px;border-radius:10px;margin-bottom:6px;font-size:12.5px;border-left:4px solid}.at .r{background:#fdecea;border-color:#d92d20}.at .a{background:#fff4e5;border-color:#e8833a}.at .v{background:#e3f7ee;border-color:#0e9f6e}'
      +'.vazio{color:#7a8199;font-size:12.5px;padding:8px 0}'
      +'.rod{margin-top:22px;border-top:1px solid #e3e7f1;padding-top:12px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:11px;color:#5b6278}.rod b{color:#14182b}'
      +'.nota{font-size:10px;color:#9aa0b4;margin-top:8px}'
      +'.bar{position:sticky;top:0;display:flex;gap:8px;justify-content:center;padding:10px;background:#14182b;z-index:5}.bar button{font:inherit;font-size:14px;font-weight:700;border:0;border-radius:10px;padding:11px 16px;cursor:pointer}.bar .p{background:#2442c9;color:#fff}.bar .s{background:#fff;color:#14182b}'
      +'@media print{body{background:#fff}.bar{display:none}.pg{padding:0;max-width:none}.sec{break-inside:avoid}}'
      +'@media(max-width:620px){.pg{padding:16px}.cards{grid-template-columns:1fr 1fr}.dois{grid-template-columns:1fr}.cab img{height:38px}.cab h1{font-size:15px}}'
      +'</style></head><body>'
      +'<div class="bar" id="bar"><button class="p" onclick="window.print()">\u{1F5A8}\u{FE0F} Imprimir / Salvar em PDF</button><button class="s" onclick="parent.postMessage(\'rel-fechar\',\'*\')">Fechar</button></div>'
      +'<div class="pg">';
    h+='<div class="cab"><img src="'+LOGO+'" alt="APARAT Contabilidade"><div class="t"><h1>Relatório Contábil Mensal</h1><p>Competência <b>'+ymNome(D.ym)+'</b> · emitido em '+hojeBR()+'</p></div></div>';
    h+='<div class="cli"><div><b>Empresa</b>'+esc(c.nome)+'</div>'+(c.cnpj?'<div><b>CNPJ</b>'+esc(c.cnpj)+'</div>':'')+'<div><b>Regime</b>'+esc(nomeRegime(D.reg))+'</div></div>';

    h+='<div class="sec"><h2><span>1</span>Resumo do mês</h2><div class="cards">'
      +'<div class="cd"><b>Faturamento</b><strong>'+moeda(a.fat)+'</strong>'+variacao(a.fat,D.anterior.fat)+'</div>'
      +'<div class="cd d"><b>Despesas</b><strong>'+moeda(a.desp)+'</strong>'+variacao(a.desp,D.anterior.desp,true)+'</div>'
      +'<div class="cd r"><b>Resultado</b><strong style="color:'+(res<0?'#d92d20':'#0b7a55')+'">'+moeda(res)+'</strong><small class="neu">'+(a.fat?('margem '+fmtPct(pct(res,a.fat))):'faturamento − despesas')+'</small></div>'
      +'<div class="cd i"><b>Impostos e guias</b><strong>'+moeda(D.impostos)+'</strong><small class="neu">'+(a.fat?(fmtPct(carga)+' do faturamento'):'da competência')+'</small></div>'
      +'</div></div>';

    h+='<div class="sec"><h2><span>2</span>Faturamento x despesas — últimos 12 meses</h2>'
      +'<div class="leg"><span><i style="background:#2442c9"></i>Faturamento</span><span><i style="background:#e8833a"></i>Despesas</span></div>'+graficoBarras(D.serie)+'</div>';

    h+='<div class="sec"><h2><span>3</span>Limite do regime</h2>';
    if(D.limite) h+=barraLimite(D.acum, D.limite);
    else h+='<div class="vazio">Regime sem limite de faturamento do Simples.</div>';
    if(D.reg!=='MEI') h+='<div class="dois" style="margin-top:12px"><div class="box">Receita dos últimos 12 meses (RBT12)<b class="n">'+moeda(D.rbt12)+'</b></div><div class="box">Faixa do Simples Nacional<b class="n">'+(faixa<=6?(faixa+'ª faixa (até '+moeda(FAIXAS[faixa-1])+')'):'acima do limite')+'</b></div></div>';
    h+='</div>';

    h+='<div class="sec"><h2><span>4</span>Impostos e guias da competência</h2>';
    if(D.guias.length){
      h+='<table><tr><th>Guia</th><th>Vencimento</th><th>Situação</th><th class="v">Valor</th></tr>';
      var hoje=new Date().toISOString().slice(0,10);
      D.guias.forEach(function(o){ var st=pago(o)?'<span class="tg p">Paga</span>':((o.vencimento && String(o.vencimento).slice(0,10)<hoje)?'<span class="tg a">Vencida</span>':'<span class="tg e">A pagar</span>');
        h+='<tr><td>'+esc(o.tipo||'Guia')+'</td><td>'+esc(dataBR(o.vencimento)||'-')+'</td><td>'+st+'</td><td class="v">'+(num(o.valor)?moeda(num(o.valor)):'-')+'</td></tr>'; });
      h+='<tr><td colspan="3"><b>Total</b></td><td class="v"><b>'+moeda(D.impostos)+'</b></td></tr></table>';
    } else h+='<div class="vazio">Nenhuma guia lançada para '+ymNome(D.ym)+'.</div>';
    h+='</div>';

    if(D.extr){
      var R=D.extr.resumo||{}, G=D.grupos, itens=[];
      if(G){ itens=[{t:'Pagamentos a empresas',v:G.pj,c:'#2442c9'},{t:'PIX/TED a pessoas físicas',v:G.pf,c:'#7c3aed'},{t:'Repasses a parceiros',v:G.parc,c:'#0e9f6e'},{t:'Retiradas do sócio',v:G.socio,c:'#e8833a'},{t:'Contas, tarifas e outros',v:G.outras,c:'#9aa0b4'}].filter(function(x){ return x.v>0; }); }
      h+='<div class="sec"><h2><span>5</span>Movimento bancário do mês</h2><div class="dois">'
        +'<div class="box">Entradas no banco<b class="n" style="color:#0b7a55">'+moeda(R.entradas)+'</b></div>'
        +'<div class="box">Saídas do banco<b class="n" style="color:#b42318">'+moeda(R.saidas)+'</b></div></div>';
      if(itens.length) h+='<div class="mov" style="margin-top:12px">'+rosca(itens)+'<ul>'+itens.map(function(x){ return '<li><span><i style="background:'+x.c+'"></i>'+x.t+'</span><b>'+moeda(x.v)+'</b></li>'; }).join('')+'</ul></div>';
      h+='<div class="nota">Extrato '+esc(R.banco||'')+(R.inicio?(' · '+esc(R.inicio)+' a '+esc(R.fim||'')):'')+'. Saldos e aplicações automáticas não entram na soma.</div></div>';
    }

    var n=D.extr?6:5;
    h+='<div class="sec"><h2><span>'+n+'</span>Pontos de atenção</h2><ul class="at">'+atencao(D).map(function(x){ return '<li class="'+x[0]+'">'+x[1]+'</li>'; }).join('')+'</ul></div>';

    h+='<div class="rod"><div><b>Daniel de Andrade Silva</b> · Contador · CRC 349064/0-5<br>APARAT Contabilidade · Franca-SP</div>'
      +'<div style="text-align:right">WhatsApp (16) 98869-9203<br>assessoriacontabil.da@gmail.com</div></div>'
      +'<div class="nota">Relatório gerencial feito com os dados lançados no app APARAT (notas, extratos e guias). Não substitui o balanço e as demonstrações contábeis oficiais.</div>'
      +'</div></body></html>';
    return h;
  }

  /* ------------------------------ telas ------------------------------ */
  function css(){
    if(el('rel-css')) return;
    var s=document.createElement('style'); s.id='rel-css';
    s.textContent='.rel-barra{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:var(--card);border:1.5px dashed rgba(36,66,201,.5);border-radius:14px;padding:11px 14px;margin:0 0 14px}'
      +'.rel-barra span{flex:1;min-width:180px;font-size:12px;color:var(--cinza)}.rel-barra b{display:block;font-size:13.5px;color:inherit}'
      +'.rel-bt{font:inherit;font-size:13px;font-weight:800;padding:10px 15px;border-radius:11px;border:0;background:#2442c9;color:#fff;cursor:pointer;white-space:nowrap}'
      +'.rel-bt.s{background:transparent;color:inherit;border:1.5px solid var(--border)}'
      +'#rel-fundo{position:fixed;inset:0;background:rgba(5,8,20,.7);z-index:99985;display:flex;align-items:center;justify-content:center;padding:12px}'
      +'#rel-esc{background:var(--card,#12122a);color:inherit;border:1px solid var(--border);border-radius:18px;padding:18px;width:100%;max-width:420px}'
      +'#rel-esc h4{margin:0 0 4px;font-size:16px}#rel-esc p{margin:0 0 12px;font-size:12px;color:var(--cinza)}'
      +'#rel-esc label{display:block;font-size:12px;font-weight:700;margin:10px 0 4px}#rel-esc select{width:100%;font:inherit;font-size:14px;padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg,transparent);color:inherit}'
      +'#rel-esc .bts{display:flex;gap:8px;justify-content:flex-end;margin-top:16px}'
      +'#rel-ver{position:fixed;inset:0;z-index:99990;background:#14182b}#rel-ver iframe{width:100%;height:100%;border:0;background:#eef1f7}';
    document.head.appendChild(s);
  }
  function barras(){
    if(!ehAdmin() || vendoComo()) return;
    ['pp-faturamento','pp-clientes'].forEach(function(id){
      var pg=el(id); if(!pg || pg.querySelector('.rel-barra')) return; css();
      var b=document.createElement('div'); b.className='rel-barra';
      b.innerHTML='<span><b>\u{1F4CA} Relatório do cliente (PDF)</b>Resumo contábil do mês com gráficos, pronto para imprimir ou mandar em PDF.</span><button type="button" class="rel-bt">\u{1F4C4} Gerar relatório</button>';
      b.querySelector('button').onclick=function(){ escolher(); };
      pg.insertBefore(b, pg.firstChild);
    });
  }
  function fechar(){ ['rel-fundo','rel-ver'].forEach(function(i){ var e=el(i); if(e) e.remove(); }); }
  async function escolher(nomePre){
    css(); fechar();
    var f=document.createElement('div'); f.id='rel-fundo';
    f.innerHTML='<div id="rel-esc"><h4>\u{1F4CA} Relatório do cliente</h4><p>Escolha a empresa e o mês. O relatório abre pronto para imprimir ou salvar em PDF.</p>'
      +'<label>Empresa</label><select id="rel-cli"><option>Carregando...</option></select>'
      +'<label>Mês de referência</label><select id="rel-mes"></select>'
      +'<div class="bts"><button class="rel-bt s" id="rel-x">Cancelar</button><button class="rel-bt" id="rel-ok">Gerar relatório</button></div></div>';
    f.addEventListener('click',function(e){ if(e.target===f) fechar(); });
    document.body.appendChild(f);
    var mt=mesTrabalho(), sm=el('rel-mes'), o='';
    for(var i=0;i<15;i++){ var k=ymAdd(mt,-i); o+='<option value="'+k+'">'+ymNome(k)+'</option>'; }
    var prox=ymAdd(mt,1); sm.innerHTML='<option value="'+prox+'">'+ymNome(prox)+' (mês atual, parcial)</option>'+o; sm.value=mt;
    el('rel-x').onclick=fechar;
    var cs=await clientes(), sc=el('rel-cli'); if(!sc) return;
    sc.innerHTML=cs.map(function(c,i){ return '<option value="'+i+'">'+esc(c.nome)+'</option>'; }).join('');
    if(nomePre){ cs.forEach(function(c,i){ if(chave(c.nome)===chave(nomePre)) sc.value=String(i); }); }
    el('rel-ok').onclick=async function(){
      var c=cs[+sc.value]; if(!c) return; this.disabled=true; this.textContent='\u{23F3} Montando...';
      try{ var D=await montarDados(c, sm.value); mostrar(html(D), c.nome, sm.value); }
      catch(e){ this.disabled=false; this.textContent='Gerar relatório'; try{ notif('Não consegui montar: '+(e.message||e),'erro'); }catch(x){} }
    };
  }
  function mostrar(doc, nome, ym){
    fechar(); css();
    var v=document.createElement('div'); v.id='rel-ver';
    var base=location.href.replace(/[#?].*$/,'').replace(/[^\/]*$/,'');
    doc=doc.replace('<head>','<head><base href="'+base+'">');
    var ifr=document.createElement('iframe'); ifr.setAttribute('title','Relatório'); ifr.srcdoc=doc;
    v.appendChild(ifr); document.body.appendChild(v);
  }
  window.addEventListener('message',function(e){ if(e.data==='rel-fechar') fechar(); });

  window.__RELATORIO__={abrir:escolher, montarDados:montarDados, html:html};
  setInterval(function(){ try{ barras(); }catch(e){} }, 2500);
})();
