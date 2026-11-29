(function(){
'use strict';
var $=function(id){return document.getElementById(id);};
var D=JSON.parse($('mcData').textContent),ZFV=JSON.parse($('zfvData').textContent);
var vn=function(x,n){return x.toFixed(n==null?2:n).replace('.',',');};
var LV=[{k:'tcs',z:45.60,t:'Tường chắn sóng +45,60',c:'--mcTcs',d:'5 4'},{k:'dinh',z:44.70,t:'Đỉnh đập +44,70',c:'--mcDinh',d:'5 4'},{k:'lkt',z:43.62,t:'MN lũ kiểm tra +43,62',c:'--mcLkt',d:'5 4'},{k:'dgc',z:43.26,t:'MNDGC +43,26',c:'--mcDgc',d:'5 4'},{k:'bt',z:41.10,t:'MNDBT +41,10',c:'--mcBt',d:''},{k:'mnc',z:26.50,t:'MNC +26,50',c:'--mcMnc',d:''}];
var S={z:41.10,src:'z23'};try{var sz=+localStorage.getItem('mcZ');if(sz>=22&&sz<=45.6)S.z=sz;}catch(e){}
function interp(tab,z,col){if(z<=tab[0][0])return tab[0][col];for(var i=1;i<tab.length;i++)if(z<=tab[i][0]){var a=tab[i-1],b=tab[i],t=(z-a[0])/(b[0]-a[0]);return a[col]+(b[col]-a[col])*t;}var n=tab.length,a2=tab[n-2],b2=tab[n-1];return b2[col]+(b2[col]-a2[col])*(z-b2[0])/(b2[0]-a2[0]);}
/* điểm nước chạm mái thượng lưu */
function xHit(z){var T=D.top;for(var i=0;i<T.length;i++)if(T[i][1]>=z){if(i===0)return T[0][0];var a=T[i-1],b=T[i];return a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]);}return T[T.length-1][0];}
var NS='http://www.w3.org/2000/svg',svg=$('mcSvg');
var X0=-56,X1=95,ZB=20.6,ZT=47,K=6,KZ=12,AX=34;/* px/m ngang, px/m đứng */
var W=(X1-X0)*K+AX,H=(ZT-ZB)*KZ,LBL=190;
svg.setAttribute('viewBox','0 0 '+(W+LBL)+' '+(H+4));
var px=function(x){return AX+(x-X0)*K;},pz=function(z){return (ZT-z)*KZ;};
function el(t,a,p){var e=document.createElementNS(NS,t);for(var k in a)e.setAttribute(k,a[k]);(p||svg).appendChild(e);return e;}
/* lớp nền */
var gW=el('g',{}),gDam=el('g',{}),gL=el('g',{}),gM=el('g',{});
var water=el('path',{class:'mc-water'},gW),wline=el('line',{class:'mc-wl'},gW);
D.poly.forEach(function(p){el('path',{d:'M'+p.p.map(function(q){return px(q[0]).toFixed(1)+','+pz(q[1]).toFixed(1);}).join('L')+'Z',fill:p.c,stroke:'rgba(0,0,0,.35)','stroke-width':.6,'stroke-linejoin':'round'},gDam).appendChild(document.createElementNS(NS,'title')).textContent=p.m;});
el('line',{x1:AX,x2:W,y1:pz(21.14),y2:pz(21.14),class:'mc-base'},gDam);
var ly=-1e9;LV.filter(function(l){return l.k==='tcs'||l.k==='dinh';}).forEach(function(l){var y=pz(l.z);el('line',{x1:AX,x2:W,y1:y,y2:y,style:'stroke:var('+l.c+')','stroke-dasharray':l.d,class:'mc-lv'},gL);
 var ty=Math.max(y+4,ly+14);ly=ty;if(Math.abs(ty-y-4)>1)el('line',{x1:W,x2:W+6,y1:y,y2:ty-4,style:'stroke:var('+l.c+')',class:'mc-lv'},gL);var t=el('text',{x:W+9,y:ty,style:'fill:var('+l.c+')',class:'mc-lt'},gL);t.textContent=l.t;});
/* thước cao trình */
for(var z=22;z<=46;z+=2){var t=el('text',{x:AX-8,y:pz(z)+4,class:'mc-ax','text-anchor':'end'},gL);t.textContent=String(z);el('line',{x1:AX-4,x2:AX,y1:pz(z),y2:pz(z),class:'mc-tick'},gL);}el('line',{x1:AX,x2:AX,y1:0,y2:H,class:'mc-tick'},gL);
var dz=el('g',{class:'mc-dz'},gM),dzl=el('line',{},dz),dzt1=el('line',{},dz),dzt2=el('line',{},dz),dzx=el('text',{},dz),dot=el('circle',{r:5,class:'mc-dot'},gM);
var CREST=44.70,XC=D.top.reduce(function(a,b){return b[1]>a[1]?b:a;})[0];
function draw(){var z=S.z,xi=xHit(z);
 water.setAttribute('d','M'+AX+','+pz(z)+'L'+px(xi)+','+pz(z)+'L'+px(xi)+','+pz(21.14)+'L'+AX+','+pz(21.14)+'Z');
 wline.setAttribute('x1',AX);wline.setAttribute('x2',px(xi));wline.setAttribute('y1',pz(z));wline.setAttribute('y2',pz(z));
 dot.setAttribute('cx',px(xi));dot.setAttribute('cy',pz(z));
 var x=px(XC)-26,y1=pz(CREST),y2=pz(z),show=z<CREST-0.3;dz.style.display=show?'':'none';
 dzl.setAttribute('x1',x);dzl.setAttribute('x2',x);dzl.setAttribute('y1',y1);dzl.setAttribute('y2',y2);
 [[dzt1,y1],[dzt2,y2]].forEach(function(a){a[0].setAttribute('x1',x-5);a[0].setAttribute('x2',x+5);a[0].setAttribute('y1',a[1]);a[0].setAttribute('y2',a[1]);});
 dzx.setAttribute('x',x-8);dzx.setAttribute('y',(y1+y2)/2+4);dzx.setAttribute('text-anchor','end');dzx.textContent='ΔZ '+vn(CREST-z);
 var tab=ZFV[S.src],F=interp(tab,z,1),V=interp(tab,z,2);
 $('mcZ').innerHTML='+'+vn(z)+'<small> m</small>';$('mcF').innerHTML=vn(Math.max(0,F),4)+'<small> 10⁶ m²</small>';$('mcV').innerHTML=vn(Math.max(0,V),4)+'<small> 10⁶ m³</small>';
 $('mcD').innerHTML=(CREST-z>=0?vn(CREST-z):'+'+vn(z-CREST))+'<small> m</small>';
 $('mcR').value=z;try{localStorage.setItem('mcZ',z);}catch(e){}
 document.querySelectorAll('#mcPre button').forEach(function(b){b.classList.toggle('on',Math.abs(+b.dataset.z-z)<0.005);});}
$('mcPre').innerHTML=LV.slice().reverse().filter(function(l){return l.k!=='tcs';}).map(function(l){return '<button class="btn sm" data-z="'+l.z+'">'+l.t.split(' +')[0]+'</button>';}).join('');
document.querySelectorAll('#mcPre button').forEach(function(b){b.onclick=function(){S.z=+b.dataset.z;draw();};});
$('mcR').oninput=function(){S.z=+this.value;draw();};
document.querySelectorAll('#mcSrc button').forEach(function(b){b.onclick=function(){S.src=b.dataset.s;document.querySelectorAll('#mcSrc button').forEach(function(c){c.classList.toggle('on',c===b);});draw();};});
draw();
})();
