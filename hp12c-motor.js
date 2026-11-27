/* APARAT - MOTOR DA CALCULADORA HP 12C (v1, 27/11/2026) - sem tela, so a logica
   Pilha RPN X-Y-Z-T, LSTx, ENTER, CHS, EEX, registradores 0-9 (STO/RCL e STO + - x /),
   financeiras n i PV PMT FV (guardar/calcular, BEG/END, 12x 12/), AMORT, NPV/IRR (CF0, CFj, Nj),
   %, %T, Delta%, y^x, 1/x, raiz, e^x, LN, FRAC, INTG, x2, n!, datas (D.MY, DATE, Delta DYS),
   casas decimais (f 0-9), CLEAR FIN/REG/PREFIX/Sigma. Numeros no padrao brasileiro (1.234,56).
   Uso: var c=APARAT_HP12C(); c.tecla('7'); c.tecla('ENTER'); ... c.visor() */
;(function(root){
  function criar(){
    var S={x:0,y:0,z:0,t:0,lx:0,reg:[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],nj:[],
      fin:{n:0,i:0,pv:0,pmt:0,fv:0}, beg:false, dmy:true, dec:2,
      ent:false, man:'', exp:null, lift:true, pref:'', stoOp:'', ultFin:false, erro:'', data:''};

    function fmt(v){
      if(!isFinite(v)) return 'Error 0';
      var a=Math.abs(v), d=S.dec;
      if(v!==0 && (a>=9999999999.5 || a<Math.pow(10,-d)/2)){
        var e=Math.floor(Math.log10(a)), m=v/Math.pow(10,e);
        if(Math.abs(m)>=9.9999995){ m/=10; e++; }
        return m.toFixed(6).replace('.',',')+(e<0?' -':'  ')+('0'+Math.abs(e)).slice(-2);
      }
      var casas=Math.min(d, Math.max(0, 10-String(Math.floor(a)).length));
      var s=Math.abs(v).toFixed(casas).split('.');
      var int=s[0].replace(/\B(?=(\d{3})+(?!\d))/g,'.');
      return (v<0?'-':'')+int+(casas>0?','+s[1]:',');
    }
    function visor(){
      if(S.erro) return S.erro;
      if(S.data) return S.data;
      if(S.ent){
        var m=S.man||'0', neg=m.charAt(0)==='-'; if(neg) m=m.slice(1);
        var p=m.split('.'), int=(p[0]||'0').replace(/\B(?=(\d{3})+(?!\d))/g,'.');
        var s=(neg?'-':'')+int+(m.indexOf('.')>=0?','+p[1]:'');
        if(S.exp!==null){ var e=S.exp, en=e.charAt(0)==='-'; e=e.replace('-',''); s+=(en?' -':'  ')+('00'+e).slice(-2); }
        return s;
      }
      return fmt(S.x);
    }
    function valorEnt(){ var m=S.man||'0'; if(m==='-'||m==='.'||m==='-.') m='0'; var v=parseFloat(m); if(S.exp!==null){ var e=parseInt(S.exp||'0',10)||0; v=v*Math.pow(10,e); } return v; }
    function fim(){ if(S.ent){ S.x=valorEnt(); S.ent=false; S.man=''; S.exp=null; } }
    function sobe(){ S.t=S.z; S.z=S.y; S.y=S.x; }
    function desce(){ S.y=S.z; S.z=S.t; }
    function poe(v){ fim(); if(S.lift) sobe(); S.x=v; S.lift=true; }
    function err(n){ S.erro='Error '+n; S.ent=false; S.man=''; S.exp=null; }
    function chk(v,n){ if(!isFinite(v)||isNaN(v)){ err(n||0); return false; } return true; }
    function bin(f){ fim(); var r=f(S.y,S.x); if(!chk(r)) return; S.lx=S.x; S.x=r; desce(); S.lift=true; }
    function uni(f,n){ fim(); var r=f(S.x); if(!chk(r,n)) return; S.lx=S.x; S.x=r; S.lift=true; }
    function arred(v,d){ var p=Math.pow(10,d); return Math.round(v*p+(v>=0?1e-9:-1e-9))/p; }

    /* ---------- financeiro ---------- */
    function tvm(k){
      var F=S.fin, n=F.n, i=F.i/100, s=S.beg?1:0, pv=F.pv, pmt=F.pmt, fv=F.fv, r;
      function fat(ii){ return Math.pow(1+ii,n); }
      if(k==='fv'){ r = i===0 ? -(pv+pmt*n) : -(pv*fat(i)+pmt*(1+i*s)*(fat(i)-1)/i); }
      else if(k==='pv'){ r = i===0 ? -(fv+pmt*n) : -(fv/fat(i)+pmt*(1+i*s)*(1-1/fat(i))/i); }
      else if(k==='pmt'){ if(n===0) return null; r = i===0 ? -(pv+fv)/n : -(pv+fv/fat(i))/((1+i*s)*(1-1/fat(i))/i); }
      else if(k==='n'){
        if(i===0){ if(pmt===0) return null; r=-(pv+fv)/pmt; }
        else{ var a=pmt*(1+i*s)-fv*i, b=pmt*(1+i*s)+pv*i; if(a/b<=0) return null; r=Math.log(a/b)/Math.log(1+i); }
        if(!(r>0)) return null;
        var fl=Math.floor(r+1e-9); r=(r-fl>1e-9)?fl+1:fl;              /* HP 12C arredonda n para cima */
      }
      else if(k==='i'){
        function f(ii){ if(Math.abs(ii)<1e-12) return pv+pmt*n+fv; var q=fat(ii); return pv+pmt*(1+ii*s)*(1-1/q)/ii+fv/q; }
        r=raiz(f); if(r===null) return null; r*=100;
      }
      return (r===undefined||!isFinite(r))?null:r;
    }
    function raiz(f){
      var pts=[-0.99,-0.9,-0.5,-0.2,-0.05,1e-7,0.001,0.005,0.01,0.02,0.05,0.1,0.2,0.5,1,2,5,10,100];
      var ini=null;
      /* procura a troca de sinal mais perto de zero positivo, depois negativo */
      var ordem=[]; for(var k=5;k<pts.length-1;k++) ordem.push([pts[k],pts[k+1]]); for(var j=4;j>=0;j--) ordem.push([pts[j],pts[j+1]]);
      for(var o=0;o<ordem.length;o++){ var a=ordem[o][0], b=ordem[o][1], fa=f(a), fb=f(b); if(isFinite(fa)&&isFinite(fb)&&fa*fb<=0){ ini=[a,b,fa]; break; } }
      if(!ini) return null;
      var a2=ini[0], b2=ini[1], fa2=ini[2];
      for(var it=0;it<200;it++){ var m=(a2+b2)/2, fm=f(m); if(fa2*fm<=0){ b2=m; } else { a2=m; fa2=fm; } if(Math.abs(b2-a2)<1e-15) break; }
      return (a2+b2)/2;
    }
    function teclaFin(k){
      fim();
      if(S.ultFin){                                   /* tecla financeira logo depois de outra: calcula */
        var r=tvm(k); if(r===null){ err(5); S.ultFin=false; return; }
        S.fin[k]=r; if(S.lift) sobe(); S.x=r; S.lift=true;
      } else { S.fin[k]=S.x; S.lift=true; }
      S.ultFin=true;
    }
    function npv(){
      var i=S.fin.i/100, n=Math.round(S.fin.n), t=0, s=S.reg[0];
      for(var j=1;j<=n;j++){ var c=S.reg[j]||0, nj=S.nj[j]||1; for(var q=0;q<nj;q++){ t++; s+=c/Math.pow(1+i,t); } }
      return s;
    }
    function irr(){
      var n=Math.round(S.fin.n), salva=S.fin.i;
      var r=raiz(function(ii){ S.fin.i=ii*100; return npv(); });
      S.fin.i=salva; return r===null?null:r*100;
    }
    function amort(){
      fim(); var p=Math.round(S.x), i=S.fin.i/100, pv=S.fin.pv, pmt=arred(S.fin.pmt,S.dec), ti=0, tp=0;
      if(p<=0){ err(5); return; }
      for(var k=0;k<p;k++){
        var juros=(S.beg && S.fin.n===0 && k===0)?0:arred(-pv*i,S.dec);
        var princ=pmt-juros; ti+=juros; tp+=princ; pv+=princ;
      }
      S.fin.pv=pv; S.fin.n+=p; S.lx=S.x;
      S.z=p; S.y=arred(tp,S.dec); S.x=arred(ti,S.dec); S.lift=true;
    }
    /* ---------- datas ---------- */
    function lerData(v){
      var a=Math.abs(v), d1=Math.floor(a+1e-9), r=Math.round((a-d1)*1000000), d2=Math.floor(r/10000), ano=r%10000;
      var dia=S.dmy?d1:d2, mes=S.dmy?d2:d1;
      var dt=new Date(Date.UTC(ano,mes-1,dia));
      if(mes<1||mes>12||dia<1||dt.getUTCDate()!==dia||ano<1582) return null;
      return dt;
    }
    function dataNum(dt){ var d=dt.getUTCDate(), m=dt.getUTCMonth()+1, a=dt.getUTCFullYear(); return S.dmy?(d+(m*10000+a)/1000000):(m+(d*10000+a)/1000000); }
    function d360(a,b){ var d1=a.getUTCDate(),d2=b.getUTCDate(); if(d1===31) d1=30; if(d2===31&&d1===30) d2=30;
      return (b.getUTCFullYear()-a.getUTCFullYear())*360+(b.getUTCMonth()-a.getUTCMonth())*30+(d2-d1); }

    function fat(n){ if(n<0||n!==Math.floor(n)||n>69) return NaN; var r=1; for(var k=2;k<=n;k++) r*=k; return r; }

    function tecla(k){
      if(S.erro){ S.erro=''; if(k!=='CLX') return; }
      var era=S.data; S.data='';
      var pref=S.pref; S.pref='';
      var eraFin=S.ultFin; S.ultFin=false;

      if(pref==='STO'||pref==='RCL'){
        if(pref==='STO' && /^[+\-*/]$/.test(k)){ S.pref='STO'; S.stoOp=k; return; }
        if(/^[0-9]$/.test(k)){
          var r=+k; fim();
          if(pref==='STO'){ var op=S.stoOp; S.stoOp='';
            if(op==='+') S.reg[r]+=S.x; else if(op==='-') S.reg[r]-=S.x; else if(op==='*') S.reg[r]*=S.x; else if(op==='/') { if(S.x===0){ err(0); return; } S.reg[r]/=S.x; } else S.reg[r]=S.x;
            S.lift=true; }
          else poe(S.reg[r]);
          return;
        }
        if(['n','i','PV','PMT','FV'].indexOf(k)>=0){ var kk=k.toLowerCase(); fim(); if(pref==='STO'){ S.fin[kk]=S.x; S.lift=true; } else poe(S.fin[kk]); return; }
        S.stoOp=''; return;
      }
      if(pref==='f'){
        if(/^[0-9]$/.test(k)){ fim(); S.dec=+k; return; }
        switch(k){
          case 'XY': S.fin={n:0,i:0,pv:0,pmt:0,fv:0}; return;                      /* CLEAR FIN */
          case 'CLX': S.x=S.y=S.z=S.t=S.lx=0; S.fin={n:0,i:0,pv:0,pmt:0,fv:0}; for(var q=0;q<S.reg.length;q++) S.reg[q]=0; S.nj=[]; S.ent=false; S.man=''; S.exp=null; S.lift=false; return; /* CLEAR REG */
          case 'ENTER': return;                                                     /* CLEAR PREFIX */
          case 'SST': for(var q2=1;q2<=6;q2++) S.reg[q2]=0; S.x=S.y=S.z=S.t=0; return; /* CLEAR SIGMA */
          case 'n': amort(); return;
          case 'PV': fim(); var v=npv(); if(!chk(v,5)) return; S.fin.pv=v; poe(v); return;
          case 'FV': fim(); var ir=irr(); if(ir===null){ err(3); return; } S.fin.i=ir; poe(ir); return;
          case 'PMT': uni(function(x){ return arred(x,S.dec); }); return;            /* RND */
          default: S.erro='Função não disponível'; return;
        }
      }
      if(pref==='g'){
        switch(k){
          case 'n': fim(); S.x=S.x*12; S.fin.n=S.x; S.lift=true; S.ultFin=true; return;
          case 'i': fim(); S.x=S.x/12; S.fin.i=S.x; S.lift=true; S.ultFin=true; return;
          case 'PV': fim(); S.reg[0]=S.x; S.fin.n=0; S.nj=[]; S.lift=true; return;  /* CF0 */
          case 'PMT': fim(); var j=Math.round(S.fin.n)+1; if(j>20){ err(6); return; } S.fin.n=j; S.reg[j]=S.x; S.nj[j]=1; S.lift=true; return; /* CFj */
          case 'FV': fim(); var x=S.x; if(x!==Math.floor(x)||x<1||x>99){ err(6); return; } S.nj[Math.round(S.fin.n)]=x; S.lift=true; return; /* Nj */
          case '7': S.beg=true; return;
          case '8': S.beg=false; return;
          case '4': S.dmy=true; return;
          case '5': S.dmy=false; return;
          case 'YX': uni(Math.sqrt,0); return;
          case 'INV': uni(Math.exp); return;
          case 'PT': uni(Math.log,0); return;
          case 'DP': uni(function(x){ return x-Math.trunc(x); }); return;
          case 'P': uni(Math.trunc); return;
          case '*': uni(function(x){ return x*x; }); return;
          case '3': uni(fat,0); return;
          case 'ENTER': poe(S.lx); return;                                        /* LSTx */
          case 'EEX': { fim(); var a=lerData(S.y), b=lerData(S.x); if(!a||!b){ err(8); return; }   /* DELTA DYS */
            var reais=Math.round((b-a)/86400000), c360=d360(a,b); S.lx=S.x; S.x=reais; S.y=c360; S.lift=true; return; }
          case 'CHS': { fim(); var dt=lerData(S.y); if(!dt){ err(8); return; }                    /* DATE */
            var nd=new Date(dt.getTime()+Math.round(S.x)*86400000); var res=dataNum(nd); S.lx=S.x; S.x=res; desce(); S.lift=true;
            var dw=nd.getUTCDay()||7, dd=('0'+nd.getUTCDate()).slice(-2), mm=('0'+(nd.getUTCMonth()+1)).slice(-2);
            S.data=(S.dmy?(nd.getUTCDate()+','+mm):((nd.getUTCMonth()+1)+','+dd))+','+nd.getUTCFullYear()+'   '+dw; return; }
          default: S.erro='Função não disponível'; return;
        }
      }
      if(/^[0-9]$/.test(k)||k==='.'){
        if(!S.ent){ if(S.lift) sobe(); S.ent=true; S.man=''; S.exp=null; }
        if(S.exp!==null){ if(k==='.') return; var e=S.exp.replace('-',''); e=(e+k).slice(-2); S.exp=(S.exp.charAt(0)==='-'?'-':'')+e; S.x=valorEnt(); return; }
        if(k==='.'){ if(S.man.indexOf('.')>=0) return; S.man=(S.man===''||S.man==='-')?S.man+'0.':S.man+'.'; }
        else { if(S.man.replace(/[-.]/g,'').length>=10) return; S.man=(S.man==='0')?k:(S.man==='-0'?'-'+k:S.man+k); }
        S.x=valorEnt(); return;
      }
      switch(k){
        case 'f': S.pref='f'; S.ultFin=eraFin; return;
        case 'g': S.pref='g'; S.ultFin=eraFin; return;
        case 'STO': S.pref='STO'; return;
        case 'RCL': S.pref='RCL'; return;
        case 'ENTER': fim(); sobe(); S.lift=false; return;
        case 'CLX': S.ent=false; S.man=''; S.exp=null; S.x=0; S.lift=false; return;
        case 'BKSP': if(S.ent){ if(S.exp!==null){ S.exp=null; } else { S.man=S.man.slice(0,-1); if(S.man===''||S.man==='-'){ S.ent=false; S.man=''; S.x=0; S.lift=false; return; } } S.x=valorEnt(); } else { S.x=0; S.lift=false; } return;
        case 'CHS':
          if(S.ent){ if(S.exp!==null){ S.exp=S.exp.charAt(0)==='-'?S.exp.slice(1):'-'+S.exp; } else { S.man=S.man.charAt(0)==='-'?S.man.slice(1):'-'+(S.man||'0'); } S.x=valorEnt(); }
          else S.x=-S.x;
          return;
        case 'EEX': if(!S.ent){ if(S.lift) sobe(); S.ent=true; S.man='1'; } if(S.exp===null) S.exp=''; return;
        case '+': bin(function(y,x){ return y+x; }); return;
        case '-': bin(function(y,x){ return y-x; }); return;
        case '*': bin(function(y,x){ return y*x; }); return;
        case '/': fim(); if(S.x===0){ err(0); return; } bin(function(y,x){ return y/x; }); return;
        case 'YX': bin(function(y,x){ return Math.pow(y,x); }); return;
        case 'INV': fim(); if(S.x===0){ err(0); return; } uni(function(x){ return 1/x; }); return;
        case 'P': fim(); S.lx=S.x; S.x=S.y*S.x/100; S.lift=true; return;
        case 'PT': fim(); if(S.y===0){ err(0); return; } S.lx=S.x; S.x=S.x/S.y*100; S.lift=true; return;
        case 'DP': fim(); if(S.y===0){ err(0); return; } S.lx=S.x; S.x=(S.x-S.y)/S.y*100; S.lift=true; return;
        case 'RDN': fim(); var x0=S.x; S.x=S.y; S.y=S.z; S.z=S.t; S.t=x0; S.lift=true; return;
        case 'XY': fim(); var t0=S.x; S.x=S.y; S.y=t0; S.lift=true; return;
        case 'n': case 'i': case 'PV': case 'PMT': case 'FV':
          S.ultFin=eraFin; teclaFin(k.toLowerCase()); return;
        case 'SIGMA': S.erro='Função não disponível'; return;
      }
    }
    return { tecla:tecla, visor:visor, estado:S,
      ind:function(){ return {f:S.pref==='f', g:S.pref==='g', beg:S.beg, dmy:S.dmy, sto:S.pref==='STO'||S.pref==='RCL'}; } };
  }
  root.APARAT_HP12C=criar;
  if(typeof module!=='undefined') module.exports=criar;
})(typeof window!=='undefined'?window:globalThis);
