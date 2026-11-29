
(function(){
'use strict';
var $=function(id){return document.getElementById(id);};
var FD=JSON.parse($('flData').textContent),ZFV=JSON.parse($('zfvData').textContent);
var css=function(v){return getComputedStyle(document.documentElement).getPropertyValue(v).trim();};
var vn=function(x,n){return x.toFixed(n==null?2:n).replace('.',',');};
var LIST=[['p1','Lũ thiết kế P=1%'],['p02','Lũ kiểm tra P=0,2%'],['pmf','Lũ PMF'],['dh1999','Lũ điển hình 1999'],['p10','Lũ dẫn dòng P=10%']];
var REP={p1:[43.26,216.5],p02:[43.62,273.1],pmf:[44.87,499.8]};
var ZBT=41.10,B=40,M=0.385,LV=[[45.60,'Tường chắn sóng +45,60','--mcTcs',[5,4],'TCS +45,60'],[44.70,'Đỉnh đập +44,70','--mcDinh',[5,4],'Đỉnh +44,70'],[ZBT,'MNDBT +41,10','--mcBt',[],'MNDBT +41,10']];
var S={f:'p1',src:'z14',tp:0,play:false,spd:1},SIM=null;
function lin(xs,ys,x){if(x<=xs[0])return ys[0];for(var i=1;i<xs.length;i++)if(x<=xs[i])return ys[i-1]+(ys[i]-ys[i-1])*(x-xs[i-1])/(xs[i]-xs[i-1]);var n=xs.length;return ys[n-1]+(ys[n-1]-ys[n-2])*(x-xs[n-1])/(xs[n-1]-xs[n-2]);}
function sim(){var h=FD[S.f],tab=ZFV[S.src],zs=tab.map(function(r){return r[0];}),vs=tab.map(function(r){return r[2]*1e6;});
 var T=h.map(function(p){return p[0];}),Q=h.map(function(p){return p[1];}),tend=T[T.length-1],dt=30,n=Math.round(tend*3600/dt);
 var qo=function(z){return z>ZBT?M*B*Math.sqrt(2*9.81)*Math.pow(z-ZBT,1.5):0;};
 var v=lin(zs,vs,ZBT),o={t:[],qi:[],qo:[],z:[]};
 for(var k=0;k<=n;k++){var t=k*dt/3600,z=lin(vs,zs,v),qi=lin(T,Q,t),q=qo(z);o.t.push(t);o.qi.push(qi);o.qo.push(q);o.z.push(z);
  var z2=lin(vs,zs,v+(qi-q)*dt/2),qi2=lin(T,Q,t+dt/7200);v+=(qi2-qo(z2))*dt;}
 var im=function(a){var b=0;for(var i=1;i<a.length;i++)if(a[i]>a[b])b=i;return b;};o.iQi=im(o.qi);o.iQo=im(o.qo);o.iZ=im(o.z);o.tend=tend;return o;}
function idx(){return Math.min(SIM.t.length-1,Math.round(S.tp/SIM.tend*(SIM.t.length-1)));}
function hm(t){var m=Math.round(t*60);return Math.floor(m/60)+' giờ '+('0'+m%60).slice(-2)+' phút';}
function kpi(){var i=idx();$('flT').innerHTML=vn(SIM.t[i],1)+'<small> giờ</small>';
 $('flPh').textContent=i===0?'Bắt đầu, hồ ở MNDBT +41,10':i<SIM.iQi?'Lũ đang lên':i===SIM.t.length-1?'Kết thúc trận lũ':'Lũ đang rút';
 $('flQi').innerHTML=vn(SIM.qi[i],1)+'<small> m³/s</small>';$('flQo').innerHTML=vn(SIM.qo[i],1)+'<small> m³/s</small>';$('flZ').innerHTML='+'+vn(SIM.z[i])+'<small> m</small>';
 $('flQiM').textContent='Đỉnh '+vn(SIM.qi[SIM.iQi],1)+' m³/s lúc '+hm(SIM.t[SIM.iQi]);
 $('flQoM').textContent='Lớn nhất '+vn(SIM.qo[SIM.iQo],1)+' m³/s';
 $('flZM').textContent='Cao nhất +'+vn(SIM.z[SIM.iZ])+' m';
 $('flR').value=Math.round(S.tp/SIM.tend*1000);}
function setup(cv){var r=cv.getBoundingClientRect(),d=window.devicePixelRatio||1;cv.width=Math.max(10,Math.round(r.width*d));cv.height=Math.max(10,Math.round(r.height*d));var x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);return {x:x,w:r.width,h:r.height};}
function nice(v){var s=[50,100,200,250,500];for(var i=0;i<s.length;i++)if(v/s[i]<=7)return s[i];return 500;}
function frame(o,L,Rr,lo,hi,step,fmt,yl){var x=o.x,W=o.w,H=o.h,T=10,Bt=24,pw=W-L-Rr,ph=H-T-Bt;
 var X=function(t){return L+t/SIM.tend*pw;},Y=function(v){return T+(hi-v)/(hi-lo)*ph;};
 x.clearRect(0,0,W,H);x.font='11px ui-monospace,Consolas,monospace';x.textAlign='right';x.textBaseline='middle';x.lineWidth=1;
 for(var v=lo;v<=hi+1e-9;v+=step){x.strokeStyle=css('--line');x.beginPath();x.moveTo(L,Math.round(Y(v))+.5);x.lineTo(L+pw,Math.round(Y(v))+.5);x.stroke();x.fillStyle=css('--mute');x.fillText(fmt(v),L-6,Y(v));}
 x.textAlign='center';x.textBaseline='top';var ts=SIM.tend>16?4:2;for(var t=0;t<=SIM.tend+1e-9;t+=ts){x.fillStyle=css('--mute');x.fillText(t+'h',X(t),T+ph+7);x.strokeStyle=css('--line');x.beginPath();x.moveTo(Math.round(X(t))+.5,T+ph);x.lineTo(Math.round(X(t))+.5,T+ph+4);x.stroke();}
 if(yl){x.save();x.textAlign='left';x.textBaseline='top';x.fillStyle=css('--mute');x.fillText(yl,L+4,T+2);x.restore();}
 return {X:X,Y:Y,T:T,ph:ph,pw:pw,L:L};}
function line(x,g,arr,i1,col,w,alpha){x.strokeStyle=col;x.lineWidth=w;x.globalAlpha=alpha;x.lineJoin='round';x.beginPath();for(var k=0;k<=i1;k+=(k+4<=i1?4:1)){var px=g.X(SIM.t[k]),py=g.Y(arr[k]);if(k===0)x.moveTo(px,py);else x.lineTo(px,py);}x.stroke();x.globalAlpha=1;}
function dot(x,g,arr,i,col){x.fillStyle=col;x.strokeStyle=css('--panel');x.lineWidth=2;x.beginPath();x.arc(g.X(SIM.t[i]),g.Y(arr[i]),5,0,7);x.fill();x.stroke();}
function cursor(x,g,i){var px=Math.round(g.X(SIM.t[i]))+.5;x.strokeStyle=css('--mute');x.globalAlpha=.5;x.setLineDash([3,3]);x.lineWidth=1;x.beginPath();x.moveTo(px,g.T);x.lineTo(px,g.T+g.ph);x.stroke();x.setLineDash([]);x.globalAlpha=1;}
function draw(){var c1=$('flQ');if(!c1||!c1.offsetParent)return;var i=idx(),N=SIM.t.length-1,sm=window.innerWidth<600;
 var o=setup(c1),qm=Math.max(SIM.qi[SIM.iQi],SIM.qo[SIM.iQo]),st=nice(qm*1.1),nq=Math.ceil(qm*1.08/st),hi=nq*st;
 var zlo=46-nq,zhi=46;if(Math.min(SIM.z[0],ZBT)-0.5<zlo){nq=Math.ceil(46-Math.min(SIM.z[0],ZBT)+0.5);zlo=46-nq;hi=nq*st;}
 var g=frame(o,48,sm?40:48,0,hi,st,function(v){return String(v);},'m³/s'),x=o.x,ci=css('--flQi'),co=css('--flQo'),cz=css('--flZ');
 var ZY=function(z){return g.T+(zhi-z)/(zhi-zlo)*g.ph;},gz={X:g.X,Y:ZY};
 x.font='11px ui-monospace,Consolas,monospace';x.textAlign='left';x.textBaseline='middle';x.fillStyle=cz;for(var z=zlo;z<=zhi;z++)x.fillText(String(z),g.L+g.pw+6,ZY(z));
 x.textBaseline='top';x.textAlign='right';x.fillText('m',g.L+g.pw-4,g.T+2);
 LV.forEach(function(l){var y=ZY(l[0]);x.strokeStyle=css(l[2]);x.lineWidth=1.2;x.globalAlpha=.85;x.setLineDash(l[3].length?l[3]:[]);x.beginPath();x.moveTo(g.L,y);x.lineTo(g.L+g.pw,y);x.stroke();x.setLineDash([]);x.globalAlpha=1;
  x.fillStyle=css(l[2]);x.font='600 '+(sm?10:11)+'px system-ui,Segoe UI,sans-serif';x.textAlign='right';x.textBaseline='bottom';x.fillText(sm?l[4]:l[1],g.L+g.pw-4,y-2);});
 line(x,g,SIM.qi,N,ci,1.5,.18);line(x,g,SIM.qo,N,co,1.5,.18);line(x,gz,SIM.z,N,cz,1.5,.18);cursor(x,g,i);
 line(x,g,SIM.qi,i,ci,2.5,1);line(x,g,SIM.qo,i,co,2.5,1);line(x,gz,SIM.z,i,cz,2.5,1);x.setLineDash([]);
 dot(x,g,SIM.qi,i,ci);dot(x,g,SIM.qo,i,co);dot(x,gz,SIM.z,i,cz);}
function render(){kpi();draw();}
var last=0;function tick(ts){if(!S.play)return;var dtm=last?(ts-last)/1000:0;last=ts;S.tp+=dtm*S.spd*SIM.tend/12;if(S.tp>=SIM.tend){S.tp=SIM.tend;S.play=false;ui();}render();if(S.play)requestAnimationFrame(tick);}
function ui(){$('flPlay').textContent=S.play?'⏸ Dừng':(S.tp>=SIM.tend?'↺ Chạy lại':'▶ Chạy');}
function play(){if(S.play){S.play=false;ui();return;}if(S.tp>=SIM.tend)S.tp=0;S.play=true;last=0;ui();requestAnimationFrame(tick);}
function reset(autoplay){S.play=false;SIM=sim();S.tp=0;ui();render();if(autoplay)play();}
$('flPick').innerHTML=LIST.map(function(l){return '<button class="btn sm'+(l[0]===S.f?' on':'')+'" data-f="'+l[0]+'">'+l[1]+'</button>';}).join('');
document.querySelectorAll('#flPick button').forEach(function(b){b.onclick=function(){S.f=b.dataset.f;document.querySelectorAll('#flPick button').forEach(function(c){c.classList.toggle('on',c===b);});reset(true);};});
document.querySelectorAll('#flSrc button').forEach(function(b){b.onclick=function(){S.src=b.dataset.s;document.querySelectorAll('#flSrc button').forEach(function(c){c.classList.toggle('on',c===b);});var tp=S.tp,pl=S.play;SIM=sim();S.tp=tp;render();};});
document.querySelectorAll('#flSpd button').forEach(function(b){b.onclick=function(){S.spd=+b.dataset.x;document.querySelectorAll('#flSpd button').forEach(function(c){c.classList.toggle('on',c===b);});};});
$('flPlay').onclick=play;
$('flR').oninput=function(){S.play=false;S.tp=this.value/1000*SIM.tend;ui();render();};
SIM=sim();
var rt=null;window.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(draw,80);});
new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
window.flShow=function(){setTimeout(render,0);};
if($('v-mophonglu').classList.contains('on'))setTimeout(render,0);
})();
