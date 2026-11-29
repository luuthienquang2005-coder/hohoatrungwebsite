(function(){
'use strict';
var MN=JSON.parse(document.getElementById('mnData').textContent),Y0=MN.y0,D=MN.d,NY=D.length;
var $=function(id){return document.getElementById(id);};
var css=function(v){return getComputedStyle(document.documentElement).getPropertyValue(v).trim();};
var vn=function(x,n){return x.toFixed(n==null?2:n).replace('.',',');};
var dOf=function(y,i){var d=new Date(Date.UTC(y,0,1+i));return ('0'+d.getUTCDate()).slice(-2)+'/'+('0'+(d.getUTCMonth()+1)).slice(-2)+'/'+y;};
var R=[];for(var k=0;k<NY;k++){var a=D[k],mx=null,mn=null,im=0,in_=0,s=0,n=0;for(var i=0;i<a.length;i++){var v=a[i];if(v==null)continue;v/=100;n++;s+=v;if(mx==null||v>mx){mx=v;im=i;}if(mn==null||v<mn){mn=v;in_=i;}}
 R.push({y:Y0+k,max:mx,min:mn,avg:n?s/n:null,im:im,in_:in_,n:n,len:a.length});}
var KIND={max:{t:'cao nhất mỗi năm',l:'Mực nước cao nhất'},min:{t:'thấp nhất mỗi năm',l:'Mực nước thấp nhất'},avg:{t:'trung bình mỗi năm',l:'Mực nước trung bình'}};
var S={k:'max',v:'chart'},hov=-1,G=null;
var val=function(r){return r[S.k];};
var dateOf=function(r){return S.k==='max'?dOf(r.y,r.im):S.k==='min'?dOf(r.y,r.in_):'';};
var partial=function(r){return r.n<r.len*0.9;};
function ext(){var hi=null,lo=null,s=0,c=0;R.forEach(function(r){var v=val(r);if(v==null||partial(r))return;if(!hi||v>val(hi))hi=r;if(!lo||v<val(lo))lo=r;s+=v;c++;});return {hi:hi,lo:lo,avg:s/c,c:c};}
function kpi(){var e=ext();
 $('stKpi').innerHTML='<div><span class="l">Lớn nhất</span><b class="hi">'+vn(val(e.hi))+'<small> m</small></b><span class="s">Năm '+e.hi.y+(dateOf(e.hi)?' · '+dateOf(e.hi):'')+'</span></div>'+
  '<div><span class="l">Nhỏ nhất</span><b class="lo">'+vn(val(e.lo))+'<small> m</small></b><span class="s">Năm '+e.lo.y+(dateOf(e.lo)?' · '+dateOf(e.lo):'')+'</span></div>'+
  '<div><span class="l">Trung bình</span><b>'+vn(e.avg)+'<small> m</small></b><span class="s">'+e.c+' năm đủ số liệu</span></div>';
 if($('stTitle'))$('stTitle').textContent=KIND[S.k].t;
 $('stFootL').innerHTML='<i class="dot"></i>Đỉnh '+vn(val(e.hi))+' m năm <b class="hi">'+e.hi.y+'</b>';
 $('stFootR').textContent='Trung bình '+vn(e.avg)+' m';
 return e;}
function setup(cv){var r=cv.getBoundingClientRect(),d=window.devicePixelRatio||1;cv.width=Math.max(10,Math.round(r.width*d));cv.height=Math.max(10,Math.round(r.height*d));var x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);return {x:x,w:r.width,h:r.height};}
function draw(){var cv=$('stChart');if(!cv||!cv.offsetParent)return;var o=setup(cv),x=o.x,W=o.w,H=o.h,e=ext();
 var L=44,Rr=8,T=10,B=24,pw=W-L-Rr,ph=H-T-B;
 var vals=R.map(val).filter(function(v){return v!=null;}),lo=Math.floor(Math.min.apply(null,vals))-2,hi=Math.ceil(Math.max.apply(null,vals))+1;lo=Math.floor(lo/2)*2;hi=Math.ceil(hi/2)*2;
 var Z=function(z){return T+(hi-z)/(hi-lo)*ph;},bw=pw/NY,X=function(k){return L+k*bw;};G={L:L,bw:bw,T:T,ph:ph,Z:Z,W:W};
 x.clearRect(0,0,W,H);x.font='11px ui-monospace,Consolas,monospace';x.textAlign='right';x.textBaseline='middle';
 var step=(hi-lo)>12?4:2;
 for(var z=lo;z<=hi;z+=step){x.strokeStyle=css('--line');x.globalAlpha=.8;x.beginPath();x.moveTo(L,Math.round(Z(z))+.5);x.lineTo(L+pw,Math.round(Z(z))+.5);x.stroke();x.globalAlpha=1;x.fillStyle=css('--mute');x.fillText(vn(z,2),L-6,Z(z));}
 x.textAlign='center';x.textBaseline='top';x.font='600 11px ui-monospace,Consolas,monospace';
 R.forEach(function(r,k){var v=val(r);if((r.y-Y0)%(bw<14?10:bw<24?5:3)===0){x.fillStyle=css('--mute');x.fillText(String(r.y),X(k)+bw/2,T+ph+7);}if(v==null)return;
  var c=r===e.hi?css('--stHi'):r===e.lo?css('--stLo'):css('--stBar');var gap=Math.max(2,bw*.22),bx=X(k)+gap/2,w=bw-gap,top=Z(v);
  x.fillStyle=c;x.globalAlpha=hov>=0&&hov!==k?.55:1;if(partial(r))x.globalAlpha*=.55;
  x.beginPath();var rr=Math.min(3,w/2);x.moveTo(bx,T+ph);x.lineTo(bx,top+rr);x.quadraticCurveTo(bx,top,bx+rr,top);x.lineTo(bx+w-rr,top);x.quadraticCurveTo(bx+w,top,bx+w,top+rr);x.lineTo(bx+w,T+ph);x.closePath();x.fill();x.globalAlpha=1;});
 x.strokeStyle=css('--mute');x.setLineDash([4,4]);x.lineWidth=1;x.beginPath();x.moveTo(L,Z(e.avg));x.lineTo(L+pw,Z(e.avg));x.stroke();x.setLineDash([]);
 x.strokeStyle=css('--line');x.beginPath();x.moveTo(L,T+ph+.5);x.lineTo(L+pw,T+ph+.5);x.stroke();}
function table(){var e=ext();$('stTable').innerHTML='<tr><th>Năm</th><th>Cao nhất (m)</th><th>Ngày</th><th>Thấp nhất (m)</th><th>Ngày</th><th>Trung bình (m)</th><th>Số ngày có số liệu</th></tr>'+
 R.slice().reverse().map(function(r){if(r.max==null)return '<tr><td>'+r.y+'</td><td colspan="6" class="note">Không có số liệu</td></tr>';var hl=function(kind,v){return (S.k===kind&&r===e.hi)?' class="n hi"':(S.k===kind&&r===e.lo)?' class="n lo"':' class="n"';};
  return '<tr><td>'+r.y+'</td><td'+hl('max')+'>'+vn(r.max)+'</td><td class="note">'+dOf(r.y,r.im).slice(0,5)+'</td><td'+hl('min')+'>'+vn(r.min)+'</td><td class="note">'+dOf(r.y,r.in_).slice(0,5)+'</td><td'+hl('avg')+'>'+vn(r.avg)+'</td><td class="n'+(partial(r)?' warn':'')+'">'+r.n+'/'+r.len+'</td></tr>';}).join('');}
function render(){kpi();if(S.v==='chart')draw();else table();}
var cv=$('stChart'),tip=$('stTip');
cv.addEventListener('mousemove',function(ev){if(!G)return;var r=cv.getBoundingClientRect(),mx=ev.clientX-r.left,k=Math.floor((mx-G.L)/G.bw);if(k<0||k>=NY){hov=-1;tip.hidden=true;draw();return;}if(k!==hov){hov=k;draw();}
 var o=R[k],v=val(o);tip.innerHTML='<b>Năm '+o.y+'</b><div>'+KIND[S.k].l+': '+(v==null?'—':'<b>'+vn(v)+' m</b>')+'</div>'+(dateOf(o)&&v!=null?'<div class="mute">Ngày '+dateOf(o)+'</div>':'')+(partial(o)?'<div class="mute">Thiếu số liệu: '+(o.len-o.n)+' ngày</div>':'')+'<div class="mute">Bấm để xem biểu đồ năm '+o.y+'</div>';
 tip.hidden=false;var tw=tip.offsetWidth,px=G.L+k*G.bw+G.bw/2;tip.style.left=Math.min(Math.max(4,px+(px>G.W/2?-tw-12:12)),G.W-tw-4)+'px';tip.style.top='8px';});
cv.addEventListener('mouseleave',function(){hov=-1;tip.hidden=true;draw();});
cv.addEventListener('click',function(ev){if(!G)return;var r=cv.getBoundingClientRect(),k=Math.floor((ev.clientX-r.left-G.L)/G.bw);if(k<0||k>=NY)return;var nb=document.querySelector('#mnMode button[data-m="nam"]');if(nb)nb.click();var s=$('mnYear');s.value=R[k].y;s.dispatchEvent(new Event('change'));$('mnChart').scrollIntoView({behavior:'smooth',block:'center'});});
document.querySelectorAll('#stKind button').forEach(function(b){b.onclick=function(){S.k=b.dataset.k;document.querySelectorAll('#stKind button').forEach(function(c){c.classList.toggle('on',c===b);});render();};});
document.querySelectorAll('#stView button').forEach(function(b){b.onclick=function(){S.v=b.dataset.v;document.querySelectorAll('#stView button').forEach(function(c){c.classList.toggle('on',c===b);});$('stChartBox').hidden=S.v!=='chart';$('stTableBox').hidden=S.v!=='table';render();};});
if($('stSrc'))$('stSrc').textContent='Sổ đo mực nước hồ Hòa Trung lúc 07h00 hằng ngày, 1990–2025 (file MN_HoaTrung_1990-2025_HD_Full.xls). Các năm 2017, 2019, 2020, 2021 và 2025 thiếu nhiều ngày (cột tô nhạt). Các năm này vẫn hiện trên biểu đồ nhưng không được tính vào lớn nhất, nhỏ nhất và trung bình ở trên.';
var rt=null;window.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(draw,80);});
new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
window.stRender=render;var prev=window.mnShow;window.mnShow=function(){if(prev)prev();setTimeout(render,0);};
if($('v-mucnuoc').classList.contains('on'))setTimeout(render,0);
})();
