/* APARAT - ABA EXTRATOS v3 (08/12/2026)
   Pedido do Daniel: "coloca uma opcao que tanto eu possa anexar como o cliente, e uma opcao de anexar o PDF de varios
   periodos em um so arquivo, ai o app ja calcula automatico os periodos e entradas e saidas. E muda a aba extrato,
   coloca igual a aba do honorarios, bem dividida." Previa aprovada: "pode publicar".
   - Le PDF (pdf.js, PagBank e Itau Empresas testados; outros bancos pelo leitor de colunas, com aviso) e OFX.
   - Separa os lancamentos mes a mes e grava um documento por competencia em 'extratos' (mesmo id do aparat-fix:
     <cliente>__AAAA-MM), com resumo no mesmo formato do extrato-resumo.js v2 (v:2) e a lista das linhas.
   - Mes repetido: linhas iguais nao somam de novo; linhas novas do mesmo mes sao juntadas.
   - Painel no modelo da aba Honorarios: mes, placar, chegou do cliente, em atraso, conferir, entradas e saidas.
     A grade antiga fica recolhida no fim (o aparat-fix continua desenhando nela).
   - Cliente: cartao "Enviar extrato" (PDF ou OFX, varios meses). Cliente ve so entradas e saidas.
   - Lancar no faturamento continua com o OK do Daniel (usa __EXTRES__.lancarFat).
   Nao mexe no aparat-fix.js. */
;(function(){
  if(typeof window!=='undefined' && window.__EXT3__) return;

  /* ================= NUCLEO (sem tela) ================= */
  var MESES=['janeiro','fevereiro','mar\u00e7o','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  var MAB=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  function norm(s){ return String(s||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim(); }
  function num(s){
    var t=String(s||'').replace(/\s+/g,'').replace(/R\$/gi,'');
    var m=t.match(/^([+-])?(\()?([+-])?(\d{1,3}(?:\.\d{3})+|\d+),(\d{2})(\))?(?:\(([+-])\)|([CDcd])|([+-]))?$/);
    if(!m) return null;
    var v=parseFloat(m[4].replace(/\./g,'')+'.'+m[5]); if(isNaN(v)) return null;
    var neg = m[1]==='-' || m[3]==='-' || m[7]==='-' || /d/i.test(m[8]||'') || m[9]==='-' || (m[2] && m[6] && !m[1] && !m[3] && !m[7] && !m[8] && !m[9]);
    var sinal = (m[1]||m[3]||m[7]||m[8]||m[9]||(m[2]&&m[6])) ? 1 : 0;
    return {v:neg?-v:v, sinal:sinal};
  }
  function r2(v){ return Math.round((Number(v)||0)*100)/100; }
  var DATA=/^(\d{2})\/(\d{2})\/(\d{4})$/;
  function ymLabel(ym){ var p=String(ym||'').split('-'); var m=Number(p[1])-1; return (MAB[m]||p[1])+'/'+p[0]; }
  function ymDe(d){ var m=String(d||'').match(DATA); return m ? m[3]+'-'+m[2] : ''; }
  function dNum(d){ var m=String(d||'').match(DATA); return m ? Number(m[3]+m[2]+m[1]) : 0; }

  /* classificacao igual ao extrato-resumo.js v2 (usa a de la quando existir) */
  function classeLocal(memo, v){
    var m=norm(memo);
    if(/^SALDO\b|\bSALDO (ANTERIOR|TOTAL|DO DIA|DIA|APLIC|MOVIMENTA|DISPON|FINAL|BLOQ|EM C)/.test(m)) return 'saldo';
    if(/RENDIMENTO|REND PAGO|REMUNERACAO APLIC|JUROS S\/ ?APLIC/.test(m)) return 'rend';
    if(/\b(APL|RES)\b.*APLIC|APLIC\.? ?AUT|APLICACAO|RESGATE|\bCDB\b|POUPANCA|INVEST ?FACIL|COMPROMISSADA/.test(m)) return 'aplic';
    if(/ESTORNO|DEVOLUC|DEVOLVID|CANCELAMENTO/.test(m)) return 'estorno';
    if(v>0 && /EMPREST|CAPITAL DE GIRO|CREDITO PESSOAL|FINANCIAMENTO|ANTECIPACAO DE RECEB|PRONAMPE|LIMITE CHEQUE/.test(m)) return 'emprest';
    return v>0 ? 'receita' : 'saida';
  }
  function classe(memo, v){
    var mm=norm(memo);
    if(/^SALDO\b|\bSALDO DO DIA\b|\bSALDO ANTERIOR\b|\bSALDO FINAL\b|\bSALDO INICIAL\b/.test(mm)) return 'saldo';
    if(/RENDE FACIL|BB RENDE|CAIXINHA|COFRINHO|PORQUINHO|\bRDC\b|APLICACAO|APLIC\.? AUT|RESGATE|INVESTIMENTO AUTOMATICO|GUARDAD[OA]|POUPANCA|CDB/.test(mm)) return 'aplic';
    if(/RENDIMENTO/.test(mm)) return 'rend';
    try{ if(typeof window!=='undefined' && window.__EXTRES__ && __EXTRES__.classe) return __EXTRES__.classe(memo, v); }catch(e){} return classeLocal(memo, v); }
  function docDe(memo){ var m=String(memo||''); var c=m.match(/\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/); if(c) return {tipo:'cnpj', n:c[0].replace(/\D/g,'')};
    var p=m.match(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/); if(p) return {tipo:'cpf', n:p[0].replace(/\D/g,'')}; return null; }

  /* ---- PDF: paginas [{items:[{str,x,y,w}]}] -> {meta, linhas} ----
     Ancora = o VALOR de cada lancamento (coluna Valor/Credito/Debito, sem a coluna Saldo).
     Data = a ultima data vista no inicio de uma linha (dd/mm/aaaa, "17 AGO 2026", "1 de novembro de 2026").
     Sinal: -, (-), D/C, +/-, coluna de debito ou secao "Total de saidas" (Nubank). */
  var MESN={JAN:1,FEV:2,MAR:3,ABR:4,MAI:5,JUN:6,JUL:7,AGO:8,SET:9,OUT:10,NOV:11,DEZ:12,JANEIRO:1,FEVEREIRO:2,MARCO:3,ABRIL:4,MAIO:5,JUNHO:6,JULHO:7,AGOSTO:8,SETEMBRO:9,OUTUBRO:10,NOVEMBRO:11,DEZEMBRO:12};
  function dataInicio(txt){
    var T=norm(txt), m;
    if((m=T.match(/^(\d{2})\/(\d{2})\/(\d{4})\b/))) return m[1]+'/'+m[2]+'/'+m[3];
    if((m=T.match(/^(\d{1,2}) (?:DE )?([A-Z]{3,9})\.? (?:DE )?(\d{4})\b/)) && MESN[m[2]]) return pad2(m[1])+'/'+pad2(MESN[m[2]])+'/'+m[3];
    return '';
  }
  function pad2(n){ n=String(n); return n.length<2?'0'+n:n; }
  function ehPeriodo(txt){ var T=norm(txt); if((T.match(/\b(19|20)\d{2}\b/g)||[]).length>=2 && (T.match(/\d{2}\/\d{2}\/\d{4}|\d{1,2} DE [A-Z]{3,9} DE \d{4}/g)||[]).length>=2) return true; return /(\d{2}\/\d{2}\/\d{4}|\d{4}).*\b(A|ATE)\b.*(\d{2}\/\d{2}\/\d{4}|\d{4})/.test(T) && (T.match(/\d{4}/g)||[]).length>=2; }
  function lerPaginas(pages){
    var texto=pages.map(function(p){ return p.items.map(function(i){ return i.str; }).join(' '); }).join('\n');
    var topo1=((pages[0]||{items:[]}).items.slice(0,40).map(function(i){ return i.str; }).join(' '));
    var meta={banco:'', titular:'', cnpj:'', agencia:'', conta:'', ini:'', fim:'', testado:false};
    var T=norm(texto), T1=norm(topo1);
    if(/PAGSEGURO|PAGBANK/.test(T1)){ meta.banco='PagBank'; meta.testado=true; }
    else if(/SALDO TOTAL DISPONIVEL DIA|LANCAMENTOS DO PERIODO/.test(T)){ meta.banco='Ita\u00fa'; meta.testado=true; }
    else if(/BB RENDE|BANCO DO BRASIL/.test(T) || (/\bLOTE\b/.test(T1) && /HISTORICO/.test(T1) && /\bDIA\b/.test(T1))){ meta.banco='Banco do Brasil'; meta.testado=true; }
    else if(/VALORES EM R\$/.test(T1) && /MOVIMENTACOES/.test(T)){ meta.banco='Nubank'; meta.testado=true; }
    else if(/NU PAGAMENTOS|NUBANK/.test(T1)) meta.banco='Nubank';
    else if(/BANCO INTER|INTER\.CO|BANCOINTER/.test(T1)) meta.banco='Inter';
    else if(/SICOOB/.test(T1)) meta.banco='Sicoob';
    else if(/SICREDI/.test(T1)) meta.banco='Sicredi';
    else if(/BRADESCO/.test(T1)) meta.banco='Bradesco';
    else if(/CAIXA ECONOMICA|CAIXA\b/.test(T1)) meta.banco='Caixa';
    else if(/SANTANDER/.test(T1)) meta.banco='Santander';
    else if(/MERCADO PAGO/.test(T1)) meta.banco='Mercado Pago';
    else if(/C6 BANK|BANCO C6/.test(T1)) meta.banco='C6 Bank';
    else if(/ITAU/.test(T1)) meta.banco='Ita\u00fa';
    var pr;
    if((pr=T.match(/PERIODO:?\s*(?:DE\s*)?(\d{2}\/\d{2}\/\d{4})\s*(?:A|ATE)\s*(\d{2}\/\d{2}\/\d{4})/))){ meta.ini=pr[1]; meta.fim=pr[2]; }
    else if((pr=T.match(/PERIODO:?\s*(\d{2})\s*A\s*(\d{2})\/(\d{2})\/(\d{4})/))){ meta.ini=pr[1]+'/'+pr[3]+'/'+pr[4]; meta.fim=pr[2]+'/'+pr[3]+'/'+pr[4]; }
    else if((pr=T.match(/(\d{1,2}) DE ([A-Z]{3,9}) DE (\d{4}) (?:A |ATE )?(\d{1,2}) DE ([A-Z]{3,9}) DE (\d{4})/)) && MESN[pr[2]] && MESN[pr[5]]){ meta.ini=pad2(pr[1])+'/'+pad2(MESN[pr[2]])+'/'+pr[3]; meta.fim=pad2(pr[4])+'/'+pad2(MESN[pr[5]])+'/'+pr[6]; }
    var cn=topo1.match(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/)||texto.match(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/); if(cn) meta.cnpj=cn[0].replace(/\D/g,'');
    var ag=T1.match(/AGENCIA:?\s*(\d{1,5}(?:-\d)?)/); if(ag) meta.agencia=ag[1];
    var ct=T1.match(/CONTA(?: CORRENTE)?:?\s*([\d\.]{3,}-?[\dX])/); if(ct) meta.conta=ct[1].replace(/\./g,'');
    var tc=topo1.match(/Cliente:\s*([^\n]+?)(?:\s{2,}|Per[i\u00ed]odo|Ag[e\u00ea]ncia|$)/i);
    if(tc) meta.titular=tc[1].trim();
    else { var p0=(pages[0]||{items:[]}).items.filter(function(i){ return String(i.str).trim(); });
      for(var k=0;k<p0.length;k++){ var s0=String(p0[k].str).trim(); if(/[A-Za-z]{3,}/.test(s0) && !/EXTRATO|EMITIDO|PER[I\u00cd]ODO|AG[E\u00ca]NCIA|CONTA|CNPJ|SALDO|PAGSEGURO|LIMITE|^DATA|VALORES|^DE /i.test(s0)){ meta.titular=s0; break; } } }

    var linhas=[], ign=0, col=null, curDate='', curSinal=0, parar=false;
    pages.forEach(function(pg){
      if(parar) return;
      var it=pg.items.filter(function(i){ return String(i.str).trim()!==''; }).map(function(i){ return {s:String(i.str).trim(), x:i.x, y:i.y, xr:i.x+i.w}; });
      /* fim da tabela: quadros finais do Itau etc */
      var fimY=-1; it.forEach(function(i){ if(/^(lan[c\u00e7]amentos futuros|saldo da conta corrente|resumo do per[i\u00ed]odo|total de (cr[e\u00e9]ditos|d[e\u00e9]bitos) do per[i\u00ed]odo)/i.test(i.s) && i.y>fimY) fimY=i.y; });
      if(fimY>-1) it=it.filter(function(i){ return i.y>fimY+2; });
      /* junta sinal solto ao lado do valor: "100,00" "D" / "(-)" */
      it.forEach(function(i){ if(/^(\([+-]\)|[CD]|[+-])$/.test(i.s)){ var alvo=null; it.forEach(function(j){ if(j!==i && Math.abs(j.y-i.y)<3 && j.xr<=i.x+2 && i.x-j.xr<26 && num(j.s) && (!alvo || j.xr>alvo.xr)) alvo=j; }); if(alvo){ alvo.s=alvo.s+i.s; i.s=''; } } });
      it.forEach(function(i){ if(/^[+-]$/.test(i.s)){ var alvo=null; it.forEach(function(j){ if(j!==i && Math.abs(j.y-i.y)<3 && j.x>=i.xr-1 && j.x-i.xr<20 && num(j.s)) alvo=j; }); if(alvo){ alvo.s=i.s+alvo.s; i.s=''; } } });
      it=it.filter(function(i){ return i.s!==''; });
      /* linhas por altura */
      it.sort(function(a,b){ return b.y-a.y || a.x-b.x; });
      var L=[]; it.forEach(function(i){ var l=L.length?L[L.length-1]:null; if(l && Math.abs(l.y-i.y)<2.6){ l.its.push(i); } else L.push({y:i.y, its:[i]}); });
      L.forEach(function(l){ l.its.sort(function(a,b){ return a.x-b.x; }); l.txt=l.its.map(function(i){ return i.s; }).join(' '); });
      /* cabecalho de colunas */
      L.forEach(function(l){
        var hd=l.its.filter(function(i){ return /^(data|dia|dt\.?|data mov\.?|data lan[c\u00e7]\.?)$/i.test(i.s); })[0];
        var hv=l.its.filter(function(i){ return /^(valor|cr[e\u00e9]dito|d[e\u00e9]bito|entradas?|sa[i\u00ed]das?)/i.test(i.s); });
        if(hd && hv.length){ var c={xData:hd.x, y:l.y, val:null, cred:null, deb:null, sal:null};
          l.its.forEach(function(i){ if(/^valor/i.test(i.s)) c.val=i.xr; else if(/^(cr[e\u00e9]dito|entradas?)/i.test(i.s)) c.cred=i.xr; else if(/^(d[e\u00e9]bito|sa[i\u00ed]das?)/i.test(i.s)) c.deb=i.xr; else if(/^saldo/i.test(i.s)) c.sal=i.xr; });
          col=c; l.head=true; }
      });
      /* acha o valor de cada linha */
      L.forEach(function(l){
        if(l.head) return;
        var d=dataInicio(l.txt);
        if(d && !ehPeriodo(l.txt)){ l.data=d; }
        if(/\bTOTAL DE ENTRADAS\b|^ENTRADAS$/.test(norm(l.txt))){ curSinal=1; l.total=true; }
        else if(/\bTOTAL DE SAIDAS\b|^SAIDAS$/.test(norm(l.txt))){ curSinal=-1; l.total=true; }
        var ms=[]; l.its.forEach(function(i){ var n=num(i.s); if(n) ms.push({n:n, i:i}); });
        if(!ms.length || l.total) return;
        var esc=null, sg=0;
        if(col && (col.val!==null || col.cred!==null || col.deb!==null)){
          ms.forEach(function(m){ var xr=m.i.xr, best=null, bd=45;
            [['val',col.val],['cred',col.cred],['deb',col.deb],['sal',col.sal]].forEach(function(c){ if(c[1]===null) return; var dd=Math.abs(xr-c[1]); if(dd<bd){ bd=dd; best=c[0]; } });
            if(best && best!=='sal' && (!esc)){ esc=m; sg=best==='deb'?-1:(best==='cred'?1:0); } });
        } else {
          var dir=ms.filter(function(m){ return m.i.x>150; });
          if(dir.length>=2) esc=dir[0]; else if(dir.length) esc=dir[0];
        }
        if(!esc) return;
        var v=esc.n.v;
        if(!esc.n.sinal){ if(sg) v=sg*Math.abs(v); else if(curSinal) v=curSinal*Math.abs(v); }
        l.valor=v; l.vi=esc.i;
      });
      /* textos de linhas sem valor vao para o lancamento mais perto (descricao em 2 ou 3 linhas) */
      var vals=L.filter(function(l){ return l.valor!==undefined; });
      var gap=9; for(var q=1;q<vals.length;q++){ var g=(vals[q-1].y-vals[q].y)/2; if(g>1 && g<gap) gap=Math.max(3,g); }
      L.forEach(function(l){ if(l.valor!==undefined || l.head || l.total || l.data) return; var best=null, bd=1e9; vals.forEach(function(v){ var dy=Math.abs(v.y-l.y); if(dy<bd){ bd=dy; best=v; } }); if(best && bd<=gap+0.6) (best.extra=best.extra||[]).push(l); });
      L.forEach(function(l){
        if(l.data) curDate=l.data;
        if(l.valor===undefined) return;
        if(!curDate){ ign++; return; }
        var partes=[l].concat(l.extra||[]);
        var tx=[]; partes.forEach(function(p){ p.its.forEach(function(i){ if(i===l.vi) return; if(num(i.s)) return; if(p===l && l.data && dataInicio(i.s)) return; if(p===l && l.data && tx.length===0 && /^\d{2}\/\d{2}\/\d{4}$/.test(i.s)) return; tx.push(i); }); });
        tx.sort(function(a,b){ return Math.abs(a.x-b.x)>6 ? a.x-b.x : b.y-a.y; });
        var memo=tx.map(function(i){ return i.s; }).join(' ').replace(/^\d{1,2} (de )?[A-Za-z\u00e7\u00c7]{3,9}\.? (de )?\d{4}\s*/i,'').replace(/\s+/g,' ').trim();
        linhas.push({d:curDate, ym:ymDe(curDate), v:r2(l.valor), m:memo.slice(0,140)});
      });
    });
    return {fonte:'PDF', meta:meta, linhas:linhas, semValor:ign};
  }

  /* ---- OFX -> linhas ---- */
  function lerOFXLinhas(txt){
    txt=String(txt||''); if(!/<OFX>|OFXHEADER/i.test(txt)) throw new Error('o arquivo n\u00e3o \u00e9 um OFX');
    function g(n,b){ var r=b.match(new RegExp('<'+n+'>\\s*([^<\\r\\n]*)','i')); return r ? r[1].trim() : ''; }
    function d8(s){ var m=String(s||'').match(/^(\d{4})(\d{2})(\d{2})/); return m ? (m[3]+'/'+m[2]+'/'+m[1]) : ''; }
    var linhas=[], re=/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi, m;
    while((m=re.exec(txt))){ var b=m[1]; var raw=String(g('TRNAMT',b)); var v=parseFloat(raw.indexOf(',')>-1 ? raw.replace(/\./g,'').replace(',','.') : raw);
      if(isNaN(v)) continue; var d=d8(g('DTPOSTED',b)); linhas.push({d:d, ym:ymDe(d), v:r2(v), m:(g('MEMO',b)||g('NAME',b)||'').slice(0,140), i:g('FITID',b).slice(0,60)}); }
    var banco=g('ORG',txt)||g('BANKID',txt)||'';
    var mapa={'341':'Ita\u00fa','237':'Bradesco','001':'Banco do Brasil','104':'Caixa','033':'Santander','077':'Inter','260':'Nubank','756':'Sicoob','748':'Sicredi','290':'PagBank','323':'Mercado Pago'};
    var bk=banco.replace(/^0+(?=\d{3})/,''); if(mapa[bk]) banco=mapa[bk]; else if(mapa[('000'+banco).slice(-3)]) banco=mapa[('000'+banco).slice(-3)];
    return {fonte:'OFX', meta:{banco:banco, conta:g('ACCTID',txt), agencia:g('BRANCHID',txt), ini:d8(g('DTSTART',txt)), fim:d8(g('DTEND',txt)), cnpj:'', titular:'', testado:true}, linhas:linhas, semValor:0};
  }

  /* identidade de cada linha (para nao somar duas vezes) */
  function comIds(linhas){
    var cont={};
    return linhas.map(function(l){
      var o={d:l.d, ym:l.ym||ymDe(l.d), v:l.v, m:l.m};
      if(l.i){ o.i='F'+l.i; return o; }
      var k=l.d+'|'+l.v.toFixed(2)+'|'+norm(l.m).replace(/[^A-Z0-9]/g,'').slice(0,40);
      cont[k]=(cont[k]||0)+1; o.i=k+'#'+cont[k]; return o;
    });
  }

  /* resumo no formato do extrato-resumo.js v2 */
  function resumoDe(linhas, meta, fonte, ini, fim){
    var ign={saldo:0, aplicEnt:0, aplicSai:0, rend:0, estornoEnt:0, estornoSai:0, emprest:0, n:0};
    var cred=0, deb=0, nc=0, nd=0, saidas=[], transf=[], rec=[];
    linhas.forEach(function(t){ var c=classe(t.m, t.v), v=t.v;
      if(c==='receita'){ cred+=v; nc++; rec.push(t); if(!/QR ?CODE|REDE|CIELO|STONE|GETNET|SIPAG|PAGSEGURO|MERCADO ?PAGO|SUMUP|SAFRAPAY|TON |VERO|^VENDAS/i.test(t.m) && /PIX|TED|DOC|TRANSF|DEP/i.test(t.m)) transf.push({d:t.d, v:r2(v), m:t.m.slice(0,90)}); }
      else if(c==='saida'){ deb+=-v; nd++; var dc=docDe(t.m); saidas.push({d:t.d, v:r2(-v), m:t.m.slice(0,90), doc:dc?dc.n:'', dt:dc?dc.tipo:''}); }
      else { ign.n++; if(c==='saldo') ign.saldo++; else if(c==='aplic'){ if(v>0) ign.aplicEnt+=v; else ign.aplicSai+=-v; } else if(c==='rend') ign.rend+=v;
        else if(c==='estorno'){ if(v>0) ign.estornoEnt+=v; else ign.estornoSai+=-v; } else if(c==='emprest') ign.emprest+=v; } });
    Object.keys(ign).forEach(function(k){ if(k!=='n' && k!=='saldo') ign[k]=r2(ign[k]); });
    var maiores=rec.slice().sort(function(a,b){ return b.v-a.v; }).slice(0,5).map(function(t){ return {data:t.d, valor:r2(t.v), memo:t.m.slice(0,90)}; });
    return { v:2, fonte:fonte, banco:meta.banco||'', inicio:ini||'', fim:fim||'', entradas:r2(cred), saidas:r2(deb), qtdEntradas:nc, qtdSaidas:nd, qtd:linhas.length,
             ignorados:ign, saidasLista:saidas.slice(0,400), creditosTransf:transf.slice(0,300), saldoFinal:null, maioresEntradas:maiores,
             lidoEm:new Date().toLocaleString('pt-BR'), x3:1 };
  }

  /* separa o arquivo lido em meses */
  function meses(lido){
    var L=comIds(lido.linhas), g={};
    L.forEach(function(l){ if(!l.ym) return; (g[l.ym]=g[l.ym]||[]).push(l); });
    var fi=dNum(lido.meta.ini), ff=dNum(lido.meta.fim);
    return Object.keys(g).sort().map(function(ym){
      var y=Number(ym.slice(0,4)), mo=Number(ym.slice(5,7));
      var primeiro=y*10000+mo*100+1, ultimo=y*10000+mo*100+new Date(y,mo,0).getDate();
      var ini='01/'+ym.slice(5,7)+'/'+y, fim=String(new Date(y,mo,0).getDate())+'/'+ym.slice(5,7)+'/'+y;
      var parcial=false;
      if(fi && fi>primeiro){ parcial=true; ini=lido.meta.ini; }
      if(ff && ff<ultimo){ parcial=true; fim=lido.meta.fim; }
      var r=resumoDe(g[ym], lido.meta, lido.fonte, ini, fim);
      return {ym:ym, linhas:g[ym], parcial:parcial, ini:ini, fim:fim, resumo:r};
    }).filter(function(m){ return m.resumo.qtdEntradas+m.resumo.qtdSaidas>0 || m.linhas.some(function(l){ return classe(l.m,l.v)!=='saldo'; }); });
  }
  function juntar(a, b){ var vis={}, out=[]; (a||[]).concat(b||[]).forEach(function(l){ if(!l || vis[l.i]) return; vis[l.i]=1; out.push(l); }); return out.sort(function(x,y){ return dNum(x.d)-dNum(y.d); }); }

  var CORE={lerPaginas:lerPaginas, lerOFXLinhas:lerOFXLinhas, comIds:comIds, resumoDe:resumoDe, meses:meses, juntar:juntar, classe:classeLocal, num:num, ymLabel:ymLabel};
  if(typeof module!=='undefined' && module.exports){ module.exports=CORE; }
  if(typeof document==='undefined') return;
  window.__EXT3__=CORE;

  /* ================= TELA ================= */
  var COL='extratos', PASTA='extratos/', MAXMB=25, LIMBD=700*1024, PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  function el(id){ return document.getElementById(id); }
  function db(){ try{ if(typeof fdb!=='undefined' && fdb) return fdb; if(window.firebase && firebase.apps && firebase.apps.length) return firebase.firestore(); }catch(e){} return null; }
  function st(){ try{ if(window.firebase && firebase.apps && firebase.apps.length && firebase.storage) return firebase.storage(); }catch(e){} return null; }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function moeda(v){ v=Number(v)||0; var s=Math.abs(v).toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.'); return (v<0?'-':'')+s; }
  function aviso(m,t){ try{ if(typeof notif==='function'){ notif(m,t||'success'); return; } }catch(e){} }
  function limpo(n){ return String(n||'x').replace(/[^\w.\-]+/g,'_').slice(0,80); }
  function idDoc(cli,ym){ return limpo(cli)+'__'+ym; }
  function pad(n){ return (n<10?'0':'')+n; }
  function agora(){ return new Date().toLocaleString('pt-BR'); }
  function mesmo(a,b){ return String(a||'').trim().toLowerCase()===String(b||'').trim().toLowerCase(); }
  function ehAdmin(){ try{ var u=firebase.auth().currentUser; if(!u) return false; if(typeof ADMIN_EMAIL!=='undefined' && ADMIN_EMAIL) return String(u.email||'').toLowerCase()===String(ADMIN_EMAIL).toLowerCase(); return false; }catch(e){ return false; } }
  function cliAtual(){ try{ return (typeof CURRENT_CLIENTE!=='undefined' && CURRENT_CLIENTE) ? CURRENT_CLIENTE : ''; }catch(e){ return ''; } }
  function inicio(){ try{ return localStorage.getItem('apExtratoInicio')||'2026-07'; }catch(e){ return '2026-07'; } }
  function ymAdd(ym, n){ var y=Number(ym.slice(0,4)), m=Number(ym.slice(5,7))-1+n; var d=new Date(y,m,1); return d.getFullYear()+'-'+pad(d.getMonth()+1); }
  function compAtual(){ var h=new Date(); return ymAdd(h.getFullYear()+'-'+pad(h.getMonth()+1), -1); }
  function prazoDe(ym){ var y=Number(ym.slice(0,4)), m=Number(ym.slice(5,7)); return new Date(y, m, 10, 23, 59, 59); }
  function prazoTxt(ym){ var d=prazoDe(ym); return pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear(); }
  function diasAtraso(ym){ return Math.max(0, Math.floor((new Date()-prazoDe(ym))/86400000)); }
  function mesNome(ym){ var m=Number(ym.slice(5,7))-1; return (MESES[m]||'')+'/'+ym.slice(0,4); }

  /* ---------- leitura do arquivo no navegador ---------- */
  var pdfjsP=null;
  function pdfjs(){
    if(window.pdfjsLib){ try{ if(!pdfjsLib.GlobalWorkerOptions.workerSrc) pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.js'; }catch(e){} return Promise.resolve(window.pdfjsLib); }
    if(pdfjsP) return pdfjsP;
    pdfjsP=new Promise(function(ok,err){ var s=document.createElement('script'); s.src=PDFJS+'pdf.min.js'; s.onload=function(){ try{ pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.js'; ok(pdfjsLib); }catch(e){ err(e); } }; s.onerror=function(){ pdfjsP=null; err(new Error('n\u00e3o consegui carregar o leitor de PDF')); }; document.head.appendChild(s); });
    return pdfjsP;
  }
  function buf(f){ return new Promise(function(ok,err){ var fr=new FileReader(); fr.onload=function(){ ok(fr.result); }; fr.onerror=function(){ err(new Error('n\u00e3o consegui ler o arquivo')); }; fr.readAsArrayBuffer(f); }); }
  function decod(b){ var t=''; try{ t=new TextDecoder('utf-8',{fatal:true}).decode(b); }catch(e){ try{ t=new TextDecoder('windows-1252').decode(b); }catch(e2){ t=''; } } return t; }
  async function lerArquivo(f){
    var b=await buf(f);
    if(/\.ofx$/i.test(f.name) || /OFXHEADER|<OFX>/i.test(decod(b.slice(0,400)))) return lerOFXLinhas(decod(b));
    if(!/\.pdf$/i.test(f.name)) throw new Error('mande o extrato em PDF ou OFX');
    var L=await pdfjs(); var pdf=await L.getDocument({data:new Uint8Array(b)}).promise; var pages=[];
    for(var p=1;p<=Math.min(pdf.numPages,80);p++){ var pg=await pdf.getPage(p), c=await pg.getTextContent();
      pages.push({items:c.items.map(function(i){ return {str:i.str, x:i.transform[4], y:i.transform[5], w:i.width}; })}); }
    return lerPaginas(pages);
  }

  /* ---------- dados ---------- */
  var ext=[], nomes=[], cad={}, socios={}, tLoad=0, carregando=false;
  async function carregar(forcar){
    var d=db(); if(!d || carregando) return; if(!forcar && tLoad && Date.now()-tLoad<30000) return;
    carregando=true;
    try{
      if(ehAdmin()){
        var s=await d.collection(COL).get(); var a=[]; s.forEach(function(x){ var o=x.data()||{}; o.id=x.id; a.push(o); }); ext=a;
        var set={}, c={};
        try{ var s2=await d.collection('clientes').get(); s2.forEach(function(x){ var o=x.data()||{}; var n=String(o.nome||'').trim(); if(!n) return; c[n.toLowerCase()]=o; if(!o.status || !/inativ|desativ|encerr|baix|cancel|suspens/i.test(String(o.status))) set[n]=1; }); }catch(e){}
        try{ var s3=await d.collection('usuarios').get(); s3.forEach(function(x){ var o=x.data()||{}; var n=String(o.clienteNome||'').trim(); if(n && n!=='Todos os Clientes' && !(c[n.toLowerCase()] && /inativ/i.test(String(c[n.toLowerCase()].status||'')))) set[n]=1; }); }catch(e){}
        try{ var s4=await d.collection('dados').get(); var so={}; s4.forEach(function(x){ var o=x.data()||{}; if(o.cliente && o.socio) so[String(o.cliente).trim().toLowerCase()]=1; }); socios=so; }catch(e){}
        cad=c; nomes=Object.keys(set).sort(function(x,y){ return x.localeCompare(y); });
        try{ if(window.__EXTRES__) await __EXTRES__.carregar(true); }catch(e){}
      } else if(cliAtual()){
        var s5=await d.collection(COL).where('cliente','==',cliAtual()).get(); var b=[]; s5.forEach(function(x){ var o=x.data()||{}; o.id=x.id; b.push(o); }); ext=b;
      }
      tLoad=Date.now();
    }catch(e){}
    carregando=false;
  }
  function acha(cli, ym){ for(var i=0;i<ext.length;i++){ if(mesmo(ext[i].cliente,cli) && ext[i].competencia===ym) return ext[i]; } return null; }
  function situacao(cli, ym){
    var r=acha(cli,ym); if(r) return r.semMovimento ? 'sm' : 'ok';
    if(ym<inicio()) return 'na';
    if(ym>compAtual()) return 'fu';
    return new Date()>prazoDe(ym) ? 'at' : 'pd';
  }

  /* ---------- como cada mes do arquivo entra ---------- */
  function planejar(cli, lista){
    return lista.map(function(m){
      var ja=acha(cli, m.ym), p={m:m, ja:ja, modo:'novo', marcado:true, novas:m.linhas.length, txt:'novo'};
      if(ja && ja.semMovimento){ var temMov=(m.resumo.qtdEntradas+m.resumo.qtdSaidas)>0; p.modo='substituir'; p.marcado=temMov; p.txt=temMov?'estava "sem movimento", mas o extrato tem lan\u00e7amentos \u2014 substitui':'estava "sem movimento" \u2014 substituir?'; }
      else if(ja && Array.isArray(ja.linhas) && ja.linhas.length){
        var tem={}; ja.linhas.forEach(function(l){ tem[l.i]=1; });
        var novas=m.linhas.filter(function(l){ return !tem[l.i]; }).length; p.novas=novas;
        if(!novas){ p.modo='igual'; p.marcado=false; p.txt='j\u00e1 existe igual \u2014 n\u00e3o soma de novo'; }
        else if(novas===m.linhas.length){ p.modo='substituir'; p.marcado=false; p.txt='j\u00e1 existe outro extrato deste m\u00eas \u2014 substituir?'; }
        else { p.modo='juntar'; p.txt='junta '+novas+' lan\u00e7amento(s) novo(s) ao que j\u00e1 existe'; }
      } else if(ja && !ja.resumo && !ja.arquivoUrl && !ja.arquivoData){ p.modo='substituir'; p.marcado=true; p.txt='estava marcado como entregue \u2014 completa com este extrato'; }
      else if(ja){ p.modo='substituir'; p.marcado=false; p.txt='j\u00e1 existe extrato ('+(ja.resumo&&ja.resumo.fonte?ja.resumo.fonte:'arquivo')+') \u2014 substituir?'; }
      if(m.parcial) p.txt+=' \u00b7 m\u00eas parcial ('+m.ini+' a '+m.fim+')';
      return p;
    });
  }

  function subir(ref, file, prog){
    return new Promise(function(ok,err){ var pronto=false; var rel=setTimeout(function(){ if(pronto) return; pronto=true; err(new Error('o envio n\u00e3o respondeu')); },90000);
      var task=ref.put(file,{contentType:file.type||'application/octet-stream'});
      task.on('state_changed', function(sn){ if(prog && sn.totalBytes) prog(Math.round(sn.bytesTransferred/sn.totalBytes*100)); },
        function(e){ if(pronto) return; pronto=true; clearTimeout(rel); err(e); },
        function(){ ref.getDownloadURL().then(function(u){ if(pronto) return; pronto=true; clearTimeout(rel); ok(u); }).catch(function(e){ if(pronto) return; pronto=true; clearTimeout(rel); err(e); }); }); });
  }
  function b64(file){ return new Promise(function(ok,err){ var fr=new FileReader(); fr.onload=function(){ ok(fr.result); }; fr.onerror=function(){ err(new Error('n\u00e3o consegui ler o arquivo')); }; fr.readAsDataURL(file); }); }

  /* grava os meses escolhidos; sem leitura (PDF nao lido) grava so o arquivo no mes informado */
  async function salvar(cli, file, lido, planos, origem, ymManual, prog){
    var d=db(); if(!d) throw new Error('sem conex\u00e3o com a nuvem');
    if(file.size>MAXMB*1024*1024) throw new Error('arquivo muito grande (m\u00e1ximo '+MAXMB+' MB)');
    var esc0=planos ? planos.filter(function(p){ return p.marcado; }) : [];
    if(planos && !esc0.length) throw new Error('nenhum m\u00eas marcado para salvar');
    var ts=Date.now(), lote='L'+ts, primeiro=esc0.length ? esc0[0].m.ym : ymManual;
    var url='', data='', path='', s=st();
    if(s){ try{ path=PASTA+limpo(cli)+'/'+primeiro+'/'+ts+'_'+limpo(file.name); url=await subir(s.ref(path), file, prog); }catch(e){ url=''; path=''; } }
    if(!url){ if(file.size>LIMBD) throw new Error('n\u00e3o consegui usar o armazenamento e o arquivo passa de 700 KB'); data=await b64(file); }
    var base={cliente:cli, semMovimento:false, situacao:'ok', arquivoNome:file.name, tamanho:file.size, origem:origem,
      enviadoEm:agora(), ts:ts, arquivoUrl:url, arquivoData:data, arquivoPath:'', arquivoPathX3:path, loteId:lote};
    if(origem==='escritorio'){ base.conferidoEm=agora(); }
    var feitos=[];
    if(!planos){
      var o0=Object.assign({}, base, {competencia:ymManual, prazo:prazoTxt(ymManual), avisos:['PDF sem leitura autom\u00e1tica \u2014 confira os valores']});
      await d.collection(COL).doc(idDoc(cli,ymManual)).set(o0,{merge:true}); feitos.push(ymManual);
    } else {
      var avisos=[];
      if(lido.meta && lido.meta.cnpj && cad[String(cli).trim().toLowerCase()]){ var cc=String(cad[String(cli).trim().toLowerCase()].cnpj||'').replace(/\D/g,''); if(cc && cc!==lido.meta.cnpj) avisos.push('CNPJ do extrato ('+lido.meta.cnpj+') diferente do cadastro'); }
      if(lido.meta && !lido.meta.testado && lido.fonte==='PDF') avisos.push('Banco '+(lido.meta.banco||'n\u00e3o identificado')+' ainda n\u00e3o testado no leitor de PDF \u2014 confira os valores');
      for(var i=0;i<esc0.length;i++){
        var p=esc0[i], m=p.m, linhas=m.linhas;
        if(p.modo==='juntar' && p.ja && p.ja.linhas) linhas=juntar(p.ja.linhas, m.linhas);
        var r=(p.modo==='juntar') ? resumoDe(linhas, lido.meta, lido.fonte, linhas.length?linhas[0].d:m.ini, linhas.length?linhas[linhas.length-1].d:m.fim) : m.resumo;
        var av=avisos.slice(); if(m.parcial && p.modo!=='juntar') av.push('M\u00eas parcial no arquivo ('+m.ini+' a '+m.fim+')'); if(p.modo==='juntar') av.push('M\u00eas juntado de mais de um arquivo');
        var o=Object.assign({}, base, {competencia:m.ym, prazo:prazoTxt(m.ym), multiMes:esc0.length>1||planos.length>1, periodoArquivo:(lido.meta.ini||'')+(lido.meta.fim?' a '+lido.meta.fim:''),
          banco:lido.meta.banco||'', contaArquivo:lido.meta.conta||'', linhas:linhas.slice(0,2500).map(function(l){ return {d:l.d, v:l.v, m:l.m, i:l.i}; }), resumo:r, avisos:av});
        if(lido.fonte==='OFX') o.ofx={conta:lido.meta.conta||'', banco:lido.meta.banco||'', ids:linhas.map(function(l){ return String(l.i).replace(/^F/,''); }).slice(0,2500), lidoEm:agora(), ver:'x3'};
        if(p.modo==='juntar' && p.ja){ o.arquivos=(p.ja.arquivos||[{nome:p.ja.arquivoNome||'', url:p.ja.arquivoUrl||''}]).concat([{nome:file.name, url:url}]).slice(-6); }
        if(origem!=='escritorio' && p.ja && p.ja.conferidoEm){ o.conferidoEm=null; }
        await d.collection(COL).doc(idDoc(cli,m.ym)).set(o,{merge:true}); feitos.push(m.ym);
      }
    }
    tLoad=0; await carregar(true);
    try{ var bt=el('ex-recarrega'); if(bt) bt.click(); }catch(e){}
    return feitos;
  }

  /* ---------- CSS ---------- */
  function css(){
    if(el('x3-css')) return; var s=document.createElement('style'); s.id='x3-css';
    s.textContent=[
      '#x3-root{margin-bottom:14px}',
      '.x3-card{background:var(--card,#fff);border:1px solid var(--border,#dfe6f2);border-radius:14px;padding:14px;margin-bottom:12px}',
      '.x3-hdr{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}',
      '.x3-hdr h3{margin:0;font-size:18px}',
      '.x3-mes{display:flex;align-items:center;gap:8px;font-weight:700}',
      '.x3-mes button{border:1px solid var(--border,#dfe6f2);background:transparent;color:inherit;border-radius:8px;width:32px;height:32px;cursor:pointer}',
      '.x3-bt{border:0;border-radius:9px;padding:8px 12px;font-weight:700;font-size:12.5px;cursor:pointer;background:rgba(21,101,192,.12);color:#1565c0}',
      '.x3-bt.az{background:#0b3d91;color:#fff}.x3-bt.vd{background:rgba(27,138,75,.14);color:#1b8a4b}.x3-bt.vm{background:rgba(198,40,40,.12);color:#c62828}',
      '.x3-bt:disabled{opacity:.55;cursor:default}',
      '.x3-pl{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:12px}',
      '.x3-pl div{border-radius:12px;padding:11px;border:1px solid var(--border,#dfe6f2)}.x3-pl b{display:block;font-size:23px}.x3-pl span{font-size:12px;opacity:.75}',
      '.x3-pl .v{background:rgba(27,138,75,.10)}.x3-pl .v b{color:#1b8a4b}.x3-pl .a{background:rgba(201,138,0,.10)}.x3-pl .a b{color:#c98a00}.x3-pl .r{background:rgba(198,40,40,.09)}.x3-pl .r b{color:#c62828}.x3-pl .c b{opacity:.8}',
      '.x3-bar{height:9px;background:rgba(0,0,0,.08);border-radius:9px;margin-top:11px;overflow:hidden}.x3-bar i{display:block;height:100%;background:linear-gradient(90deg,#1b8a4b,#43b36f)}',
      '.x3-sm{font-size:12px;opacity:.75}',
      '.x3-g2{display:grid;grid-template-columns:1.25fr .75fr;gap:12px}',
      '.x3-it{display:flex;align-items:center;justify-content:space-between;gap:8px;border:1px solid var(--border,#dfe6f2);border-radius:11px;padding:10px 11px;margin-top:8px;flex-wrap:wrap}',
      '.x3-it .t{font-weight:700;font-size:13.5px}.x3-bts{display:flex;gap:6px;flex-wrap:wrap}',
      '.x3-ch{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;border-radius:20px;padding:3px 9px;background:rgba(21,101,192,.10);color:#1565c0;font-weight:700;margin:4px 4px 0 0}',
      '.x3-ch.v{background:rgba(27,138,75,.12);color:#1b8a4b}.x3-ch.a{background:rgba(201,138,0,.14);color:#8a6100}.x3-ch.r{background:rgba(198,40,40,.10);color:#c62828}.x3-ch.c{background:rgba(0,0,0,.07);color:inherit}',
      '.x3-ch button{border:0;background:transparent;cursor:pointer;font-size:11px;padding:0 0 0 3px;color:inherit}',
      '.x3-tb{width:100%;border-collapse:collapse;font-size:12.5px}.x3-tb th,.x3-tb td{padding:7px 6px;border-bottom:1px solid var(--border,#eef1f6);text-align:right;white-space:nowrap}',
      '.x3-tb td:last-child{white-space:normal}.x3-tb th{font-size:11.5px;opacity:.75}.x3-tb th:first-child,.x3-tb td:first-child{text-align:left;white-space:normal}.x3-tb .rec{font-weight:800;color:#1b8a4b}.x3-tb .ret{color:#7c3aed}',
      '.x3-rol{overflow-x:auto}',
      '#x3-grade{margin-top:6px}#x3-grade>summary{cursor:pointer;font-weight:800;padding:12px;border:1px solid var(--border,#dfe6f2);border-radius:14px;list-style:none}',
      '#pp-extratos #ex-kpis{display:none}',
      '#x3-modal{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:99990;display:flex;align-items:flex-start;justify-content:center;padding:24px 10px;overflow:auto}',
      '#x3-modal .cx{background:var(--card,#fff);color:inherit;border-radius:16px;max-width:880px;width:100%;box-shadow:0 12px 34px rgba(0,0,0,.25);overflow:hidden}',
      '#x3-modal .mh{background:#1565c0;color:#fff;padding:12px 15px;display:flex;justify-content:space-between;align-items:center;font-weight:800}',
      '#x3-modal .mh button{background:transparent;border:0;color:#fff;font-size:18px;cursor:pointer}',
      '#x3-modal .mb{padding:15px}',
      '.x3-inf{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:10px 0}.x3-inf div{background:rgba(21,101,192,.08);border-radius:10px;padding:7px 9px;font-size:11.5px}.x3-inf b{display:block;font-size:13px;color:#1565c0;word-break:break-word}',
      '.x3-al{border-radius:10px;padding:9px 11px;margin:8px 0;font-size:12.5px;background:rgba(201,138,0,.12)}.x3-al.r{background:rgba(198,40,40,.10)}.x3-al.v{background:rgba(27,138,75,.12)}',
      '.x3-fg{display:flex;flex-direction:column;gap:5px;margin:8px 0}.x3-fg label{font-size:12px;font-weight:700}.x3-fg select,.x3-fg input{padding:8px;border-radius:9px;border:1px solid var(--border,#dfe6f2);background:transparent;color:inherit}',
      '#x3-cli .x3-send{display:block;width:100%;background:#0b3d91;color:#fff;border:0;border-radius:14px;padding:15px;text-align:center;cursor:pointer}',
      '#x3-cli .x3-send b{display:block;font-size:15.5px}#x3-cli .x3-send span{font-size:12px;opacity:.85}',
      '#x3-cli .x3-mr{display:flex;justify-content:space-between;align-items:center;gap:8px;border:1px solid var(--border,#dfe6f2);border-radius:11px;padding:9px 10px;margin-top:7px;font-size:13px}',
      '#sec-extratos #ext-file,#sec-extratos #ext-env{display:none!important}',
      '@media(max-width:860px){.x3-g2,.x3-pl,.x3-inf{grid-template-columns:1fr 1fr}.x3-g2{grid-template-columns:1fr}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ---------- janela ---------- */
  function fechar(){ var m=el('x3-modal'); if(m) m.remove(); }
  function janela(titulo, html){
    fechar(); var m=document.createElement('div'); m.id='x3-modal';
    m.innerHTML='<div class="cx"><div class="mh"><span>'+titulo+'</span><button id="x3-mx">\u2716</button></div><div class="mb" id="x3-mb">'+html+'</div></div>';
    document.body.appendChild(m);
    el('x3-mx').onclick=fechar; m.addEventListener('click', function(e){ if(e.target===m) fechar(); });
    return el('x3-mb');
  }

  /* tabela dos meses lidos (usada no painel e no cliente) */
  function tabelaPlanos(planos, admin){
    var h='<div class="x3-rol"><table class="x3-tb"><tr><th>Salvar</th><th>M\u00eas</th><th>Lan\u00e7.</th><th>Entradas</th><th>Sa\u00eddas</th>'+(admin?'<th>Fora da receita</th>':'')+'<th style="text-align:left">Situa\u00e7\u00e3o</th></tr>';
    planos.forEach(function(p,ix){ var r=p.m.resumo, ig=r.ignorados||{};
      var fora=r2((ig.aplicEnt||0)+(ig.rend||0)+(ig.estornoEnt||0)+(ig.emprest||0));
      h+='<tr><td><input type="checkbox" data-x3p="'+ix+'"'+(p.marcado?' checked':'')+(p.modo==='igual'?' disabled':'')+'></td><td><b>'+ymLabel(p.m.ym)+'</b></td><td>'+p.m.linhas.length+'</td><td>'+moeda(r.entradas)+'</td><td>'+moeda(r.saidas)+'</td>'+(admin?'<td>'+(fora?moeda(fora):'\u2014')+'</td>':'')+'<td style="text-align:left"><span class="x3-ch '+(p.modo==='novo'?'v':(p.modo==='igual'?'c':'a'))+'">'+esc(p.txt)+'</span></td></tr>'; });
    return h+'</table></div>';
  }
  function ligarPlanos(box, planos, onChange){
    [].slice.call(box.querySelectorAll('[data-x3p]')).forEach(function(c){ c.onchange=function(){ planos[Number(c.getAttribute('data-x3p'))].marcado=c.checked; if(onChange) onChange(); }; });
  }

  /* ---------- painel: anexar ---------- */
  function abrirAnexar(cliPre){
    var opts='<option value="">\u2014 escolha o cliente \u2014</option>'+nomes.map(function(n){ return '<option'+(mesmo(n,cliPre)?' selected':'')+'>'+esc(n)+'</option>'; }).join('');
    var mb=janela('\ud83d\udcce Anexar extrato (PDF ou OFX)',
      '<div class="x3-fg"><label>Cliente</label><select id="x3-acli">'+opts+'</select></div>'
      +'<div class="x3-fg"><label>Arquivo do extrato \u2014 PDF ou OFX, pode ter v\u00e1rios meses</label><input id="x3-afile" type="file" accept=".pdf,.ofx,.PDF,.OFX"></div>'
      +'<div id="x3-ares" class="x3-sm">Escolha o cliente e o arquivo. O app l\u00ea, separa os meses e mostra antes de salvar.</div>');
    var fi=el('x3-afile'), sc=el('x3-acli');
    function go(){ var f=fi.files&&fi.files[0]; if(!f) return; if(!sc.value){ el('x3-ares').innerHTML='<div class="x3-al">Escolha o cliente primeiro.</div>'; return; } mostrarLeitura(sc.value, f, el('x3-ares'), 'escritorio'); }
    fi.onchange=go; sc.onchange=go;
  }

  async function mostrarLeitura(cli, f, box, origem){
    box.innerHTML='<div class="x3-sm">\u23f3 Lendo '+esc(f.name)+'...</div>';
    var lido=null;
    try{ lido=await lerArquivo(f); }catch(e){ lido={fonte:'PDF', meta:{}, linhas:[], erro:(e&&e.message?e.message:String(e))}; }
    var admin=origem==='escritorio';
    if(!lido.linhas.length){
      var opt=''; for(var k=0;k<14;k++){ var y=ymAdd(compAtual(), -k); opt+='<option value="'+y+'">'+ymLabel(y)+'</option>'; }
      box.innerHTML='<div class="x3-al r">N\u00e3o consegui ler os lan\u00e7amentos deste arquivo'+(lido.erro?(' ('+esc(lido.erro)+')'):'')+'. '+(admin?'O banco ainda n\u00e3o \u00e9 lido pelo app ou o PDF \u00e9 uma imagem.':'')+' Voc\u00ea pode salvar o arquivo em um m\u00eas:</div>'
        +'<div class="x3-fg"><label>M\u00eas do extrato</label><select id="x3-ym">'+opt+'</select></div>'
        +'<div style="text-align:right"><button class="x3-bt az" id="x3-salva1">\ud83d\udcbe '+(admin?'Salvar':'Enviar')+' o arquivo</button></div>';
      el('x3-salva1').onclick=async function(){ var b=this; b.disabled=true; b.textContent='\u23f3 Enviando...';
        try{ var ym=el('x3-ym').value; await salvar(cli, f, null, null, origem, ym); aviso('\ud83d\udcbe Extrato de '+cli+' salvo em '+ymLabel(ym)+'.'); if(admin){ fechar(); render(true); } else telaCli(true, [ym]); }
        catch(e){ aviso('Erro: '+(e&&e.message?e.message:e),'warn'); b.disabled=false; b.textContent='\ud83d\udcbe Salvar o arquivo'; } };
      return;
    }
    await carregar(true);
    var lista=meses(lido), planos=planejar(cli, lista), M=lido.meta||{};
    var cc=cad[String(cli).trim().toLowerCase()], ccn=cc?String(cc.cnpj||'').replace(/\D/g,''):'';
    var h='';
    if(admin) h+='<div class="x3-inf"><div>Banco<b>'+esc(M.banco||'n\u00e3o identificado')+'</b></div><div>Titular<b>'+esc(M.titular||'\u2014')+'</b></div><div>Conta<b>'+esc((M.agencia?'Ag. '+M.agencia+' \u00b7 ':'')+(M.conta||'\u2014'))+'</b></div><div>Per\u00edodo no arquivo<b>'+esc(M.ini&&M.fim?(M.ini+' a '+M.fim):'\u2014')+'</b></div></div>';
    if(admin && M.cnpj && ccn && ccn!==M.cnpj) h+='<div class="x3-al r">\u26a0\ufe0f O CNPJ do extrato ('+esc(M.cnpj)+') \u00e9 diferente do cadastro de '+esc(cli)+' ('+esc(ccn)+'). Confira se \u00e9 o cliente certo.</div>';
    if(admin && lido.fonte==='PDF' && !M.testado) h+='<div class="x3-al">Banco ainda n\u00e3o testado no leitor de PDF \u2014 confira os totais com o extrato antes de salvar.</div>';
    h+='<div class="x3-sm" style="margin-bottom:6px">O app separou '+lista.length+' m\u00eas(es). '+(admin?'Linhas de saldo, aplica\u00e7\u00e3o/resgate autom\u00e1tico, rendimentos e estornos ficam fora da receita. A retirada do s\u00f3cio \u00e9 separada pelo nome em Dados Cadastrais.':'')+'</div>';
    h+=tabelaPlanos(planos, admin);
    h+='<div id="x3-lin" style="display:none;max-height:260px;overflow:auto;margin-top:8px"></div>';
    h+='<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap">'+(admin?'<label class="x3-sm" style="display:flex;align-items:center;gap:5px;margin-right:auto"><input type="checkbox" id="x3-lanc" checked> \ud83d\udcc8 Lan\u00e7ar no faturamento (n\u00e3o troca o que veio das notas ou foi lan\u00e7ado \u00e0 m\u00e3o)</label><button class="x3-bt" id="x3-verl">Ver lan\u00e7amentos</button>':'')+'<button class="x3-bt az" id="x3-salva"></button></div><div id="x3-prog" class="x3-sm"></div>';
    box.innerHTML=h;
    function rot(){ var n=planos.filter(function(p){ return p.marcado; }).length; var b=el('x3-salva'); if(b){ b.textContent=(admin?'\ud83d\udcbe Salvar ':'\ud83d\udce4 Enviar ')+n+' m\u00eas(es)'; b.disabled=!n; } }
    ligarPlanos(box, planos, rot); rot();
    var vl=el('x3-verl'); if(vl) vl.onclick=function(){ var L=el('x3-lin'); if(L.style.display==='none'){ var t='<table class="x3-tb"><tr><th>Data</th><th style="text-align:left">Descri\u00e7\u00e3o</th><th>Valor</th><th style="text-align:left">Tipo</th></tr>'; lista.forEach(function(m){ m.linhas.slice(0,400).forEach(function(l){ t+='<tr><td style="text-align:left">'+esc(l.d)+'</td><td style="text-align:left;white-space:normal">'+esc(l.m)+'</td><td>'+moeda(l.v)+'</td><td style="text-align:left">'+classe(l.m,l.v)+'</td></tr>'; }); }); L.innerHTML=t+'</table>'; L.style.display='block'; } else L.style.display='none'; };
    el('x3-salva').onclick=async function(){ var b=this; b.disabled=true; b.textContent='\u23f3 Salvando...';
      try{ var lanc=admin && el('x3-lanc') && el('x3-lanc').checked;
        var feitos=await salvar(cli, f, lido, planos, origem, null, function(p){ var g=el('x3-prog'); if(g) g.textContent='Enviando arquivo... '+p+'%'; });
        aviso((admin?'\ud83d\udcbe Salvo':'\ud83d\udce4 Enviado')+': '+feitos.map(ymLabel).join(', ')+' ('+cli+').');
        if(lanc){ var rl=await lancarVarios(feitos.map(function(ym){ return acha(cli, ym); })); aviso(msgLanc(rl), rl.pulados.length?'info':'success'); }
        if(admin){ fechar(); render(true); } else telaCli(true, feitos); }
      catch(e){ aviso('Erro: '+(e&&e.message?e.message:e),'warn'); rot(); } };
  }

  /* ---------- painel: conferir o que o cliente mandou ---------- */
  function abrirLote(regs){
    var cli=regs[0].cliente;
    var h='<div class="x3-sm">'+esc(cli)+' \u00b7 '+esc(regs[0].arquivoNome||'')+' \u00b7 enviado em '+esc(regs[0].enviadoEm||'')+'</div>';
    h+='<div class="x3-rol"><table class="x3-tb"><tr><th>M\u00eas</th><th>Entradas</th><th>Sa\u00eddas</th><th>Retirada do s\u00f3cio</th><th>Receita</th><th>Despesa</th><th></th></tr>';
    regs.forEach(function(o){ var r=o.resumo, C=contas(o);
      h+='<tr><td><b>'+ymLabel(o.competencia)+'</b>'+((o.avisos||[]).length?'<br><span class="x3-sm">\u26a0 '+esc(o.avisos.join(' \u00b7 '))+'</span>':'')+'</td>'
        +(r?('<td>'+moeda(r.entradas)+'</td><td>'+moeda(r.saidas)+'</td><td class="ret">'+(C?moeda(C.G.socio||0):'\u2014')+'</td><td class="rec">'+(C?moeda(C.receita):'\u2014')+'</td><td>'+(C?moeda(C.despesa):'\u2014')+'</td>'):'<td colspan="5" style="text-align:left">'+(o.semMovimento?'\u2205 sem movimento':'arquivo sem leitura autom\u00e1tica')+'</td>')
        +'<td>'+((o.arquivoUrl||o.arquivoData)?'<a class="x3-bt" href="'+esc(o.arquivoUrl||o.arquivoData)+'" target="_blank" rel="noopener">\ud83d\udc41\ufe0f Arquivo</a>':'')+'</td></tr>'; });
    h+='</table></div><div style="text-align:right;margin-top:12px;display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"><button class="x3-bt" id="x3-conf">\u2714 Conferido</button><button class="x3-bt vd" id="x3-confl">\u2714 Conferido e lan\u00e7ar no faturamento</button></div>';
    janela('\ud83d\udd0e Extrato enviado pelo cliente', h);
    async function conferir(lancar){ var d=db(); if(!d) return;
      try{ for(var i=0;i<regs.length;i++){ await d.collection(COL).doc(regs[i].id).set({conferidoEm:agora()},{merge:true}); }
        if(lancar){ var rl=await lancarVarios(regs); aviso(msgLanc(rl), rl.pulados.length?'info':'success'); } else aviso('\u2714 Conferido.');
        fechar(); tLoad=0; await carregar(true); render(true); }catch(e){ aviso('Erro: '+(e&&e.message?e.message:e),'warn'); } }
    el('x3-conf').onclick=function(){ this.disabled=true; conferir(false); };
    el('x3-confl').onclick=function(){ this.disabled=true; conferir(true); };
  }

  /* lanca no Controle de Faturamento os meses lidos; nunca troca lancamento das notas ou feito a mao */
  var lancando=false;
  async function lancarVarios(regs){
    var d=db(), res={feitos:[], pulados:[]}; if(!d) return res;
    if(lancando){ res.ocupado=true; return res; } lancando=true;
    try{
    try{ if(window.__EXTRES__) await __EXTRES__.carregar(true); }catch(e){}
    var fat={}; try{ fat=__EXTRES__.estado().fat||{}; }catch(e){}
    for(var i=0;i<regs.length;i++){ var o=regs[i]; if(!o || !o.resumo || !o.resumo.v || o.semMovimento) continue;
      var k=String(o.cliente||'').trim().toLowerCase()+'|'+o.competencia, ja=fat[k];
      /* confere no banco na hora (evita lancamento em dobro com toque duplo ou dois aparelhos) */
      try{ var qs=await d.collection('faturamento').where('cliente','==',o.cliente).get(); qs.forEach(function(x){ var y=x.data()||{}; if(y.mesRef===o.competencia && !ja){ ja=y; ja.id=x.id; } }); }catch(e){}
      if(ja && (ja.auto==='notas' || !/extrato/i.test(String(ja.obs||'')))){ res.pulados.push({o:o, por:ja.auto==='notas'?'notas':'\u00e0 m\u00e3o'}); continue; }
      var C=contas(o), r=o.resumo; var rec=C?C.receita:r.entradas, desp=C?C.despesa:r.saidas, G=C?C.G:{};
      var reg=String((cad[String(o.cliente).trim().toLowerCase()]||{}).regime||'');
      var dados={cliente:o.cliente, tipo:/mei/i.test(reg)?'MEI':'ME', mesRef:o.competencia, faturamento:rec, despesa:desp,
        obs:'Pelo extrato '+(r.fonte||'')+' ('+(r.banco||'banco')+', '+(r.inicio||'')+' a '+(r.fim||'')+'): recebimentos reais, sem saldos nem aplica\u00e7\u00f5es'+(C&&C.aporte?('; fora '+moeda(C.aporte)+' recebidos do s\u00f3cio'):'')+(G&&G.socio?('; fora '+moeda(G.socio)+' de retirada do s\u00f3cio'):'')+'. Lan\u00e7ado em '+agora()};
      try{ if(ja && ja.id) await d.collection('faturamento').doc(String(ja.id)).set(dados,{merge:true}); else await d.collection('faturamento').add(dados); res.feitos.push(o); }catch(e){ res.pulados.push({o:o, por:'erro'}); }
    }
    try{ if(window.__EXTRES__) await __EXTRES__.carregar(true); }catch(e){}
    try{ if(typeof carregarFaturamento==='function') carregarFaturamento(); }catch(e){}
    } finally { lancando=false; }
    return res;
  }
  function msgLanc(res){ if(res.ocupado) return '\u23f3 J\u00e1 est\u00e1 lan\u00e7ando \u2014 aguarde terminar.'; var t='\ud83d\udcc8 Faturamento: '+res.feitos.length+' m\u00eas(es) lan\u00e7ado(s)'; if(res.pulados.length) t+=' \u00b7 '+res.pulados.length+' mantido(s) (j\u00e1 lan\u00e7ado pelas notas ou \u00e0 m\u00e3o: '+res.pulados.map(function(p){ return ymLabel(p.o.competencia); }).join(', ')+')'; return t; }
  function contas(o){ try{ if(o && o.resumo && o.resumo.v && window.__EXTRES__ && __EXTRES__.contas) return __EXTRES__.contas(o.resumo, o.cliente); }catch(e){} return null; }
  function fatDe(o){ try{ var f=__EXTRES__.estado().fat; return f[String(o.cliente||'').trim().toLowerCase()+'|'+o.competencia]||null; }catch(e){ return null; } }
  function ocultos(){ try{ return JSON.parse(localStorage.getItem('x3-ocultos')||'{}'); }catch(e){ return {}; } }
  function ocultar(k){ var o=ocultos(); o[k]=1; try{ localStorage.setItem('x3-ocultos', JSON.stringify(o)); }catch(e){} }

  async function cobrarCli(cli, yms){
    var d=db(); if(!d) return;
    try{
      await d.collection('urgencias').add({ titulo:'\ud83c\udfe6 Extrato banc\u00e1rio pendente', msg:'Ol\u00e1! Ainda n\u00e3o recebemos o seu extrato banc\u00e1rio de '+yms.map(mesNome).join(', ')+'. Envie pelo app em "\ud83c\udfe6 Meus Extratos" (PDF ou OFX \u2014 pode mandar v\u00e1rios meses num arquivo s\u00f3). Se n\u00e3o houve movimento, toque em "N\u00e3o tive movimento". APARAT Contabilidade.', prio:'Alta', dest:cli, data:new Date().toLocaleDateString('pt-BR') });
      aviso('\ud83d\udcf2 Cobran\u00e7a enviada para '+cli+'.');
    }catch(e){ aviso('Erro ao cobrar: '+(e&&e.message?e.message:e),'warn'); }
  }
  async function semMov(cli, ym){
    if(!confirm('Marcar '+cli+' \u2014 '+ymLabel(ym)+' como SEM MOVIMENTO?')) return;
    var d=db(); if(!d) return;
    try{ await d.collection(COL).doc(idDoc(cli,ym)).set({cliente:cli, competencia:ym, semMovimento:true, situacao:'sm', origem:'escritorio', enviadoEm:agora(), ts:Date.now(), prazo:prazoTxt(ym), conferidoEm:agora()},{merge:true});
      aviso('\u2205 '+cli+': '+ymLabel(ym)+' sem movimento.'); tLoad=0; await carregar(true); try{ var bt=el('ex-recarrega'); if(bt) bt.click(); }catch(e){} render(true); }
    catch(e){ aviso('Erro: '+(e&&e.message?e.message:e),'warn'); }
  }

  /* ---------- painel: desenho ---------- */
  var cpSel=null, sigAnt='';
  function montar(){
    var pg=el('pp-extratos'); if(!pg) return null;
    var root=el('x3-root');
    if(!root){
      css();
      var det=document.createElement('details'); det.id='x3-grade';
      det.innerHTML='<summary>\ud83d\udcc5 Grade do ano (cliente \u00d7 m\u00eas) <span class="x3-sm">\u2014 clique para abrir: ver, trocar, excluir e cobrar m\u00eas a m\u00eas</span></summary><div id="x3-gbox" style="padding-top:10px"></div>';
      var gb=det.querySelector('#x3-gbox');
      while(pg.firstChild){ gb.appendChild(pg.firstChild); }
      root=document.createElement('div'); root.id='x3-root';
      pg.appendChild(root); pg.appendChild(det);
    }
    return root;
  }
  function render(forcar){
    var root=montar(); if(!root) return;
    if(!cpSel) cpSel=compAtual();
    var cp=cpSel, hoje=compAtual();
    var sit={ok:[], sm:[], pd:[], at:[]};
    nomes.forEach(function(n){ var s=situacao(n,cp); if(sit[s]) sit[s].push(n); });
    /* atrasos de todos os meses desde o inicio */
    var atr=[];
    nomes.forEach(function(n){ var ms=[]; for(var y=inicio(); y<=hoje; y=ymAdd(y,1)){ if(situacao(n,y)==='at') ms.push(y); } if(ms.length) atr.push({cli:n, ms:ms}); });
    atr.sort(function(a,b){ return diasAtraso(b.ms[0])-diasAtraso(a.ms[0]); });
    /* chegou do cliente */
    var pend=ext.filter(function(o){ return o.origem==='cliente' && !o.conferidoEm && o.competencia>=inicio(); });
    var lotes={}; pend.forEach(function(o){ var k=o.loteId||o.id; (lotes[k]=lotes[k]||[]).push(o); });
    var lotesArr=Object.keys(lotes).map(function(k){ return lotes[k].sort(function(a,b){ return a.competencia.localeCompare(b.competencia); }); }).sort(function(a,b){ return (b[0].ts||0)-(a[0].ts||0); });
    var doMes=ext.filter(function(o){ return o.competencia===cp; });
    var sig=JSON.stringify([cp, ext.length, tLoad, nomes.length, pend.length]);
    if(!forcar && sig===sigAnt && root.innerHTML) return; sigAnt=sig;

    var tot=nomes.length||1, feitos=sit.ok.length+sit.sm.length, pct=Math.round(feitos/tot*100);
    var h='<div class="x3-card"><div class="x3-hdr"><h3>\ud83c\udfe6 Extratos do m\u00eas</h3>'
      +'<div class="x3-mes"><button id="x3-ant">\u25c0</button><span>'+esc(mesNome(cp).replace(/^./,function(c){ return c.toUpperCase(); }))+'</span><button id="x3-prx"'+(cp>=hoje?' disabled':'')+'>\u25b6</button></div>'
      +'<div class="x3-bts"><button class="x3-bt az" id="x3-anexa">\ud83d\udcce Anexar extrato (PDF ou OFX)</button><button class="x3-bt vm" id="x3-cobra">\ud83d\udcf2 Cobrar atrasados</button><button class="x3-bt" id="x3-rec">\ud83d\udd04</button></div></div>'
      +'<div class="x3-sm" style="margin-top:5px">Prazo do cliente: '+prazoTxt(cp)+' \u00b7 controle come\u00e7a em '+ymLabel(inicio())+'</div>'
      +'<div class="x3-pl"><div class="v"><b>'+sit.ok.length+'</b><span>\u2705 Recebidos</span></div><div class="a"><b>'+sit.pd.length+'</b><span>\u23f3 Faltam (no prazo)</span></div><div class="r"><b>'+atr.length+'</b><span>\ud83d\udd34 Em atraso (todos os meses)</span></div><div class="c"><b>'+sit.sm.length+'</b><span>\u2205 Sem movimento</span></div></div>'
      +'<div class="x3-bar"><i style="width:'+pct+'%"></i></div><div class="x3-sm" style="margin-top:4px">'+pct+'% dos clientes j\u00e1 entregaram o extrato de '+ymLabel(cp)+' ('+feitos+' de '+nomes.length+')</div></div>';

    h+='<div class="x3-g2"><div>';
    h+='<div class="x3-card"><b>\ud83d\udce5 Chegou do cliente \u2014 conferir</b>';
    if(!lotesArr.length) h+='<div class="x3-sm" style="margin-top:8px">Nada novo enviado pelos clientes.</div>';
    lotesArr.slice(0,15).forEach(function(L,ix){ var o=L[0];
      h+='<div class="x3-it"><div><div class="t">'+esc(o.cliente)+'</div><div class="x3-sm">'+esc(o.arquivoNome||(o.semMovimento?'sem movimento':''))+' \u00b7 '+esc(o.enviadoEm||'')+'</div><div>'+L.map(function(x){ return '<span class="x3-ch '+(x.semMovimento?'c':(x.resumo?'v':'a'))+'">'+ymLabel(x.competencia)+(x.semMovimento?' \u2205':(x.resumo?'':' \u00b7 sem leitura'))+'</span>'; }).join('')+'</div></div>'
        +'<div class="x3-bts"><button class="x3-bt" data-x3lote="'+ix+'">\ud83d\udd0e Conferir</button></div></div>'; });
    h+='</div>';
    h+='<div class="x3-card"><b>\ud83d\udd34 Em atraso \u2014 por cliente</b>';
    if(!atr.length) h+='<div class="x3-sm" style="margin-top:8px">Ningu\u00e9m em atraso. \ud83d\udc4f</div>';
    atr.forEach(function(a,ix){
      h+='<div class="x3-it"><div><div class="t">'+esc(a.cli)+'</div><div class="x3-sm">'+diasAtraso(a.ms[0])+' dia(s) de atraso</div><div>'+a.ms.map(function(y){ return '<span class="x3-ch r">'+ymLabel(y)+'<button title="Marcar sem movimento" data-x3sm="'+ix+'|'+y+'">\u2205</button></span>'; }).join('')+'</div></div>'
        +'<div class="x3-bts"><button class="x3-bt vm" data-x3cob="'+ix+'">\ud83d\udcf2 Cobrar</button><button class="x3-bt" data-x3anx="'+ix+'">\ud83d\udcce Anexar por ele</button></div></div>'; });
    h+='<div class="x3-sm" style="margin-top:8px">"Anexar por ele": quando o cliente manda o extrato pelo WhatsApp. O "\u2205" em cada m\u00eas marca sem movimento.</div></div>';
    h+='</div><div>';
    /* conferir */
    var conf=[], oc=ocultos();
    ext.forEach(function(o){ if(o.competencia<ymAdd(hoje,-6)) return; (o.avisos||[]).forEach(function(t,i){ var k=o.id+'|'+i; if(!oc[k]) conf.push({k:k, t:o.cliente+' \u00b7 '+ymLabel(o.competencia), s:t}); }); });
    var semSocio={}; doMes.forEach(function(o){ if(o.resumo && !socios[String(o.cliente).trim().toLowerCase()] && !oc['soc|'+o.cliente]) semSocio[o.cliente]=1; });
    Object.keys(semSocio).forEach(function(c){ conf.push({k:'soc|'+c, t:c+' \u00b7 s\u00f3cio sem nome no cadastro', s:'Preencha o campo S\u00f3cio em Dados Cadastrais \u2014 sem o nome, a retirada do s\u00f3cio entra como despesa'}); });
    var comExt={}; ext.forEach(function(o){ if(o.resumo) comExt[String(o.cliente).trim().toLowerCase()]=1; });
    ext.forEach(function(o){ if(o.resumo || o.semMovimento || o.competencia<inicio() || o.competencia>hoje) return; if(!comExt[String(o.cliente).trim().toLowerCase()]) return; var k='vaz|'+o.id; if(oc[k]) return;
      conf.push({k:k, t:o.cliente+' \u00b7 '+ymLabel(o.competencia), s:'Marcado como entregue, mas sem entradas e sa\u00eddas \u2014 anexe o extrato deste m\u00eas para o relat\u00f3rio do ano ficar completo'}); });
    doMes.forEach(function(o){ if(o.resumo && !o.resumo.v && !oc['old|'+o.id]) conf.push({k:'old|'+o.id, t:o.cliente+' \u00b7 '+ymLabel(o.competencia), s:'Resumo antigo (somava saldos) \u2014 anexe o arquivo de novo'}); });
    h+='<div class="x3-card"><b>\u26a0\ufe0f Conferir</b>';
    if(!conf.length) h+='<div class="x3-sm" style="margin-top:8px">Nada para conferir.</div>';
    conf.slice(0,20).forEach(function(c){ h+='<div class="x3-it"><div><div class="t">'+esc(c.t)+'</div><div class="x3-sm">'+esc(c.s)+'</div></div><button class="x3-bt" title="Ocultar" data-x3oc="'+esc(c.k)+'">\u2715</button></div>'; });
    h+='</div>';
    h+='<div class="x3-card"><b>\u2705 Recebidos em '+ymLabel(cp)+'</b><div style="margin-top:6px">'
      +(doMes.length?doMes.slice().sort(function(a,b){ return String(a.cliente).localeCompare(String(b.cliente)); }).map(function(o){ return '<span class="x3-ch '+(o.semMovimento?'c':'v')+'">'+esc(o.cliente)+' \u00b7 '+(o.semMovimento?'\u2205':esc((o.resumo&&o.resumo.fonte)||(/\.ofx$/i.test(o.arquivoNome||'')?'OFX':'PDF')))+'</span>'; }).join(''):'<span class="x3-sm">Nenhum ainda.</span>')
      +'</div></div>';
    h+='</div></div>';
    /* entradas e saidas */
    var comR=doMes.filter(function(o){ return o.resumo && !o.semMovimento; }).sort(function(a,b){ return String(a.cliente).localeCompare(String(b.cliente)); });
    var faltam=ext.filter(function(o){ return o.resumo && o.resumo.v && !o.semMovimento && o.conferidoEm!==null && !(o.origem==='cliente' && !o.conferidoEm) && !fatDe(o); });
    h+='<div class="x3-card"><div class="x3-hdr"><b>\ud83d\udcb0 Entradas e sa\u00eddas de '+ymLabel(cp)+' (calculado pelo extrato)</b>'+(faltam.length?'<button class="x3-bt vd" id="x3-lanctodos">\ud83d\udcc8 Lan\u00e7ar no faturamento os '+faltam.length+' m\u00eas(es) lidos que faltam</button>':'')+'</div><div class="x3-sm">Cliente com nota: o faturamento das notas nunca \u00e9 trocado; o extrato serve para conferir.</div>';
    if(!comR.length) h+='<div class="x3-sm" style="margin-top:8px">Nenhum extrato lido neste m\u00eas. PDF do PagBank, Ita\u00fa, Banco do Brasil e Nubank e OFX de qualquer banco s\u00e3o lidos sozinhos.</div>';
    else {
      h+='<div class="x3-rol"><table class="x3-tb" style="margin-top:6px"><tr><th>Cliente</th><th>Fonte</th><th>Entradas</th><th>Sa\u00eddas</th><th>Retirada do s\u00f3cio</th><th>Receita</th><th>Despesa</th><th></th></tr>';
      comR.forEach(function(o,ix){ var r=o.resumo, C=contas(o), F=fatDe(o);
        var acao = !r.v ? '<span class="x3-sm">resumo antigo</span>' : (F ? '<span class="x3-ch v">\u2714 lan\u00e7ado '+moeda(F.faturamento)+'</span>' : '<button class="x3-bt vd" data-x3fat="'+ix+'">Lan\u00e7ar no faturamento</button>');
        h+='<tr><td>'+esc(o.cliente)+'</td><td>'+esc((r.fonte||'')+(r.banco?' '+r.banco:''))+'</td><td>'+moeda(r.entradas)+'</td><td>'+moeda(r.saidas)+'</td><td class="ret">'+(C?moeda(C.G.socio||0):'\u2014')+'</td><td class="rec">'+(C?moeda(C.receita):moeda(r.entradas))+'</td><td>'+(C?moeda(C.despesa):'\u2014')+'</td><td>'+acao+'</td></tr>'; });
      h+='</table></div>';
    }
    h+='</div>';
    root.innerHTML=h;

    el('x3-ant').onclick=function(){ cpSel=ymAdd(cp,-1); render(true); };
    el('x3-prx').onclick=function(){ if(cp<hoje){ cpSel=ymAdd(cp,1); render(true); } };
    el('x3-anexa').onclick=function(){ abrirAnexar(''); };
    el('x3-cobra').onclick=function(){ var b=el('ex-cobrar'); if(b) b.click(); else aviso('Abra a grade do ano e use "Cobrar os atrasados".','info'); };
    el('x3-rec').onclick=async function(){ tLoad=0; await carregar(true); render(true); };
    var blt=el('x3-lanctodos'); if(blt) blt.onclick=async function(){ if(blt.disabled || lancando) return; blt.disabled=true; var porCli={}; faltam.forEach(function(o){ (porCli[o.cliente]=porCli[o.cliente]||[]).push(ymLabel(o.competencia)); });
      if(!confirm('Lan\u00e7ar no Controle de Faturamento pelo extrato:\n\n'+Object.keys(porCli).map(function(c){ return c+': '+porCli[c].join(', '); }).join('\n')+'\n\nMeses j\u00e1 lan\u00e7ados pelas notas ou \u00e0 m\u00e3o n\u00e3o s\u00e3o trocados.')){ blt.disabled=false; return; } blt.textContent='\u23f3 Lan\u00e7ando...'; var rl=await lancarVarios(faltam); aviso(msgLanc(rl), rl.pulados.length?'info':'success'); render(true); };
    [].slice.call(root.querySelectorAll('[data-x3lote]')).forEach(function(b){ b.onclick=function(){ abrirLote(lotesArr[Number(b.getAttribute('data-x3lote'))]); }; });
    [].slice.call(root.querySelectorAll('[data-x3cob]')).forEach(function(b){ b.onclick=function(){ var a=atr[Number(b.getAttribute('data-x3cob'))]; if(confirm('Enviar cobran\u00e7a do extrato para '+a.cli+'?\n\nMeses: '+a.ms.map(ymLabel).join(', '))) cobrarCli(a.cli, a.ms); }; });
    [].slice.call(root.querySelectorAll('[data-x3anx]')).forEach(function(b){ b.onclick=function(){ abrirAnexar(atr[Number(b.getAttribute('data-x3anx'))].cli); }; });
    [].slice.call(root.querySelectorAll('[data-x3sm]')).forEach(function(b){ b.onclick=function(){ var p=b.getAttribute('data-x3sm').split('|'); semMov(atr[Number(p[0])].cli, p[1]); }; });
    [].slice.call(root.querySelectorAll('[data-x3oc]')).forEach(function(b){ b.onclick=function(){ ocultar(b.getAttribute('data-x3oc')); render(true); }; });
    [].slice.call(root.querySelectorAll('[data-x3fat]')).forEach(function(b){ b.onclick=async function(){ if(b.disabled || lancando) return; b.disabled=true; var o=comR[Number(b.getAttribute('data-x3fat'))]; var C=contas(o); if(!confirm('Lan\u00e7ar no Controle de Faturamento: '+o.cliente+' \u2014 '+ymLabel(o.competencia)+'\n\nFaturamento: '+moeda(C?C.receita:o.resumo.entradas)+'\nDespesa: '+moeda(C?C.despesa:o.resumo.saidas)+(C&&C.G.socio?('\n(fora: retirada do s\u00f3cio '+moeda(C.G.socio)+')'):''))){ b.disabled=false; return; } var rl=await lancarVarios([o]); aviso(msgLanc(rl), rl.pulados.length?'info':'success'); render(true); }; });
  }

  /* ---------- app do cliente ---------- */
  var cliMsg=null, cliNome='';
  function telaCli(recarregou, feitos){
    var sec=el('sec-extratos'); if(!sec) return;
    css();
    var box=el('x3-cli');
    if(!box){ box=document.createElement('div'); box.id='x3-cli'; box.style.margin='8px 0 10px'; var alvo=el('cli-ext'); if(alvo) sec.insertBefore(box, alvo); else sec.appendChild(box); }
    if(feitos) cliMsg=feitos;
    if(cliNome!==cliAtual()){ cliNome=cliAtual(); if(!feitos) cliMsg=null; }
    var h='<input type="file" id="x3-cfile" accept=".pdf,.ofx,.PDF,.OFX" style="display:none">'
      +'<button class="x3-send" id="x3-cbt"><b>\ud83d\udcce Enviar extrato</b><span>PDF ou OFX \u00b7 pode mandar v\u00e1rios meses num arquivo s\u00f3</span></button>';
    if(cliMsg && cliMsg.length) h+='<div class="x3-al v"><b>\u2705 Recebemos '+cliMsg.length+' m\u00eas(es):</b> '+cliMsg.map(ymLabel).join(', ')+'</div>';
    h+='<div id="x3-cres"></div>';
    var meus=ext.filter(function(o){ return mesmo(o.cliente, cliAtual()) && o.resumo && !o.semMovimento; }).sort(function(a,b){ return b.competencia.localeCompare(a.competencia); }).slice(0,6);
    if(meus.length){ h+='<div class="x3-sm" style="margin-top:9px">Entradas e sa\u00eddas da conta</div>';
      meus.forEach(function(o){ h+='<div class="x3-mr"><div><b>'+ymLabel(o.competencia)+'</b><div class="x3-sm">Entradas '+moeda(o.resumo.entradas)+' \u00b7 Sa\u00eddas '+moeda(o.resumo.saidas)+'</div></div>'+((o.arquivoUrl||o.arquivoData)?'<a class="x3-ch v" href="'+esc(o.arquivoUrl||o.arquivoData)+'" target="_blank" rel="noopener">\ud83d\udc41\ufe0f Ver</a>':'')+'</div>'; }); }
    box.innerHTML=h;
    var fi=el('x3-cfile'); el('x3-cbt').onclick=function(){ fi.click(); };
    fi.onchange=function(){ var f=fi.files&&fi.files[0]; if(f){ cliMsg=null; mostrarLeitura(cliAtual(), f, el('x3-cres'), 'cliente'); } };
  }

  /* ---------- relogio ---------- */
  var tick0=0, cliVisto='';
  async function tick(){
    try{
      if(ehAdmin()){
        var pg=el('pp-extratos');
        if(pg && pg.classList.contains('active')){ montar(); await carregar(false); render(false); }
      } else if(cliAtual()){
        var sec=el('sec-extratos');
        if(sec && (!el('x3-cli') || cliVisto!==cliAtual())){ await carregar(true); cliVisto=cliAtual(); telaCli(false); }
      }
    }catch(e){}
  }
  setInterval(tick, 1500);
  document.addEventListener('click', function(ev){ var t=ev.target && ev.target.closest ? ev.target.closest('#ap-nav-ext') : null; if(t){ tLoad=0; setTimeout(tick, 400); } }, true);
  window.__EXT3__.app={render:render, carregar:carregar, salvar:salvar, lerArquivo:lerArquivo, planejar:planejar, estado:function(){ return {ext:ext, nomes:nomes, cpSel:cpSel}; }, telaCli:telaCli};
})();
