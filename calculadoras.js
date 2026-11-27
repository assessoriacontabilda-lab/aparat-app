/* APARAT - CALCULADORAS (v1, 27/11/2026)
   Pedido do Daniel: "cria uma calculadora e coloca tambem (no app do cliente), e coloca uma no app do
   escritorio tambem, mas a minha e a calculadora HP".
   - CLIENTE: quadradinho "Calculadora" (depois de "Documentos Seguros") -> calculadora comum, com %
     do jeito do celular (100 + 10% = 110), memoria da ultima conta e botao copiar resultado.
   - ESCRITORIO: item de menu "Calculadora HP 12C" (#ap-nav-hp12c) e pagina #pp-hp12c com a HP 12C
     (motor em hp12c-motor.js). Guarda a memoria (pilha, registradores, n i PV PMT FV) no navegador,
     como a memoria continua da HP. Teclado do computador funciona (numeros, Enter, + - * /, Backspace, Esc).
   So desenha no lado certo: cliente = #view-cliente visivel por style.display; escritorio = #view-painel.active
   com o e-mail do admin. Nada e gravado no Firebase. */
;(function(){
  if(window.__APARAT_CALC__) return; window.__APARAT_CALC__=1;
  var ADMIN_EMAIL='assessoriacontabil.da@gmail.com';
  function el(id){ return document.getElementById(id); }
  function aparece(e){ return !!e && e.style.display!=='none' && e.offsetParent!==null; }
  function ativa(){ try{ return (typeof CURRENT_CLIENTE!=='undefined' && CURRENT_CLIENTE) ? String(CURRENT_CLIENTE) : ''; }catch(e){ return ''; } }
  function ehAdmin(){ try{ var u=firebase.auth().currentUser; return !!(u && u.email===ADMIN_EMAIL); }catch(e){ return false; } }
  function noCliente(){ return aparece(el('view-cliente')) && !!ativa(); }
  function noPainel(){ var p=el('view-painel'); return !!(p && p.classList.contains('active') && ehAdmin()); }
  function aviso(m,t){ try{ if(typeof notif==='function') return notif(m,t||'info'); }catch(e){} }

  function fmtBR(v){
    if(!isFinite(v)) return 'Erro';
    v=Number(v.toPrecision(12));
    var a=Math.abs(v);
    if(a!==0 && (a>=1e15 || a<1e-9)) return v.toExponential(6).replace('.',',');
    var p=String(a).split('.'); if(p[0].indexOf('e')>=0) p=a.toFixed(10).replace(/0+$/,'').split('.');
    return (v<0?'-':'')+p[0].replace(/\B(?=(\d{3})+(?!\d))/g,'.')+(p[1]?','+p[1]:'');
  }

  /* ======================= CALCULADORA DO CLIENTE ======================= */
  var C={acc:null, op:'', cur:'0', novo:true, expr:'', fez:false};
  var SIMB={'+':'+','-':'−','*':'×','/':'÷'};
  function curV(){ return parseFloat(C.cur.replace(',','.'))||0; }
  function conta(a,op,b){ if(op==='+') return a+b; if(op==='-') return a-b; if(op==='*') return a*b; if(op==='/') return b===0?NaN:a/b; return b; }
  function setCur(v){ C.cur=isFinite(v)?String(Number(v.toPrecision(12))).replace('.',','):'Erro'; }
  function cTecla(k){
    if(C.cur==='Erro' && k!=='C'){ cTecla('C'); }
    if(/^[0-9]$/.test(k)){ if(C.novo||C.cur==='0'){ C.cur=k; C.novo=false; } else if(C.cur.replace(/[-,]/g,'').length<15) C.cur+=k; if(C.fez){ C.expr=''; C.fez=false; C.acc=null; C.op=''; } return; }
    switch(k){
      case ',': if(C.novo){ C.cur='0,'; C.novo=false; } else if(C.cur.indexOf(',')<0) C.cur+=','; if(C.fez){ C.expr=''; C.fez=false; C.acc=null; C.op=''; } return;
      case 'C': C={acc:null, op:'', cur:'0', novo:true, expr:'', fez:false}; return;
      case 'BK': if(C.novo) return; C.cur=C.cur.slice(0,-1); if(C.cur===''||C.cur==='-'){ C.cur='0'; C.novo=true; } return;
      case 'NEG': if(C.cur!=='0') C.cur=C.cur.charAt(0)==='-'?C.cur.slice(1):'-'+C.cur; return;
      case '%': var b=curV(); var v=(C.acc!==null && (C.op==='+'||C.op==='-'))?C.acc*b/100:b/100; setCur(v); C.novo=true; return;
      case '+': case '-': case '*': case '/':
        if(C.acc!==null && !C.novo && !C.fez){ var r=conta(C.acc,C.op,curV()); C.acc=r; setCur(r); }
        else if(C.acc===null || C.fez){ C.acc=curV(); }
        C.op=k; C.novo=true; C.fez=false; C.expr=fmtBR(C.acc)+' '+SIMB[k]; return;
      case '=':
        if(C.acc===null||!C.op) return;
        var b2=curV(), r2=conta(C.acc,C.op,b2);
        C.expr=fmtBR(C.acc)+' '+SIMB[C.op]+' '+fmtBR(b2)+' =';
        setCur(r2); C.acc=null; C.op=''; C.novo=true; C.fez=true;
        return;
    }
  }
  function cDesenha(){
    var d=el('ccl-res'), e=el('ccl-exp'); if(!d) return;
    var txt=C.cur==='Erro'?'Erro':fmtBR(parseFloat(C.cur.replace(',','.'))||0);
    if(!C.novo && C.cur!=='Erro'){ var p=C.cur.split(','); txt=p[0].replace(/\B(?=(\d{3})+(?!\d))/g,'.')+(C.cur.indexOf(',')>=0?','+(p[1]||''):''); }
    d.textContent=txt; d.style.fontSize=txt.length>12?(txt.length>16?'30px':'38px'):'48px';
    e.textContent=C.expr||' ';
    [].forEach.call(document.querySelectorAll('#ccl-pg [data-op]'),function(b){ b.classList.toggle('on', C.op===b.getAttribute('data-op') && C.novo && !C.fez); });
  }
  function cCss(){
    if(el('ccl-css')) return;
    var s=document.createElement('style'); s.id='ccl-css';
    s.textContent=
       '#ccl-pg{position:fixed;inset:0;z-index:9000;background:#f4f7fc;color:#0b1730;overflow:auto;display:none}'
      +'#ccl-pg .ccl-top{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:12px;padding:12px 14px;background:#0b1f4d;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.25)}'
      +'#ccl-pg .ccl-volta{width:46px;height:46px;border-radius:50%;border:3px solid #3B82F6;background:#101a3a;color:#9cc4ff;font-size:24px;font-weight:900;cursor:pointer;box-shadow:0 0 12px #3B82F6;flex-shrink:0}'
      +'#ccl-pg .ccl-tt{flex:1}#ccl-pg .ccl-tt b{display:block;font-size:19px}#ccl-pg .ccl-tt small{font-size:13px;opacity:.8}'
      +'#ccl-pg .ccl-top img{width:42px;height:42px;border-radius:11px;background:#09142a;object-fit:contain}'
      +'#ccl-pg .ccl-c{max-width:420px;margin:0 auto;padding:16px 14px 40px}'
      +'#ccl-pg .ccl-vis{background:#0b1f4d;color:#fff;border-radius:18px;padding:16px 18px 12px;text-align:right;margin-bottom:14px;box-shadow:0 6px 16px rgba(11,31,77,.25)}'
      +'#ccl-exp{font-size:16px;color:#9fb6e8;min-height:20px;word-break:break-all}'
      +'#ccl-res{font-size:48px;font-weight:800;line-height:1.15;word-break:break-all;font-variant-numeric:tabular-nums}'
      +'#ccl-pg .ccl-k{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}'
      +'#ccl-pg .ccl-k button{font:inherit;font-size:26px;font-weight:700;height:68px;border-radius:18px;border:1.5px solid #d6deec;background:#fff;color:#0b1730;cursor:pointer;box-shadow:0 2px 0 #d6deec}'
      +'#ccl-pg .ccl-k button:active{transform:translateY(2px);box-shadow:none}'
      +'#ccl-pg .ccl-k .fn{background:#e8eef9;color:#27344d}'
      +'#ccl-pg .ccl-k .op{background:#2e5bff;color:#fff;border-color:#2e5bff;box-shadow:0 2px 0 #1d3fc4}'
      +'#ccl-pg .ccl-k .op.on{background:#fff;color:#2e5bff}'
      +'#ccl-pg .ccl-k .eq{background:#18a957;color:#fff;border-color:#18a957;box-shadow:0 2px 0 #0f7d3f}'
      +'#ccl-pg .ccl-cp{display:block;width:100%;margin-top:14px;font:inherit;font-size:16px;font-weight:700;padding:13px;border-radius:12px;border:1px solid #c6d0e2;background:transparent;color:#27344d;cursor:pointer}'
      +'#ccl-pg .ccl-dica{font-size:13px;color:#51607a;text-align:center;margin-top:10px;line-height:1.5}';
    document.head.appendChild(s);
  }
  function cPagina(){
    var p=el('ccl-pg'); if(p) return p;
    p=document.createElement('div'); p.id='ccl-pg';
    var K=[['C','C','fn'],['BK','⌫','fn'],['%','%','fn'],['/','÷','op'],
           ['7','7'],['8','8'],['9','9'],['*','×','op'],
           ['4','4'],['5','5'],['6','6'],['-','−','op'],
           ['1','1'],['2','2'],['3','3'],['+','+','op'],
           ['NEG','±','fn'],['0','0'],[',',','],['=','=','eq']];
    p.innerHTML='<div class="ccl-top"><button class="ccl-volta" id="ccl-volta" aria-label="Voltar">←</button>'
      +'<div class="ccl-tt"><b>\u{1F9EE} Calculadora</b><small>APARAT Contabilidade</small></div><img src="icone-aparat.png" alt="APARAT"></div>'
      +'<div class="ccl-c"><div class="ccl-vis"><div id="ccl-exp"> </div><div id="ccl-res">0</div></div>'
      +'<div class="ccl-k">'+K.map(function(k){ return '<button data-ck="'+k[0]+'"'+(k[2]==='op'?' data-op="'+k[0]+'"':'')+' class="'+(k[2]||'')+'">'+k[1]+'</button>'; }).join('')+'</div>'
      +'<button class="ccl-cp" id="ccl-cp">\u{1F4CB} Copiar resultado</button>'
      +'<div class="ccl-dica">Porcentagem como no celular: 100 + 10 % = 110 · 200 × 15 % = 30</div></div>';
    document.body.appendChild(p);
    [].forEach.call(p.querySelectorAll('[data-ck]'),function(b){ b.onclick=function(){ cTecla(b.getAttribute('data-ck')); cDesenha(); }; });
    el('ccl-volta').onclick=function(){ cFechar(); };
    el('ccl-cp').onclick=function(){ var t=el('ccl-res').textContent; try{ navigator.clipboard.writeText(t).then(function(){ aviso('Copiado: '+t,'success'); }); }catch(e){} };
    return p;
  }
  function cAbrir(){ cCss(); var p=cPagina(); p.style.display='block'; cDesenha(); try{ if(!(history.state&&history.state.apCcl)) history.pushState({apCcl:1},''); }catch(e){} }
  function cFechar(pop){ var p=el('ccl-pg'); if(!p||p.style.display==='none') return; p.style.display='none'; if(pop!==false){ try{ if(history.state&&history.state.apCcl) history.back(); }catch(e){} } }
  window.addEventListener('popstate',function(){ cFechar(false); });
  function cQuadradinho(){
    var g=el('ap-grid'); if(!g || g.querySelector('.ap-tile[data-k="calc"]')) return;
    var d=document.createElement('div'); d.className='ap-tile'; d.setAttribute('data-k','calc');
    d.innerHTML='<span class="dt"></span><div class="ic">\u{1F9EE}</div><div class="lb">Calculadora</div>';
    d.onclick=cAbrir;
    var dep=g.querySelector('.ap-tile[data-k="docseg"]')||g.querySelector('.ap-tile[data-k="dados"]');
    if(dep && dep.nextSibling) g.insertBefore(d,dep.nextSibling); else g.appendChild(d);
  }
  window.abrirCalculadora=cAbrir;

  /* ======================= HP 12C DO ESCRITORIO ======================= */
  var HP=null, GUARDA='apHP12C_v1';
  var TECLAS=[
    [['n','AMORT','n','12×'],['i','INT','i','12÷'],['PV','NPV','PV','CF₀'],['PMT','RND','PMT','CFⱼ'],['FV','IRR','FV','Nⱼ'],['CHS','','CHS','DATE'],['7','','7','BEG'],['8','','8','END'],['9','','9','MEM'],['/','','÷','']],
    [['YX','PRICE','yˣ','√x'],['INV','YTM','1/x','eˣ'],['PT','SL','%T','LN'],['DP','SOYD','Δ%','FRAC'],['P','DB','%','INTG'],['EEX','','EEX','ΔDYS'],['4','','4','D.MY'],['5','','5','M.DY'],['6','','6','x̄w'],['*','','×','x²']],
    [['RS','P/R','R/S','PSE'],['SST','Σ','SST','BST'],['RDN','PRGM','R↓','GTO'],['XY','FIN','x≶y','x≤y'],['CLX','REG','CLx','x=0'],['ENTER','PREFIX','E\nN\nT\nE\nR','LSTx'],['1','','1','x̂,r'],['2','','2','ŷ,r'],['3','','3','n!'],['-','','−','←']],
    [['ON','','ON',''],['f','','f',''],['g','','g',''],['STO','','STO',''],['RCL','','RCL',''],null,['0','','0','x̄'],['.','','·','s'],['SIGMA','','Σ+','Σ−'],['+','','+','']]
  ];
  function hpCarrega(){
    if(HP) return HP; if(typeof window.APARAT_HP12C!=='function') return null;
    HP=window.APARAT_HP12C();
    try{ var o=JSON.parse(localStorage.getItem(GUARDA)||'null'); if(o){ ['x','y','z','t','lx','reg','nj','fin','beg','dmy','dec'].forEach(function(k){ if(o[k]!==undefined) HP.estado[k]=o[k]; }); } }catch(e){}
    return HP;
  }
  function hpSalva(){ try{ var S=HP.estado, o={}; ['x','y','z','t','lx','reg','nj','fin','beg','dmy','dec'].forEach(function(k){ o[k]=S[k]; }); localStorage.setItem(GUARDA,JSON.stringify(o)); }catch(e){} }
  function n2(v){ var s=HP.estado; return (isFinite(v)?Number(v).toLocaleString('pt-BR',{minimumFractionDigits:s.dec,maximumFractionDigits:Math.max(s.dec,2)}):'—'); }
  function hpDesenha(){
    if(!HP||!el('hp-vis')) return;
    var v=HP.visor(), ind=HP.ind(), S=HP.estado;
    el('hp-vis').textContent=v;
    el('hp-ind').innerHTML=(ind.f?'<b>f</b>':'<i>f</i>')+(ind.g?'<b>g</b>':'<i>g</i>')+(ind.sto?'<b>STO/RCL</b>':'')+(ind.beg?'<b>BEGIN</b>':'')+(ind.dmy?'<b>D.MY</b>':'<i>M.DY</i>');
    el('hp-pilha').innerHTML='<span>T <b>'+n2(S.t)+'</b></span><span>Z <b>'+n2(S.z)+'</b></span><span>Y <b>'+n2(S.y)+'</b></span><span>LSTx <b>'+n2(S.lx)+'</b></span>';
    var F=S.fin;
    el('hp-fin').innerHTML='<span>n <b>'+n2(F.n)+'</b></span><span>i <b>'+n2(F.i)+' %</b></span><span>PV <b>'+n2(F.pv)+'</b></span><span>PMT <b>'+n2(F.pmt)+'</b></span><span>FV <b>'+n2(F.fv)+'</b></span><span>'+(S.beg?'BEG':'END')+'</span>';
  }
  function hpTecla(k){
    if(!hpCarrega()) return;
    if(k==='ON'){ HP.estado.erro=''; HP.estado.pref=''; hpDesenha(); return; }
    if(k==='RS') { HP.estado.erro='Função não disponível'; hpDesenha(); return; }
    HP.tecla(k); hpSalva(); hpDesenha();
    if(/n[aã]o dispon/i.test(HP.estado.erro)) setTimeout(function(){ if(/dispon/.test(HP.estado.erro)){ HP.estado.erro=''; hpDesenha(); } },1400);
  }
  function hpCss(){
    if(el('hp-css')) return;
    var s=document.createElement('style'); s.id='hp-css';
    s.textContent=
       '#pp-hp12c .hp-sub{font-size:12.5px;color:var(--cinza);margin:-4px 0 12px;line-height:1.5}'
      +'#pp-hp12c .hp-wrap{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}'
      +'#hp-calc{flex:1 1 640px;width:100%;max-width:740px;min-width:0;background:linear-gradient(180deg,#3a3229,#241f19);border-radius:18px;padding:14px 16px 16px;box-shadow:0 14px 30px rgba(0,0,0,.45),inset 0 0 0 3px #8a7a5c;user-select:none;-webkit-user-select:none;box-sizing:border-box}'
      +'#hp-calc .hp-cab{display:flex;align-items:center;gap:12px;margin-bottom:12px}'
      +'#hp-calc .hp-lcd{flex:1;background:linear-gradient(180deg,#b9c1a6,#a3ac8e);border-radius:8px;border:6px solid #1b1814;padding:6px 12px 4px;box-shadow:inset 0 2px 6px rgba(0,0,0,.35)}'
      +'#hp-vis{font-family:"DejaVu Sans Mono","Courier New",monospace;font-size:38px;font-weight:700;color:#1c2014;text-align:right;white-space:pre;letter-spacing:1px;line-height:1.1;overflow:hidden}'
      +'#hp-ind{display:flex;gap:10px;justify-content:flex-start;font-size:11px;font-weight:800;color:#1c2014;min-height:14px}#hp-ind i{opacity:0;font-style:normal}#hp-ind b{opacity:.85}'
      +'#hp-calc .hp-marca{text-align:right;color:#e6d6b0;font-size:11px;line-height:1.3}#hp-calc .hp-marca img{width:46px;height:46px;border-radius:10px;background:#09142a;display:block;margin:0 0 4px auto;object-fit:contain}'
      +'#hp-teclas{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));grid-template-rows:repeat(4,auto);gap:12px 8px;background:#1b1814;border-radius:10px;padding:10px 10px 12px}'
      +'#hp-teclas .hk{display:flex;flex-direction:column;align-items:stretch;gap:2px;min-width:0}'
      +'#hp-teclas .hf{font-size:10px;font-weight:800;color:#e2a93b;text-align:center;height:12px;white-space:nowrap;overflow:hidden}'
      +'#hp-teclas button{font:inherit;font-weight:700;border:0;border-radius:6px;cursor:pointer;padding:0;display:flex;flex-direction:column;align-items:stretch;overflow:hidden;background:#111;box-shadow:0 3px 0 #000,inset 0 1px 0 rgba(255,255,255,.15);color:#fff}'
      +'#hp-teclas button:active,#hp-teclas button.bat{transform:translateY(2px);box-shadow:0 1px 0 #000}'
      +'#hp-teclas .hm{font-size:16px;padding:7px 0 4px;background:linear-gradient(180deg,#2c2c2c,#121212);text-align:center;white-space:pre-line;line-height:1.05}'
      +'#hp-teclas .hg{font-size:10px;color:#5fb4ff;background:#0c0c0c;padding:3px 0;text-align:center;white-space:nowrap;min-height:12px}'
      +'#hp-teclas .kf .hm{background:#e2a93b;color:#111}#hp-teclas .kg .hm{background:#4aa3f0;color:#111}'
      +'#hp-teclas .ken{grid-row:3 / span 2;grid-column:6}#hp-teclas .ken button{flex:1}#hp-teclas .ken .hm{flex:1;display:flex;align-items:center;justify-content:center;font-size:13px}'
      +'#hp-lado{flex:1 1 220px;min-width:220px;display:flex;flex-direction:column;gap:10px}'
      +'#hp-lado .hp-box{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:12px}'
      +'#hp-lado .hp-box h4{margin:0 0 8px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--cinza)}'
      +'#hp-pilha,#hp-fin{display:flex;flex-direction:column;gap:5px;font-size:13px}#hp-pilha span,#hp-fin span{display:flex;justify-content:space-between;gap:10px}'
      +'#hp-lado .hp-ex{font-size:12.5px;line-height:1.6;color:var(--cinza)}#hp-lado .hp-ex b{color:inherit}'
      +'#hp-lado .hp-bt{font:inherit;font-size:12.5px;font-weight:700;padding:8px 12px;border-radius:10px;border:1px solid var(--border);background:transparent;color:inherit;cursor:pointer}'
      +'@media(max-width:700px){#hp-calc{padding:10px}#hp-teclas{gap:8px 3px;padding:7px 4px}#hp-teclas .hm{font-size:12px;padding:6px 0 3px}#hp-teclas .ken .hm{font-size:10px}#hp-teclas .hf,#hp-teclas .hg{font-size:7.5px}#hp-vis{font-size:26px}#hp-calc .hp-marca{display:none}}';
    document.head.appendChild(s);
  }
  function hpMenu(){
    var nv=document.querySelector('#view-painel .sidebar .nav'); if(!nv || el('ap-nav-hp12c')) return;
    var it=document.createElement('div'); it.className='nav-item'; it.id='ap-nav-hp12c';
    it.innerHTML='<span class="ni">\u{1F9EE}</span>Calculadora HP 12C';
    it.onclick=function(){ hpAbrir(it); };
    nv.appendChild(it);
  }
  function hpPagina(){
    if(el('pp-hp12c')) return true;
    var base=el('pp-docs'); if(!base||!base.parentNode) return false;
    var p=document.createElement('div'); p.className='ppage'; p.id='pp-hp12c';
    var h='';
    TECLAS.forEach(function(lin,r){ lin.forEach(function(k,c){
      if(!k) return;
      var cls='hk'+(k[0]==='f'?' kf':'')+(k[0]==='g'?' kg':'')+(k[0]==='ENTER'?' ken':'');
      h+='<div class="'+cls+'"'+(k[0]==='ENTER'?'':' style="grid-row:'+(r+1)+';grid-column:'+(c+1)+'"')+'><div class="hf">'+k[1]+'</div><button data-hp="'+k[0]+'"><span class="hm">'+k[2]+'</span><span class="hg">'+(k[3]||' ')+'</span></button></div>';
    }); });
    p.innerHTML='<div class="sec">\u{1F9EE} Calculadora HP 12C</div>'
      +'<div class="hp-sub">Funciona como a HP 12C: RPN (ENTER), financeira (n, i, PV, PMT, FV), AMORT, NPV/IRR, datas e %. Pode usar o teclado do computador. A memória fica guardada neste aparelho.</div>'
      +'<div class="hp-wrap"><div id="hp-calc"><div class="hp-cab"><div class="hp-lcd"><div id="hp-vis">0,00</div><div id="hp-ind"></div></div>'
      +'<div class="hp-marca"><img src="icone-aparat.png" alt="APARAT">APARAT<br>12C</div></div>'
      +'<div id="hp-teclas">'+h+'</div></div>'
      +'<div id="hp-lado"><div class="hp-box"><h4>Pilha</h4><div id="hp-pilha"></div></div>'
      +'<div class="hp-box"><h4>Financeiro</h4><div id="hp-fin"></div></div>'
      +'<div class="hp-box"><h4>Exemplos</h4><div class="hp-ex">'
      +'<b>Parcela:</b> 30 g 12× · 6 g 12÷ · 200000 PV · PMT<br>'
      +'<b>Juros de 15%:</b> 200 ENTER 15 %<br>'
      +'<b>Variação:</b> 50 ENTER 75 Δ%<br>'
      +'<b>Dias entre datas:</b> 01,012026 ENTER 01,032026 g ΔDYS<br>'
      +'<b>Zerar financeiro:</b> f x≶y (FIN) · <b>tudo:</b> f CLx (REG)<br>'
      +'<b>Casas decimais:</b> f + número (ex.: f 4)</div></div>'
      +'<button class="hp-bt" id="hp-zera">\u{1F9F9} Zerar tudo (f REG)</button></div></div>';
    base.parentNode.insertBefore(p, base.nextSibling);
    [].forEach.call(p.querySelectorAll('[data-hp]'),function(b){
      b.addEventListener('click',function(){ hpTecla(b.getAttribute('data-hp')); });
    });
    el('hp-zera').onclick=function(){ hpTecla('f'); hpTecla('CLX'); };
    try{ if(window.ABA_NOMES) window.ABA_NOMES.hp12c='Calculadora HP 12C'; }catch(e){}
    return true;
  }
  function hpAbrir(item){
    hpCss(); hpMenu(); if(!hpPagina()) return; hpCarrega();
    try{ if(typeof pPage==='function') pPage('hp12c', item||el('ap-nav-hp12c')); }catch(e){}
    var p=el('pp-hp12c'); if(p) p.classList.add('active');
    hpDesenha();
  }
  var MAPA={'Enter':'ENTER','+':'+','-':'-','*':'*','/':'/','.':'.',',':'.','Backspace':'BKSP','Escape':'CLX','Delete':'CLX','f':'f','g':'g','n':'n','i':'i'};
  document.addEventListener('keydown',function(ev){
    var p=el('pp-hp12c'); if(!p || !p.classList.contains('active') || !aparece(p) || !noPainel()) return;
    var a=document.activeElement; if(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    if(ev.ctrlKey||ev.metaKey||ev.altKey) return;
    var k=/^[0-9]$/.test(ev.key)?ev.key:MAPA[ev.key]; if(!k) return;
    ev.preventDefault(); hpTecla(k);
    var b=p.querySelector('[data-hp="'+(k==='BKSP'?'CLX':k)+'"]'); if(b){ b.classList.add('bat'); setTimeout(function(){ b.classList.remove('bat'); },110); }
  });

  /* ======================= vigia ======================= */
  function tick(){
    try{
      if(noCliente()){ cCss(); cQuadradinho(); }
      else { cFechar(false); }
      if(noPainel()){ hpCss(); hpMenu(); }
    }catch(e){}
  }
  [1600,3600,7000].forEach(function(t){ setTimeout(tick,t); });
  setInterval(tick,8000);
  window.__APARAT_CALC_API__={cliente:cAbrir, hp:hpAbrir, cTecla:cTecla, hpTecla:hpTecla};
  console.log('[calculadoras] v1 carregado');
})();
