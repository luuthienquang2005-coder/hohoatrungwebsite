(function(){
'use strict';
var MN=JSON.parse(document.getElementById('mnData').textContent);
var $=function(id){return document.getElementById(id);};
var Y0=MN.y0,NY=MN.d.length,DAT=MN.d;
var REF=[
 {k:'mndgc',z:43.30,t:'MNDGC +43,30',c:'--mnGC',d:[6,4],all:1},
 {k:'mndbt',z:41.10,t:'MNDBT +41,10',c:'--mnBT',d:[]},
 {k:'mnc',z:26.50,t:'MNC +26,50',c:'--mnC',d:[]},
 {k:'day',z:22.00,t:'Đáy +22,00',c:'--mnDay',d:[]}];
var refs=function(){return REF.filter(function(r){return !r.all||S.mode==='all';});};
var ZMIN=20,ZMAX=46,MNDBT=41.10,MNC=26.50;
var TH=['Th1','Th2','Th3','Th4','Th5','Th6','Th7','Th8','Th9','Th10','Th11','Th12'];
var MDAY=[0,31,59,90,120,151,181,212,243,273,304,334];
var css=function(v){return getComputedStyle(document.documentElement).getPropertyValue(v).trim();};
var vn=function(x,n){return x.toFixed(n==null?2:n).replace('.',',');};
var isLeap=function(y){return y%4===0&&(y%100!==0||y%400===0);};
var dOf=function(y,i){var d=new Date(Date.UTC(y,0,1+i));return ('0'+d.getUTCDate()).slice(-2)+'/'+('0'+(d.getUTCMonth()+1)).slice(-2)+'/'+y;};
/* trục ngày trong năm chuẩn hoá 0..365 (năm nhuận giữ ngày 29/2 ở vị trí 59) */
var pos=function(y,i){return isLeap(y)?i:(i>=59?i+1:i);};
var val=function(y,i){var a=DAT[y-Y0];var v=a&&a[i];return v==null?null:v/100;};
/* dải min–max và trung vị theo ngày */
var BAND=[];(function(){for(var p=0;p<366;p++){var a=[];for(var k=0;k<NY;k++){var y=Y0+k,i=isLeap(y)?p:(p===59?58:(p>59?p-1:p));var v=DAT[k][i];if(v!=null)a.push(v/100);}a.sort(function(x,z){return x-z;});BAND.push(a.length?{mn:a[0],mx:a[a.length-1],md:a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2}:null);}})();
var S={mode:'nam',y:2025,cmp:null};
try{var sy=+localStorage.getItem('mnYear');if(sy>=Y0&&sy<Y0+NY)S.y=sy;}catch(e){}
var ys=$('mnYear'),yc=document.createElement('select');
for(var k=NY-1;k>=0;k--){ys.add(new Option(String(Y0+k),Y0+k));yc.add(new Option(String(Y0+k),Y0+k));}
ys.value=S.y;yc.value=S.y-1>=Y0?S.y-1:Y0+1;
function stats(y){var a=DAT[y-Y0],mx=null,mn=null,im=0,in_=0,n=0,miss=0,below=0,above=0,first=null,last=null;
 for(var i=0;i<a.length;i++){var v=a[i];if(v==null){miss++;continue;}v/=100;n++;if(first==null)first=i;last=i;if(mx==null||v>mx){mx=v;im=i;}if(mn==null||v<mn){mn=v;in_=i;}if(v<MNC)below++;if(v>MNDBT)above++;}
 return {mx:mx,im:im,mn:mn,in_:in_,n:n,miss:miss,below:below,above:above,first:first,last:last,len:a.length};}
function kpis(){var h='';
 if(S.mode==='nam'){var s=stats(S.y),a=DAT[S.y-Y0];
  if(!s.n){$('mnKpi').innerHTML='<div class="kpi"><span class="l">Năm '+S.y+'</span><b>Chưa có số liệu</b></div>';return;}
  var dz=a[s.last]/100-a[s.first]/100;
  h+=kp('Cao nhất',vn(s.mx),dOf(S.y,s.im)+(s.mx>MNDBT?' · vượt MNDBT '+vn(s.mx-MNDBT)+' m':''),s.mx>MNDBT?'warn':'');
  h+=kp('Thấp nhất',vn(s.mn),dOf(S.y,s.in_)+(s.mn<MNC?' · dưới MNC '+vn(MNC-s.mn)+' m':''),s.mn<MNC?'bad':'');
  h+=kp('Ngày dưới MNC',String(s.below),'ngày',s.below?'bad':'');
  h+=kp('Ngày trên MNDBT',String(s.above),'ngày',s.above?'warn':'');
  h+=kp('Cuối kỳ so với đầu kỳ',(dz>=0?'+':'')+vn(dz),dOf(S.y,s.first).slice(0,5)+' → '+dOf(S.y,s.last).slice(0,5));
  if(s.miss)h+=kp('Ngày thiếu số liệu',String(s.miss),'trên '+s.len+' ngày','none');
 }else{var gx=null,gn=null,yx,yn,ix,inn,tot=0,miss=0,ab=0,be=0;
  for(var k=0;k<NY;k++){var a2=DAT[k];for(var i=0;i<a2.length;i++){var v=a2[i];if(v==null){miss++;continue;}v/=100;tot++;if(gx==null||v>gx){gx=v;yx=Y0+k;ix=i;}if(gn==null||v<gn){gn=v;yn=Y0+k;inn=i;}if(v>MNDBT)ab++;if(v<MNC)be++;}}
  h+=kp('Cao nhất 1990–2025',vn(gx),dOf(yx,ix),'warn');h+=kp('Thấp nhất 1990–2025',vn(gn),dOf(yn,inn),'bad');
  h+=kp('Ngày trên MNDBT',String(ab),'trong '+tot+' ngày có số liệu','warn');h+=kp('Ngày dưới MNC',String(be),'ngày','bad');h+=kp('Ngày thiếu số liệu',String(miss),'chủ yếu 2017, 2019–2021, 2025','none');}
 $('mnKpi').innerHTML=h;}
function kp(l,v,s,c){return '<div class="kpi mnk'+(c?' '+c:'')+'"><span class="l">'+l+'</span><b>'+v+'</b><span class="s">'+(s||'')+'</span></div>';}
function legend(){var it=[];
 it.push(['line','--mnLine','Mực nước thực đo']);
 refs().forEach(function(r){it.push([r.d.length?'dash':'line',r.c,r.t]);});
 $('mnLeg').innerHTML=it.map(function(t){return '<span><i class="'+t[0]+'" style="--c:var('+t[1]+')"></i>'+t[2]+'</span>';}).join('');}
/* ---------- biểu đồ chính ---------- */
var G=null;
function setup(cv){var r=cv.getBoundingClientRect(),d=window.devicePixelRatio||1;cv.width=Math.max(10,Math.round(r.width*d));cv.height=Math.max(10,Math.round(r.height*d));var x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);return {x:x,w:r.width,h:r.height};}
function draw(){var cv=$('mnChart');if(!cv.offsetParent)return;var o=setup(cv),x=o.x,W=o.w,H=o.h;
 var nar=W<560,L=nar?38:46,R=nar?8:118,T=12,B=28,pw=W-L-R,ph=H-T-B;
 var all=S.mode==='all',NX=all?0:366,tot=0,offs=[];
 if(all){for(var k=0;k<NY;k++){offs.push(tot);tot+=DAT[k].length;}NX=tot;}
 var X=function(p){return L+p/(NX-1)*pw;},Z=function(z){return T+(ZMAX-z)/(ZMAX-ZMIN)*ph;};
 G={L:L,R:R,T:T,B:B,pw:pw,ph:ph,NX:NX,offs:offs,X:X,Z:Z,W:W,H:H};
 x.clearRect(0,0,W,H);
 /* vùng dung tích */
 var zone=function(a,b,c){x.fillStyle=css(c);x.fillRect(L,Z(b),pw,Z(a)-Z(b));};

 /* lưới */
 x.font='11px system-ui,Segoe UI,sans-serif';x.lineWidth=1;x.fillStyle=css('--mute');x.textAlign='right';x.textBaseline='middle';
 for(var z=ZMIN;z<=ZMAX;z+=2){x.strokeStyle=css('--line');x.globalAlpha=.7;x.beginPath();x.moveTo(L,Math.round(Z(z))+.5);x.lineTo(L+pw,Math.round(Z(z))+.5);x.stroke();x.globalAlpha=1;x.fillText(vn(z,0),L-6,Z(z));}
 x.textAlign='center';x.textBaseline='top';
 if(!all){for(var m=0;m<12;m++){var p0=MDAY[m]+(m>=2?1:0),p1=m<11?MDAY[m+1]+(m+1>=2?1:0):366;x.strokeStyle=css('--line');x.globalAlpha=.7;x.beginPath();x.moveTo(Math.round(X(p0))+.5,T);x.lineTo(Math.round(X(p0))+.5,T+ph);x.stroke();x.globalAlpha=1;x.fillText(nar?String(m+1):TH[m],X((p0+p1)/2),T+ph+7);}}
 else{for(var k2=0;k2<NY;k2++){var yy=Y0+k2,px=X(offs[k2]);x.strokeStyle=css('--line');x.globalAlpha=yy%5===0?.9:.35;x.beginPath();x.moveTo(Math.round(px)+.5,T);x.lineTo(Math.round(px)+.5,T+ph);x.stroke();x.globalAlpha=1;if(yy%(nar?10:5)===0)x.fillText(String(yy),px,T+ph+7);}}
 /* dải và trung vị */
 if(false){x.fillStyle=css('--mnBand');x.beginPath();var st=false;for(var p=0;p<366;p++){var b=BAND[p];if(!b)continue;st?x.lineTo(X(p),Z(b.mx)):(x.moveTo(X(p),Z(b.mx)),st=true);}for(p=365;p>=0;p--){b=BAND[p];if(b)x.lineTo(X(p),Z(b.mn));}x.closePath();x.fill();}
 if(false){x.strokeStyle=css('--mute');x.lineWidth=1.4;x.setLineDash([5,4]);x.beginPath();st=false;for(p=0;p<366;p++){b=BAND[p];if(!b){st=false;continue;}st?x.lineTo(X(p),Z(b.md)):(x.moveTo(X(p),Z(b.md)),st=true);}x.stroke();x.setLineDash([]);}
 /* đường tham chiếu */
 refs().forEach(function(r){x.strokeStyle=css(r.c);x.lineWidth=r.k==='mndbt'||r.k==='mnc'?1.8:1.4;x.setLineDash(r.d);x.beginPath();x.moveTo(L,Z(r.z));x.lineTo(L+pw,Z(r.z));x.stroke();x.setLineDash([]);
  if(!nar){x.fillStyle=css(r.c);x.textAlign='left';x.textBaseline='middle';x.font='600 11px system-ui,Segoe UI,sans-serif';var ty=Z(r.z);if(r.k==='mndgc')ty+=2;if(r.k==='dinh')ty-=2;x.fillText(r.t,L+pw+6,ty);x.font='11px system-ui,Segoe UI,sans-serif';}});
 /* chuỗi */
 var series=function(y,c,w){var a=DAT[y-Y0];x.strokeStyle=css(c);x.lineWidth=w;x.lineJoin='round';x.beginPath();var on=false;for(var i=0;i<a.length;i++){var v=a[i];if(v==null){on=false;continue;}var px=X(pos(y,i)),py=Z(v/100);on?x.lineTo(px,py):(x.moveTo(px,py),on=true);}x.stroke();};
 if(!all){series(S.y,'--mnLine',2.4);
  var s=stats(S.y);if(s.n){mark(x,X(pos(S.y,s.im)),Z(s.mx),css('--mnLine'),vn(s.mx),-1,W);mark(x,X(pos(S.y,s.in_)),Z(s.mn),css('--mnLine'),vn(s.mn),1,W);}
  if(s.miss){var a=DAT[S.y-Y0];x.fillStyle=css('--none');x.globalAlpha=.18;for(var i=0;i<a.length;i++)if(a[i]==null)x.fillRect(X(pos(S.y,i))-pw/732,T,pw/366+.5,ph);x.globalAlpha=1;}}
 else{x.strokeStyle=css('--mnLine');x.lineWidth=1.1;x.beginPath();var on=false;for(var k3=0;k3<NY;k3++){var a3=DAT[k3];for(var i3=0;i3<a3.length;i3++){var v3=a3[i3];if(v3==null){on=false;continue;}var px3=X(offs[k3]+i3),py3=Z(v3/100);on?x.lineTo(px3,py3):(x.moveTo(px3,py3),on=true);}}x.stroke();}
 x.strokeStyle=css('--line');x.lineWidth=1;x.strokeRect(L+.5,T+.5,pw-1,ph-1);
 if(hov!=null)hover(hov);}
function mark(x,px,py,c,t,dir,W){x.fillStyle=c;x.beginPath();x.arc(px,py,4,0,7);x.fill();x.strokeStyle=css('--panel');x.lineWidth=1.5;x.stroke();x.font='600 11px system-ui,Segoe UI,sans-serif';x.textAlign=px>W-170?'right':'left';x.textBaseline=dir<0?'bottom':'top';x.fillStyle=css('--ink');x.fillText(t,px+(px>W-170?-6:6),py+dir*6);}
/* ---------- di chuột ---------- */
var hov=null,cvm=$('mnChart'),tip=$('mnTip');
function hover(mx){if(!G)return;var p=Math.round((mx-G.L)/G.pw*(G.NX-1));if(p<0||p>=G.NX){tip.hidden=true;return;}
 var x=cvm.getContext('2d'),d=window.devicePixelRatio||1,h='',py=null;
 if(S.mode==='nam'){var y=S.y,i=isLeap(y)?p:(p===59?-1:(p>59?p-1:p));if(i<0){i=58;}var v=val(y,i);h='<b>'+dOf(y,i)+'</b>';
  h+=v==null?'<div>Không có số liệu</div>':'<div><i style="background:var(--mnLine)"></i>'+y+': <b>'+vn(v)+' m</b></div><div class="mute">'+(v>=MNDBT?'Trên':'Dưới')+' MNDBT '+vn(Math.abs(v-MNDBT))+' m · '+(v>=MNC?'trên':'dưới')+' MNC '+vn(Math.abs(v-MNC))+' m</div>';
  if(false){var j=isLeap(S.cmp)?p:(p===59?-1:(p>59?p-1:p)),vc=j<0?null:val(S.cmp,j);h+='<div><i style="background:var(--mnCmp)"></i>'+S.cmp+': '+(vc==null?'—':'<b>'+vn(vc)+' m</b>')+'</div>';}
  var b=null;if(b)h+='<div class="mute">1990–2025: thấp nhất '+vn(b.mn)+' · trung vị '+vn(b.md)+' · cao nhất '+vn(b.mx)+'</div>';
  if(v!=null)py=G.Z(v);}
 else{var k=0;while(k<NY-1&&G.offs[k+1]<=p)k++;var i2=p-G.offs[k],v2=val(Y0+k,i2);h='<b>'+dOf(Y0+k,i2)+'</b>'+(v2==null?'<div>Không có số liệu</div>':'<div><b>'+vn(v2)+' m</b></div><div class="mute">'+(v2>=MNDBT?'Trên':'Dưới')+' MNDBT '+vn(Math.abs(v2-MNDBT))+' m</div><div class="mute">Bấm để xem riêng năm '+(Y0+k)+'</div>');if(v2!=null)py=G.Z(v2);}
 var px=G.X(p);x.save();x.strokeStyle=css('--ink');x.globalAlpha=.35;x.lineWidth=1;x.beginPath();x.moveTo(Math.round(px)+.5,G.T);x.lineTo(Math.round(px)+.5,G.T+G.ph);x.stroke();x.restore();
 if(py!=null){x.fillStyle=css('--mnLine');x.beginPath();x.arc(px,py,4.5,0,7);x.fill();x.strokeStyle=css('--panel');x.lineWidth=2;x.stroke();}
 tip.innerHTML=h;tip.hidden=false;var tw=tip.offsetWidth;tip.style.left=Math.min(Math.max(4,px+(px>G.W/2?-tw-14:14)),G.W-tw-4)+'px';tip.style.top=(G.T+8)+'px';}
cvm.addEventListener('mousemove',function(e){var r=cvm.getBoundingClientRect();var mx=e.clientX-r.left;hov=null;draw();hov=mx;hover(mx);});
cvm.addEventListener('mouseleave',function(){hov=null;tip.hidden=true;draw();});
cvm.addEventListener('click',function(e){if(S.mode!=='all'||!G)return;var r=cvm.getBoundingClientRect(),p=Math.round((e.clientX-r.left-G.L)/G.pw*(G.NX-1)),k=0;while(k<NY-1&&G.offs[k+1]<=p)k++;setYear(Y0+k);setMode('nam');});
/* ---------- bản đồ nhiệt nhiều năm ---------- */
var STOPS=[[22,'#8e1b1b'],[26.5,'#e8833a'],[28,'#f3d48a'],[33,'#a9d3e6'],[38,'#4b97c9'],[41.1,'#174f86'],[42.5,'#5b2a86'],[44.7,'#2a0f45']];
function hx(h){return [parseInt(h.substr(1,2),16),parseInt(h.substr(3,2),16),parseInt(h.substr(5,2),16)];}
function col(z){if(z<=STOPS[0][0])return hx(STOPS[0][1]);for(var i=1;i<STOPS.length;i++)if(z<=STOPS[i][0]){var a=STOPS[i-1],b=STOPS[i],t=(z-a[0])/(b[0]-a[0]),A=hx(a[1]),B=hx(b[1]);return [A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t];}return hx(STOPS[STOPS.length-1][1]);}
var HM=null;
function heat(){var cv=$('mnHeat');if(!cv||!cv.offsetParent)return;var rowH=window.innerWidth<560?9:12;cv.style.height=(NY*rowH+26)+'px';var o=setup(cv),x=o.x,W=o.w,L=40,R=8,T=4,pw=W-L-R;HM={L:L,T:T,pw:pw,rowH:rowH};
 x.clearRect(0,0,W,o.h);var cw=pw/366,miss=css('--chip');
 for(var k=0;k<NY;k++){var y=Y0+k,a=DAT[k],ry=T+k*rowH;for(var i=0;i<a.length;i++){var p=pos(y,i),v=a[i];if(v==null){x.fillStyle=miss;}else{var c=col(v/100);x.fillStyle='rgb('+(c[0]|0)+','+(c[1]|0)+','+(c[2]|0)+')';}x.fillRect(L+p*cw,ry,cw+.6,rowH-1);if(p===58&&!isLeap(y))x.fillRect(L+59*cw,ry,cw+.6,rowH-1);}
  x.fillStyle=y===S.y?css('--acc'):css('--mute');x.font=(y===S.y?'700 ':'')+'10.5px system-ui,Segoe UI,sans-serif';x.textAlign='right';x.textBaseline='middle';if(y%2===0||y===S.y||rowH>=12)x.fillText(String(y),L-6,ry+rowH/2);}
 if(S.mode==='nam'){var ky=S.y-Y0;x.strokeStyle=css('--ink');x.lineWidth=1.5;x.strokeRect(L-1,T+ky*rowH-1,pw+2,rowH+1);}
 x.fillStyle=css('--mute');x.font='10.5px system-ui,Segoe UI,sans-serif';x.textAlign='center';x.textBaseline='top';for(var m=0;m<12;m++){var p0=MDAY[m]+(m>=2?1:0);x.fillText(rowH<12?String(m+1):TH[m],L+(p0+15)*cw,T+NY*rowH+8);}}
var hc=$('mnHeat'),tip2=$('mnTip2');
function hpick(e){var r=hc.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top;if(!HM)return null;var k=Math.floor((my-HM.T)/HM.rowH),p=Math.floor((mx-HM.L)/HM.pw*366);if(k<0||k>=NY||p<0||p>365)return null;var y=Y0+k,i=isLeap(y)?p:(p===59?-1:(p>59?p-1:p));return {y:y,i:i<0?58:i,mx:mx,my:my};}
if(hc)hc.addEventListener('mousemove',function(e){var h=hpick(e);if(!h){tip2.hidden=true;return;}var v=val(h.y,h.i);tip2.innerHTML='<b>'+dOf(h.y,h.i)+'</b><div>'+(v==null?'Không có số liệu':'<b>'+vn(v)+' m</b>')+'</div>';tip2.hidden=false;var tw=tip2.offsetWidth;tip2.style.left=Math.min(h.mx+12,hc.clientWidth-tw-4)+'px';tip2.style.top=(h.my+12)+'px';});
if(hc)hc.addEventListener('mouseleave',function(){tip2.hidden=true;});
if(hc)hc.addEventListener('click',function(e){var h=hpick(e);if(!h)return;setYear(h.y);setMode('nam');$('mnChart').scrollIntoView({behavior:'smooth',block:'center'});});
function scale(){if(!$('mnScale'))return;var g=STOPS.map(function(s){return s[1]+' '+((s[0]-22)/(44.7-22)*100).toFixed(1)+'%';}).join(',');
 $('mnScale').innerHTML='<div class="bar" style="background:linear-gradient(90deg,'+g+')"></div><div class="tk">'+[[22,'22 m'],[26.5,'26,5 MNC'],[33,'33'],[38,'38'],[41.1,'41,1'],[44.7,'44,7']].map(function(t){return '<span style="left:'+((t[0]-22)/(44.7-22)*100)+'%">'+t[1]+'</span>';}).join('')+'</div><div class="mnmiss"><i></i>Thiếu số liệu</div>';
 $('mnNote2').textContent='Mỗi hàng là một năm, mỗi ô là một ngày. Màu cam đỏ là mực nước xuống gần hoặc dưới MNC (mùa kiệt); xanh đậm là hồ đầy ở MNDBT; tím là mực nước vượt MNDBT khi xả lũ. Nguồn: sổ đo mực nước 07h00 (MN_HoaTrung_1990-2025_HD_Full.xls).';}
/* ---------- điều khiển ---------- */
function setYear(y){if(y<Y0||y>=Y0+NY)return;S.y=y;ys.value=y;try{localStorage.setItem('mnYear',y);}catch(e){}render();}
function setMode(m){S.mode=m;document.querySelectorAll('#mnMode button').forEach(function(b){b.classList.toggle('on',b.dataset.m===m);});$('mnYrBox').style.visibility=m==='nam'?'':'hidden';$('mnYrBox').style.display=m==='ss'?'none':'';$('mnMain').hidden=m==='ss';$('mnSs').hidden=m!=='ss';$('mnH').textContent=m==='ss'?'So sánh thông số mực nước':'Mực nước thực đo của hồ';if(m==='ss'){if(window.stRender)window.stRender();return;}render();}
function render(){if(S.mode==='ss'){if(window.stRender)window.stRender();return;}$('mnPrev').disabled=S.y<=Y0;$('mnNext').disabled=S.y>=Y0+NY-1;kpis();legend();draw();heat();}
ys.onchange=function(){setYear(+ys.value);};
$('mnPrev').onclick=function(){setYear(S.y-1);};$('mnNext').onclick=function(){setYear(S.y+1);};
document.querySelectorAll('#mnMode button').forEach(function(b){b.onclick=function(){setMode(b.dataset.m);};});
var cmpSync=function(){S.cmp=$('mnCmpOn').checked?+yc.value:null;if(S.cmp===S.y){S.cmp=null;}yc.disabled=!$('mnCmpOn').checked;legend();draw();};

document.addEventListener('keydown',function(e){if(!$('v-mucnuoc').classList.contains('on')||S.mode!=='nam')return;var t=e.target.tagName;if(t==='INPUT'||t==='SELECT'||t==='TEXTAREA')return;if(e.key==='ArrowLeft'){setYear(S.y-1);e.preventDefault();}if(e.key==='ArrowRight'){setYear(S.y+1);e.preventDefault();}});
var rt=null;window.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){draw();heat();},80);});
new MutationObserver(function(){draw();heat();}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
scale();window.mnShow=function(){setTimeout(render,0);};
if($('v-mucnuoc').classList.contains('on'))window.mnShow();
})();
